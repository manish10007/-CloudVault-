from sqlalchemy import Column, Integer, String, DateTime, Boolean, Float, ForeignKey, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base
import enum


class NodeStatus(str, enum.Enum):
    ACTIVE = "active"
    FAILED = "failed"
    DEGRADED = "degraded"


class FileStatus(str, enum.Enum):
    HEALTHY = "healthy"
    DEGRADED = "degraded"
    RECOVERING = "recovering"
    LOST = "lost"


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    files = relationship("File", back_populates="owner")


class Node(Base):
    __tablename__ = "nodes"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    path = Column(String, nullable=False)
    status = Column(String, default=NodeStatus.ACTIVE)
    capacity_mb = Column(Float, default=1024.0)
    used_space_mb = Column(Float, default=0.0)

    chunks = relationship("Chunk", back_populates="node")


class File(Base):
    __tablename__ = "files"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    filename = Column(String, nullable=False)
    original_filename = Column(String, nullable=False)
    original_size = Column(Integer, nullable=False)
    mime_type = Column(String, default="application/octet-stream")
    chunk_count = Column(Integer, default=0)
    file_hash = Column(String, nullable=True)
    upload_date = Column(DateTime(timezone=True), server_default=func.now())
    status = Column(String, default=FileStatus.HEALTHY)

    owner = relationship("User", back_populates="files")
    chunks = relationship("Chunk", back_populates="file", cascade="all, delete-orphan")


class Chunk(Base):
    __tablename__ = "chunks"

    id = Column(Integer, primary_key=True, index=True)
    file_id = Column(Integer, ForeignKey("files.id"), nullable=False)
    node_id = Column(Integer, ForeignKey("nodes.id"), nullable=False)
    chunk_index = Column(Integer, nullable=False)
    chunk_path = Column(String, nullable=False)
    chunk_size = Column(Integer, default=0)
    chunk_hash = Column(String, nullable=True)
    is_replica = Column(Boolean, default=False)
    replica_of = Column(Integer, ForeignKey("chunks.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    file = relationship("File", back_populates="chunks")
    node = relationship("Node", back_populates="chunks")


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id = Column(Integer, primary_key=True, index=True)
    event_type = Column(String, nullable=False)
    description = Column(String, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    file_id = Column(Integer, ForeignKey("files.id"), nullable=True)
    node_id = Column(Integer, ForeignKey("nodes.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
