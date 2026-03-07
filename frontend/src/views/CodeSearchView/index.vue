<template>
  <div class="code-search-page">
    <el-page-header
      @back="$router.push(`/projects/${id}`)"
      style="padding: 16px 24px; background: #fff; border-bottom: 1px solid #e8e8e8"
    >
      <template #content>
        <span>AI 代码问答</span>
        <el-tag size="small" style="margin-left: 8px" type="success">Phase 3</el-tag>
      </template>
      <template #extra>
        <el-tooltip content="已索引的代码分块统计" placement="bottom">
          <span class="index-stat" v-if="stats">
            已索引 <strong>{{ stats.total }}</strong> 个代码块
          </span>
        </el-tooltip>
      </template>
    </el-page-header>

    <el-container class="chat-layout">
      <!-- 左侧：对话区 -->
      <el-main class="chat-main">
        <!-- 欢迎页（无消息时） -->
        <div v-if="messages.length === 0" class="welcome">
          <div class="welcome-icon">🔍</div>
          <h2>代码智能问答</h2>
          <p>基于 AI + 语义检索，直接询问代码结构、业务逻辑和实现细节</p>
          <div class="suggestions">
            <el-button
              v-for="s in suggestions"
              :key="s"
              round
              size="small"
              @click="askSuggestion(s)"
            >{{ s }}</el-button>
          </div>
        </div>

        <!-- 消息列表 -->
        <div v-else class="message-list" ref="messageList">
          <div
            v-for="(msg, i) in messages"
            :key="i"
            :class="['message', msg.role]"
          >
            <div class="avatar">{{ msg.role === 'user' ? '你' : 'AI' }}</div>
            <div class="bubble">
              <!-- 用户消息 -->
              <template v-if="msg.role === 'user'">
                <p>{{ msg.content }}</p>
              </template>
              <!-- AI 回答 -->
              <template v-else>
                <div class="answer-text" v-html="formatAnswer(msg.content)" />
                <!-- 参考来源 -->
                <div v-if="msg.references?.length" class="references">
                  <p class="ref-title">参考来源</p>
                  <el-collapse>
                    <el-collapse-item
                      v-for="(ref, ri) in msg.references"
                      :key="ri"
                      :title="`[${ri + 1}] ${ref.filePath}  ·  ${ref.chunkType}: ${ref.chunkName}  ·  相似度 ${(ref.score * 100).toFixed(0)}%`"
                      :name="ri"
                    >
                      <pre class="ref-code">{{ ref.content }}</pre>
                    </el-collapse-item>
                  </el-collapse>
                </div>
              </template>
            </div>
          </div>

          <!-- 加载中 -->
          <div v-if="loading" class="message assistant">
            <div class="avatar">AI</div>
            <div class="bubble loading-bubble">
              <span class="dot" />
              <span class="dot" />
              <span class="dot" />
            </div>
          </div>
        </div>

        <!-- 输入区 -->
        <div class="input-area">
          <el-input
            v-model="question"
            placeholder="询问代码结构、业务逻辑、某个接口在哪里实现…"
            :disabled="loading || !stats || stats.total === 0"
            @keydown.enter.exact.prevent="sendMessage"
            size="large"
            clearable
          >
            <template #append>
              <el-button
                type="primary"
                :icon="Promotion"
                :loading="loading"
                :disabled="!question.trim() || !stats || stats.total === 0"
                @click="sendMessage"
              >发送</el-button>
            </template>
          </el-input>
          <p v-if="stats && stats.total === 0" class="no-index-tip">
            该项目尚未完成代码索引，请先在项目详情页运行 AI 分析
          </p>
          <p class="hint" v-else>Enter 发送 · 支持中英文提问</p>
        </div>
      </el-main>

      <!-- 右侧：索引统计面板 -->
      <el-aside width="240px" class="stats-panel" v-if="stats && stats.total > 0">
        <el-card>
          <template #header>索引统计</template>
          <el-statistic title="代码块总数" :value="stats.total" style="margin-bottom: 16px" />
          <div v-for="(count, type) in stats.byType" :key="type" class="type-row">
            <span class="type-label">{{ typeLabel(type) }}</span>
            <el-progress
              :percentage="Math.round((count / stats.total) * 100)"
              :stroke-width="6"
              :color="typeColor(type)"
            />
            <span class="type-count">{{ count }}</span>
          </div>
        </el-card>

        <el-card style="margin-top: 12px">
          <template #header>历史问题</template>
          <div v-if="history.length === 0" style="color: #999; font-size: 13px">暂无历史</div>
          <div
            v-for="(h, i) in history"
            :key="i"
            class="history-item"
            @click="askSuggestion(h)"
          >{{ h }}</div>
        </el-card>
      </el-aside>
    </el-container>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { Promotion } from '@element-plus/icons-vue'
import { searchApi, type SearchResult, type IndexStats } from '@/api/search'

const route = useRoute()
const id = route.params.id as string

interface Message {
  role: 'user' | 'assistant'
  content: string
  references?: SearchResult['references']
}

const messages = ref<Message[]>([])
const question = ref('')
const loading = ref(false)
const stats = ref<IndexStats | null>(null)
const messageList = ref<HTMLDivElement>()
const history = ref<string[]>([])

const suggestions = [
  '这个项目的整体架构是什么？',
  '用户登录流程是如何实现的？',
  '有哪些 API 接口？',
  '数据库用了哪些表？',
  '哪里处理了异常错误？',
]

onMounted(async () => {
  try {
    stats.value = await searchApi.stats(id)
  } catch { /* 未索引时静默失败 */ }
})

async function sendMessage() {
  const q = question.value.trim()
  if (!q || loading.value) return

  messages.value.push({ role: 'user', content: q })
  question.value = ''
  loading.value = true
  await scrollToBottom()

  try {
    const result = await searchApi.ask(id, q)
    messages.value.push({
      role: 'assistant',
      content: result.answer,
      references: result.references,
    })
    // 更新历史（去重，最多 10 条）
    history.value = [q, ...history.value.filter((h) => h !== q)].slice(0, 10)
  } catch (e: any) {
    messages.value.push({ role: 'assistant', content: `请求失败：${e.message}` })
  } finally {
    loading.value = false
    await scrollToBottom()
  }
}

async function askSuggestion(q: string) {
  question.value = q
  await sendMessage()
}

async function scrollToBottom() {
  await nextTick()
  if (messageList.value) {
    messageList.value.scrollTop = messageList.value.scrollHeight
  }
}

function formatAnswer(text: string): string {
  // 简单处理：代码块 + 换行
  return text
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre class="code-block"><code>$2</code></pre>')
    .replace(/\n/g, '<br/>')
}

const TYPE_COLORS: Record<string, string> = {
  file: '#5B8FF9',
  class: '#5AD8A6',
  function: '#F6BD16',
  api: '#9270CA',
  interface: '#6DC8EC',
}

const TYPE_LABELS: Record<string, string> = {
  file: '文件',
  class: '类',
  function: '函数',
  api: 'API 路由',
  interface: '接口',
}

const typeColor = (t: string) => TYPE_COLORS[t] || '#aaa'
const typeLabel = (t: string) => TYPE_LABELS[t] || t
</script>

<style scoped>
.code-search-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f5f7fa;
}
.chat-layout {
  flex: 1;
  overflow: hidden;
  display: flex;
}
.chat-main {
  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
}

/* Welcome */
.welcome {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 40px;
  color: #555;
}
.welcome-icon { font-size: 48px; margin-bottom: 16px; }
.welcome h2 { font-size: 22px; margin-bottom: 8px; color: #222; }
.welcome p { color: #888; margin-bottom: 24px; }
.suggestions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }

/* Message list */
.message-list {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.message {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}
.message.user { flex-direction: row-reverse; }
.avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #5B8FF9;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
}
.message.user .avatar { background: #5AD8A6; }
.bubble {
  max-width: 72%;
  background: #fff;
  border-radius: 12px;
  padding: 12px 16px;
  box-shadow: 0 1px 4px rgba(0,0,0,0.08);
  line-height: 1.6;
  font-size: 14px;
}
.message.user .bubble {
  background: #5B8FF9;
  color: #fff;
}

/* Loading dots */
.loading-bubble {
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 16px;
}
.dot {
  width: 8px;
  height: 8px;
  background: #aaa;
  border-radius: 50%;
  animation: bounce 1.2s infinite;
}
.dot:nth-child(2) { animation-delay: 0.2s; }
.dot:nth-child(3) { animation-delay: 0.4s; }
@keyframes bounce {
  0%, 80%, 100% { transform: scale(0.8); opacity: 0.5; }
  40% { transform: scale(1.2); opacity: 1; }
}

/* References */
.references { margin-top: 12px; border-top: 1px solid #f0f0f0; padding-top: 12px; }
.ref-title { font-size: 12px; color: #999; margin-bottom: 6px; }
.ref-code {
  background: #f5f5f5;
  padding: 8px;
  border-radius: 4px;
  font-size: 12px;
  overflow: auto;
  max-height: 200px;
  white-space: pre-wrap;
  word-break: break-all;
}

/* Answer formatting */
.answer-text :deep(.code-block) {
  background: #1e1e1e;
  color: #d4d4d4;
  border-radius: 6px;
  padding: 12px;
  font-size: 13px;
  overflow: auto;
  margin: 8px 0;
}

/* Input */
.input-area {
  padding: 16px 24px;
  background: #fff;
  border-top: 1px solid #e8e8e8;
}
.hint { font-size: 12px; color: #ccc; margin-top: 6px; text-align: right; }
.no-index-tip { font-size: 12px; color: #f56c6c; margin-top: 6px; }
.index-stat { font-size: 13px; color: #555; }

/* Stats panel */
.stats-panel {
  border-left: 1px solid #e8e8e8;
  padding: 16px;
  overflow-y: auto;
  background: #fafafa;
}
.type-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 13px;
}
.type-label { width: 55px; color: #555; flex-shrink: 0; }
.type-count { width: 30px; text-align: right; color: #888; }
.history-item {
  padding: 6px 8px;
  border-radius: 4px;
  font-size: 13px;
  color: #555;
  cursor: pointer;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.history-item:hover { background: #f0f0f0; color: #333; }
</style>
