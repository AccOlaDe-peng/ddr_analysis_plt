"""
Pydantic 模型（用于API请求/响应）
"""
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum


# ===== 枚举类型 =====

class SourceType(str, Enum):
    GIT = "git"
    LOCAL = "local"
    GITHUB = "github"
    GITLAB = "gitlab"


class NodeType(str, Enum):
    MODULE = "MODULE"
    ENTITY = "ENTITY"
    TABLE = "TABLE"
    FIELD = "FIELD"
    DTO = "DTO"
    API = "API"
    FLOW = "FLOW"
    FUNCTION = "FUNCTION"


class RelationType(str, Enum):
    ONE_TO_ONE = "ONE_TO_ONE"
    ONE_TO_MANY = "ONE_TO_MANY"
    MANY_TO_MANY = "MANY_TO_MANY"
    REFERENCE = "REFERENCE"
    FLOW = "FLOW"
    TRANSFORM = "TRANSFORM"


# ===== 项目相关 =====

class ProjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=256)
    description: Optional[str] = None
    source_type: SourceType = SourceType.LOCAL
    source_url: Optional[str] = None
    local_path: Optional[str] = None
    branch: str = "main"
    scan_config: Optional[Dict[str, Any]] = None

    class Config:
        json_schema_extra = {
            "example": {
                "name": "ADMS项目",
                "description": "数据库安全管理系统",
                "source_type": "local",
                "local_path": "C:/code/adms",
                "scan_config": {
                    "include": ["**/*.java", "**/*.sql"],
                    "exclude": ["**/test/**", "**/target/**"],
                    "max_depth": 10
                }
            }
        }


class ProjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=256)
    description: Optional[str] = None
    scan_config: Optional[Dict[str, Any]] = None


class ProjectResponse(BaseModel):
    id: str
    name: str
    description: Optional[str]
    source_type: SourceType
    source_url: Optional[str]
    local_path: Optional[str]
    branch: str
    status: str
    last_analyzed_at: Optional[datetime]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ===== 节点相关 =====

class NodeResponse(BaseModel):
    id: str
    project_id: str
    node_type: NodeType
    name: str
    full_name: Optional[str]
    module: Optional[str]
    file_path: Optional[str]
    line_number: Optional[int]
    properties: Optional[Dict[str, Any]]
    metadata: Optional[Dict[str, Any]]

    class Config:
        from_attributes = True


class NodeDetail(NodeResponse):
    """节点详情，包含上下游关系"""
    upstream_count: int = 0
    downstream_count: int = 0
    upstream_nodes: List["NodeResponse"] = []
    downstream_nodes: List["NodeResponse"] = []


# ===== 边相关 =====

class EdgeResponse(BaseModel):
    id: str
    source_id: str
    target_id: str
    relation_type: RelationType
    relation_field: Optional[str]
    weight: int
    confidence: float
    properties: Optional[Dict[str, Any]]

    class Config:
        from_attributes = True


# ===== 图谱相关 =====

class GraphData(BaseModel):
    """完整图谱数据"""
    nodes: List[NodeResponse]
    edges: List[EdgeResponse]
    statistics: Dict[str, Any]


class GraphFilter(BaseModel):
    """图谱过滤条件"""
    node_types: Optional[List[NodeType]] = None
    modules: Optional[List[str]] = None
    relation_types: Optional[List[RelationType]] = None
    search: Optional[str] = None


# ===== 分析任务相关 =====

class AnalysisJobResponse(BaseModel):
    id: str
    project_id: str
    status: str
    progress: int
    total_files: Optional[int]
    processed_files: int
    error_message: Optional[str]
    result_summary: Optional[Dict[str, Any]]
    started_at: Optional[datetime]
    finished_at: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True


class AnalysisResult(BaseModel):
    """分析结果"""
    job_id: str
    nodes_count: int
    edges_count: int
    modules: List[str]
    key_entities: List[str]
    summary: Dict[str, Any]


# ===== 通用响应 =====

class MessageResponse(BaseModel):
    message: str
    detail: Optional[str] = None


class PaginatedResponse(BaseModel):
    """分页响应"""
    items: List[Any]
    total: int
    page: int
    page_size: int
    pages: int


# 解决循环引用
NodeDetail.model_rebuild()
