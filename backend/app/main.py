from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from app.database import engine, SessionLocal, Base
from app.models.models import User, Node, File, Chunk, ActivityLog
from app.routers.auth import router as auth_router
from app.routers.files import router as files_router
from app.routers.nodes import router as nodes_router
from app.routers.dashboard import router as dashboard_router
import os

# Create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="CloudVault API",
    description="Distributed File Storage with Automated Disaster Recovery",
    version="1.0.0"
)

limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS & Security Headers
allowed_origins = ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174"]
origins_env = os.getenv("ALLOWED_ORIGINS")
if origins_env:
    allowed_origins.extend([origin.strip() for origin in origins_env.split(",")])
else:
    allowed_origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response

# Include routers
app.include_router(auth_router)
app.include_router(files_router)
app.include_router(nodes_router)
app.include_router(dashboard_router)


def initialize_nodes():
    """Initialize the 6 storage nodes if they don't exist."""
    db = SessionLocal()
    try:
        existing = db.query(Node).count()
        if existing == 0:
            base_storage = os.getenv("STORAGE_BASE_DIR")
            if not base_storage:
                base_storage = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "..", "storage")
            
            nodes_config = [
                {"name": "node1", "path": os.path.abspath(os.path.join(base_storage, "node1")), "capacity_mb": 1024},
                {"name": "node2", "path": os.path.abspath(os.path.join(base_storage, "node2")), "capacity_mb": 1024},
                {"name": "node3", "path": os.path.abspath(os.path.join(base_storage, "node3")), "capacity_mb": 1024},
                {"name": "node4", "path": os.path.abspath(os.path.join(base_storage, "node4")), "capacity_mb": 2048},
                {"name": "node5", "path": os.path.abspath(os.path.join(base_storage, "node5")), "capacity_mb": 2048},
                {"name": "node6", "path": os.path.abspath(os.path.join(base_storage, "node6")), "capacity_mb": 512},
            ]
            
            for nc in nodes_config:
                os.makedirs(nc["path"], exist_ok=True)
                node = Node(
                    name=nc["name"],
                    path=nc["path"],
                    capacity_mb=nc["capacity_mb"],
                    used_space_mb=0.0,
                    status="active"
                )
                db.add(node)
            
            db.commit()
            print("✅ Storage nodes initialized")
    finally:
        db.close()


@app.on_event("startup")
async def startup_event():
    initialize_nodes()
    print("🚀 CloudVault API started")


@app.get("/")
def root():
    return {"message": "CloudVault API - Distributed File Storage", "version": "1.0.0"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}
