import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs';
import { CodeChunk } from './code-chunk.entity';
import { EmbeddingService } from './embedding.service';
import { AiService } from '../ai/ai.service';
import { GraphService } from '../graph/graph.service';
import { ProjectStructure } from '../parser/parser.service';

export interface SearchResult {
  question: string;
  answer: string;
  references: ChunkRef[];
}

export interface ChunkRef {
  filePath: string;
  chunkType: string;
  chunkName: string;
  content: string;
  score: number;
}

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);

  constructor(
    @InjectRepository(CodeChunk)
    private readonly chunkRepo: Repository<CodeChunk>,
    private readonly embeddingService: EmbeddingService,
    private readonly aiService: AiService,
    private readonly graphService: GraphService,
  ) {}

  // ─────────────────────────────────────────────────────────
  // 索引阶段：分析完成后将代码结构切片并向量化
  // ─────────────────────────────────────────────────────────

  async indexProject(projectId: string, structure: ProjectStructure, localPath: string): Promise<void> {
    this.logger.log(`[${projectId}] Indexing ${structure.files.length} files`);

    // 清除旧的分块
    await this.chunkRepo.delete({ projectId });

    const chunks: Partial<CodeChunk>[] = [];

    for (const file of structure.files) {
      const relPath = file.filePath.replace(localPath, '').replace(/\\/g, '/').replace(/^\//, '');

      // 1. 文件级分块（取前 2000 字符）
      try {
        const raw = fs.readFileSync(file.filePath, 'utf-8').slice(0, 2000);
        chunks.push({
          projectId,
          filePath: relPath,
          chunkType: 'file',
          chunkName: relPath.split('/').pop() || relPath,
          content: raw,
        });
      } catch { /* skip unreadable */ }

      // 2. 类级分块
      for (const cls of file.classes) {
        const desc = [
          `class ${cls.name}`,
          cls.decorators.length ? `装饰器: @${cls.decorators.join(' @')}` : '',
          `方法: ${cls.methods.join(', ')}`,
        ].filter(Boolean).join('\n');

        chunks.push({
          projectId,
          filePath: relPath,
          chunkType: 'class',
          chunkName: cls.name,
          content: desc,
        });
      }

      // 3. 函数级分块
      for (const fn of file.functions) {
        chunks.push({
          projectId,
          filePath: relPath,
          chunkType: 'function',
          chunkName: fn.name,
          content: `function ${fn.name}(${fn.parameters.join(', ')})`,
        });
      }

      // 4. API 路由分块
      for (const route of file.apiRoutes || []) {
        chunks.push({
          projectId,
          filePath: relPath,
          chunkType: 'api',
          chunkName: `${route.method} ${route.path}`,
          content: `HTTP ${route.method} ${route.path} → ${route.controller}.${route.handler}()`,
        });
      }
    }

    // 批量生成 embedding
    const texts = chunks.map((c) => `${c.chunkName}\n${c.content}`);
    const embeddings = await this.embeddingService.embedBatch(texts);

    const entities: CodeChunk[] = chunks.map((c, i) => {
      const entity = this.chunkRepo.create(c as CodeChunk);
      entity.embedding = embeddings[i] ? JSON.stringify(embeddings[i]) : null;
      return entity;
    });

    await this.chunkRepo.save(entities, { chunk: 50 });
    this.logger.log(`[${projectId}] Indexed ${entities.length} chunks`);
  }

  // ─────────────────────────────────────────────────────────
  // 检索阶段：语义搜索 + LLM 问答
  // ─────────────────────────────────────────────────────────

  async search(projectId: string, question: string, topK = 5): Promise<SearchResult> {
    // 1. 获取问题的 embedding
    const queryVec = await this.embeddingService.embed(question);

    // 2. 加载项目所有 chunks
    const chunks = await this.chunkRepo.find({ where: { projectId } });

    if (chunks.length === 0) {
      return {
        question,
        answer: '该项目尚未完成代码索引，请先运行 AI 分析。',
        references: [],
      };
    }

    // 3. 计算相似度并排序
    const scored = chunks.map((chunk) => {
      let score = 0;
      if (queryVec && chunk.embedding) {
        try {
          const vec = JSON.parse(chunk.embedding) as number[];
          score = this.embeddingService.cosineSimilarity(queryVec, vec);
        } catch { /* fallback */ }
      }
      // 关键词兜底匹配
      if (score === 0) {
        const q = question.toLowerCase();
        const c = (chunk.chunkName + chunk.content).toLowerCase();
        const matches = q.split(/\s+/).filter((w) => w.length > 2 && c.includes(w));
        score = matches.length / Math.max(q.split(/\s+/).length, 1) * 0.5;
      }
      return { chunk, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const top = scored.slice(0, topK).filter((s) => s.score > 0);

    const references: ChunkRef[] = top.map((s) => ({
      filePath: s.chunk.filePath,
      chunkType: s.chunk.chunkType,
      chunkName: s.chunk.chunkName,
      content: s.chunk.content,
      score: Math.round(s.score * 100) / 100,
    }));

    // 4. Graph + Vector 混合搜索：用向量检索结果中的类名扩展图谱上下文
    const classNames = references
      .filter((r) => r.chunkType === 'class')
      .map((r) => r.chunkName);
    const graphContext = await this.graphService.getNodeContext(projectId, classNames);

    // 5. 构造 LLM prompt（使用专用 code-qa prompt + 图谱上下文）
    const codeContext = references
      .map((r, i) => `[${i + 1}] ${r.filePath} (${r.chunkType}: ${r.chunkName})\n${r.content}`)
      .join('\n\n---\n\n');

    const answer = await this.aiService.codeQa(question, codeContext, graphContext);

    return { question, answer, references };
  }

  /** 获取项目索引统计 */
  async getIndexStats(projectId: string): Promise<{ total: number; byType: Record<string, number> }> {
    const chunks = await this.chunkRepo.find({
      where: { projectId },
      select: ['chunkType'],
    });
    const byType: Record<string, number> = {};
    chunks.forEach((c) => { byType[c.chunkType] = (byType[c.chunkType] || 0) + 1; });
    return { total: chunks.length, byType };
  }
}
