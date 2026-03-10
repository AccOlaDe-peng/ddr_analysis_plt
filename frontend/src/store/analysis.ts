import { defineStore } from 'pinia'
import { ref } from 'vue'
import { analysisApi, type Analysis } from '@/api/analysis'

export const useAnalysisStore = defineStore('analysis', () => {
  const current = ref<Analysis | null>(null)
  const list = ref<Analysis[]>([])
  const loading = ref(false)
  const polling = ref<ReturnType<typeof setInterval> | null>(null)
  const pollingForProjectId = ref<string | null>(null)

  async function startAnalysis(projectId: string) {
    loading.value = true
    try {
      current.value = await analysisApi.start(projectId)
      startPolling(projectId)
    } finally {
      loading.value = false
    }
  }

  async function fetchLatest(projectId: string) {
    // 切换项目时先清空旧数据，避免展示错误项目的状态
    if (current.value && current.value.projectId !== projectId) {
      current.value = null
      stopPolling()
    }

    const result = await analysisApi.latest(projectId)
    // 防止并发请求导致的竞态：只有当前轮询目标与请求一致时才更新
    if (!polling.value || pollingForProjectId.value === projectId) {
      current.value = result ?? null
    }
    if (result && (result.status === 'running' || result.status === 'pending')) {
      startPolling(projectId)
    }
    return result
  }

  function startPolling(projectId: string) {
    stopPolling()
    pollingForProjectId.value = projectId
    polling.value = setInterval(async () => {
      // 如果轮询目标已切换，停止
      if (pollingForProjectId.value !== projectId) {
        stopPolling()
        return
      }
      try {
        const result = await analysisApi.latest(projectId)
        if (pollingForProjectId.value !== projectId) return
        if (result) {
          current.value = result
          if (result.status === 'completed' || result.status === 'failed') {
            stopPolling()
          }
        }
      } catch {
        stopPolling()
      }
    }, 3000)
  }

  function stopPolling() {
    if (polling.value) {
      clearInterval(polling.value)
      polling.value = null
    }
    pollingForProjectId.value = null
  }

  return { current, list, loading, startAnalysis, fetchLatest, stopPolling }
})
