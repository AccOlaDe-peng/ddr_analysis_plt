import { Injectable, NotFoundException } from '@nestjs/common';
import { AnalysisService } from './analysis.service';

@Injectable()
export class DocService {
  constructor(private readonly analysisService: AnalysisService) {}

  /**
   * 将三个 AI 生成的 Markdown 文档合并为一份完整架构文档
   */
  async generateDoc(projectId: string): Promise<string> {
    const analysis = await this.analysisService.findLatest(projectId);
    if (!analysis || analysis.status !== 'completed') {
      throw new NotFoundException('项目尚未完成分析，请先运行 AI 分析');
    }

    const lines: string[] = [];
    lines.push(`# 项目分析报告\n`);
    lines.push(`> 本文档由 AI Code Intelligence 自动生成\n`);
    lines.push(`---\n`);

    if (analysis.architectureDiagram) {
      lines.push(analysis.architectureDiagram);
      lines.push('\n---\n');
    }

    if (analysis.businessFlow) {
      lines.push(analysis.businessFlow);
      lines.push('\n---\n');
    }

    if (analysis.projectSummary) {
      lines.push(analysis.projectSummary);
      lines.push('\n---\n');
    }

    lines.push(`*生成时间: ${new Date(analysis.updatedAt).toLocaleString('zh-CN')}*`);
    return lines.join('\n');
  }
}
