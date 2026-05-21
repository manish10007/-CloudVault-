from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from app.database import get_db
from app.models import User, File, Chunk, Node, ActivityLog, NodeStatus
from app.schemas import DashboardStats, ActivityLogOut
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats", response_model=DashboardStats)
def get_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get overall system statistics."""
    total_files = db.query(File).filter(File.user_id == current_user.id).count()
    
    total_size = db.query(func.sum(File.original_size)).filter(
        File.user_id == current_user.id
    ).scalar() or 0
    
    active_nodes = db.query(Node).filter(Node.status == NodeStatus.ACTIVE).count()
    failed_nodes = db.query(Node).filter(Node.status != NodeStatus.ACTIVE).count()
    
    total_chunks = db.query(Chunk).join(File).filter(
        File.user_id == current_user.id,
        Chunk.is_replica == False
    ).count()
    
    replica_chunks = db.query(Chunk).join(File).filter(
        File.user_id == current_user.id,
        Chunk.is_replica == True
    ).count()
    
    total_nodes = active_nodes + failed_nodes
    system_health = (active_nodes / total_nodes * 100) if total_nodes > 0 else 100.0
    
    return DashboardStats(
        total_files=total_files,
        total_size_mb=round(total_size / (1024 * 1024), 2),
        active_nodes=active_nodes,
        failed_nodes=failed_nodes,
        total_chunks=total_chunks,
        replica_chunks=replica_chunks,
        system_health=round(system_health, 1)
    )


@router.get("/activity", response_model=List[ActivityLogOut])
def get_activity(
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get recent activity log."""
    logs = db.query(ActivityLog).order_by(
        ActivityLog.created_at.desc()
    ).limit(limit).all()
    return logs
