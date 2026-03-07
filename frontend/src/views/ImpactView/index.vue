<template>
  <div class="impact-page">
    <el-page-header
      @back="$router.push(`/projects/${id}`)"
      style="padding: 16px 24px; background: #fff; border-bottom: 1px solid #e8e8e8"
    >
      <template #content>代码影响分析</template>
    </el-page-header>

    <el-main style="padding: 24px">
      <!-- 搜索框 -->
      <el-card style="margin-bottom: 20px">
        <template #header>
          <span>分析目标组件</span>
          <el-tooltip content="输入类名或函数名，分析修改它会影响哪些模块" placement="right">
            <el-icon style="margin-left: 6px; color: #999"><QuestionFilled /></el-icon>
          </el-tooltip>
        </template>
        <el-input
          v-model="target"
          placeholder="输入组件名，如：UserService、OrderController、loginHandler"
          size="large"
          clearable
          @keydown.enter="analyze"
        >
          <template #append>
            <el-button type="primary" :loading="loading" @click="analyze">
              分析影响范围
            </el-button>
          </template>
        </el-input>

        <!-- 快速选择图谱中的节点 -->
        <div v-if="nodeList.length" class="quick-select">
          <span class="hint">快速选择：</span>
          <el-tag
            v-for="node in nodeList.slice(0, 12)"
            :key="node.id"
            size="small"
            class="node-tag"
            :color="typeColors[node.type]"
            effect="dark"
            style="cursor:pointer; margin: 2px"
            @click="selectNode(node.id)"
          >{{ node.id }}</el-tag>
        </div>
      </el-card>

      <el-skeleton v-if="loading" :rows="8" animated />

      <template v-else-if="result">
        <!-- AI 分析摘要 -->
        <el-card v-if="result.aiAnalysis" style="margin-bottom: 16px">
          <template #header>
            <div style="display:flex; align-items:center; gap:8px">
              <span>AI 影响评估</span>
              <el-tag :type="riskTagType(result.aiAnalysis.risk_level)" size="small">
                {{ riskLabel(result.aiAnalysis.risk_level) }}
              </el-tag>
            </div>
          </template>
          <p style="margin-bottom: 12px; color: #555">{{ result.aiAnalysis.impact_summary }}</p>

          <el-divider content-position="left">受影响模块</el-divider>
          <el-table :data="result.aiAnalysis.impacted_modules" size="small" stripe>
            <el-table-column prop="name" label="模块名" width="200" />
            <el-table-column prop="impact_type" label="影响类型" width="100">
              <template #default="{row}">
                <el-tag size="small" :type="row.impact_type === 'direct' ? 'danger' : 'warning'">
                  {{ row.impact_type === 'direct' ? '直接' : '间接' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="reason" label="影响原因" />
          </el-table>

          <el-divider content-position="left">受影响 API</el-divider>
          <div class="api-list">
            <el-tag
              v-for="api in result.aiAnalysis.impacted_apis"
              :key="api"
              size="small"
              type="info"
              style="margin: 4px"
            >{{ api }}</el-tag>
            <span v-if="!result.aiAnalysis.impacted_apis?.length" style="color:#999">无</span>
          </div>

          <el-divider content-position="left">修改建议</el-divider>
          <ul class="suggestion-list">
            <li v-for="s in result.aiAnalysis.suggestions" :key="s">{{ s }}</li>
          </ul>
        </el-card>

        <!-- 直接依赖节点 -->
        <el-card style="margin-bottom: 16px">
          <template #header>
            直接依赖此组件的节点（{{ result.directDependents.length }} 个）
          </template>
          <div v-if="result.directDependents.length === 0" style="color:#999">无直接依赖</div>
          <div v-else class="dep-nodes">
            <div
              v-for="node in result.directDependents"
              :key="node.id"
              class="dep-node"
              :style="{ borderColor: typeColors[node.type] || '#ddd' }"
            >
              <span class="node-type-dot" :style="{ background: typeColors[node.type] || '#aaa' }" />
              <span class="node-name">{{ node.id }}</span>
              <el-tag size="small" style="margin-left: 6px">{{ node.type }}</el-tag>
            </div>
          </div>
        </el-card>

        <!-- 影响调用链 -->
        <el-card v-if="result.chain.length">
          <template #header>影响调用链（{{ result.chain.length }} 条路径）</template>
          <div v-for="(c, i) in result.chain.slice(0, 20)" :key="i" class="chain-row">
            <span class="chain-index">{{ i + 1 }}</span>
            <span v-for="(node, ni) in c.path" :key="ni" class="chain-node-wrap">
              <span class="chain-node">{{ node }}</span>
              <el-icon v-if="ni < c.path.length - 1" class="chain-arrow"><ArrowRight /></el-icon>
            </span>
          </div>
        </el-card>
      </template>

      <el-empty v-else-if="!loading && searched" description="未找到影响数据，请检查组件名是否正确" />
    </el-main>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { QuestionFilled, ArrowRight } from '@element-plus/icons-vue'
import { graphApi, type GraphNode } from '@/api/graph'

const route = useRoute()
const id = route.params.id as string
const target = ref('')
const loading = ref(false)
const result = ref<any>(null)
const nodeList = ref<GraphNode[]>([])
const searched = ref(false)

const typeColors: Record<string, string> = {
  Controller: '#5B8FF9', Service: '#5AD8A6',
  Repository: '#F6BD16', Entity: '#E8684A', Module: '#6DC8EC',
}

onMounted(async () => {
  try {
    const graph = await graphApi.full(id)
    nodeList.value = graph.nodes.filter((n) =>
      ['Controller', 'Service', 'Repository'].includes(n.type)
    )
  } catch { /* silent */ }
})

async function analyze() {
  if (!target.value.trim()) return
  loading.value = true
  searched.value = true
  result.value = null
  try {
    // 直接调用 graph/impact 端点
    const resp = await fetch(`/api/projects/${id}/graph/impact?target=${encodeURIComponent(target.value)}`)
    result.value = await resp.json()
    if (result.value?.data) result.value = result.value.data // 兼容 ResponseInterceptor 包装
  } catch (e: any) {
    result.value = null
  } finally {
    loading.value = false
  }
}

function selectNode(nodeId: string) {
  target.value = nodeId
  analyze()
}

const riskLabel = (r: string) =>
  ({ low: '低风险', medium: '中等风险', high: '高风险', critical: '极高风险' }[r] || r)

const riskTagType = (r: string): any =>
  ({ low: 'success', medium: 'warning', high: 'danger', critical: 'danger' }[r] || 'info')
</script>

<style scoped>
.impact-page { min-height: 100vh; background: #f5f7fa; }
.quick-select { margin-top: 12px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.hint { font-size: 12px; color: #999; margin-right: 4px; flex-shrink: 0; }
.dep-nodes { display: flex; flex-wrap: wrap; gap: 10px; }
.dep-node {
  display: flex; align-items: center; gap: 6px;
  padding: 6px 12px; border: 1.5px solid #ddd;
  border-radius: 8px; background: #fff;
}
.node-type-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
.node-name { font-size: 13px; font-weight: 500; }
.chain-row {
  display: flex; align-items: center; flex-wrap: wrap; gap: 4px;
  padding: 6px 0; border-bottom: 1px solid #f0f0f0; font-size: 13px;
}
.chain-index {
  width: 24px; height: 24px; border-radius: 50%;
  background: #5B8FF9; color: #fff;
  display: flex; align-items: center; justify-content: center;
  font-size: 11px; flex-shrink: 0; margin-right: 6px;
}
.chain-node-wrap { display: flex; align-items: center; gap: 2px; }
.chain-node {
  padding: 2px 8px; background: #f0f0f0;
  border-radius: 4px; font-size: 12px; color: #333;
}
.chain-arrow { color: #aaa; font-size: 12px; }
.api-list { display: flex; flex-wrap: wrap; }
.suggestion-list { padding-left: 20px; color: #555; }
.suggestion-list li { margin-bottom: 6px; }
.node-tag { font-size: 12px; }
</style>
