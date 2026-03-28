"""
血缘分析服务
"""
from typing import List, Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
import uuid
import logging

from app.models.models import (
    Project, LineageNode, LineageEdge, AnalysisJob, AnalysisLog,
    NodeType, RelationType, JobStatus
)
from app.services.scanner import CodeScanner, FileInfo
from app.core.ai_client import get_ai_client

logger = logging.getLogger(__name__)


class LineageService:
    """血缘分析服务"""

    def __init__(self, db: AsyncSession):
        self.db = db
        self.ai_client = get_ai_client()

    async def analyze_project(
        self,
        project_id: str,
        scan_config: Optional[Dict[str, Any]] = None,
    ) -> AnalysisJob:
        """
        分析项目，提取血缘关系

        Args:
            project_id: 项目ID
            scan_config: 扫描配置

        Returns:
            分析任务
        """
        # 获取项目
        project = await self.db.get(Project, uuid.UUID(project_id))
        if not project:
            raise ValueError(f"Project {project_id} not found")

        # 创建分析任务
        job = AnalysisJob(
            project_id=project.id,
            status=JobStatus.RUNNING,
            progress=0,
        )
        self.db.add(job)
        await self.db.commit()
        await self.db.refresh(job)

        try:
            # 1. 扫描代码
            await self._log(job, "INFO", f"Starting scan for project: {project.name}")

            config = scan_config or project.scan_config or {}
            scanner = CodeScanner(
                project_path=project.local_path,
                include_patterns=config.get("include"),
                exclude_patterns=config.get("exclude"),
            )

            files = await scanner.scan()
            job.total_files = len(files)
            await self.db.commit()

            await self._log(job, "INFO", f"Found {len(files)} files to analyze")

            # 2. 分块分析
            chunks = scanner.chunk_files(files, chunk_size=30)
            all_results = []

            for i, chunk in enumerate(chunks):
                # 读取文件内容
                file_contents = await scanner.read_files_batch(chunk)

                # 调用AI分析
                result = await self.ai_client.analyze_code_files(file_contents)
                all_results.append(result)

                # 更新进度
                job.processed_files = len(files) - len(files) + (i + 1) * len(chunk)
                job.progress = int((i + 1) / len(chunks) * 80)
                await self.db.commit()

                await self._log(
                    job, "INFO",
                    f"Analyzed chunk {i + 1}/{len(chunks)}, "
                    f"found {len(result.get('nodes', []))} nodes"
                )

            # 3. 合并结果
            merged = self._merge_results(all_results)

            # 4. 存储到数据库
            node_map = await self._save_nodes(project.id, merged.get("nodes", []))
            await self._save_edges(project.id, merged.get("edges", []), node_map)

            # 5. 更新任务状态
            job.status = JobStatus.COMPLETED
            job.progress = 100
            job.result_summary = merged.get("summary", {})
            await self.db.commit()

            await self._log(job, "INFO", f"Analysis completed: {len(node_map)} nodes, {len(merged.get('edges', []))} edges")

        except Exception as e:
            job.status = JobStatus.FAILED
            job.error_message = str(e)
            await self.db.commit()
            await self._log(job, "ERROR", f"Analysis failed: {e}")
            raise

        return job

    async def _save_nodes(
        self,
        project_id: uuid.UUID,
        nodes_data: List[Dict[str, Any]],
    ) -> Dict[str, LineageNode]:
        """保存节点到数据库"""
        node_map = {}

        for node_data in nodes_data:
            # 检查是否已存在
            stmt = select(LineageNode).where(
                LineageNode.project_id == project_id,
                LineageNode.name == node_data.get("name"),
                LineageNode.node_type == NodeType(node_data.get("type", "ENTITY")),
            )
            result = await self.db.execute(stmt)
            existing = result.scalar_one_or_none()

            if existing:
                node_map[node_data.get("id", node_data.get("name"))] = existing
                continue

            node = LineageNode(
                project_id=project_id,
                node_type=NodeType(node_data.get("type", "ENTITY")),
                name=node_data.get("name", ""),
                full_name=node_data.get("fullName"),
                module=node_data.get("module"),
                file_path=node_data.get("filePath"),
                line_number=node_data.get("lineNumber"),
                properties=node_data.get("properties"),
                metadata=node_data.get("metadata"),
            )
            self.db.add(node)
            await self.db.flush()

            node_map[node_data.get("id", node_data.get("name"))] = node

        await self.db.commit()
        return node_map

    async def _save_edges(
        self,
        project_id: uuid.UUID,
        edges_data: List[Dict[str, Any]],
        node_map: Dict[str, LineageNode],
    ):
        """保存边到数据库"""
        for edge_data in edges_data:
            source_key = edge_data.get("source")
            target_key = edge_data.get("target")

            source_node = node_map.get(source_key)
            target_node = node_map.get(target_key)

            if not source_node or not target_node:
                continue

            # 检查是否已存在
            stmt = select(LineageEdge).where(
                LineageEdge.project_id == project_id,
                LineageEdge.source_id == source_node.id,
                LineageEdge.target_id == target_node.id,
            )
            result = await self.db.execute(stmt)
            if result.scalar_one_or_none():
                continue

            edge = LineageEdge(
                project_id=project_id,
                source_id=source_node.id,
                target_id=target_node.id,
                relation_type=RelationType(edge_data.get("relationType", "REFERENCE")),
                relation_field=edge_data.get("relationField"),
                weight=edge_data.get("weight", 1),
                properties=edge_data.get("properties"),
                confidence=edge_data.get("confidence", 1.0),
            )
            self.db.add(edge)

        await self.db.commit()

    def _merge_results(self, results: List[Dict[str, Any]]) -> Dict[str, Any]:
        """合并多个分析结果"""
        merged = {
            "nodes": [],
            "edges": [],
            "summary": {}
        }

        seen_nodes = set()
        seen_edges = set()

        for result in results:
            # 合并节点（去重）
            for node in result.get("nodes", []):
                node_key = f"{node.get('type')}:{node.get('name')}"
                if node_key not in seen_nodes:
                    seen_nodes.add(node_key)
                    merged["nodes"].append(node)

            # 合并边（去重）
            for edge in result.get("edges", []):
                edge_key = f"{edge.get('source')}->{edge.get('target')}"
                if edge_key not in seen_edges:
                    seen_edges.add(edge_key)
                    merged["edges"].append(edge)

        # 生成摘要
        merged["summary"] = {
            "totalNodes": len(merged["nodes"]),
            "totalEdges": len(merged["edges"]),
            "nodeTypes": list(set(n.get("type") for n in merged["nodes"])),
            "modules": list(set(n.get("module") for n in merged["nodes"] if n.get("module"))),
        }

        return merged

    async def _log(
        self,
        job: AnalysisJob,
        level: str,
        message: str,
        file_path: Optional[str] = None,
    ):
        """添加分析日志"""
        log = AnalysisLog(
            job_id=job.id,
            level=level,
            message=message,
            file_path=file_path,
        )
        self.db.add(log)
        await self.db.commit()

    async def get_graph_data(
        self,
        project_id: str,
        node_types: Optional[List[str]] = None,
        modules: Optional[List[str]] = None,
        search: Optional[str] = None,
    ) -> Dict[str, Any]:
        """获取图谱数据"""
        # 查询节点
        node_query = select(LineageNode).where(
            LineageNode.project_id == uuid.UUID(project_id)
        )

        if node_types:
            node_query = node_query.where(
                LineageNode.node_type.in_([NodeType(t) for t in node_types])
            )

        if modules:
            node_query = node_query.where(LineageNode.module.in_(modules))

        if search:
            node_query = node_query.where(
                LineageNode.name.ilike(f"%{search}%")
            )

        nodes_result = await self.db.execute(node_query)
        nodes = nodes_result.scalars().all()

        node_ids = [n.id for n in nodes]

        # 查询边
        edge_query = select(LineageEdge).where(
            LineageEdge.project_id == uuid.UUID(project_id),
            LineageEdge.source_id.in_(node_ids),
            LineageEdge.target_id.in_(node_ids),
        )
        edges_result = await self.db.execute(edge_query)
        edges = edges_result.scalars().all()

        return {
            "nodes": [
                {
                    "id": str(n.id),
                    "type": n.node_type.value,
                    "name": n.name,
                    "fullName": n.full_name,
                    "module": n.module,
                    "filePath": n.file_path,
                    "properties": n.properties,
                }
                for n in nodes
            ],
            "edges": [
                {
                    "id": str(e.id),
                    "source": str(e.source_id),
                    "target": str(e.target_id),
                    "relationType": e.relation_type.value,
                    "relationField": e.relation_field,
                    "confidence": float(e.confidence) if e.confidence else 1.0,
                }
                for e in edges
            ],
        }

    async def get_node_detail(self, node_id: str) -> Dict[str, Any]:
        """获取节点详情"""
        node = await self.db.get(LineageNode, uuid.UUID(node_id))
        if not node:
            return None

        # 查询上下游节点
        upstream_query = select(LineageEdge).where(
            LineageEdge.target_id == node.id
        )
        upstream_result = await self.db.execute(upstream_query)
        upstream_edges = upstream_result.scalars().all()

        downstream_query = select(LineageEdge).where(
            LineageEdge.source_id == node.id
        )
        downstream_result = await self.db.execute(downstream_query)
        downstream_edges = downstream_result.scalars().all()

        # 获取关联节点
        upstream_nodes = []
        for edge in upstream_edges:
            src = await self.db.get(LineageNode, edge.source_id)
            if src:
                upstream_nodes.append({
                    "id": str(src.id),
                    "name": src.name,
                    "type": src.node_type.value,
                    "relation": edge.relation_type.value,
                })

        downstream_nodes = []
        for edge in downstream_edges:
            tgt = await self.db.get(LineageNode, edge.target_id)
            if tgt:
                downstream_nodes.append({
                    "id": str(tgt.id),
                    "name": tgt.name,
                    "type": tgt.node_type.value,
                    "relation": edge.relation_type.value,
                })

        return {
            "id": str(node.id),
            "type": node.node_type.value,
            "name": node.name,
            "fullName": node.full_name,
            "module": node.module,
            "filePath": node.file_path,
            "lineNumber": node.line_number,
            "properties": node.properties,
            "upstreamNodes": upstream_nodes,
            "downstreamNodes": downstream_nodes,
        }
