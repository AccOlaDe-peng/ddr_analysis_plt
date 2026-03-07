<template>
  <div class="knowledge-graph-page">
    <el-page-header
      @back="$router.push(`/projects/${id}`)"
      style="padding: 16px 24px; background: #fff; border-bottom: 1px solid #e8e8e8"
    >
      <template #content>模块依赖图</template>
      <template #extra>
        <el-button-group>
          <el-button size="small" @click="fitView">适应窗口</el-button>
          <el-button size="small" @click="resetZoom">重置缩放</el-button>
        </el-button-group>
      </template>
    </el-page-header>

    <el-main style="padding: 24px">
      <el-skeleton v-if="store.loading" :rows="8" animated />

      <el-empty
        v-else-if="store.depGraph.nodes.length === 0"
        description="暂无模块依赖数据，请先完成 AI 分析"
      >
        <el-button type="primary" @click="$router.push(`/projects/${id}`)">去分析</el-button>
      </el-empty>

      <template v-else>
        <el-row :gutter="16">
          <!-- 左侧：节点过滤面板 -->
          <el-col :span="5">
            <el-card class="filter-card">
              <template #header>节点过滤</template>
              <el-checkbox-group v-model="selectedTypes" @change="updateGraph">
                <div v-for="t in nodeTypes" :key="t.type" class="type-item">
                  <el-checkbox :label="t.type">
                    <span class="dot" :style="{ background: t.color }" />
                    {{ t.label }} ({{ countByType(t.type) }})
                  </el-checkbox>
                </div>
              </el-checkbox-group>

              <el-divider />

              <p class="stat-label">关系类型</p>
              <div v-for="rel in relationTypes" :key="rel" class="rel-tag">
                <el-tag size="small" type="info">{{ rel }}</el-tag>
              </div>
            </el-card>
          </el-col>

          <!-- 右侧：图形区域 -->
          <el-col :span="19">
            <el-card body-style="padding: 0">
              <div ref="graphContainer" class="graph-container" />
            </el-card>

            <!-- 选中节点详情 -->
            <el-card v-if="selectedNode" style="margin-top: 12px">
              <template #header>节点详情</template>
              <el-descriptions :column="2">
                <el-descriptions-item label="名称">{{ selectedNode.id }}</el-descriptions-item>
                <el-descriptions-item label="类型">
                  <el-tag size="small">{{ selectedNode._type }}</el-tag>
                </el-descriptions-item>
                <el-descriptions-item label="传入关系">
                  {{ incomingEdges(selectedNode.id).length }} 个
                </el-descriptions-item>
                <el-descriptions-item label="传出关系">
                  {{ outgoingEdges(selectedNode.id).length }} 个
                </el-descriptions-item>
              </el-descriptions>
            </el-card>
          </el-col>
        </el-row>
      </template>
    </el-main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { useGraphStore } from '@/store/graph'

const route = useRoute()
const id = route.params.id as string
const store = useGraphStore()

const graphContainer = ref<HTMLDivElement>()
const selectedNode = ref<any>(null)
let g6Graph: any = null

const NODE_COLORS: Record<string, string> = {
  Controller: '#5B8FF9',
  Service: '#5AD8A6',
  Repository: '#F6BD16',
  Entity: '#E8684A',
  Module: '#6DC8EC',
  Class: '#AAA',
}

const nodeTypes = [
  { type: 'Controller', label: 'Controller', color: NODE_COLORS.Controller },
  { type: 'Service', label: 'Service', color: NODE_COLORS.Service },
  { type: 'Repository', label: 'Repository', color: NODE_COLORS.Repository },
  { type: 'Entity', label: 'Entity', color: NODE_COLORS.Entity },
  { type: 'Module', label: 'Module', color: NODE_COLORS.Module },
  { type: 'Class', label: 'Class', color: NODE_COLORS.Class },
]

const selectedTypes = ref(nodeTypes.map((t) => t.type))

const relationTypes = computed(() =>
  [...new Set(store.depGraph.edges.map((e) => e.relation))]
)

const countByType = (type: string) =>
  store.depGraph.nodes.filter((n) => n.type === type).length

const incomingEdges = (nodeId: string) =>
  store.depGraph.edges.filter((e) => e.target === nodeId)

const outgoingEdges = (nodeId: string) =>
  store.depGraph.edges.filter((e) => e.source === nodeId)

async function initG6() {
  await nextTick()
  if (!graphContainer.value) return

  const G6 = (await import('@antv/g6')).default

  if (g6Graph) {
    g6Graph.destroy()
    g6Graph = null
  }

  const width = graphContainer.value.offsetWidth || 800
  g6Graph = new G6.Graph({
    container: graphContainer.value,
    width,
    height: 560,
    layout: {
      type: 'force',
      preventOverlap: true,
      linkDistance: 150,
      nodeStrength: -300,
      edgeStrength: 0.3,
    },
    defaultNode: {
      size: 48,
      style: { lineWidth: 2, stroke: '#fff' },
      labelCfg: {
        position: 'bottom',
        style: { fill: '#333', fontSize: 11 },
      },
    },
    defaultEdge: {
      style: {
        stroke: '#ccc',
        lineWidth: 1.5,
        endArrow: { path: G6.Arrow.triangle(6, 8, 4), fill: '#ccc' },
      },
      labelCfg: { style: { fontSize: 10, fill: '#999' } },
    },
    modes: {
      default: ['drag-canvas', 'zoom-canvas', 'drag-node'],
    },
  })

  g6Graph.data(buildG6Data())
  g6Graph.render()
  g6Graph.fitView(24)

  g6Graph.on('node:click', (e: any) => {
    selectedNode.value = e.item.getModel()
  })
  g6Graph.on('canvas:click', () => {
    selectedNode.value = null
  })
}

function buildG6Data() {
  const filtered = store.depGraph.nodes.filter((n) =>
    selectedTypes.value.includes(n.type)
  )
  const nodeIds = new Set(filtered.map((n) => n.id))
  const edges = store.depGraph.edges.filter(
    (e) => nodeIds.has(e.source) && nodeIds.has(e.target)
  )

  return {
    nodes: filtered.map((n) => ({
      id: n.id,
      label: n.label.length > 16 ? n.label.slice(0, 14) + '…' : n.label,
      _type: n.type,
      style: { fill: NODE_COLORS[n.type] || NODE_COLORS.Class },
    })),
    edges: edges.map((e) => ({
      source: e.source,
      target: e.target,
      label: e.relation,
    })),
  }
}

function updateGraph() {
  if (!g6Graph) return
  g6Graph.changeData(buildG6Data())
  g6Graph.layout()
}

function fitView() {
  g6Graph?.fitView(24)
}

function resetZoom() {
  g6Graph?.zoomTo(1)
  g6Graph?.fitCenter()
}

onMounted(async () => {
  await store.fetchDependencies(id)
  initG6()
})

onUnmounted(() => g6Graph?.destroy())
</script>

<style scoped>
.knowledge-graph-page {
  min-height: 100vh;
  background: #f5f7fa;
}
.graph-container {
  width: 100%;
  height: 560px;
}
.filter-card {
  position: sticky;
  top: 24px;
}
.type-item {
  margin-bottom: 8px;
  display: flex;
  align-items: center;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
  margin-right: 4px;
}
.stat-label {
  font-size: 12px;
  color: #999;
  margin-bottom: 8px;
}
.rel-tag {
  margin-bottom: 6px;
}
</style>
