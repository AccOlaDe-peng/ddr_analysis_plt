import http from './http'

export interface ChunkRef {
  filePath: string
  chunkType: string
  chunkName: string
  content: string
  score: number
}

export interface SearchResult {
  question: string
  answer: string
  references: ChunkRef[]
}

export interface IndexStats {
  total: number
  byType: Record<string, number>
}

export const searchApi = {
  ask: (projectId: string, question: string): Promise<SearchResult> =>
    http.post(`/projects/${projectId}/search`, { question }),

  stats: (projectId: string): Promise<IndexStats> =>
    http.get(`/projects/${projectId}/search/stats`),
}
