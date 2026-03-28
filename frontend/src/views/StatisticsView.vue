<template>
  <div class="statistics-view">
    <div class="header">
      <a-select
        v-model:value="selectedProjectId"
        placeholder="选择项目"
        style="width: 200px"
        @change="loadStatistics"
      >
        <a-select-option v-for="p in projects" :key="p.id" :value="p.id">
          {{ p.name }}
        </a-select-option>
      </a-select>
    </div>

    <a-spin :spinning="loading">
      <div class="stats-grid" v-if="statistics">
        <!-- 概览卡片 -->
        <a-row :gutter="16">
          <a-col :span="6">
            <a-card>
              <a-statistic title="节点总数" :value="statistics.nodeCount" />
            </a-card>
          </a-col>
          <a-col :span="6">
            <a-card>
              <a-statistic title="关系总数" :value="statistics.edgeCount" />
            </a-card>
          </a-col>
          <a-col :span="6">
            <a-card>
              <a-statistic title="模块数量" :value="Object.keys(statistics.modules || {}).length" />
            </a-card>
          </a-col>
          <a-col :span="6">
            <a-card>
              <a-statistic title="节点类型" :value="Object.keys(statistics.nodeTypes || {}).length" />
            </a-card>
          </a-col>
        </a-row>

        <a-row :gutter="16" style="margin-top: 16px">
          <!-- 节点类型分布 -->
          <a-col :span="12">
            <a-card title="节点类型分布">
              <div ref="typeChartRef" style="height: 300px"></div>
            </a-card>
          </a-col>

          <!-- 模块分布 -->
          <a-col :span="12">
            <a-card title="模块分布">
              <div ref="moduleChartRef" style="height: 300px"></div>
            </a-card>
          </a-col>
        </a-row>

        <a-row :gutter="16" style="margin-top: 16px">
          <!-- 高入度节点（被依赖最多） -->
          <a-col :span="12">
            <a-card title="被依赖最多（高入度）">
              <a-table
                :dataSource="statistics.topDepended"
                :columns="dependedColumns"
                :pagination="false"
                size="small"
                rowKey="id"
              >
                <template #bodyCell="{ column, record }">
                  <template v-if="column.key === 'id'">
                    <a-typography-text copyable>{{ record.id.slice(0, 8) }}...</a-typography-text>
                  </template>
                </template>
              </a-table>
            </a-card>
          </a-col>

          <!-- 高出度节点（依赖最多） -->
          <a-col :span="12">
            <a-card title="依赖最多（高出度）">
              <a-table
                :dataSource="statistics.topDepending"
                :columns="dependingColumns"
                :pagination="false"
                size="small"
                rowKey="id"
              >
                <template #bodyCell="{ column, record }">
                  <template v-if="column.key === 'id'">
                    <a-typography-text copyable>{{ record.id.slice(0, 8) }}...</a-typography-text>
                  </template>
                </template>
              </a-table>
            </a-card>
          </a-col>
        </a-row>
      </div>

      <a-empty v-else description="请选择项目查看统计数据" />
    </a-spin>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import * as echarts from 'echarts'
import { projectApi, lineageApi, type Project } from '@/api'

const route = useRoute()

const projects = ref<Project[]>([])
const selectedProjectId = ref<string>('')
const loading = ref(false)
const statistics = ref<any>(null)

const typeChartRef = ref<HTMLElement>()
const moduleChartRef = ref<HTMLElement>()
let typeChart: echarts.ECharts | null = null
let moduleChart: echarts.ECharts | null = null

const dependedColumns = [
  { title: '排名', key: 'rank', customRender: ({ index }: any) => index + 1 },
  { title: '节点ID', key: 'id', dataIndex: 'id' },
  { title: '入度', key: 'count', dataIndex: 'count', sorter: (a: any, b: any) => a.count - b.count },
]

const dependingColumns = [
  { title: '排名', key: 'rank', customRender: ({ index }: any) => index + 1 },
  { title: '节点ID', key: 'id', dataIndex: 'id' },
  { title: '出度', key: 'count', dataIndex: 'count', sorter: (a: any, b: any) => a.count - b.count },
]

const loadProjects = async () => {
  projects.value = await projectApi.list()
  if (route.params.projectId) {
    selectedProjectId.value = route.params.projectId as string
    loadStatistics()
  }
}

const loadStatistics = async () => {
  if (!selectedProjectId.value) return
  loading.value = true
  try {
    statistics.value = await lineageApi.getStatistics(selectedProjectId.value)
    await nextTick()
    renderCharts()
  } finally {
    loading.value = false
  }
}

const renderCharts = () => {
  // 节点类型分布饼图
  if (typeChartRef.value && statistics.value?.nodeTypes) {
    if (!typeChart) {
      typeChart = echarts.init(typeChartRef.value)
    }
    typeChart.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: { orient: 'vertical', left: 'left' },
      series: [
        {
          type: 'pie',
          radius: '50%',
          data: Object.entries(statistics.value.nodeTypes).map(([name, value]) => ({
            name,
            value,
          })),
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)',
            },
          },
        },
      ],
    })
  }

  // 模块分布柱状图
  if (moduleChartRef.value && statistics.value?.modules) {
    if (!moduleChart) {
      moduleChart = echarts.init(moduleChartRef.value)
    }
    const moduleData = Object.entries(statistics.value.modules)
      .sort((a, b) => (b[1] as number) - (a[1] as number))
      .slice(0, 15)

    moduleChart.setOption({
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: { type: 'value' },
      yAxis: {
        type: 'category',
        data: moduleData.map(([name]) => name),
      },
      series: [
        {
          type: 'bar',
          data: moduleData.map(([, value]) => value),
          itemStyle: { color: '#1890ff' },
        },
      ],
    })
  }
}

watch(
  () => statistics.value,
  () => {
    nextTick(renderCharts)
  }
)

onMounted(() => {
  loadProjects()
})
</script>

<style scoped>
.statistics-view {
  padding: 0;
}

.header {
  margin-bottom: 24px;
}

.stats-grid {
  display: flex;
  flex-direction: column;
  gap: 0;
}
</style>
