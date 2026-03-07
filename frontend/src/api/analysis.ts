import http from './http'

export interface Analysis {
  id: string
  projectId: string
  status: 'pending' | 'running' | 'completed' | 'failed'
  architectureDiagram?: string
  businessFlow?: string
  projectSummary?: string
  errorMessage?: string
  createdAt: string
  updatedAt: string
}

export const analysisApi = {
  start: (projectId: string): Promise<Analysis> =>
    http.post(`/projects/${projectId}/analyses`),

  list: (projectId: string): Promise<Analysis[]> =>
    http.get(`/projects/${projectId}/analyses`),

  latest: (projectId: string): Promise<Analysis> =>
    http.get(`/projects/${projectId}/analyses/latest`),
}
