"""
数据模型定义
"""
from sqlalchemy import Column, String, Integer, Text, DateTime, ForeignKey, DECIMAL, Enum
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from datetime import datetime
import uuid
import enum

from app.core.database import Base


class SourceType(enum.Enum):
    GIT = "git"
    LOCAL = "local"
    GITHUB = "github"
    GITLAB = "gitlab"


class ProjectStatus(enum.Enum):
    PENDING = "pending"
    CLONING = "cloning"
    ANALYZING = "analyzing"
    COMPLETED = "completed"
    FAILED = "failed"


class JobStatus(enum.Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class NodeType(enum.Enum):
    MODULE = "MODULE"
    ENTITY = "ENTITY"
    TABLE = "TABLE"
    FIELD = "FIELD"
    DTO = "DTO"
    API = "API"
    FLOW = "FLOW"
    FUNCTION = "FUNCTION"


class RelationType(enum.Enum):
    ONE_TO_ONE = "ONE_TO_ONE"
    ONE_TO_MANY = "ONE_TO_MANY"
    MANY_TO_MANY = "MANY_TO_MANY"
    REFERENCE = "REFERENCE"
    FLOW = "FLOW"
    TRANSFORM = "TRANSFORM"


class Project(Base):
    """项目表"""
    __tablename__ = "projects"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(256), nullable=False)
    description = Column(Text)
    source_type = Column(Enum(SourceType), default=SourceType.LOCAL)
    source_url = Column(String(1024))
    local_path = Column(String(1024))
    branch = Column(String(128), default="main")
    credentials = Column(JSONB)  # 加密存储
    scan_config = Column(JSONB)  # 扫描配置
    status = Column(Enum(ProjectStatus), default=ProjectStatus.PENDING)
    last_analyzed_at = Column(DateTime)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # 关联
    nodes = relationship("LineageNode", back_populates="project", cascade="all, delete-orphan")
    edges = relationship("LineageEdge", back_populates="project", cascade="all, delete-orphan")
    jobs = relationship("AnalysisJob", back_populates="project", cascade="all, delete-orphan")


class LineageNode(Base):
    """血缘节点表"""
    __tablename__ = "lineage_nodes"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"))
    node_type = Column(Enum(NodeType), nullable=False)
    name = Column(String(256), nullable=False)
    full_name = Column(String(512))
    module = Column(String(128))
    file_path = Column(String(1024))
    line_number = Column(Integer)
    properties = Column(JSONB)
    metadata = Column(JSONB)
    created_at = Column(DateTime, default=datetime.utcnow)

    # 关联
    project = relationship("Project", back_populates="nodes")
    outgoing_edges = relationship(
        "LineageEdge",
        foreign_keys="LineageEdge.source_id",
        back_populates="source_node",
        cascade="all, delete-orphan"
    )
    incoming_edges = relationship(
        "LineageEdge",
        foreign_keys="LineageEdge.target_id",
        back_populates="target_node",
        cascade="all, delete-orphan"
    )


class LineageEdge(Base):
    """血缘边表"""
    __tablename__ = "lineage_edges"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"))
    source_id = Column(UUID(as_uuid=True), ForeignKey("lineage_nodes.id", ondelete="CASCADE"))
    target_id = Column(UUID(as_uuid=True), ForeignKey("lineage_nodes.id", ondelete="CASCADE"))
    relation_type = Column(Enum(RelationType), nullable=False)
    relation_field = Column(String(256))
    weight = Column(Integer, default=1)
    properties = Column(JSONB)
    confidence = Column(DECIMAL(3, 2), default=1.0)
    created_at = Column(DateTime, default=datetime.utcnow)

    # 关联
    project = relationship("Project", back_populates="edges")
    source_node = relationship(
        "LineageNode",
        foreign_keys=[source_id],
        back_populates="outgoing_edges"
    )
    target_node = relationship(
        "LineageNode",
        foreign_keys=[target_id],
        back_populates="incoming_edges"
    )


class AnalysisJob(Base):
    """分析任务表"""
    __tablename__ = "analysis_jobs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id = Column(UUID(as_uuid=True), ForeignKey("projects.id", ondelete="CASCADE"))
    status = Column(Enum(JobStatus), default=JobStatus.PENDING)
    progress = Column(Integer, default=0)
    total_files = Column(Integer)
    processed_files = Column(Integer, default=0)
    error_message = Column(Text)
    result_summary = Column(JSONB)
    started_at = Column(DateTime)
    finished_at = Column(DateTime)
    created_at = Column(DateTime, default=datetime.utcnow)

    # 关联
    project = relationship("Project", back_populates="jobs")
    logs = relationship("AnalysisLog", back_populates="job", cascade="all, delete-orphan")


class AnalysisLog(Base):
    """分析日志表"""
    __tablename__ = "analysis_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    job_id = Column(UUID(as_uuid=True), ForeignKey("analysis_jobs.id", ondelete="CASCADE"))
    level = Column(String(16))  # INFO, WARN, ERROR
    message = Column(Text)
    file_path = Column(String(1024))
    created_at = Column(DateTime, default=datetime.utcnow)

    # 关联
    job = relationship("AnalysisJob", back_populates="logs")
