import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MinimaxProvider } from './providers/minimax.provider';
import { IAiProvider, AiMessage } from './providers/ai-provider.interface';
import { PromptService } from './prompt.service';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly provider: IAiProvider;

  constructor(
    private readonly configService: ConfigService,
    private readonly minimaxProvider: MinimaxProvider,
    private readonly promptService: PromptService,
  ) {
    const name = this.configService.get<string>('AI_PROVIDER', 'minimax');
    this.provider = this.resolveProvider(name);
    this.logger.log(`AI provider: ${this.provider.getName()}`);
  }

  private resolveProvider(name: string): IAiProvider {
    switch (name) {
      case 'minimax':
      default:
        return this.minimaxProvider;
    }
  }

  // ─── 代码框架图 ────────────────────────────────────────────────────────────

  async generateFrameworkDoc(codeFiles: string): Promise<string> {
    const prompt = this.promptService.getCodeFrameworkPrompt(codeFiles);
    return this.chat([{ role: 'user', content: prompt }]);
  }

  // ─── 业务流程图 ────────────────────────────────────────────────────────────

  async generateBusinessFlowDoc(codeFiles: string): Promise<string> {
    const prompt = this.promptService.getBusinessFlowPrompt(codeFiles);
    return this.chat([{ role: 'user', content: prompt }]);
  }

  // ─── 知识图谱 ──────────────────────────────────────────────────────────────

  async generateKnowledgeGraphDoc(codeFiles: string): Promise<string> {
    const prompt = this.promptService.getKnowledgeGraphPrompt(codeFiles);
    return this.chat([{ role: 'user', content: prompt }]);
  }

  // ─── 影响分析（供 GraphController 使用） ──────────────────────────────────

  async analyzeImpact(
    target: string,
    targetType: string,
    directDependents: string[],
    dependencyChain: string,
  ): Promise<any> {
    const prompt = this.promptService.getImpactAnalysisPrompt(
      target,
      targetType,
      directDependents.join('\n'),
      dependencyChain,
    );
    try {
      const raw = await this.chat([{ role: 'user', content: prompt }]);
      return this.parseJson(raw);
    } catch {
      return null;
    }
  }

  // ─── 代码问答（供 SearchService 使用） ────────────────────────────────────

  async codeQa(question: string, codeContext: string, graphContext = ''): Promise<string> {
    const prompt = this.promptService.getCodeQaPrompt(question, codeContext, graphContext);
    return this.chat([{ role: 'user', content: prompt }]);
  }

  async chat(messages: AiMessage[]): Promise<string> {
    const response = await this.provider.chat(messages);
    return response.content;
  }

  parseJson<T>(content: string): T {
    const jsonMatch = content.match(/```(?:json)?\n?([\s\S]*?)```/) ||
                      content.match(/\{[\s\S]*\}/);
    const raw = jsonMatch ? jsonMatch[1] || jsonMatch[0] : content;
    return JSON.parse(raw.trim());
  }
}
