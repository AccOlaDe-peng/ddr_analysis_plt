import { Injectable, Logger } from '@nestjs/common';
import { Neo4jService } from './neo4j.service';
import { ProjectStructure } from '../parser/parser.service';
import { ParsedFile } from '../parser/ast-parser';

export interface GraphNode {
  id: string;
  label: string;
  type: string;       // Controller | Service | Repository | Entity | Function | Module
  projectId: string;
  filePath?: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  relation: string;   // CALLS | USES | READS | IMPORTS | CONTAINS
  projectId: string;
}

export interface ProjectGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/** 根据装饰器推断 NestJS 节点类型 */
function inferNodeType(decorators: string[]): string {
  if (decorators.includes('Controller')) return 'Controller';
  if (decorators.includes('Injectable')) {
    // 进一步细分
    return 'Service';
  }
  if (decorators.includes('Entity')) return 'Entity';
  if (decorators.includes('Module')) return 'Module';
  return 'Class';
}

/** 根据名称后缀推断类型（兜底） */
function inferTypeByName(name: string): string {
  if (name.endsWith('Controller')) return 'Controller';
  if (name.endsWith('Repository')) return 'Repository';
  if (name.endsWith('Service')) return 'Service';
  if (name.endsWith('Module')) return 'Module';
  if (name.endsWith('Entity')) return 'Entity';
  return 'Class';
}

@Injectable()
export class GraphService {
  private readonly logger = new Logger(GraphService.name);

  constructor(private readonly neo4j: Neo4jService) {}

  /**
   * 从解析结果构建图谱，写入 Neo4j
   */
  async buildGraph(projectId: string, structure: ProjectStructure): Promise<ProjectGraph> {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];

    // 类名 -> 类型 映射，供后续关系推断
    const classTypeMap = new Map<string, string>();

    // 1. 遍历所有文件，生成节点
    for (const file of structure.files) {
      for (const cls of file.classes) {
        let type = inferNodeType(cls.decorators);
        // 如果装饰器是 Injectable 但名字包含 Repository，更精确
        if (type === 'Service' && cls.name.endsWith('Repository')) {
          type = 'Repository';
        }
        // 兜底用名称推断
        if (type === 'Class') {
          type = inferTypeByName(cls.name);
        }

        classTypeMap.set(cls.name, type);
        nodes.push({
          id: cls.name,
          label: cls.name,
          type,
          projectId,
          filePath: file.filePath,
        });
      }
    }

    // 2. 遍历 import 关系，推断依赖
    for (const file of structure.files) {
      for (const cls of file.classes) {
        // 用 import 声明推断模块间依赖
        for (const imp of file.imports) {
          // 只关注相对路径 import（项目内部模块）
          if (!imp.from.startsWith('.')) continue;
          for (const imported of imp.imports) {
            if (classTypeMap.has(imported) && imported !== cls.name) {
              let relType = 'IMPORTS';
              const srcType = classTypeMap.get(cls.name);
              const tgtType = classTypeMap.get(imported);

              // 根据节点类型推断语义关系
              if (srcType === 'Controller' && tgtType === 'Service') relType = 'CALLS';
              else if (srcType === 'Service' && tgtType === 'Repository') relType = 'USES';
              else if (srcType === 'Repository' && tgtType === 'Entity') relType = 'READS';
              else if (srcType === 'Service' && tgtType === 'Service') relType = 'CALLS';

              edges.push({ source: cls.name, target: imported, relation: relType, projectId });
            }
          }
        }

        // 3. 提取 API 路由信息作为节点
        if (cls.decorators.includes('Controller')) {
          for (const apiRoute of file.apiRoutes || []) {
            if (apiRoute.controller !== cls.name) continue;
            const routeId = `${cls.name}.${apiRoute.handler}`;
            nodes.push({
              id: routeId,
              label: `${apiRoute.method} ${apiRoute.path}`,
              type: 'API',
              projectId,
              filePath: file.filePath,
            });
            edges.push({
              source: cls.name,
              target: routeId,
              relation: 'EXPOSES',
              projectId,
            });
          }
        }
      }
    }

    // 4. 去重
    const uniqueEdges = edges.filter(
      (e, i, arr) =>
        arr.findIndex((x) => x.source === e.source && x.target === e.target && x.relation === e.relation) === i,
    );

    // 5. 写入 Neo4j（如果已连接）
    if (this.neo4j.isConnected()) {
      await this.saveToNeo4j(projectId, nodes, uniqueEdges);
    } else {
      this.logger.warn('Neo4j not connected, skipping graph persistence');
    }

    return { nodes, edges: uniqueEdges };
  }

  private async saveToNeo4j(projectId: string, nodes: GraphNode[], edges: GraphEdge[]): Promise<void> {
    this.logger.log(`Saving graph to Neo4j: ${nodes.length} nodes, ${edges.length} edges`);

    // 清空旧数据
    await this.neo4j.clearProject(projectId);

    // 写入节点
    for (const node of nodes) {
      await this.neo4j.mergeNode(node.type, node.id, projectId, {
        label: node.label,
        filePath: node.filePath || '',
      });
    }

    // 写入关系
    for (const edge of edges) {
      try {
        await this.neo4j.mergeRelation(edge.source, edge.relation, edge.target, projectId);
      } catch (err) {
        // 关系节点可能不存在，跳过
        this.logger.debug(`Skip relation ${edge.source}->${edge.target}: ${err.message}`);
      }
    }
  }

  /**
   * 查询项目图谱数据（用于前端可视化）
   */
  async getProjectGraph(projectId: string): Promise<ProjectGraph> {
    if (!this.neo4j.isConnected()) {
      return { nodes: [], edges: [] };
    }

    const result = await this.neo4j.run(
      `MATCH (n {projectId: $projectId})
       OPTIONAL MATCH (n)-[r]->(m {projectId: $projectId})
       RETURN n, r, m`,
      { projectId },
    );

    const nodeMap = new Map<string, GraphNode>();
    const edges: GraphEdge[] = [];

    for (const record of result.records) {
      const n = record.get('n');
      const r = record.get('r');
      const m = record.get('m');

      if (n) {
        nodeMap.set(n.properties.id, {
          id: n.properties.id,
          label: n.properties.label || n.properties.id,
          type: n.labels[0] || 'Class',
          projectId,
        });
      }
      if (m) {
        nodeMap.set(m.properties.id, {
          id: m.properties.id,
          label: m.properties.label || m.properties.id,
          type: m.labels[0] || 'Class',
          projectId,
        });
      }
      if (r && n && m) {
        edges.push({
          source: n.properties.id,
          target: m.properties.id,
          relation: r.type,
          projectId,
        });
      }
    }

    return { nodes: Array.from(nodeMap.values()), edges };
  }

  /**
   * 查询 API 路由列表
   */
  async getApiRoutes(projectId: string): Promise<GraphNode[]> {
    if (!this.neo4j.isConnected()) return [];

    const result = await this.neo4j.run(
      `MATCH (n:API {projectId: $projectId}) RETURN n`,
      { projectId },
    );

    return result.records.map((r) => {
      const n = r.get('n');
      return {
        id: n.properties.id,
        label: n.properties.label,
        type: 'API',
        projectId,
      };
    });
  }

  /**
   * 查询模块依赖子图（只含 Controller/Service/Repository/Entity）
   */
  async getModuleDependencies(projectId: string): Promise<ProjectGraph> {
    if (!this.neo4j.isConnected()) return { nodes: [], edges: [] };

    const result = await this.neo4j.run(
      `MATCH (n {projectId: $projectId})-[r]->(m {projectId: $projectId})
       WHERE n.type IN ['Controller','Service','Repository','Entity']
          OR m.type IN ['Controller','Service','Repository','Entity']
       RETURN n, r, m`,
      { projectId },
    );

    const nodeMap = new Map<string, GraphNode>();
    const edges: GraphEdge[] = [];

    for (const record of result.records) {
      const n = record.get('n');
      const r = record.get('r');
      const m = record.get('m');
      if (n) nodeMap.set(n.properties.id, { id: n.properties.id, label: n.properties.label || n.properties.id, type: n.labels[0], projectId });
      if (m) nodeMap.set(m.properties.id, { id: m.properties.id, label: m.properties.label || m.properties.id, type: m.labels[0], projectId });
      if (r && n && m) edges.push({ source: n.properties.id, target: m.properties.id, relation: r.type, projectId });
    }

    return { nodes: Array.from(nodeMap.values()), edges };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 代码影响分析（文档第十六节）
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * 查找所有依赖目标节点的节点（反向遍历图谱，最多 3 层）
   */
  async getImpactChain(
    projectId: string,
    targetId: string,
  ): Promise<{ directDependents: GraphNode[]; chain: ImpactChainNode[] }> {
    if (!this.neo4j.isConnected()) {
      return { directDependents: [], chain: [] };
    }

    // 直接依赖
    const directResult = await this.neo4j.run(
      `MATCH (n {projectId: $projectId})-[r]->(t {id: $targetId, projectId: $projectId})
       RETURN n, type(r) as rel`,
      { projectId, targetId },
    );

    const directDependents: GraphNode[] = directResult.records.map((rec) => {
      const n = rec.get('n');
      return {
        id: n.properties.id,
        label: n.properties.label || n.properties.id,
        type: n.labels[0] || 'Class',
        projectId,
      };
    });

    // 3 层影响链（BFS）
    const chainResult = await this.neo4j.run(
      `MATCH path = (n {projectId: $projectId})-[*1..3]->(t {id: $targetId, projectId: $projectId})
       RETURN nodes(path) as pathNodes, relationships(path) as rels
       LIMIT 50`,
      { projectId, targetId },
    );

    const chain: ImpactChainNode[] = [];
    for (const rec of chainResult.records) {
      const pathNodes = rec.get('pathNodes') as any[];
      const rels = rec.get('rels') as any[];
      if (pathNodes.length >= 2) {
        chain.push({
          from: pathNodes[0].properties.id,
          to: targetId,
          depth: pathNodes.length - 1,
          relations: rels.map((r: any) => r.type),
          path: pathNodes.map((n: any) => n.properties.id),
        });
      }
    }

    return { directDependents, chain };
  }

  /**
   * 查询节点的近邻上下文（用于混合搜索的图谱扩展）
   */
  async getNodeContext(projectId: string, nodeIds: string[]): Promise<string> {
    if (!this.neo4j.isConnected() || nodeIds.length === 0) return '';

    const result = await this.neo4j.run(
      `MATCH (n {projectId: $projectId})
       WHERE n.id IN $nodeIds
       OPTIONAL MATCH (n)-[r]->(m {projectId: $projectId})
       OPTIONAL MATCH (p {projectId: $projectId})-[r2]->(n)
       RETURN n.id as id, n.label as label, labels(n)[0] as type,
              collect(DISTINCT {target: m.id, rel: type(r)}) as outgoing,
              collect(DISTINCT {source: p.id, rel: type(r2)}) as incoming`,
      { projectId, nodeIds },
    );

    const lines: string[] = [];
    for (const rec of result.records) {
      const id = rec.get('id');
      const type = rec.get('type');
      const outgoing = (rec.get('outgoing') as any[]).filter((o) => o.target);
      const incoming = (rec.get('incoming') as any[]).filter((i) => i.source);

      lines.push(`[${type}] ${id}`);
      if (outgoing.length) {
        lines.push(`  → 调用: ${outgoing.map((o) => `${o.rel}(${o.target})`).join(', ')}`);
      }
      if (incoming.length) {
        lines.push(`  ← 被调用: ${incoming.map((i) => `${i.source}`).join(', ')}`);
      }
    }

    return lines.join('\n');
  }
}

export interface ImpactChainNode {
  from: string;
  to: string;
  depth: number;
  relations: string[];
  path: string[];
}
