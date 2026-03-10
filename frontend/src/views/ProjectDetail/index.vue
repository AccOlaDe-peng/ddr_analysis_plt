<template>
  <div class="project-detail-page">
    <el-page-header @back="$router.push('/projects')" style="padding: 16px 24px; background: #fff; border-bottom: 1px solid #e8e8e8;">
      <template #content>
        <span>{{ store.current?.name || '项目详情' }}</span>
        <el-tag :type="statusTagType(store.current?.status)" size="small" style="margin-left: 8px">
          {{ statusLabel(store.current?.status) }}
        </el-tag>
      </template>
    </el-page-header>

    <el-main style="padding: 24px">
      <el-skeleton v-if="store.loading" :rows="6" animated />

      <template v-else-if="store.current">
        <!-- 项目信息 -->
        <el-card style="margin-bottom: 16px">
          <el-descriptions :column="2" border>
            <el-descriptions-item label="仓库地址">{{ store.current.repoUrl }}</el-descriptions-item>
            <el-descriptions-item label="分支">{{ store.current.branch }}</el-descriptions-item>
            <el-descriptions-item label="状态">{{ statusLabel(store.current.status) }}</el-descriptions-item>
            <el-descriptions-item label="创建时间">{{ formatTime(store.current.createdAt) }}</el-descriptions-item>
          </el-descriptions>
        </el-card>

        <!-- 分析操作 -->
        <el-card>
          <template #header>
            <span>AI 分析</span>
          </template>

          <div v-if="!analysis.current" class="analysis-empty">
            <p>尚未进行 AI 分析，点击下方按钮开始分析</p>
            <el-button
              type="primary"
              :loading="analysis.loading"
              @click="startAnalysis"
              style="margin-top: 12px"
            >
              开始 AI 分析
            </el-button>
          </div>

          <div v-else>
            <!-- 步骤条 -->
            <el-steps :active="stepActive" align-center style="margin-bottom: 20px">
              <el-step title="克隆仓库" />
              <el-step title="读取代码" />
              <el-step title="AI 生成" />
              <el-step title="完成" />
            </el-steps>

            <!-- 进行中 -->
            <div v-if="analysis.current.status === 'running' || analysis.current.status === 'pending'" class="running">
              <el-progress :percentage="progressPercent" status="striped" striped-flow />
              <p style="margin-top: 8px; color: #666">AI 正在分析代码，请稍候（约需 1-3 分钟）...</p>
            </div>

            <!-- 失败 -->
            <div v-else-if="analysis.current.status === 'failed'" class="failed">
              <el-alert type="error" :title="analysis.current.errorMessage || '分析失败'" show-icon />
              <el-button type="primary" @click="startAnalysis" style="margin-top: 12px">
                重新分析
              </el-button>
            </div>

            <!-- 完成 -->
            <div v-else-if="analysis.current.status === 'completed'" class="completed">
              <el-alert type="success" title="分析完成！点击下方查看分析结果" show-icon style="margin-bottom: 20px" />
              <div class="action-buttons">
                <el-card
                  shadow="hover"
                  class="doc-card"
                  @click="$router.push(`/projects/${id}/architecture`)"
                >
                  <div class="doc-icon">🏗️</div>
                  <div class="doc-title">代码框架图</div>
                  <div class="doc-desc">系统架构、模块划分、技术栈分析</div>
                </el-card>
                <el-card
                  shadow="hover"
                  class="doc-card"
                  @click="$router.push(`/projects/${id}/business-flow`)"
                >
                  <div class="doc-icon">🔄</div>
                  <div class="doc-title">业务流程图</div>
                  <div class="doc-desc">核心业务流程、时序图、数据流向</div>
                </el-card>
                <el-card
                  shadow="hover"
                  class="doc-card"
                  @click="$router.push(`/projects/${id}/knowledge-graph`)"
                >
                  <div class="doc-icon">🕸️</div>
                  <div class="doc-title">代码知识图谱</div>
                  <div class="doc-desc">类关系图、依赖图谱、API 接口、数据模型</div>
                </el-card>
              </div>
              <el-button size="small" text @click="startAnalysis" style="margin-top: 16px">重新分析</el-button>
            </div>
          </div>
        </el-card>
      </template>
    </el-main>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useProjectStore } from '@/store/project'
import { useAnalysisStore } from '@/store/analysis'

const route = useRoute()
const id = route.params.id as string
const store = useProjectStore()
const analysis = useAnalysisStore()

// 项目状态轮询（处于中间态时持续刷新）
const projectPolling = ref<ReturnType<typeof setInterval> | null>(null)

function startProjectPolling() {
  if (projectPolling.value) return
  projectPolling.value = setInterval(async () => {
    await store.fetchOne(id)
    const s = store.current?.status
    if (s === 'completed' || s === 'failed' || s === 'pending') {
      stopProjectPolling()
    }
  }, 3000)
}

function stopProjectPolling() {
  if (projectPolling.value) {
    clearInterval(projectPolling.value)
    projectPolling.value = null
  }
}

const statusLabel = (s?: string) =>
  ({ pending: '待分析', cloning: '克隆中', analyzing: '分析中', completed: '已完成', failed: '失败' }[s || ''] || s || '')

const statusTagType = (s?: string) =>
  ({ pending: 'info', cloning: 'warning', analyzing: 'warning', completed: 'success', failed: 'danger' }[s || ''] || 'info') as any

const formatTime = (t: string) => new Date(t).toLocaleString('zh-CN')

const stepActive = computed(() => {
  const s = analysis.current?.status
  if (!s || s === 'pending') return 0
  if (s === 'running') return 2
  if (s === 'completed') return 4
  return 0
})

const progressPercent = computed(() => {
  const s = analysis.current?.status
  if (s === 'pending') return 10
  if (s === 'running') return 60
  if (s === 'completed') return 100
  return 0
})

const startAnalysis = async () => {
  await analysis.startAnalysis(id)
}

onMounted(async () => {
  await Promise.all([store.fetchOne(id), analysis.fetchLatest(id)])
  // 若项目处于中间态，启动轮询直到状态稳定
  const s = store.current?.status
  if (s === 'cloning' || s === 'analyzing') {
    startProjectPolling()
  }
})

onUnmounted(() => {
  analysis.stopPolling()
  stopProjectPolling()
})
</script>

<style scoped>
.project-detail-page {
  min-height: 100vh;
  background: #f5f7fa;
}
.analysis-empty {
  text-align: center;
  padding: 24px;
  color: #666;
}
.running {
  text-align: center;
  padding: 16px;
}
.action-buttons {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}
.doc-card {
  cursor: pointer;
  text-align: center;
  padding: 8px;
  transition: transform 0.15s;
}
.doc-card:hover {
  transform: translateY(-2px);
}
.doc-icon {
  font-size: 36px;
  margin-bottom: 8px;
}
.doc-title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 6px;
}
.doc-desc {
  font-size: 13px;
  color: #909399;
  line-height: 1.5;
}
</style>
