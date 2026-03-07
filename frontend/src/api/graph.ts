import http from './http'

export interface GraphNode {
  id: string
  label: string
  type: string   // Controller | Service | Repository | Entity | API | Class | Module
  projectId: string
  filePath?: string
}

export interface GraphEdge {
  source: string
  target: string
  relation: string  // CALLS | USES | READS | IMPORTS | EXPOSES | CONTAINS
  projectId: string
}

export interface ProjectGraph {
  nodes: GraphNode[]
  edges: GraphEdge[]
}

export const graphApi = {
  /** 完整图谱 */
  full: (projectId: string): Promise<ProjectGraph> =>
    http.get(`/projects/${projectId}/graph`),

  /** API 路由节点列表 */
  apis: (projectId: string): Promise<GraphNode[]> =>
    http.get(`/projects/${projectId}/graph/apis`),

  /** 模块依赖子图 */
  dependencies: (projectId: string): Promise<ProjectGraph> =>
    http.get(`/projects/${projectId}/graph/dependencies`),
}
