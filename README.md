# Code Lineage Analyzer

AI驱动的代码数据血缘分析系统，支持多仓库管理，通过流程图、图表、文字形式展示代码中的数据血缘关系。

## 功能特性

- **多项目管理**: 支持 Git 仓库、本地目录、GitHub、GitLab 等多种代码源
- **AI 智能分析**: 使用 Claude API 自动识别代码中的数据血缘关系
- **可视化展示**: AntV G6 驱动的交互式血缘图谱
- **统计分析**: 模块依赖、热点分析、影响范围评估
- **多层级展示**: 模块级 → 实体级 → 字段级，分层展开

## 技术栈

### 前端
- Vue 3 + TypeScript
- AntV G6 5.x (图谱可视化)
- ECharts (统计图表)
- Ant Design Vue (UI组件)
- Pinia (状态管理)
- Vite (构建工具)

### 后端
- Python FastAPI
- Claude API (AI分析)
- PostgreSQL (数据存储)
- Celery (异步任务)

## 项目结构

```
lineage-analyzer/
├── frontend/                # 前端项目
│   ├── src/
│   │   ├── api/            # API调用
│   │   ├── components/     # 组件
│   │   ├── views/          # 页面
│   │   ├── stores/         # 状态管理
│   │   └── utils/          # 工具函数
│   └── package.json
├── backend/                 # 后端项目
│   ├── app/
│   │   ├── api/            # API路由
│   │   ├── models/         # 数据模型
│   │   ├── services/       # 业务服务
│   │   └── core/           # 核心配置
│   └── requirements.txt
├── docs/                    # 文档
└── README.md
```

## 快速开始

### 后端启动

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### 前端启动

```bash
cd frontend
npm install
npm run dev
```

## 配置

1. 复制 `backend/.env.example` 为 `backend/.env`
2. 配置 Claude API Key: `ANTHROPIC_API_KEY=your_key`
3. 配置数据库连接: `DATABASE_URL=postgresql://...`

## API 文档

启动后端后访问: http://localhost:8000/docs

## License

MIT
