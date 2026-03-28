<template>
  <div class="project-list">
    <div class="header-actions">
      <a-button type="primary" @click="showCreateModal = true">
        <template #icon><PlusOutlined /></template>
        添加项目
      </a-button>
    </div>

    <a-row :gutter="[16, 16]">
      <a-col :xs="24" :sm="12" :md="8" :lg="6" v-for="project in projects" :key="project.id">
        <a-card hoverable class="project-card" @click="goToGraph(project.id)">
          <template #title>
            <div class="card-title">
              <FolderOutlined class="icon" />
              <span>{{ project.name }}</span>
            </div>
          </template>
          <template #extra>
            <a-dropdown>
              <MoreOutlined @click.stop />
              <template #overlay>
                <a-menu>
                  <a-menu-item key="analyze" @click.stop="startAnalysis(project.id)">
                    <PlayCircleOutlined /> 开始分析
                  </a-menu-item>
                  <a-menu-item key="edit" @click.stop="editProject(project)">
                    <EditOutlined /> 编辑
                  </a-menu-item>
                  <a-menu-item key="delete" danger @click.stop="deleteProject(project.id)">
                    <DeleteOutlined /> 删除
                  </a-menu-item>
                </a-menu>
              </template>
            </a-dropdown>
          </template>

          <div class="card-content">
            <p class="description">{{ project.description || '暂无描述' }}</p>
            <div class="meta">
              <a-tag :color="getStatusColor(project.status)">
                {{ getStatusText(project.status) }}
              </a-tag>
              <span class="source-type">{{ project.source_type }}</span>
            </div>
            <div class="path" v-if="project.local_path">
              <FolderOutlined /> {{ project.local_path }}
            </div>
          </div>
        </a-card>
      </a-col>
    </a-row>

    <!-- 创建/编辑项目弹窗 -->
    <a-modal
      v-model:open="showCreateModal"
      :title="editingProject ? '编辑项目' : '添加项目'"
      @ok="handleSubmit"
      :confirmLoading="submitting"
      width="600px"
    >
      <a-form :model="formState" :label-col="{ span: 6 }" :wrapper-col="{ span: 16 }">
        <a-form-item label="项目名称" required>
          <a-input v-model:value="formState.name" placeholder="请输入项目名称" />
        </a-form-item>
        <a-form-item label="项目描述">
          <a-textarea v-model:value="formState.description" placeholder="请输入项目描述" :rows="2" />
        </a-form-item>
        <a-form-item label="代码来源">
          <a-radio-group v-model:value="formState.source_type">
            <a-radio value="local">本地目录</a-radio>
            <a-radio value="git">Git仓库</a-radio>
          </a-radio-group>
        </a-form-item>
        <a-form-item v-if="formState.source_type === 'local'" label="本地路径" required>
          <a-input v-model:value="formState.local_path" placeholder="例如: C:/code/adms" />
        </a-form-item>
        <a-form-item v-if="formState.source_type === 'git'" label="Git URL" required>
          <a-input v-model:value="formState.source_url" placeholder="https://github.com/xxx/xxx.git" />
        </a-form-item>
        <a-form-item v-if="formState.source_type === 'git'" label="分支">
          <a-input v-model:value="formState.branch" placeholder="main" />
        </a-form-item>
        <a-form-item label="扫描配置">
          <a-textarea
            v-model:value="scanConfigText"
            placeholder="包含/排除的文件模式（JSON格式）"
            :rows="4"
          />
        </a-form-item>
      </a-form>
    </a-modal>

    <!-- 分析进度弹窗 -->
    <a-modal v-model:open="showAnalysisModal" title="分析进度" :footer="null" :closable="false">
      <div class="analysis-progress">
        <a-progress :percent="currentJob?.progress || 0" />
        <p>{{ currentJob?.status }}</p>
        <p v-if="currentJob?.total_files">
          已处理: {{ currentJob?.processed_files }} / {{ currentJob?.total_files }}
        </p>
      </div>
    </a-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { message } from 'ant-design-vue'
import {
  PlusOutlined,
  FolderOutlined,
  MoreOutlined,
  EditOutlined,
  DeleteOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons-vue'
import { projectApi, analysisApi, type Project, type ProjectCreate, type AnalysisJob } from '@/api'

const router = useRouter()

const projects = ref<Project[]>([])
const showCreateModal = ref(false)
const showAnalysisModal = ref(false)
const submitting = ref(false)
const editingProject = ref<Project | null>(null)
const currentJob = ref<AnalysisJob | null>(null)

const formState = reactive<ProjectCreate>({
  name: '',
  description: '',
  source_type: 'local',
  local_path: '',
  branch: 'main',
  scan_config: {
    include: ['**/*.java', '**/*.sql', '**/*.xml'],
    exclude: ['**/target/**', '**/test/**'],
  },
})

const scanConfigText = computed({
  get: () => JSON.stringify(formState.scan_config, null, 2),
  set: (val: string) => {
    try {
      formState.scan_config = JSON.parse(val)
    } catch {
      // ignore parse error
    }
  },
})

const getStatusColor = (status: string) => {
  const colors: Record<string, string> = {
    pending: 'default',
    analyzing: 'processing',
    completed: 'success',
    failed: 'error',
  }
  return colors[status] || 'default'
}

const getStatusText = (status: string) => {
  const texts: Record<string, string> = {
    pending: '未分析',
    analyzing: '分析中',
    completed: '已完成',
    failed: '失败',
  }
  return texts[status] || status
}

const loadProjects = async () => {
  try {
    projects.value = await projectApi.list()
  } catch {
    message.error('加载项目列表失败')
  }
}

const handleSubmit = async () => {
  submitting.value = true
  try {
    if (editingProject.value) {
      await projectApi.update(editingProject.value.id, formState)
      message.success('项目更新成功')
    } else {
      await projectApi.create(formState)
      message.success('项目创建成功')
    }
    showCreateModal.value = false
    resetForm()
    loadProjects()
  } catch {
    message.error('操作失败')
  } finally {
    submitting.value = false
  }
}

const editProject = (project: Project) => {
  editingProject.value = project
  Object.assign(formState, {
    name: project.name,
    description: project.description,
    source_type: project.source_type,
    local_path: project.local_path,
    source_url: project.source_url,
    branch: project.branch,
    scan_config: project.scan_config || formState.scan_config,
  })
  showCreateModal.value = true
}

const deleteProject = async (id: string) => {
  try {
    await projectApi.delete(id)
    message.success('项目删除成功')
    loadProjects()
  } catch {
    message.error('删除失败')
  }
}

const startAnalysis = async (projectId: string) => {
  try {
    const job = await analysisApi.start(projectId)
    currentJob.value = job
    showAnalysisModal.value = true

    // 轮询进度
    const pollInterval = setInterval(async () => {
      const updatedJob = await analysisApi.getJob(job.id)
      currentJob.value = updatedJob

      if (updatedJob.status === 'completed') {
        clearInterval(pollInterval)
        showAnalysisModal.value = false
        message.success('分析完成')
        loadProjects()
      } else if (updatedJob.status === 'failed') {
        clearInterval(pollInterval)
        showAnalysisModal.value = false
        message.error('分析失败: ' + updatedJob.error_message)
      }
    }, 2000)
  } catch {
    message.error('启动分析失败')
  }
}

const goToGraph = (projectId: string) => {
  router.push(`/graph/${projectId}`)
}

const resetForm = () => {
  editingProject.value = null
  Object.assign(formState, {
    name: '',
    description: '',
    source_type: 'local',
    local_path: '',
    branch: 'main',
    scan_config: {
      include: ['**/*.java', '**/*.sql', '**/*.xml'],
      exclude: ['**/target/**', '**/test/**'],
    },
  })
}

onMounted(() => {
  loadProjects()
})
</script>

<style scoped>
.project-list {
  padding: 0;
}

.header-actions {
  margin-bottom: 24px;
}

.project-card {
  height: 100%;
}

.card-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.card-title .icon {
  color: #1890ff;
}

.card-content {
  min-height: 100px;
}

.description {
  color: #666;
  margin-bottom: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.source-type {
  color: #999;
  font-size: 12px;
}

.path {
  color: #999;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.analysis-progress {
  text-align: center;
  padding: 20px;
}
</style>
