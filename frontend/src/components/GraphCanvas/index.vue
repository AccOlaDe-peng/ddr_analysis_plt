<template>
  <div ref="container" class="graph-canvas" />
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import G6 from '@antv/g6'

interface GraphNode {
  id: string
  label?: string
  type?: string
}

interface GraphEdge {
  source: string
  target: string
  label?: string
}

const props = defineProps<{
  nodes: GraphNode[]
  edges: GraphEdge[]
}>()

const container = ref<HTMLDivElement>()
let graph: any = null

function initGraph() {
  if (!container.value) return

  graph = new G6.Graph({
    container: container.value,
    width: container.value.offsetWidth || 800,
    height: container.value.offsetHeight || 600,
    layout: {
      type: 'force',
      preventOverlap: true,
      linkDistance: 120,
    },
    defaultNode: {
      size: 40,
      style: { fill: '#5B8FF9', stroke: '#3D6CE7', lineWidth: 2 },
      labelCfg: { style: { fill: '#fff', fontSize: 12 } },
    },
    defaultEdge: {
      style: { stroke: '#aaa', lineWidth: 1, endArrow: true },
      labelCfg: { style: { fontSize: 10, fill: '#666' } },
    },
    modes: {
      default: ['drag-canvas', 'zoom-canvas', 'drag-node'],
    },
  })

  graph.data({
    nodes: props.nodes.map((n) => ({ ...n, label: n.label || n.id })),
    edges: props.edges,
  })
  graph.render()
}

onMounted(initGraph)

watch(
  () => [props.nodes, props.edges],
  () => {
    if (graph) {
      graph.data({
        nodes: props.nodes.map((n) => ({ ...n, label: n.label || n.id })),
        edges: props.edges,
      })
      graph.render()
    }
  },
  { deep: true },
)

onUnmounted(() => {
  graph?.destroy()
})
</script>

<style scoped>
.graph-canvas {
  width: 100%;
  height: 600px;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
  background: #fafafa;
}
</style>
