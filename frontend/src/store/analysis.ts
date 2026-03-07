import { defineStore } from 'pinia'
import { ref } from 'vue'
import { analysisApi, type Analysis } from '@/api/analysis'

export const useAnalysisStore = defineStore('analysis', () => {
  const current = ref<Analysis | null>(null)
  const list = ref<Analysis[]>([])
  const loading = ref(false)
  const polling = ref<ReturnType<typeof setInterval> | null>(null)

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
    const result = await analysisApi.latest(projectId)
    if (result) {
      current.value = result
      if (result.status === 'running' || result.status === 'pending') {
        startPolling(projectId)
      }
    }
    return result
  }

  function startPolling(projectId: string) {
    stopPolling()
    polling.value = setInterval(async () => {
      try {
        const result = await analysisApi.latest(projectId)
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
  }

  return { current, list, loading, startAnalysis, fetchLatest, stopPolling }
})
