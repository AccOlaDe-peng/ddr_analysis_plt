<template>
  <div class="settings-view">
    <a-card title="系统设置">
      <a-form :model="settings" :label-col="{ span: 4 }" :wrapper-col="{ span: 16 }">
        <a-form-item label="API 地址">
          <a-input v-model:value="settings.apiUrl" placeholder="http://localhost:8000" />
        </a-form-item>
        <a-form-item label="Claude API Key">
          <a-input-password v-model:value="settings.apiKey" placeholder="your-anthropic-api-key" />
        </a-form-item>
        <a-form-item label="默认扫描配置">
          <a-textarea
            v-model:value="settings.defaultScanConfig"
            :rows="6"
            placeholder="JSON 格式的扫描配置"
          />
        </a-form-item>
        <a-form-item :wrapper-col="{ offset: 4, span: 16 }">
          <a-button type="primary" @click="saveSettings">保存设置</a-button>
          <a-button style="margin-left: 8px" @click="resetSettings">重置</a-button>
        </a-form-item>
      </a-form>
    </a-card>

    <a-card title="关于" style="margin-top: 16px">
      <a-descriptions :column="1">
        <a-descriptions-item label="系统名称">Code Lineage Analyzer</a-descriptions-item>
        <a-descriptions-item label="版本">1.0.0</a-descriptions-item>
        <a-descriptions-item label="描述">
          AI 驱动的代码数据血缘分析系统，支持多项目管理，通过流程图、图表、文字形式展示代码中的数据血缘关系。
        </a-descriptions-item>
      </a-descriptions>
    </a-card>
  </div>
</template>

<script setup lang="ts">
import { reactive, onMounted } from 'vue'
import { message } from 'ant-design-vue'

const settings = reactive({
  apiUrl: '',
  apiKey: '',
  defaultScanConfig: JSON.stringify(
    {
      include: ['**/*.java', '**/*.sql', '**/*.xml'],
      exclude: ['**/target/**', '**/node_modules/**', '**/test/**'],
    },
    null,
    2
  ),
})

const loadSettings = () => {
  const saved = localStorage.getItem('lineage-settings')
  if (saved) {
    Object.assign(settings, JSON.parse(saved))
  }
}

const saveSettings = () => {
  localStorage.setItem('lineage-settings', JSON.stringify(settings))
  message.success('设置已保存')
}

const resetSettings = () => {
  localStorage.removeItem('lineage-settings')
  loadSettings()
  message.success('设置已重置')
}

onMounted(() => {
  loadSettings()
})
</script>

<style scoped>
.settings-view {
  max-width: 800px;
}
</style>
