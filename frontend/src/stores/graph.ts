import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Node, Edge, GraphData } from '@/api'
import { lineageApi } from '@/api'

export const useGraphStore = defineStore('graph', () => {
  const projectId = ref<string>('')
  const nodes = ref<Node[]>([])
  const edges = ref<Edge[]>([])
  const loading = ref(false)
  const selectedNode = ref<Node | null>(null)

  // 过滤条件
  const filters = ref({
    nodeTypes: [] as string[],
    modules: [] as string[],
    search: '',
  })

  // 计算属性
  const nodeTypes = computed(() => {
    const types = new Set(nodes.value.map((n) => n.type))
    return Array.from(types)
  })

  const modules = computed(() => {
    const mods = new Set(nodes.value.map((n) => n.module).filter(Boolean))
    return Array.from(mods) as string[]
  })

  const statistics = computed(() => ({
    nodeCount: nodes.value.length,
    edgeCount: edges.value.length,
    nodeTypes: nodeTypes.value.reduce(
      (acc, type) => {
        acc[type] = nodes.value.filter((n) => n.type === type).length
        return acc
      },
      {} as Record<string, number>
    ),
    modules: modules.value.reduce(
      (acc, mod) => {
        acc[mod] = nodes.value.filter((n) => n.module === mod).length
        return acc
      },
      {} as Record<string, number>
    ),
  }))

  // Actions
  async function loadGraph(id: string) {
    projectId.value = id
    loading.value = true
    try {
      const data: GraphData = await lineageApi.getGraph(id, {
        node_types: filters.value.nodeTypes.length > 0 ? filters.value.nodeTypes : undefined,
        modules: filters.value.modules.length > 0 ? filters.value.modules : undefined,
        search: filters.value.search || undefined,
      })
      nodes.value = data.nodes
      edges.value = data.edges
    } finally {
      loading.value = false
    }
  }

  function setFilters(newFilters: Partial<typeof filters.value>) {
    filters.value = { ...filters.value, ...newFilters }
    if (projectId.value) {
      loadGraph(projectId.value)
    }
  }

  function selectNode(node: Node | null) {
    selectedNode.value = node
  }

  function clearGraph() {
    nodes.value = []
    edges.value = []
    selectedNode.value = null
  }

  return {
    projectId,
    nodes,
    edges,
    loading,
    selectedNode,
    filters,
    nodeTypes,
    modules,
    statistics,
    loadGraph,
    setFilters,
    selectNode,
    clearGraph,
  }
})
