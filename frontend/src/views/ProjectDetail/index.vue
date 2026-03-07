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
        <el-card style="margin-bottom: 16px">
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
            <el-steps :active="stepActive" align-center style="margin-bottom: 16px">
              <el-step title="克隆仓库" />
              <el-step title="AST 解析" />
              <el-step title="构建图谱" />
              <el-step title="AI 生成" />
              <el-step title="完成" />
            </el-steps>

            <div v-if="analysis.current.status === 'running' || analysis.current.status === 'pending'" class="running">
              <el-progress :percentage="progressPercent" status="striped" striped-flow />
              <p style="margin-top: 8px; color: #666">正在分析中，请稍候...</p>
            </div>

            <div v-else-if="analysis.current.status === 'failed'" class="failed">
              <el-alert type="error" :title="analysis.current.errorMessage || '分析失败'" show-icon />
              <el-button type="primary" @click="startAnalysis" style="margin-top: 12px">
                重新分析
              </el-button>
            </div>

            <div v-else-if="analysis.current.status === 'completed'" class="completed">
              <el-alert type="success" title="分析完成！" show-icon style="margin-bottom: 16px" />
              <el-divider content-position="left">Phase 1 - 可视化</el-divider>
              <div class="action-buttons" style="margin-bottom: 12px">
                <el-button type="primary" @click="$router.push(`/projects/${id}/architecture`)">
                  架构图
                </el-button>
                <el-button @click="$router.push(`/projects/${id}/business-flow`)">
                  业务流程图
                </el-button>
              </div>
              <el-divider content-position="left">Phase 2 - 图谱分析</el-divider>
              <div class="action-buttons" style="margin-bottom: 12px">
                <el-button type="success" @click="$router.push(`/projects/${id}/api-graph`)">
                  API 关系图谱
                </el-button>
                <el-button type="warning" @click="$router.push(`/projects/${id}/knowledge-graph`)">
                  模块依赖图
                </el-button>
              </div>
              <el-divider content-position="left">Phase 3 - 智能分析</el-divider>
              <div class="action-buttons" style="margin-bottom: 12px">
                <el-button
                  type="danger"
                  @click="$router.push(`/projects/${id}/search`)"
                >AI 代码问答</el-button>
                <el-button
                  type="info"
                  @click="$router.push(`/projects/${id}/impact`)"
                >影响分析</el-button>
                <el-button
                  @click="$router.push(`/projects/${id}/docs`)"
                >架构文档</el-button>
              </div>
              <el-button size="small" text @click="startAnalysis">重新分析</el-button>
            </div>
          </div>
        </el-card>
      </template>
    </el-main>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { useProjectStore } from '@/store/project'
import { useAnalysisStore } from '@/store/analysis'

const route = useRoute()
const id = route.params.id as string
const store = useProjectStore()
const analysis = useAnalysisStore()

const statusLabel = (s?: string) =>
  ({ pending: '待分析', cloning: '克隆中', analyzing: '分析中', completed: '已完成', failed: '失败' }[s || ''] || s || '')

const statusTagType = (s?: string) =>
  ({ pending: 'info', cloning: 'warning', analyzing: 'warning', completed: 'success', failed: 'danger' }[s || ''] || 'info') as any

const formatTime = (t: string) => new Date(t).toLocaleString('zh-CN')

const stepActive = computed(() => {
  const s = analysis.current?.status
  if (!s || s === 'pending') return 0
  if (s === 'running') return 2   // 粗粒度：running 时显示在"构建图谱"位置
  if (s === 'completed') return 5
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
})

onUnmounted(() => analysis.stopPolling())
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
.action-buttons {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}
.running {
  text-align: center;
  padding: 16px;
}
</style>
