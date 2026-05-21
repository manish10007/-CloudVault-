import os
import logging
from typing import List
from sqlalchemy.orm import Session
from app.models import Node, Chunk, File, ActivityLog, NodeStatus, FileStatus

logger = logging.getLogger(__name__)


def log_activity(db: Session, event_type: str, description: str,
                 user_id=None, file_id=None, node_id=None):
    """Log an activity event."""
    log = ActivityLog(
        event_type=event_type,
        description=description,
        user_id=user_id,
        file_id=file_id,
        node_id=node_id
    )
    db.add(log)
    db.flush()


def handle_node_failure(node_id: int, db: Session) -> dict:
    """
    Handle node failure: identify affected chunks and recover from replicas.
    Returns recovery report.
    """
    node = db.query(Node).filter(Node.id == node_id).first()
    if not node:
        raise ValueError(f"Node {node_id} not found")

    # Mark node as failed
    node.status = NodeStatus.FAILED
    
    log_activity(db, "NODE_FAILURE", f"Node {node.name} has failed. Starting recovery process.", node_id=node_id)
    
    # Find all primary chunks on this node
    affected_primary_chunks = (
        db.query(Chunk)
        .filter(Chunk.node_id == node_id, Chunk.is_replica == False)
        .all()
    )
    
    # Find all replica chunks on this node  
    affected_replica_chunks = (
        db.query(Chunk)
        .filter(Chunk.node_id == node_id, Chunk.is_replica == True)
        .all()
    )
    
    total_affected = len(affected_primary_chunks) + len(affected_replica_chunks)
    recovered = 0
    failed_recovery = 0
    affected_files = set()
    
    # Get active nodes for redistribution
    active_nodes = db.query(Node).filter(
        Node.status == NodeStatus.ACTIVE,
        Node.id != node_id
    ).all()
    
    if not active_nodes:
        log_activity(db, "RECOVERY_FAILED", "No active nodes available for recovery.", node_id=node_id)
        return {"recovered": 0, "failed": total_affected, "message": "No active nodes for recovery"}
    
    # Recover primary chunks from replicas
    for primary_chunk in affected_primary_chunks:
        affected_files.add(primary_chunk.file_id)
        
        # Find a valid replica not on the failed node
        replica = (
            db.query(Chunk)
            .filter(
                Chunk.file_id == primary_chunk.file_id,
                Chunk.chunk_index == primary_chunk.chunk_index,
                Chunk.is_replica == True,
                Chunk.node_id != node_id
            )
            .first()
        )
        
        if replica and os.path.exists(replica.chunk_path):
            # Promote replica or redistribute to a new node
            # Pick best target node (least used)
            target_node = min(active_nodes, key=lambda n: n.used_space_mb)
            
            # Read from replica
            with open(replica.chunk_path, 'rb') as f:
                chunk_data = f.read()
            
            # Write to new primary location
            new_filename = f"file_{primary_chunk.file_id}_chunk_{primary_chunk.chunk_index:04d}_recovered.bin"
            new_path = os.path.join(target_node.path, new_filename)
            os.makedirs(target_node.path, exist_ok=True)
            
            with open(new_path, 'wb') as f:
                f.write(chunk_data)
            
            # Update chunk record
            primary_chunk.node_id = target_node.id
            primary_chunk.chunk_path = new_path
            target_node.used_space_mb += len(chunk_data) / (1024 * 1024)
            
            recovered += 1
            log_activity(db, "CHUNK_RECOVERED",
                        f"Chunk {primary_chunk.chunk_index} of file {primary_chunk.file_id} recovered to {target_node.name}",
                        file_id=primary_chunk.file_id, node_id=target_node.id)
        else:
            failed_recovery += 1
            log_activity(db, "CHUNK_UNRECOVERABLE",
                        f"Chunk {primary_chunk.chunk_index} of file {primary_chunk.file_id} could not be recovered",
                        file_id=primary_chunk.file_id)
    
    # Handle replica chunks on failed node - remove records (data is lost, but primary exists)
    for replica_chunk in affected_replica_chunks:
        affected_files.add(replica_chunk.file_id)
        # Mark replica as lost (don't delete record, just update path status)
        # Could create new replicas here, but for simplicity we log it
        log_activity(db, "REPLICA_LOST",
                    f"Replica of chunk {replica_chunk.chunk_index} for file {replica_chunk.file_id} lost on {node.name}",
                    file_id=replica_chunk.file_id, node_id=node_id)
    
    # Update file statuses
    for file_id in affected_files:
        update_file_health(file_id, db)
    
    # Reset node used space
    node.used_space_mb = 0.0
    
    db.commit()
    
    summary = f"Recovery complete: {recovered} chunks recovered, {failed_recovery} unrecoverable from {node.name}"
    log_activity(db, "RECOVERY_COMPLETE", summary, node_id=node_id)
    db.commit()
    
    return {
        "recovered": recovered,
        "failed": failed_recovery,
        "affected_files": len(affected_files),
        "message": summary
    }


def handle_node_restore(node_id: int, db: Session) -> dict:
    """Handle node restoration - bring node back online."""
    node = db.query(Node).filter(Node.id == node_id).first()
    if not node:
        raise ValueError(f"Node {node_id} not found")
    
    node.status = NodeStatus.ACTIVE
    log_activity(db, "NODE_RESTORED", f"Node {node.name} has been restored to active status.", node_id=node_id)
    db.commit()
    
    return {"message": f"Node {node.name} restored successfully"}


def update_file_health(file_id: int, db: Session):
    """Check and update file health status based on chunk availability."""
    file = db.query(File).filter(File.id == file_id).first()
    if not file:
        return
    
    primary_chunks = db.query(Chunk).filter(
        Chunk.file_id == file_id,
        Chunk.is_replica == False
    ).all()
    
    missing = 0
    for chunk in primary_chunks:
        if not os.path.exists(chunk.chunk_path):
            # Check if replica exists
            replica = db.query(Chunk).filter(
                Chunk.file_id == file_id,
                Chunk.chunk_index == chunk.chunk_index,
                Chunk.is_replica == True
            ).first()
            if not replica or not os.path.exists(replica.chunk_path):
                missing += 1
    
    if missing == 0:
        file.status = FileStatus.HEALTHY
    elif missing < len(primary_chunks):
        file.status = FileStatus.DEGRADED
    else:
        file.status = FileStatus.LOST
