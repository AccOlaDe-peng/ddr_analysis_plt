import { Injectable, Logger, ConflictException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { Analysis, AnalysisStatus } from './entities/analysis.entity';
import { ProjectService } from '../project/project.service';
import { RepositoryService } from '../repository/repository.service';
import { AiService } from '../ai/ai.service';
import { ProjectStatus } from '../project/entities/project.entity';

/** 需要读取并分析的文件扩展名 */
const CODE_EXTENSIONS = new Set([
  '.ts', '.js', '.tsx', '.jsx', '.py', '.java', '.go', '.cs', '.cpp', '.c',
  '.php', '.rb', '.rs', '.kt', '.swift', '.vue', '.html', '.css', '.scss',
  '.json', '.yaml', '.yml', '.toml', '.env.example',
]);

const IGNORE_DIRS = new Set([
  'node_modules', 'dist', 'build', '.git', 'test', '__tests__',
  'coverage', '.next', 'vendor', '__pycache__', '.cache',
]);

/** 单个文件内容最多取前 2000 字符 */
const MAX_FILE_CHARS = 2000;
/** 总体送给 AI 的文件摘要最多 60000 字符（防止超 token） */
const MAX_TOTAL_CHARS = 60000;
/** 最多读取文件数 */
const MAX_FILES = 50;

@Injectable()
export class AnalysisService implements OnModuleInit {
  private readonly logger = new Logger(AnalysisService.name);

  constructor(
    @InjectRepository(Analysis)
    private readonly analysisRepo: Repository<Analysis>,
    private readonly projectService: ProjectService,
    private readonly repositoryService: RepositoryService,
    private readonly aiService: AiService,
  ) {}

  /** 服务启动时将所有遗留的中间态任务标记为失败，避免状态永久卡死 */
  async onModuleInit() {
    const stuckAnalyses = await this.analysisRepo.find({
      where: { status: In([AnalysisStatus.PENDING, AnalysisStatus.RUNNING]) },
    });
    if (stuckAnalyses.length === 0) return;

    this.logger.warn(`Found ${stuckAnalyses.length} stuck analysis/analyses on startup, marking as FAILED`);
    for (const a of stuckAnalyses) {
      a.status = AnalysisStatus.FAILED;
      a.errorMessage = '服务重启，任务中断';
      await this.analysisRepo.save(a);
      await this.projectService.updateStatus(a.projectId, ProjectStatus.FAILED);
    }
  }

  async startAnalysis(projectId: string): Promise<Analysis> {
    // 全局限制：同一时刻只允许一个分析任务运行
    const running = await this.analysisRepo.findOne({
      where: [{ status: AnalysisStatus.PENDING }, { status: AnalysisStatus.RUNNING }],
      order: { createdAt: 'DESC' },
    });
    if (running) {
      const isSameProject = running.projectId === projectId;
      throw new ConflictException(
        isSameProject
          ? '该项目正在分析中，请等待完成后再试'
          : '当前有其他项目正在分析，一次只能分析一个项目，请稍后再试',
      );
    }

    const project = await this.projectService.findOne(projectId);
    const analysis = await this.analysisRepo.save(
      this.analysisRepo.create({ projectId, status: AnalysisStatus.PENDING }),
    );
    this.execute(project, analysis).catch((err) =>
      this.logger.error(`Analysis error [${projectId}]: ${err.message}`, err.stack),
    );
    return analysis;
  }

  async findByProject(projectId: string): Promise<Analysis[]> {
    return this.analysisRepo.find({ where: { projectId }, order: { createdAt: 'DESC' } });
  }

  async findLatest(projectId: string): Promise<Analysis | null> {
    return this.analysisRepo.findOne({ where: { projectId }, order: { createdAt: 'DESC' } });
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 主执行流程
  // ─────────────────────────────────────────────────────────────────────────

  private async execute(project: any, analysis: Analysis): Promise<void> {
    try {
      analysis.status = AnalysisStatus.RUNNING;
      await this.analysisRepo.save(analysis);
      await this.projectService.updateStatus(project.id, ProjectStatus.CLONING);

      // Step 1: Clone repo
      this.logger.log(`[${project.id}] Cloning ${project.repoUrl}`);
      const localPath = await this.repositoryService.cloneProject(
        project.repoUrl, project.id, project.branch,
      );
      await this.projectService.updateStatus(project.id, ProjectStatus.ANALYZING, localPath);

      // Step 2: 读取代码文件（直接文本，不做 AST）
      this.logger.log(`[${project.id}] Reading code files`);
      const codeFilesText = this.readCodeFiles(localPath);

      // Step 3: AI 生成代码框架图（Markdown）
      this.logger.log(`[${project.id}] Generating framework doc`);
      analysis.architectureDiagram = await this.aiService.generateFrameworkDoc(codeFilesText);
      await this.analysisRepo.save(analysis);

      // Step 4: AI 生成业务流程图（Markdown）
      this.logger.log(`[${project.id}] Generating business flow doc`);
      analysis.businessFlow = await this.aiService.generateBusinessFlowDoc(codeFilesText);
      await this.analysisRepo.save(analysis);

      // Step 5: AI 生成代码知识图谱（Markdown）
      this.logger.log(`[${project.id}] Generating knowledge graph doc`);
      analysis.projectSummary = await this.aiService.generateKnowledgeGraphDoc(codeFilesText);

      analysis.status = AnalysisStatus.COMPLETED;
      await this.analysisRepo.save(analysis);
      await this.projectService.updateStatus(project.id, ProjectStatus.COMPLETED);
      this.logger.log(`[${project.id}] Analysis completed ✓`);
    } catch (err) {
      this.logger.error(`[${project.id}] Analysis failed: ${err.message}`);
      analysis.status = AnalysisStatus.FAILED;
      analysis.errorMessage = err.message;
      await this.analysisRepo.save(analysis);
      await this.projectService.updateStatus(project.id, ProjectStatus.FAILED);
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 读取代码文件，拼接为文本摘要
  // ─────────────────────────────────────────────────────────────────────────

  private readCodeFiles(projectPath: string): string {
    const files = this.collectFiles(projectPath);
    const parts: string[] = [];
    let totalChars = 0;

    for (const filePath of files) {
      if (totalChars >= MAX_TOTAL_CHARS) break;
      try {
        const relPath = filePath.replace(projectPath, '').replace(/\\/g, '/').replace(/^\//, '');
        const content = fs.readFileSync(filePath, 'utf-8').slice(0, MAX_FILE_CHARS);
        const block = `### ${relPath}\n\`\`\`\n${content}\n\`\`\`\n`;
        parts.push(block);
        totalChars += block.length;
      } catch {
        // 跳过无法读取的文件
      }
    }

    return parts.join('\n');
  }

  private collectFiles(projectPath: string): string[] {
    const files: string[] = [];

    const walk = (dir: string) => {
      if (files.length >= MAX_FILES) return;
      if (!fs.existsSync(dir)) return;
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (files.length >= MAX_FILES) break;
        if (IGNORE_DIRS.has(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else {
          const ext = path.extname(entry.name).toLowerCase();
          if (CODE_EXTENSIONS.has(ext)) {
            files.push(full);
          }
        }
      }
    };

    walk(projectPath);
    return files;
  }
}
