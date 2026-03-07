<template>
  <div class="api-graph-page">
    <el-page-header
      @back="$router.push(`/projects/${id}`)"
      style="padding: 16px 24px; background: #fff; border-bottom: 1px solid #e8e8e8"
    >
      <template #content>API 关系图谱</template>
      <template #extra>
        <el-radio-group v-model="viewMode" size="small">
          <el-radio-button label="graph">图形视图</el-radio-button>
          <el-radio-button label="list">列表视图</el-radio-button>
        </el-radio-group>
      </template>
    </el-page-header>

    <el-main style="padding: 24px">
      <el-skeleton v-if="store.loading" :rows="8" animated />

      <el-empty
        v-else-if="store.fullGraph.nodes.length === 0"
        description="暂无图谱数据，请先完成 AI 分析"
      >
        <el-button type="primary" @click="$router.push(`/projects/${id}`)">
          去分析
        </el-button>
      </el-empty>

      <template v-else>
        <!-- 图例 -->
        <el-card style="margin-bottom: 12px" body-style="padding: 12px 16px">
          <div class="legend">
            <span v-for="item in legend" :key="item.type" class="legend-item">
              <span class="dot" :style="{ background: item.color }" />
              {{ item.label }}
            </span>
          </div>
        </el-card>

        <!-- 统计 -->
        <el-row :gutter="12" style="margin-bottom: 16px">
          <el-col :span="6" v-for="stat in stats" :key="stat.label">
            <el-statistic :title="stat.label" :value="stat.value" />
          </el-col>
        </el-row>

        <!-- 图形视图 -->
        <el-card v-if="viewMode === 'graph'">
          <div ref="graphContainer" class="graph-container" />
        </el-card>

        <!-- 列表视图 -->
        <el-card v-else>
          <el-table :data="store.fullGraph.nodes" stripe>
            <el-table-column prop="id" label="名称" />
            <el-table-column prop="type" label="类型">
              <template #default="{ row }">
                <el-tag :color="typeColor(row.type)" effect="dark" size="small">{{ row.type }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="filePath" label="文件路径" show-overflow-tooltip />
          </el-table>

          <el-divider>关系列表</el-divider>

          <el-table :data="store.fullGraph.edges" stripe>
            <el-table-column prop="source" label="源节点" />
            <el-table-column prop="relation" label="关系">
              <template #default="{ row }">
                <el-tag type="info" size="small">{{ row.relation }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="target" label="目标节点" />
          </el-table>
        </el-card>
      </template>
    </el-main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { useGraphStore } from '@/store/graph'

const route = useRoute()
const id = route.params.id as string
const store = useGraphStore()
const graphContainer = ref<HTMLDivElement>()
const viewMode = ref<'graph' | 'list'>('graph')

let g6Graph: any = null

const NODE_COLORS: Record<string, string> = {
  Controller: '#5B8FF9',
  Service: '#5AD8A6',
  Repository: '#F6BD16',
  Entity: '#E8684A',
  Module: '#6DC8EC',
  API: '#9270CA',
  Class: '#AAA',
}

const legend = [
  { type: 'Controller', label: 'Controller', color: NODE_COLORS.Controller },
  { type: 'Service', label: 'Service', color: NODE_COLORS.Service },
  { type: 'Repository', label: 'Repository', color: NODE_COLORS.Repository },
  { type: 'Entity', label: 'Entity / Table', color: NODE_COLORS.Entity },
  { type: 'API', label: 'API 路由', color: NODE_COLORS.API },
]

const typeColor = (type: string) => NODE_COLORS[type] || NODE_COLORS.Class

const stats = computed(() => {
  const nodes = store.fullGraph.nodes
  const countByType = (t: string) => nodes.filter((n) => n.type === t).length
  return [
    { label: '总节点', value: nodes.length },
    { label: '关系', value: store.fullGraph.edges.length },
    { label: 'API 路由', value: countByType('API') },
    { label: '控制器', value: countByType('Controller') },
  ]
})

async function initG6() {
  await nextTick()
  if (!graphContainer.value) return

  // 动态导入 G6 避免 SSR 问题
  const G6 = (await import('@antv/g6')).default

  if (g6Graph) {
    g6Graph.destroy()
    g6Graph = null
  }

  const width = graphContainer.value.offsetWidth || 900
  const height = 600

  g6Graph = new G6.Graph({
    container: graphContainer.value,
    width,
    height,
    layout: {
      type: 'dagre',
      rankdir: 'LR',
      nodesep: 40,
      ranksep: 80,
    },
    defaultNode: {
      size: 44,
      style: { lineWidth: 2, stroke: '#fff' },
      labelCfg: {
        position: 'bottom',
        style: { fill: '#333', fontSize: 11, background: { fill: '#fff', padding: [2, 4] } },
      },
    },
    defaultEdge: {
      type: 'cubic-horizontal',
      style: { stroke: '#bbb', lineWidth: 1.5, endArrow: { path: G6.Arrow.triangle(6, 8, 4), fill: '#bbb' } },
      labelCfg: { style: { fontSize: 10, fill: '#888' } },
    },
    modes: {
      default: ['drag-canvas', 'zoom-canvas', 'drag-node'],
    },
    nodeStateStyles: {
      hover: { opacity: 0.8, lineWidth: 3 },
    },
  })

  const data = buildG6Data()
  g6Graph.data(data)
  g6Graph.render()
  g6Graph.fitView(20)

  // hover 提示
  g6Graph.on('node:mouseenter', (e: any) => {
    g6Graph.setItemState(e.item, 'hover', true)
  })
  g6Graph.on('node:mouseleave', (e: any) => {
    g6Graph.setItemState(e.item, 'hover', false)
  })
}

function buildG6Data() {
  const nodes = store.fullGraph.nodes.map((n) => ({
    id: n.id,
    label: n.label.length > 20 ? n.label.slice(0, 18) + '…' : n.label,
    style: { fill: typeColor(n.type) },
    _type: n.type,
  }))

  const nodeIds = new Set(nodes.map((n) => n.id))
  const edges = store.fullGraph.edges
    .filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target))
    .map((e) => ({
      source: e.source,
      target: e.target,
      label: e.relation,
    }))

  return { nodes, edges }
}

onMounted(async () => {
  await store.fetchFull(id)
  if (viewMode.value === 'graph') initG6()
})

watch(viewMode, (val) => {
  if (val === 'graph') initG6()
})

onUnmounted(() => g6Graph?.destroy())
</script>

<style scoped>
.api-graph-page {
  min-height: 100vh;
  background: #f5f7fa;
}
.graph-container {
  width: 100%;
  height: 600px;
}
.legend {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
  align-items: center;
}
.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #555;
}
.dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  display: inline-block;
}
</style>
