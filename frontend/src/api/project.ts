import http from './http'

export interface Project {
  id: string
  name: string
  repoUrl: string
  branch: string
  description?: string
  status: 'pending' | 'cloning' | 'analyzing' | 'completed' | 'failed'
  localPath?: string
  createdAt: string
  updatedAt: string
}

export interface CreateProjectPayload {
  name: string
  repoUrl: string
  branch?: string
  description?: string
}

export const projectApi = {
  list: (): Promise<Project[]> => http.get('/projects'),

  get: (id: string): Promise<Project> => http.get(`/projects/${id}`),

  create: (data: CreateProjectPayload): Promise<Project> =>
    http.post('/projects', data),

  remove: (id: string): Promise<void> => http.delete(`/projects/${id}`),
}
