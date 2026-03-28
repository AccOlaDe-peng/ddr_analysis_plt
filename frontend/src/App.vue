<template>
  <a-config-provider :locale="zhCN">
    <a-layout class="app-layout">
      <a-layout-sider v-model:collapsed="collapsed" :trigger="null" collapsible>
        <div class="logo">
          <span v-if="!collapsed">Lineage Analyzer</span>
          <span v-else>LA</span>
        </div>
        <a-menu v-model:selectedKeys="selectedKeys" theme="dark" mode="inline">
          <a-menu-item key="projects" @click="$router.push('/')">
            <template #icon>
              <FolderOutlined />
            </template>
            <span>项目管理</span>
          </a-menu-item>
          <a-menu-item key="graph" @click="$router.push('/graph')">
            <template #icon>
              <ApartmentOutlined />
            </template>
            <span>血缘图谱</span>
          </a-menu-item>
          <a-menu-item key="statistics" @click="$router.push('/statistics')">
            <template #icon>
              <BarChartOutlined />
            </template>
            <span>统计分析</span>
          </a-menu-item>
          <a-menu-item key="settings" @click="$router.push('/settings')">
            <template #icon>
              <SettingOutlined />
            </template>
            <span>系统设置</span>
          </a-menu-item>
        </a-menu>
      </a-layout-sider>
      <a-layout>
        <a-layout-header class="header">
          <menu-unfold-outlined
            v-if="collapsed"
            class="trigger"
            @click="collapsed = !collapsed"
          />
          <menu-fold-outlined
            v-else
            class="trigger"
            @click="collapsed = !collapsed"
          />
          <div class="header-title">
            <span>代码数据血缘分析系统</span>
          </div>
        </a-layout-header>
        <a-layout-content class="content">
          <router-view />
        </a-layout-content>
      </a-layout>
    </a-layout>
  </a-config-provider>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import zhCN from 'ant-design-vue/es/locale/zh_CN'
import {
  MenuUnfoldOutlined,
  MenuFoldOutlined,
  FolderOutlined,
  ApartmentOutlined,
  BarChartOutlined,
  SettingOutlined,
} from '@ant-design/icons-vue'

const collapsed = ref(false)
const selectedKeys = ref(['projects'])
</script>

<style scoped>
.app-layout {
  min-height: 100vh;
}

.logo {
  height: 32px;
  margin: 16px;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-weight: bold;
  font-size: 16px;
}

.header {
  background: #fff;
  padding: 0 24px;
  display: flex;
  align-items: center;
  box-shadow: 0 1px 4px rgba(0, 21, 41, 0.08);
}

.trigger {
  font-size: 18px;
  line-height: 64px;
  padding: 0 24px;
  cursor: pointer;
  transition: color 0.3s;
}

.trigger:hover {
  color: #1890ff;
}

.header-title {
  margin-left: 16px;
  font-size: 18px;
  font-weight: 500;
}

.content {
  margin: 24px;
  padding: 24px;
  background: #fff;
  border-radius: 8px;
  min-height: calc(100vh - 112px);
  overflow: auto;
}
</style>
