import { Controller, Post, Get, Param, Res } from '@nestjs/common';
import { Response } from 'express';
import { AnalysisService } from './analysis.service';
import { DocService } from './doc.service';

@Controller('projects/:projectId/analyses')
export class AnalysisController {
  constructor(
    private readonly analysisService: AnalysisService,
    private readonly docService: DocService,
  ) {}

  /** 启动分析 */
  @Post()
  start(@Param('projectId') projectId: string) {
    return this.analysisService.startAnalysis(projectId);
  }

  /** 历史分析列表 */
  @Get()
  list(@Param('projectId') projectId: string) {
    return this.analysisService.findByProject(projectId);
  }

  /** 最新分析结果 */
  @Get('latest')
  latest(@Param('projectId') projectId: string) {
    return this.analysisService.findLatest(projectId);
  }

  /** 自动生成架构文档（Markdown，可直接下载） */
  @Get('docs')
  async getDocs(@Param('projectId') projectId: string, @Res() res: Response) {
    const markdown = await this.docService.generateDoc(projectId);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="architecture-${projectId.slice(0, 8)}.md"`,
    );
    res.send(markdown);
  }
}
