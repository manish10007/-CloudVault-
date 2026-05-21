import os
import hashlib
import math
from typing import List, Tuple
from sqlalchemy.orm import Session
from app.models import Node, Chunk, File, NodeStatus


CHUNK_SIZE = 1024 * 512  # 512KB chunks


def calculate_file_hash(file_bytes: bytes) -> str:
    """Calculate SHA-256 hash of file content."""
    return hashlib.sha256(file_bytes).hexdigest()


def calculate_chunk_hash(chunk_bytes: bytes) -> str:
    """Calculate SHA-256 hash of a chunk."""
    return hashlib.md5(chunk_bytes).hexdigest()


def get_active_nodes(db: Session) -> List[Node]:
    """Get all active storage nodes."""
    return db.query(Node).filter(Node.status == NodeStatus.ACTIVE).all()


def split_file_into_chunks(file_bytes: bytes, chunk_size: int = CHUNK_SIZE) -> List[bytes]:
    """Split file bytes into chunks of specified size."""
    chunks = []
    total_size = len(file_bytes)
    num_chunks = math.ceil(total_size / chunk_size)
    
    for i in range(num_chunks):
        start = i * chunk_size
        end = min(start + chunk_size, total_size)
        chunks.append(file_bytes[start:end])
    
    return chunks


def distribute_chunks(
    file_id: int,
    filename: str,
    chunks: List[bytes],
    active_nodes: List[Node],
    db: Session
) -> List[Chunk]:
    """Distribute file chunks across active nodes using round-robin strategy."""
    if not active_nodes:
        raise ValueError("No active storage nodes available")
    
    stored_chunks = []
    
    for idx, chunk_data in enumerate(chunks):
        # Round-robin distribution
        node = active_nodes[idx % len(active_nodes)]
        
        # Create chunk filename
        chunk_filename = f"file_{file_id}_chunk_{idx:04d}.bin"
        chunk_path = os.path.join(node.path, chunk_filename)
        
        # Write chunk to disk
        os.makedirs(node.path, exist_ok=True)
        with open(chunk_path, 'wb') as f:
            f.write(chunk_data)
        
        # Record in database
        chunk = Chunk(
            file_id=file_id,
            node_id=node.id,
            chunk_index=idx,
            chunk_path=chunk_path,
            chunk_size=len(chunk_data),
            chunk_hash=calculate_chunk_hash(chunk_data),
            is_replica=False
        )
        db.add(chunk)
        
        # Update node used space
        node.used_space_mb += len(chunk_data) / (1024 * 1024)
        
        stored_chunks.append(chunk)
    
    db.flush()
    return stored_chunks


def create_replicas(
    primary_chunks: List[Chunk],
    active_nodes: List[Node],
    db: Session,
    replica_count: int = 2
) -> List[Chunk]:
    """Create replicas of each chunk on different nodes."""
    if len(active_nodes) < 2:
        return []  # Can't replicate with only one node
    
    replicas = []
    
    for primary_chunk in primary_chunks:
        # Find nodes that don't already have this chunk
        primary_node_id = primary_chunk.node_id
        
        # Get existing replica nodes for this chunk
        existing_replica_nodes = {primary_node_id}
        
        # Select nodes for replicas (avoid primary node)
        candidate_nodes = [n for n in active_nodes if n.id not in existing_replica_nodes]
        
        # Create up to replica_count replicas
        num_replicas = min(replica_count, len(candidate_nodes))
        
        for rep_idx in range(num_replicas):
            replica_node = candidate_nodes[rep_idx % len(candidate_nodes)]
            existing_replica_nodes.add(replica_node.id)
            
            # Read original chunk
            try:
                with open(primary_chunk.chunk_path, 'rb') as f:
                    chunk_data = f.read()
            except FileNotFoundError:
                continue
            
            # Write replica
            replica_filename = f"file_{primary_chunk.file_id}_chunk_{primary_chunk.chunk_index:04d}_replica_{rep_idx}.bin"
            replica_path = os.path.join(replica_node.path, replica_filename)
            
            os.makedirs(replica_node.path, exist_ok=True)
            with open(replica_path, 'wb') as f:
                f.write(chunk_data)
            
            # Record replica in database
            replica = Chunk(
                file_id=primary_chunk.file_id,
                node_id=replica_node.id,
                chunk_index=primary_chunk.chunk_index,
                chunk_path=replica_path,
                chunk_size=primary_chunk.chunk_size,
                chunk_hash=primary_chunk.chunk_hash,
                is_replica=True,
                replica_of=primary_chunk.id
            )
            db.add(replica)
            
            # Update node space
            replica_node.used_space_mb += primary_chunk.chunk_size / (1024 * 1024)
            
            replicas.append(replica)
    
    db.flush()
    return replicas


def reassemble_file(file_id: int, db: Session) -> bytes:
    """Reassemble a file from its chunks (using replicas if primary is unavailable)."""
    # Get all primary chunks for file, ordered by index
    file_chunks = (
        db.query(Chunk)
        .filter(Chunk.file_id == file_id, Chunk.is_replica == False)
        .order_by(Chunk.chunk_index)
        .all()
    )
    
    file_data = bytearray()
    
    for chunk in file_chunks:
        chunk_data = None
        
        # Try primary chunk first
        if os.path.exists(chunk.chunk_path):
            with open(chunk.chunk_path, 'rb') as f:
                chunk_data = f.read()
        else:
            # Find a valid replica
            replicas = (
                db.query(Chunk)
                .filter(
                    Chunk.file_id == file_id,
                    Chunk.chunk_index == chunk.chunk_index,
                    Chunk.is_replica == True
                )
                .all()
            )
            for replica in replicas:
                if os.path.exists(replica.chunk_path):
                    with open(replica.chunk_path, 'rb') as f:
                        chunk_data = f.read()
                    break
        
        if chunk_data is None:
            raise ValueError(f"Cannot find chunk {chunk.chunk_index} for file {file_id}")
        
        file_data.extend(chunk_data)
    
    return bytes(file_data)
