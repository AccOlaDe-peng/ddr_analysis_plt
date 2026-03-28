"""
分析任务 API
"""
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
import uuid

from app.core.database import get_db
from app.models.models import Project, AnalysisJob
from app.models.schemas import (
    AnalysisJobResponse, MessageResponse
)
from app.services.lineage_service import LineageService

router = APIRouter(prefix="/analysis", tags=["Analysis"])


@router.post("/projects/{project_id}/analyze", response_model=AnalysisJobResponse)
async def start_analysis(
    project_id: str,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db)
):
    """触发项目分析"""
    project = await db.get(Project, uuid.UUID(project_id))
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Project {project_id} not found"
        )

    # 创建分析任务
    job = AnalysisJob(project_id=project.id)
    db.add(job)
    await db.commit()
    await db.refresh(job)

    # 后台执行分析
    async def run_analysis():
        async with db.begin():
            service = LineageService(db)
            await service.analyze_project(project_id)

    background_tasks.add_task(run_analysis)

    return job


@router.get("/jobs/{job_id}", response_model=AnalysisJobResponse)
async def get_job(
    job_id: str,
    db: AsyncSession = Depends(get_db)
):
    """获取分析任务详情"""
    job = await db.get(AnalysisJob, uuid.UUID(job_id))
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Job {job_id} not found"
        )
    return job


@router.get("/projects/{project_id}/jobs", response_model=List[AnalysisJobResponse])
async def list_jobs(
    project_id: str,
    limit: int = 10,
    db: AsyncSession = Depends(get_db)
):
    """获取项目的分析任务列表"""
    result = await db.execute(
        select(AnalysisJob)
        .where(AnalysisJob.project_id == uuid.UUID(project_id))
        .order_by(AnalysisJob.created_at.desc())
        .limit(limit)
    )
    jobs = result.scalars().all()
    return jobs


@router.delete("/jobs/{job_id}", response_model=MessageResponse)
async def cancel_job(
    job_id: str,
    db: AsyncSession = Depends(get_db)
):
    """取消分析任务"""
    job = await db.get(AnalysisJob, uuid.UUID(job_id))
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Job {job_id} not found"
        )

    if job.status in ["completed", "failed", "cancelled"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot cancel job with status: {job.status}"
        )

    job.status = "cancelled"
    await db.commit()
    return MessageResponse(message=f"Job {job_id} cancelled")
