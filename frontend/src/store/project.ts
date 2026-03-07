import { defineStore } from 'pinia'
import { ref } from 'vue'
import { projectApi, type Project, type CreateProjectPayload } from '@/api/project'

export const useProjectStore = defineStore('project', () => {
  const projects = ref<Project[]>([])
  const current = ref<Project | null>(null)
  const loading = ref(false)

  async function fetchList() {
    loading.value = true
    try {
      projects.value = await projectApi.list()
    } finally {
      loading.value = false
    }
  }

  async function fetchOne(id: string) {
    loading.value = true
    try {
      current.value = await projectApi.get(id)
    } finally {
      loading.value = false
    }
  }

  async function create(data: CreateProjectPayload) {
    const project = await projectApi.create(data)
    projects.value.unshift(project)
    return project
  }

  async function remove(id: string) {
    await projectApi.remove(id)
    projects.value = projects.value.filter((p) => p.id !== id)
  }

  return { projects, current, loading, fetchList, fetchOne, create, remove }
})
