<template>
  <div class="arch-doc-page">
    <el-page-header
      @back="$router.push(`/projects/${id}`)"
      style="padding: 16px 24px; background: #fff; border-bottom: 1px solid #e8e8e8"
    >
      <template #content>架构文档</template>
      <template #extra>
        <el-button-group>
          <el-button :icon="Download" @click="downloadDoc">下载 Markdown</el-button>
          <el-button :icon="CopyDocument" @click="copyDoc">复制</el-button>
        </el-button-group>
      </template>
    </el-page-header>

    <el-main style="padding: 24px; max-width: 1000px; margin: 0 auto">
      <el-skeleton v-if="loading" :rows="12" animated />

      <el-empty v-else-if="!docContent" description="暂无文档，请先完成 AI 分析">
        <el-button type="primary" @click="$router.push(`/projects/${id}`)">去分析</el-button>
      </el-empty>

      <template v-else>
        <!-- 切换：预览 / 源码 -->
        <div class="toolbar">
          <el-radio-group v-model="viewMode" size="small">
            <el-radio-button label="preview">预览</el-radio-button>
            <el-radio-button label="source">Markdown 源码</el-radio-button>
          </el-radio-group>
          <el-tag type="success" size="small">AI 自动生成</el-tag>
        </div>

        <!-- Markdown 渲染预览 -->
        <el-card v-if="viewMode === 'preview'" class="doc-card">
          <div class="md-body" v-html="renderedHtml" />
        </el-card>

        <!-- 源码 -->
        <el-card v-else>
          <pre class="source-code">{{ docContent }}</pre>
        </el-card>
      </template>
    </el-main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Download, CopyDocument } from '@element-plus/icons-vue'

const route = useRoute()
const id = route.params.id as string
const loading = ref(true)
const docContent = ref('')
const viewMode = ref<'preview' | 'source'>('preview')

onMounted(async () => {
  try {
    const resp = await fetch(`/api/projects/${id}/analyses/docs`)
    if (!resp.ok) {
      docContent.value = ''
    } else {
      docContent.value = await resp.text()
    }
  } catch {
    docContent.value = ''
  } finally {
    loading.value = false
  }
})

/** 简易 Markdown → HTML 渲染（不引入额外库） */
const renderedHtml = computed(() => {
  if (!docContent.value) return ''
  return docContent.value
    // Mermaid 代码块 → 提示
    .replace(/```mermaid\n([\s\S]*?)```/g, '<div class="mermaid-block"><code>$1</code></div>')
    // 代码块
    .replace(/```[\w]*\n?([\s\S]*?)```/g, '<pre class="code-pre"><code>$1</code></pre>')
    // 表格
    .replace(/^\|(.+)\|$/gm, (match) => {
      if (match.includes('---')) return '' // 分隔行
      const cells = match.slice(1, -1).split('|').map((c) => c.trim())
      const tag = cells[0].startsWith('**') ? 'th' : 'td'
      return `<tr>${cells.map((c) => `<${tag}>${c.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</${tag}>`).join('')}</tr>`
    })
    // 将连续 <tr> 包裹为 <table>
    .replace(/(<tr>[\s\S]*?<\/tr>)+/g, (m) => `<table class="md-table">${m}</table>`)
    // 标题
    .replace(/^#### (.+)$/gm, '<h4>$1</h4>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // 粗体/内联代码
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>')
    // 列表
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>[\s\S]*?<\/li>)+/g, (m) => `<ul>${m}</ul>`)
    // 水平线
    .replace(/^---$/gm, '<hr/>')
    // 引用
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    // 段落
    .replace(/\n\n/g, '</p><p>')
    .replace(/^(.+)$/gm, (line) => {
      if (/^<[h1-6>]|^<ul|^<pre|^<table|^<hr|^<blockquote|^<\//.test(line)) return line
      return line
    })
})

async function downloadDoc() {
  const resp = await fetch(`/api/projects/${id}/analyses/docs`)
  const blob = await resp.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `architecture-${id.slice(0, 8)}.md`
  a.click()
  URL.revokeObjectURL(url)
}

async function copyDoc() {
  await navigator.clipboard.writeText(docContent.value)
  ElMessage.success('已复制到剪贴板')
}
</script>

<style scoped>
.arch-doc-page { min-height: 100vh; background: #f5f7fa; }
.toolbar {
  display: flex; justify-content: space-between; align-items: center;
  margin-bottom: 12px;
}
.doc-card { line-height: 1.8; }
.source-code {
  padding: 16px; background: #1e1e1e; color: #d4d4d4;
  border-radius: 6px; font-size: 13px;
  overflow: auto; white-space: pre-wrap; max-height: 80vh;
}

/* Markdown body styles */
.md-body :deep(h1) { font-size: 24px; font-weight: 700; margin: 24px 0 12px; border-bottom: 2px solid #eee; padding-bottom: 8px; }
.md-body :deep(h2) { font-size: 20px; font-weight: 600; margin: 20px 0 10px; color: #333; }
.md-body :deep(h3) { font-size: 16px; font-weight: 600; margin: 16px 0 8px; color: #555; }
.md-body :deep(h4) { font-size: 14px; font-weight: 600; margin: 12px 0 6px; color: #666; }
.md-body :deep(p) { margin: 8px 0; color: #444; }
.md-body :deep(ul) { padding-left: 20px; margin: 8px 0; }
.md-body :deep(li) { margin-bottom: 4px; color: #555; }
.md-body :deep(.md-table) { border-collapse: collapse; width: 100%; margin: 12px 0; font-size: 13px; }
.md-body :deep(.md-table td), .md-body :deep(.md-table th) { border: 1px solid #e8e8e8; padding: 6px 12px; }
.md-body :deep(.md-table th) { background: #f5f7fa; font-weight: 600; }
.md-body :deep(.md-table tr:nth-child(even)) { background: #fafafa; }
.md-body :deep(.inline-code) { background: #f5f5f5; padding: 1px 5px; border-radius: 3px; font-size: 13px; color: #c7254e; }
.md-body :deep(.code-pre) { background: #1e1e1e; color: #d4d4d4; padding: 12px; border-radius: 6px; font-size: 13px; overflow: auto; margin: 10px 0; }
.md-body :deep(.mermaid-block) { background: #f9f9f9; border: 1px solid #e0e0e0; border-radius: 6px; padding: 12px; margin: 10px 0; font-size: 12px; color: #666; white-space: pre-wrap; }
.md-body :deep(hr) { border: none; border-top: 1px solid #eee; margin: 16px 0; }
.md-body :deep(blockquote) { border-left: 3px solid #5B8FF9; margin: 8px 0; padding: 4px 12px; color: #666; background: #f5f8ff; }
</style>
