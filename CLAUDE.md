# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

AI 代码智能分析平台：对 Git 仓库进行三层 AI 分析，自动生成架构图、知识图谱、代码问答能力。

## 启动命令

### 基础设施（必须先启动）
```bash
docker-compose up -d
# PostgreSQL:5432, Redis:6379, Neo4j:7687
```

### 后端开发
```bash
cd backend
cp .env.example .env   # 首次配置
npm install
npm run start:dev      # 热重载，http://localhost:3000
npm run build          # 编译到 dist/
npm run start:prod     # 生产运行
```

### 前端开发
```bash
cd frontend
npm install
npm run dev            # http://localhost:5173（/api 代理到 3000）
npm run build
```

### 完整 Docker 部署
```bash
docker-compose --profile full up -d   # 含 backend + nginx frontend（port 80）
```

## 架构概览

### 分析流水线（7步）
```
Git Clone → AST 解析 → Neo4j 图谱构建 → 向量 Embedding →
Layer1 文件级 AI → Layer2 模块级 AI → Layer3 系统架构图 + 业务流程图
```

**三层分析算法**：
- Layer 1：按文件类型优先级（controller > service > repo > entity）检测核心文件，5 文件并发 AI 分析，最多 30 文件
- Layer 2：按目录分组文件摘要，AI 生成模块职责描述
- Layer 3：汇总所有模块摘要，AI 输出 Mermaid 架构图 + 业务流程图

### 关键服务
| 文件 | 职责 |
|------|------|
| `backend/src/modules/analysis/analysis.service.ts` | 7步流水线编排，分析状态管理 |
| `backend/src/modules/ai/ai.service.ts` | AI provider 抽象，三层分析调用 |
| `backend/src/modules/parser/ast-parser.ts` | AST 提取类/函数/路由/构造器依赖 |
| `backend/src/modules/graph/graph.service.ts` | Neo4j 图操作，影响链分析 |
| `backend/src/modules/search/search.service.ts` | Graph+Vector 混合搜索 |
| `backend/src/modules/ai/prompt.service.ts` | `{{变量}}` 模板插值，文件热缓存 |

### Prompt 体系
7 个专用 prompt 文件位于 `backend/src/prompts/`：`file-analysis`、`module-analysis`、`system-architecture`、`business-flow`、`graph-generation`、`code-qa`、`impact-analysis`。使用 `{{变量名}}` 插值语法。

### AI Provider 替换
1. 实现 `backend/src/modules/ai/providers/ai-provider.interface.ts` 中的接口
2. 在 `AiService.resolveProvider()` 中注册
3. 修改 `.env` 的 `AI_PROVIDER` 值

当前：MiniMax 2.5（Chat + Embedding）

### 前端状态与轮询
- 分析状态：`frontend/src/store/analysis.ts` 中 3 秒轮询 `/analyses/latest`
- 图谱数据：`frontend/src/store/graph.ts`

## 环境变量关键项

```env
AI_PROVIDER=minimax
MINIMAX_API_KEY=...
NEO4J_URI=bolt://localhost:7687
NEO4J_PASSWORD=password123
REPO_STORAGE_PATH=/tmp/repos
```

## 无测试文件

项目中没有 `.spec.ts` 测试文件，手动测试使用 Postman 或 curl。Neo4j Browser 在 `http://localhost:7474`。
