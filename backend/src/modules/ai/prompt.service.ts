import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class PromptService {
  private readonly logger = new Logger(PromptService.name);
  private readonly promptDir = path.join(__dirname, '../../prompts');
  private readonly cache = new Map<string, string>();

  /** 加载并渲染 prompt 文件，支持 {{变量}} 插值 */
  render(fileName: string, vars: Record<string, string> = {}): string {
    const filePath = path.join(this.promptDir, fileName);

    if (!this.cache.has(fileName)) {
      try {
        this.cache.set(fileName, fs.readFileSync(filePath, 'utf-8'));
      } catch {
        this.logger.warn(`Prompt file not found: ${filePath}, using inline fallback`);
        this.cache.set(fileName, '');
      }
    }

    let template = this.cache.get(fileName) || '';
    for (const [key, value] of Object.entries(vars)) {
      template = template.replaceAll(`{{${key}}}`, value);
    }
    return template;
  }

  // ─── 代码框架图 ────────────────────────────────────────────────────────────

  getCodeFrameworkPrompt(codeFiles: string): string {
    return this.render('code-framework.prompt', { codeFiles });
  }

  // ─── 业务流程图 ────────────────────────────────────────────────────────────

  getBusinessFlowPrompt(codeFiles: string): string {
    return this.render('business-flow.prompt', { codeFiles });
  }

  // ─── 知识图谱 ──────────────────────────────────────────────────────────────

  getKnowledgeGraphPrompt(codeFiles: string): string {
    return this.render('knowledge-graph.prompt', { codeFiles });
  }

  // ─── 代码问答（兼容旧 SearchService） ──────────────────────────────────────

  getCodeQaPrompt(question: string, codeContext: string, graphContext = ''): string {
    return this.render('code-qa.prompt', { question, codeContext, graphContext });
  }

  // ─── 影响分析（兼容旧 GraphController） ────────────────────────────────────

  getImpactAnalysisPrompt(
    target: string,
    targetType: string,
    directDependents: string,
    dependencyChain: string,
  ): string {
    return this.render('impact-analysis.prompt', {
      target, targetType, directDependents, dependencyChain,
    });
  }
}
