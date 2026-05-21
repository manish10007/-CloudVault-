from fastapi import APIRouter, HTTPException, Depends, status
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.models import User, Node, Chunk, NodeStatus
from app.schemas import NodeOut, ChunkOut
from app.services.auth_service import get_current_user
from app.services.recovery_service import handle_node_failure, handle_node_restore

router = APIRouter(prefix="/nodes", tags=["Storage Nodes"])


@router.get("/", response_model=List[NodeOut])
def list_nodes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all storage nodes with their status."""
    nodes = db.query(Node).all()
    result = []
    for node in nodes:
        chunk_count = db.query(Chunk).filter(Chunk.node_id == node.id).count()
        node_out = NodeOut(
            id=node.id,
            name=node.name,
            path=node.path,
            status=node.status,
            capacity_mb=node.capacity_mb,
            used_space_mb=node.used_space_mb,
            chunk_count=chunk_count
        )
        result.append(node_out)
    return result


@router.get("/{node_id}", response_model=NodeOut)
def get_node(
    node_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get details of a specific node."""
    node = db.query(Node).filter(Node.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")
    chunk_count = db.query(Chunk).filter(Chunk.node_id == node_id).count()
    return NodeOut(
        id=node.id, name=node.name, path=node.path,
        status=node.status, capacity_mb=node.capacity_mb,
        used_space_mb=node.used_space_mb, chunk_count=chunk_count
    )


@router.post("/{node_id}/toggle-fail")
def toggle_node_failure(
    node_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Toggle a node between active and failed states (simulates failure)."""
    node = db.query(Node).filter(Node.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")
    
    if node.status == NodeStatus.ACTIVE:
        # Trigger failure and recovery
        result = handle_node_failure(node_id, db)
        return {
            "status": "failed",
            "node": node.name,
            "recovery": result
        }
    else:
        # Restore node
        result = handle_node_restore(node_id, db)
        return {
            "status": "active",
            "node": node.name,
            "message": result["message"]
        }


@router.get("/{node_id}/chunks", response_model=List[ChunkOut])
def get_node_chunks(
    node_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all chunks stored on a specific node."""
    node = db.query(Node).filter(Node.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")
    
    chunks = db.query(Chunk).filter(Chunk.node_id == node_id).all()
    return chunks
