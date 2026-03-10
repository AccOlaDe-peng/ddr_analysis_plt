<template>
  <div class="project-list-page">
    <el-container>
      <el-header class="page-header">
        <div class="header-content">
          <h1 class="title">AI Code Intelligence</h1>
          <el-button type="primary" :icon="Plus" @click="showCreate = true">
            导入仓库
          </el-button>
        </div>
      </el-header>

      <el-main>
        <el-empty v-if="!store.loading && store.projects.length === 0" description="暂无项目，点击【导入仓库】开始" />

        <el-row :gutter="16" v-else>
          <el-col
            v-for="project in store.projects"
            :key="project.id"
            :xs="24"
            :sm="12"
            :lg="8"
            style="margin-bottom: 16px"
          >
            <el-card class="project-card" shadow="hover" @click="goDetail(project.id)">
              <template #header>
                <div class="card-header">
                  <span class="project-name">{{ project.name }}</span>
                  <el-tag :type="statusTagType(project.status)" size="small">
                    {{ statusLabel(project.status) }}
                  </el-tag>
                </div>
              </template>
              <div class="card-body">
                <p class="repo-url">
                  <el-icon><Link /></el-icon>
                  {{ project.repoUrl }}
                </p>
                <p class="branch">
                  <el-icon><Branch /></el-icon>
                  {{ project.branch }}
                </p>
                <p class="time">{{ formatTime(project.createdAt) }}</p>
              </div>
              <template #footer>
                <div class="card-footer">
                  <el-button size="small" text @click.stop="goDetail(project.id)">
                    查看详情
                  </el-button>
                  <el-popconfirm
                    title="确定删除此项目？"
                    @confirm="removeProject(project.id)"
                    @click.stop
                  >
                    <template #reference>
                      <el-button size="small" text type="danger" @click.stop>
                        删除
                      </el-button>
                    </template>
                  </el-popconfirm>
                </div>
              </template>
            </el-card>
          </el-col>
        </el-row>
      </el-main>
    </el-container>

    <!-- 创建对话框 -->
    <el-dialog v-model="showCreate" title="导入 Git 仓库" width="500px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="80px">
        <el-form-item label="项目名称" prop="name">
          <el-input v-model="form.name" placeholder="如：my-project" />
        </el-form-item>
        <el-form-item label="仓库地址" prop="repoUrl">
          <el-input
            v-model="form.repoUrl"
            placeholder="https://github.com/user/repo.git"
          />
        </el-form-item>
        <el-form-item label="分支" prop="branch">
          <el-input v-model="form.branch" placeholder="main" />
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreate = false">取消</el-button>
        <el-button type="primary" :loading="creating" @click="handleCreate">
          确认导入
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Plus, Link } from '@element-plus/icons-vue'
import { useProjectStore } from '@/store/project'

// Element Plus 没有内置 Branch 图标，用 Connection 替代
import { Connection as Branch } from '@element-plus/icons-vue'

const router = useRouter()
const store = useProjectStore()

const showCreate = ref(false)
const creating = ref(false)
const formRef = ref()
const form = ref({ name: '', repoUrl: '', branch: 'main', description: '' })
const rules = {
  name: [{ required: true, message: '请输入项目名称' }],
  repoUrl: [{ required: true, message: '请输入仓库地址' }],
}

// 列表轮询：只要存在处于中间态的项目就持续刷新
const listPolling = ref<ReturnType<typeof setInterval> | null>(null)

function hasTransientProjects() {
  return store.projects.some((p) => p.status === 'cloning' || p.status === 'analyzing')
}

function startListPolling() {
  if (listPolling.value) return
  listPolling.value = setInterval(async () => {
    await store.fetchList()
    if (!hasTransientProjects()) {
      clearInterval(listPolling.value!)
      listPolling.value = null
    }
  }, 3000)
}

onMounted(async () => {
  await store.fetchList()
  if (hasTransientProjects()) startListPolling()
})

onUnmounted(() => {
  if (listPolling.value) {
    clearInterval(listPolling.value)
    listPolling.value = null
  }
})

const statusLabel = (s: string) =>
  ({ pending: '待分析', cloning: '克隆中', analyzing: '分析中', completed: '已完成', failed: '失败' }[s] || s)

const statusTagType = (s: string) =>
  ({ pending: 'info', cloning: 'warning', analyzing: 'warning', completed: 'success', failed: 'danger' }[s] || 'info') as any

const formatTime = (t: string) => new Date(t).toLocaleString('zh-CN')

const goDetail = (id: string) => router.push(`/projects/${id}`)

const removeProject = async (id: string) => {
  await store.remove(id)
  ElMessage.success('已删除')
}

const handleCreate = async () => {
  await formRef.value.validate()
  creating.value = true
  try {
    await store.create(form.value)
    showCreate.value = false
    form.value = { name: '', repoUrl: '', branch: 'main', description: '' }
    ElMessage.success('项目已创建')
  } finally {
    creating.value = false
  }
}
</script>

<style scoped>
.project-list-page {
  min-height: 100vh;
  background: #f5f7fa;
}
.page-header {
  background: #fff;
  border-bottom: 1px solid #e8e8e8;
  display: flex;
  align-items: center;
  height: 64px;
  padding: 0 24px;
}
.header-content {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.title {
  font-size: 20px;
  font-weight: 600;
  color: #1a1a2e;
}
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.project-name {
  font-weight: 600;
  font-size: 15px;
}
.repo-url,
.branch,
.time {
  font-size: 13px;
  color: #666;
  margin-bottom: 6px;
  display: flex;
  align-items: center;
  gap: 4px;
  word-break: break-all;
}
.card-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.project-card {
  cursor: pointer;
  transition: transform 0.2s;
}
.project-card:hover {
  transform: translateY(-2px);
}
</style>
