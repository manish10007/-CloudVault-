from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime


# Auth Schemas
class UserCreate(BaseModel):
    username: str
    email: str
    password: str


class UserLogin(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    id: int
    username: str
    email: str
    created_at: datetime

    class Config:
        orm_mode = True


class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserOut


# Node Schemas
class NodeOut(BaseModel):
    id: int
    name: str
    path: str
    status: str
    capacity_mb: float
    used_space_mb: float
    chunk_count: Optional[int] = 0

    class Config:
        orm_mode = True


# Chunk Schemas
class ChunkOut(BaseModel):
    id: int
    file_id: int
    node_id: int
    chunk_index: int
    chunk_path: str
    chunk_size: int
    is_replica: bool
    created_at: datetime

    class Config:
        orm_mode = True


# File Schemas
class FileOut(BaseModel):
    id: int
    user_id: int
    filename: str
    original_filename: str
    original_size: int
    mime_type: str
    chunk_count: int
    file_hash: Optional[str]
    upload_date: datetime
    status: str
    chunks: Optional[List[ChunkOut]] = []

    class Config:
        orm_mode = True


class FileListOut(BaseModel):
    id: int
    filename: str
    original_filename: str
    original_size: int
    mime_type: str
    chunk_count: int
    upload_date: datetime
    status: str

    class Config:
        orm_mode = True


# Dashboard Schemas
class DashboardStats(BaseModel):
    total_files: int
    total_size_mb: float
    active_nodes: int
    failed_nodes: int
    total_chunks: int
    replica_chunks: int
    system_health: float


# Activity Log Schemas
class ActivityLogOut(BaseModel):
    id: int
    event_type: str
    description: str
    user_id: Optional[int]
    file_id: Optional[int]
    node_id: Optional[int]
    created_at: datetime

    class Config:
        orm_mode = True
