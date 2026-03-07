<template>
  <div class="architecture-page">
    <el-page-header
      @back="$router.push(`/projects/${id}`)"
      style="padding: 16px 24px; background: #fff; border-bottom: 1px solid #e8e8e8"
    >
      <template #content>系统架构图</template>
      <template #extra>
        <el-button :icon="Download" @click="downloadSvg">导出 SVG</el-button>
      </template>
    </el-page-header>

    <el-main style="padding: 24px">
      <el-skeleton v-if="loading" :rows="10" animated />
      <el-empty v-else-if="!mermaidCode" description="暂无架构图，请先完成 AI 分析" />
      <el-card v-else>
        <template #header>
          <div style="display: flex; align-items: center; justify-content: space-between">
            <span>架构图</span>
            <el-switch v-model="showRaw" active-text="查看源码" inactive-text="图形预览" />
          </div>
        </template>
        <pre v-if="showRaw" class="raw-code">{{ mermaidCode }}</pre>
        <MermaidViewer v-else :code="mermaidCode" />
      </el-card>
    </el-main>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { Download } from '@element-plus/icons-vue'
import { analysisApi } from '@/api/analysis'
import MermaidViewer from '@/components/MermaidViewer/index.vue'

const route = useRoute()
const id = route.params.id as string

const loading = ref(true)
const mermaidCode = ref('')
const showRaw = ref(false)

onMounted(async () => {
  try {
    const result = await analysisApi.latest(id)
    mermaidCode.value = result?.architectureDiagram || ''
  } finally {
    loading.value = false
  }
})

const downloadSvg = () => {
  const svg = document.querySelector('.diagram svg')
  if (!svg) return
  const blob = new Blob([svg.outerHTML], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'architecture.svg'
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<style scoped>
.architecture-page {
  min-height: 100vh;
  background: #f5f7fa;
}
.raw-code {
  padding: 16px;
  background: #f5f5f5;
  border-radius: 4px;
  font-size: 13px;
  overflow: auto;
  white-space: pre-wrap;
  max-height: 600px;
}
</style>
