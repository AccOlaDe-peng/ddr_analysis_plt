# Code Lineage Analyzer

AI驱动的代码数据血缘分析系统

## 快速开始

### 环境要求

- Node.js >= 18
- Python >= 3.10
- PostgreSQL >= 14
- Claude API Key

### 后端启动

```bash
cd backend

# 创建虚拟环境
python -m venv venv
source venv/bin/activate  # Linux/Mac
# 或
.\venv\Scripts\activate  # Windows

# 安装依赖
pip install -r requirements.txt

# 配置环境变量
cp .env.example .env
# 编辑 .env 文件，填入 Claude API Key

# 创建数据库
createdb lineage_db

# 启动服务
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 前端启动

```bash
cd frontend

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

访问 http://localhost:3000

## 项目结构

```
lineage-analyzer/
├── backend/                 # Python FastAPI 后端
│   ├── app/
│   │   ├── api/            # API 路由
│   │   ├── models/         # 数据模型
│   │   ├── services/       # 业务服务
│   │   │   ├── scanner.py  # 代码扫描
│   │   │   └── lineage_service.py  # 血缘分析
│   │   └── core/           # 核心配置
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/               # Vue 3 前端
│   ├── src/
│   │   ├── api/           # API 调用
│   │   ├── components/    # 组件
│   │   ├── views/         # 页面
│   │   ├── stores/        # 状态管理
│   │   └── styles/        # 样式
│   └── package.json
│
└── README.md
```

## 核心功能

### 1. 项目管理
- 支持添加多个代码仓库/本地目录
- 配置扫描范围和规则
- 管理分析任务

### 2. 血缘图谱
- 交互式图谱展示
- 多种布局切换（力导向/树形/辐射）
- 节点搜索和过滤
- 点击查看详情

### 3. 统计分析
- 节点/关系统计
- 模块依赖分析
- 高入度/高出度节点识别

### 4. AI 分析
- 基于 Claude API 的智能分析
- 自动识别实体关系
- 支持 Java/SQL/XML 等多种语言

## API 文档

启动后端后访问: http://localhost:8000/docs

## 技术栈

- **前端**: Vue 3, TypeScript, AntV G6, ECharts, Ant Design Vue
- **后端**: Python, FastAPI, SQLAlchemy, Claude API
- **数据库**: PostgreSQL
