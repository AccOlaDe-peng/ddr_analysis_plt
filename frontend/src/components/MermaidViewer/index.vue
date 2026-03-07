<template>
  <div class="mermaid-viewer">
    <div v-if="loading" class="loading">
      <el-skeleton :rows="6" animated />
    </div>
    <div v-else-if="error" class="error">
      <el-alert type="error" :title="error" show-icon />
      <pre class="raw-code">{{ code }}</pre>
    </div>
    <div v-else ref="container" class="diagram" />
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue'
import mermaid from 'mermaid'

const props = defineProps<{ code: string }>()

const container = ref<HTMLDivElement>()
const loading = ref(true)
const error = ref('')
let idCounter = 0

mermaid.initialize({
  startOnLoad: false,
  theme: 'default',
  securityLevel: 'loose',
})

async function render() {
  if (!props.code?.trim()) return
  loading.value = true
  error.value = ''

  try {
    const id = `mermaid-${++idCounter}`
    const { svg } = await mermaid.render(id, props.code)
    if (container.value) {
      container.value.innerHTML = svg
    }
  } catch (err: any) {
    error.value = `Mermaid 渲染失败: ${err.message}`
  } finally {
    loading.value = false
  }
}

onMounted(render)
watch(() => props.code, render)
onUnmounted(() => {})
</script>

<style scoped>
.mermaid-viewer {
  width: 100%;
  min-height: 200px;
}
.diagram {
  overflow: auto;
  text-align: center;
}
.diagram :deep(svg) {
  max-width: 100%;
  height: auto;
}
.raw-code {
  margin-top: 12px;
  padding: 12px;
  background: #f5f5f5;
  border-radius: 4px;
  font-size: 12px;
  overflow: auto;
  white-space: pre-wrap;
}
.loading {
  padding: 24px;
}
</style>
