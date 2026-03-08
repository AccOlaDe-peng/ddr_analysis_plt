import { Controller, Get, Param, Query } from '@nestjs/common';
import { GraphService } from './graph.service';
import { AiService } from '../ai/ai.service';

@Controller('projects/:projectId/graph')
export class GraphController {
  constructor(
    private readonly graphService: GraphService,
    private readonly aiService: AiService,
  ) {}

  /** 完整图谱（所有节点和关系） */
  @Get()
  getFullGraph(@Param('projectId') projectId: string) {
    return this.graphService.getProjectGraph(projectId);
  }

  /** 仅 API 路由节点 */
  @Get('apis')
  getApiRoutes(@Param('projectId') projectId: string) {
    return this.graphService.getApiRoutes(projectId);
  }

  /** 模块依赖子图 */
  @Get('dependencies')
  getDependencies(@Param('projectId') projectId: string) {
    return this.graphService.getModuleDependencies(projectId);
  }

  /**
   * 影响分析：修改 ?target=UserService 会波及哪些模块？
   * GET /api/projects/:id/graph/impact?target=UserService
   */
  @Get('impact')
  async getImpact(
    @Param('projectId') projectId: string,
    @Query('target') target: string,
  ) {
    if (!target) return { error: '请提供 target 参数，如 ?target=UserService' };

    const { directDependents, chain } = await this.graphService.getImpactChain(
      projectId,
      target,
    );

    // AI 分析影响范围
    const directNames = directDependents.map((n) => `${n.type}:${n.id}`);
    const chainText = chain
      .map((c) => `${c.path.join(' → ')}（${c.relations.join(',')}）`)
      .join('\n');

    const targetNode = directDependents[0];
    const aiResult = await this.aiService.analyzeImpact(
      target,
      targetNode?.type || 'Class',
      directNames,
      chainText,
    );

    return {
      target,
      directDependents,
      chain,
      aiAnalysis: aiResult,
    };
  }
}
