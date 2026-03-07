import { defineStore } from 'pinia'
import { ref } from 'vue'
import { graphApi, ProjectGraph, GraphNode } from '@/api/graph'
import { ElMessage } from 'element-plus'

export const useGraphStore = defineStore('graph', () => {
  const fullGraph = ref<ProjectGraph>({ nodes: [], edges: [] })
  const depGraph = ref<ProjectGraph>({ nodes: [], edges: [] })
  const apiRoutes = ref<GraphNode[]>([])
  const loading = ref(false)

  async function fetchFull(projectId: string) {
    loading.value = true
    try {
      fullGraph.value = await graphApi.full(projectId)
    } catch (e: any) {
      ElMessage.error('获取图谱失败：' + e.message)
    } finally {
      loading.value = false
    }
  }

  async function fetchDependencies(projectId: string) {
    loading.value = true
    try {
      depGraph.value = await graphApi.dependencies(projectId)
    } catch (e: any) {
      ElMessage.error('获取依赖图失败：' + e.message)
    } finally {
      loading.value = false
    }
  }

  async function fetchApiRoutes(projectId: string) {
    loading.value = true
    try {
      apiRoutes.value = await graphApi.apis(projectId)
    } catch (e: any) {
      ElMessage.error('获取API列表失败：' + e.message)
    } finally {
      loading.value = false
    }
  }

  return { fullGraph, depGraph, apiRoutes, loading, fetchFull, fetchDependencies, fetchApiRoutes }
})
