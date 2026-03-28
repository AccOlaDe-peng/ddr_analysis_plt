import axios from 'axios'
import type { AxiosInstance } from 'axios'

const api: AxiosInstance = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// 响应拦截器
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    console.error('API Error:', error)
    return Promise.reject(error)
  }
)

// ========== 项目 API ==========

export interface Project {
  id: string
  name: string
  description?: string
  source_type: string
  source_url?: string
  local_path?: string
  branch: string
  status: string
  last_analyzed_at?: string
  created_at: string
}

export interface ProjectCreate {
  name: string
  description?: string
  source_type: string
  source_url?: string
  local_path?: string
  branch?: string
  scan_config?: Record<string, unknown>
}

export const projectApi = {
  list: () => api.get<Project[]>('/projects/'),
  get: (id: string) => api.get<Project>(`/projects/${id}`),
  create: (data: ProjectCreate) => api.post<Project>('/projects/', data),
  update: (id: string, data: Partial<ProjectCreate>) => api.put<Project>(`/projects/${id}`, data),
  delete: (id: string) => api.delete(`/projects/${id}`),
}

// ========== 分析 API ==========

export interface AnalysisJob {
  id: string
  project_id: string
  status: string
  progress: number
  total_files?: number
  processed_files: number
  error_message?: string
  result_summary?: Record<string, unknown>
  created_at: string
}

export const analysisApi = {
  start: (projectId: string) => api.post<AnalysisJob>(`/analysis/projects/${projectId}/analyze`),
  getJob: (jobId: string) => api.get<AnalysisJob>(`/analysis/jobs/${jobId}`),
  listJobs: (projectId: string, limit?: number) =>
    api.get<AnalysisJob[]>(`/analysis/projects/${projectId}/jobs`, { params: { limit } }),
  cancel: (jobId: string) => api.delete(`/analysis/jobs/${jobId}`),
}

// ========== 血缘 API ==========

export interface Node {
  id: string
  type: string
  name: string
  fullName?: string
  module?: string
  filePath?: string
  properties?: Record<string, unknown>
}

export interface Edge {
  id: string
  source: string
  target: string
  relationType: string
  relationField?: string
  confidence: number
}

export interface GraphData {
  nodes: Node[]
  edges: Edge[]
  statistics: Record<string, unknown>
}

export interface NodeDetail extends Node {
  lineNumber?: number
  upstreamNodes: Array<{ id: string; name: string; type: string; relation: string }>
  downstreamNodes: Array<{ id: string; name: string; type: string; relation: string }>
}

export const lineageApi = {
  getGraph: (
    projectId: string,
    params?: { node_types?: string[]; modules?: string[]; search?: string }
  ) => api.get<GraphData>(`/lineage/projects/${projectId}/graph`, { params }),
  getNode: (nodeId: string) => api.get<NodeDetail>(`/lineage/nodes/${nodeId}`),
  getUpstream: (nodeId: string, depth?: number) =>
    api.get(`/lineage/nodes/${nodeId}/upstream`, { params: { depth } }),
  getDownstream: (nodeId: string, depth?: number) =>
    api.get(`/lineage/nodes/${nodeId}/downstream`, { params: { depth } }),
  getStatistics: (projectId: string) => api.get(`/lineage/projects/${projectId}/statistics`),
}

export default api
