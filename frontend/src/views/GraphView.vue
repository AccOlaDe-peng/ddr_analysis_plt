<template>
  <div class="graph-view">
    <!-- 顶部工具栏 -->
    <div class="toolbar">
      <div class="left">
        <a-select
          v-model:value="selectedProjectId"
          placeholder="选择项目"
          style="width: 200px"
          @change="onProjectChange"
        >
          <a-select-option v-for="p in projects" :key="p.id" :value="p.id">
            {{ p.name }}
          </a-select-option>
        </a-select>

        <a-divider type="vertical" />

        <a-input-search
          v-model:value="searchText"
          placeholder="搜索节点..."
          style="width: 200px"
          @search="onSearch"
        />

        <a-divider type="vertical" />

        <a-select
          v-model:value="selectedTypes"
          mode="multiple"
          placeholder="节点类型"
          style="width: 200px"
          @change="onFilterChange"
        >
          <a-select-option v-for="t in nodeTypes" :key="t" :value="t">
            {{ t }}
          </a-select-option>
        </a-select>

        <a-select
          v-model:value="selectedModules"
          mode="multiple"
          placeholder="模块"
          style="width: 200px"
          @change="onFilterChange"
        >
          <a-select-option v-for="m in modules" :key="m" :value="m">
            {{ m }}
          </a-select-option>
        </a-select>
      </div>

      <div class="right">
        <a-button-group>
          <a-tooltip title="力导向布局">
            <a-button :type="layout === 'force' ? 'primary' : 'default'" @click="setLayout('force')">
              <ApartmentOutlined />
            </a-button>
          </a-tooltip>
          <a-tooltip title="树形布局">
            <a-button :type="layout === 'dagre' ? 'primary' : 'default'" @click="setLayout('dagre')">
              <PartitionOutlined />
            </a-button>
          </a-tooltip>
          <a-tooltip title="辐射布局">
            <a-button :type="layout === 'radial' ? 'primary' : 'default'" @click="setLayout('radial')">
              <RadiusSettingOutlined />
            </a-button>
          </a-tooltip>
        </a-button-group>

        <a-button @click="fitView">
          <CompressOutlined /> 适应视图
        </a-button>

        <a-button @click="exportImage">
          <DownloadOutlined /> 导出图片
        </a-button>
      </div>
    </div>

    <div class="main-content">
      <!-- 图谱画布 -->
      <div class="graph-container" ref="graphContainer">
        <a-spin :spinning="loading" tip="加载中...">
          <div id="graph-canvas" ref="graphCanvas"></div>
        </a-spin>
      </div>

      <!-- 节点详情面板 -->
      <div class="detail-panel" v-if="selectedNode">
        <a-card :title="selectedNode.name" size="small">
          <template #extra>
            <a-button type="link" size="small" @click="closeDetail">
              <CloseOutlined />
            </a-button>
          </template>

          <a-descriptions :column="1" size="small">
            <a-descriptions-item label="类型">
              <a-tag :color="getTypeColor(selectedNode.type)">{{ selectedNode.type }}</a-tag>
            </a-descriptions-item>
            <a-descriptions-item label="全名">{{ selectedNode.fullName }}</a-descriptions-item>
            <a-descriptions-item label="模块">{{ selectedNode.module }}</a-descriptions-item>
            <a-descriptions-item label="文件">{{ selectedNode.filePath }}</a-descriptions-item>
          </a-descriptions>

          <a-divider />

          <a-tabs size="small">
            <a-tab-pane key="upstream" tab="上游血缘">
              <a-list :data-source="nodeDetail?.upstreamNodes || []" size="small">
                <template #renderItem="{ item }">
                  <a-list-item>
                    <a-tag :color="getTypeColor(item.type)">{{ item.type }}</a-tag>
                    {{ item.name }}
                    <a-tag size="small">{{ item.relation }}</a-tag>
                  </a-list-item>
                </template>
              </a-list>
            </a-tab-pane>
            <a-tab-pane key="downstream" tab="下游血缘">
              <a-list :data-source="nodeDetail?.downstreamNodes || []" size="small">
                <template #renderItem="{ item }">
                  <a-list-item>
                    <a-tag :color="getTypeColor(item.type)">{{ item.type }}</a-tag>
                    {{ item.name }}
                    <a-tag size="small">{{ item.relation }}</a-tag>
                  </a-list-item>
                </template>
              </a-list>
            </a-tab-pane>
          </a-tabs>
        </a-card>
      </div>
    </div>

    <!-- 小地图 -->
    <div class="minimap" v-show="graphInstance">
      <div id="minimap-canvas"></div>
    </div>

    <!-- 统计信息 -->
    <div class="stats-panel" v-if="nodes.length > 0">
      <a-statistic title="节点数" :value="nodes.length" />
      <a-statistic title="边数" :value="edges.length" />
      <a-statistic title="模块数" :value="modules.length" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, computed } from 'vue'
import { useRoute } from 'vue-router'
import { message } from 'ant-design-vue'
import G6, { Graph } from '@antv/g6'
import {
  ApartmentOutlined,
  PartitionOutlined,
  RadiusSettingOutlined,
  CompressOutlined,
  DownloadOutlined,
  CloseOutlined,
} from '@ant-design/icons-vue'
import { useGraphStore } from '@/stores/graph'
import { projectApi, lineageApi, type Project, type NodeDetail } from '@/api'

const route = useRoute()
const graphStore = useGraphStore()

const graphContainer = ref<HTMLElement>()
const graphCanvas = ref<HTMLElement>()
const graphInstance = ref<Graph | null>(null)

const projects = ref<Project[]>([])
const selectedProjectId = ref<string>('')
const searchText = ref('')
const selectedTypes = ref<string[]>([])
const selectedModules = ref<string[]>([])
const layout = ref('force')

const loading = computed(() => graphStore.loading)
const nodes = computed(() => graphStore.nodes)
const edges = computed(() => graphStore.edges)
const nodeTypes = computed(() => graphStore.nodeTypes)
const modules = computed(() => graphStore.modules)
const selectedNode = computed(() => graphStore.selectedNode)
const nodeDetail = ref<NodeDetail | null>(null)

const getTypeColor = (type: string) => {
  const colors: Record<string, string> = {
    ENTITY: 'blue',
    TABLE: 'green',
    MODULE: 'purple',
    FIELD: 'cyan',
    DTO: 'orange',
    FLOW: 'magenta',
    API: 'gold',
  }
  return colors[type] || 'default'
}

const loadProjects = async () => {
  projects.value = await projectApi.list()
  if (route.params.projectId) {
    selectedProjectId.value = route.params.projectId as string
    loadGraph()
  }
}

const onProjectChange = () => {
  loadGraph()
}

const loadGraph = async () => {
  if (!selectedProjectId.value) return
  await graphStore.loadGraph(selectedProjectId.value)
  renderGraph()
}

const onSearch = () => {
  graphStore.setFilters({ search: searchText.value })
}

const onFilterChange = () => {
  graphStore.setFilters({
    nodeTypes: selectedTypes.value,
    modules: selectedModules.value,
  })
}

const renderGraph = () => {
  if (!graphCanvas.value) return

  // 销毁旧实例
  if (graphInstance.value) {
    graphInstance.value.destroy()
  }

  const data = {
    nodes: nodes.value.map((n) => ({
      id: n.id,
      data: {
        label: n.name,
        type: n.type,
        module: n.module,
      },
    })),
    edges: edges.value.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      data: {
        relationType: e.relationType,
      },
    })),
  }

  graphInstance.value = new G6({
    container: graphCanvas.value,
    data,
    autoFit: 'view',
    padding: 50,
    behaviors: ['drag-canvas', 'zoom-canvas', 'drag-element', 'click-select'],
    layout: {
      type: layout.value,
      animation: true,
    },
    node: {
      style: {
        size: (d: any) => {
          const type = d.data?.type
          return type === 'MODULE' ? 50 : type === 'ENTITY' ? 40 : 30
        },
        fill: (d: any) => {
          const type = d.data?.type
          const colorMap: Record<string, string> = {
            MODULE: '#722ed1',
            ENTITY: '#1890ff',
            TABLE: '#52c41a',
            FIELD: '#13c2c2',
            DTO: '#fa8c16',
            FLOW: '#eb2f96',
            API: '#faad14',
          }
          return colorMap[type] || '#1890ff'
        },
        labelText: (d: any) => d.data?.label,
        labelFontSize: 10,
        labelFill: '#333',
        labelPlacement: 'bottom',
      },
      state: {
        selected: {
          stroke: '#1890ff',
          lineWidth: 3,
          shadowColor: '#1890ff',
          shadowBlur: 10,
        },
        hover: {
          stroke: '#69c0ff',
          lineWidth: 2,
        },
      },
    },
    edge: {
      style: {
        stroke: '#b0b0b0',
        endArrow: true,
        endArrowSize: 5,
        labelText: (d: any) => d.data?.relationType,
        labelFontSize: 8,
        labelFill: '#999',
      },
    },
  })

  graphInstance.value.render()

  // 节点点击事件
  graphInstance.value.on('node:click', async (evt: any) => {
    const nodeId = evt.target.id
    const node = nodes.value.find((n) => n.id === nodeId)
    if (node) {
      graphStore.selectNode(node)
      // 加载详情
      nodeDetail.value = await lineageApi.getNode(nodeId)
    }
  })
}

const setLayout = (type: string) => {
  layout.value = type
  if (graphInstance.value) {
    graphInstance.value.setLayout({ type })
    graphInstance.value.layout()
  }
}

const fitView = () => {
  graphInstance.value?.fitView()
}

const exportImage = () => {
  // 导出为图片
  const dataUrl = graphCanvas.value?.querySelector('canvas')?.toDataURL('image/png')
  if (dataUrl) {
    const link = document.createElement('a')
    link.download = 'lineage-graph.png'
    link.href = dataUrl
    link.click()
    message.success('导出成功')
  }
}

const closeDetail = () => {
  graphStore.selectNode(null)
  nodeDetail.value = null
}

watch([nodes, edges], () => {
  if (graphInstance.value) {
    renderGraph()
  }
})

onMounted(() => {
  loadProjects()
})

onUnmounted(() => {
  graphInstance.value?.destroy()
})
</script>

<style scoped>
.graph-view {
  height: calc(100vh - 160px);
  display: flex;
  flex-direction: column;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: #fafafa;
  border-radius: 4px;
  margin-bottom: 16px;
}

.toolbar .left,
.toolbar .right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.main-content {
  flex: 1;
  display: flex;
  gap: 16px;
  min-height: 0;
}

.graph-container {
  flex: 1;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  overflow: hidden;
  position: relative;
}

#graph-canvas {
  width: 100%;
  height: 100%;
  min-height: 500px;
}

.detail-panel {
  width: 320px;
  flex-shrink: 0;
}

.minimap {
  position: absolute;
  right: 16px;
  bottom: 16px;
  background: white;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  padding: 8px;
}

.stats-panel {
  position: absolute;
  left: 16px;
  bottom: 16px;
  display: flex;
  gap: 24px;
  background: white;
  padding: 12px 16px;
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}
</style>
