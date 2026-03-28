"""
血缘查询 API
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional

from app.core.database import get_db
from app.models.schemas import GraphData, NodeDetail, MessageResponse
from app.services.lineage_service import LineageService

router = APIRouter(prefix="/lineage", tags=["Lineage"])


@router.get("/projects/{project_id}/graph", response_model=GraphData)
async def get_graph(
    project_id: str,
    node_types: Optional[List[str]] = Query(None),
    modules: Optional[List[str]] = Query(None),
    search: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db)
):
    """
    获取项目的血缘图谱数据

    - **node_types**: 过滤节点类型
    - **modules**: 过滤模块
    - **search**: 搜索节点名称
    """
    service = LineageService(db)
    data = await service.get_graph_data(
        project_id,
        node_types=node_types,
        modules=modules,
        search=search
    )
    return GraphData(
        nodes=data["nodes"],
        edges=data["edges"],
        statistics={
            "totalNodes": len(data["nodes"]),
            "totalEdges": len(data["edges"]),
        }
    )


@router.get("/nodes/{node_id}", response_model=NodeDetail)
async def get_node_detail(
    node_id: str,
    db: AsyncSession = Depends(get_db)
):
    """获取节点详情，包含上下游血缘关系"""
    service = LineageService(db)
    data = await service.get_node_detail(node_id)
    if not data:
        raise HTTPException(status_code=404, detail=f"Node {node_id} not found")
    return data


@router.get("/nodes/{node_id}/upstream")
async def get_upstream(
    node_id: str,
    depth: int = Query(3, ge=1, le=10),
    db: AsyncSession = Depends(get_db)
):
    """获取节点的上游血缘（数据来源）"""
    service = LineageService(db)
    detail = await service.get_node_detail(node_id)
    if not detail:
        raise HTTPException(status_code=404, detail=f"Node {node_id} not found")
    return {
        "nodeId": node_id,
        "upstreamNodes": detail["upstreamNodes"],
        "depth": depth
    }


@router.get("/nodes/{node_id}/downstream")
async def get_downstream(
    node_id: str,
    depth: int = Query(3, ge=1, le=10),
    db: AsyncSession = Depends(get_db)
):
    """获取节点的下游血缘（数据去向）"""
    service = LineageService(db)
    detail = await service.get_node_detail(node_id)
    if not detail:
        raise HTTPException(status_code=404, detail=f"Node {node_id} not found")
    return {
        "nodeId": node_id,
        "downstreamNodes": detail["downstreamNodes"],
        "depth": depth
    }


@router.get("/projects/{project_id}/statistics")
async def get_statistics(
    project_id: str,
    db: AsyncSession = Depends(get_db)
):
    """获取项目的统计数据"""
    service = LineageService(db)
    graph_data = await service.get_graph_data(project_id)

    # 计算统计数据
    nodes = graph_data["nodes"]
    edges = graph_data["edges"]

    # 按类型统计
    type_stats = {}
    for node in nodes:
        t = node["type"]
        type_stats[t] = type_stats.get(t, 0) + 1

    # 按模块统计
    module_stats = {}
    for node in nodes:
        m = node.get("module") or "unknown"
        module_stats[m] = module_stats.get(m, 0) + 1

    # 高入度节点（被依赖最多）
    in_degree = {}
    for edge in edges:
        target = edge["target"]
        in_degree[target] = in_degree.get(target, 0) + 1

    top_depended = sorted(
        [{"id": k, "count": v} for k, v in in_degree.items()],
        key=lambda x: x["count"],
        reverse=True
    )[:10]

    # 高出度节点（依赖最多）
    out_degree = {}
    for edge in edges:
        source = edge["source"]
        out_degree[source] = out_degree.get(source, 0) + 1

    top_depending = sorted(
        [{"id": k, "count": v} for k, v in out_degree.items()],
        key=lambda x: x["count"],
        reverse=True
    )[:10]

    return {
        "nodeCount": len(nodes),
        "edgeCount": len(edges),
        "nodeTypes": type_stats,
        "modules": module_stats,
        "topDepended": top_depended,
        "topDepending": top_depending,
    }
