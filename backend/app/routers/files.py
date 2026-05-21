import os
import mimetypes
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File as FastAPIFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.models import User, File, Chunk, ActivityLog, Node, NodeStatus
from app.schemas import FileOut, FileListOut
from app.services.auth_service import get_current_user
from app.services.chunking_service import (
    split_file_into_chunks, distribute_chunks,
    create_replicas, get_active_nodes,
    calculate_file_hash, reassemble_file
)
from app.services.recovery_service import log_activity
import io

router = APIRouter(prefix="/files", tags=["Files"])


@router.post("/upload", response_model=FileOut, status_code=status.HTTP_201_CREATED)
async def upload_file(
    file: UploadFile = FastAPIFile(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Upload a file and distribute across storage nodes."""
    # Read file content
    file_bytes = await file.read()
    file_size = len(file_bytes)
    
    if file_size == 0:
        raise HTTPException(status_code=400, detail="Empty file not allowed")
    
    # Get active nodes
    active_nodes = get_active_nodes(db)
    if not active_nodes:
        raise HTTPException(status_code=503, detail="No active storage nodes available")
    
    # Calculate file hash
    file_hash = calculate_file_hash(file_bytes)
    
    # Detect MIME type
    mime_type, _ = mimetypes.guess_type(file.filename)
    if not mime_type:
        mime_type = "application/octet-stream"
    
    # Create file record
    db_file = File(
        user_id=current_user.id,
        filename=file.filename,
        original_filename=file.filename,
        original_size=file_size,
        mime_type=mime_type,
        file_hash=file_hash,
        status="healthy"
    )
    db.add(db_file)
    db.flush()  # Get the ID
    
    # Split into chunks
    chunks_data = split_file_into_chunks(file_bytes)
    db_file.chunk_count = len(chunks_data)
    
    # Distribute chunks across nodes
    primary_chunks = distribute_chunks(
        file_id=db_file.id,
        filename=file.filename,
        chunks=chunks_data,
        active_nodes=active_nodes,
        db=db
    )
    
    # Create replicas
    create_replicas(primary_chunks, active_nodes, db, replica_count=2)
    
    db.commit()
    db.refresh(db_file)
    
    log_activity(
        db, "FILE_UPLOAD",
        f"File '{file.filename}' ({file_size} bytes) uploaded in {len(chunks_data)} chunks",
        user_id=current_user.id, file_id=db_file.id
    )
    db.commit()
    
    return db_file


@router.get("/", response_model=List[FileListOut])
def list_files(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all files for current user."""
    files = db.query(File).filter(File.user_id == current_user.id).order_by(File.upload_date.desc()).all()
    return files


@router.get("/{file_id}", response_model=FileOut)
def get_file(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get file details including chunk info."""
    file = db.query(File).filter(File.id == file_id, File.user_id == current_user.id).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    return file


@router.get("/{file_id}/download")
def download_file(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Download and reassemble a file from chunks."""
    file = db.query(File).filter(File.id == file_id, File.user_id == current_user.id).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    
    try:
        file_data = reassemble_file(file_id, db)
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))
    
    log_activity(
        db, "FILE_DOWNLOAD",
        f"File '{file.filename}' downloaded by user {current_user.username}",
        user_id=current_user.id, file_id=file_id
    )
    db.commit()
    
    return StreamingResponse(
        io.BytesIO(file_data),
        media_type=file.mime_type,
        headers={"Content-Disposition": f'attachment; filename="{file.original_filename}"'}
    )


@router.delete("/{file_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_file(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Delete a file and all its chunks."""
    file = db.query(File).filter(File.id == file_id, File.user_id == current_user.id).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    
    # Delete all chunks from disk
    chunks = db.query(Chunk).filter(Chunk.file_id == file_id).all()
    for chunk in chunks:
        # Update node used space
        node = db.query(Node).filter(Node.id == chunk.node_id).first()
        if node:
            node.used_space_mb = max(0, node.used_space_mb - chunk.chunk_size / (1024 * 1024))
        
        # Delete file from disk
        if os.path.exists(chunk.chunk_path):
            os.remove(chunk.chunk_path)
    
    log_activity(
        db, "FILE_DELETE",
        f"File '{file.filename}' deleted by user {current_user.username}",
        user_id=current_user.id, file_id=file_id
    )
    
    # Delete from DB (cascade deletes chunks)
    db.delete(file)
    db.commit()
