# ☁️ CloudVault – Distributed File Storage with Automated Disaster Recovery

A full-stack cloud storage simulation demonstrating distributed systems concepts: file chunking, data replication, fault tolerance, and automated disaster recovery.

---

## 📐 System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENT BROWSER                          │
│         React + TypeScript + Tailwind + Framer Motion           │
└────────────────────────┬────────────────────────────────────────┘
                         │ HTTP/REST (JWT Auth)
┌────────────────────────▼────────────────────────────────────────┐
│                       FastAPI BACKEND                           │
│   ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐   │
│   │  /auth   │  │  /files  │  │  /nodes  │  │  /dashboard  │   │
│   └──────────┘  └────┬─────┘  └────┬─────┘  └──────────────┘   │
│                      │             │                             │
│   ┌──────────────────▼─────────────▼──────────────────────────┐ │
│   │           Services Layer                                   │ │
│   │  ChunkingService │ ReplicationService │ RecoveryService    │ │
│   └──────────────────┬─────────────────────────────────────────┘ │
│                      │                                          │
│   ┌──────────────────▼──────────────────────────────────────┐  │
│   │                  SQLite Database                         │  │
│   │   users │ files │ chunks │ nodes │ activity_logs        │  │
│   └─────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                         │ File I/O
┌────────────────────────▼────────────────────────────────────────┐
│                    STORAGE LAYER (6 Nodes)                      │
│  ┌────────┐  ┌────────┐  ┌────────┐  ┌────────┐  ┌────────┐    │
│  │ node1  │  │ node2  │  │ node3  │  │ node4  │  │ node5  │    │
│  │ 1024MB │  │ 1024MB │  │ 1024MB │  │ 2048MB │  │ 2048MB │    │
│  └────────┘  └────────┘  └────────┘  └────────┘  └────────┘    │
│  ┌────────┐                                                      │
│  │ node6  │                                                      │
│  │  512MB │                                                      │
│  └────────┘                                                      │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔧 How File Chunking Works

When a file is uploaded, the system:

1. **Reads** the full file into memory
2. **Calculates** a SHA-256 hash of the entire file for integrity verification
3. **Splits** the file into 512KB chunks using the formula:
   ```
   num_chunks = ceil(file_size / 512KB)
   chunk[i] = file_bytes[i*512KB : (i+1)*512KB]
   ```
4. **Distributes** chunks across active nodes using **round-robin** strategy:
   - Chunk 0 → Node 1
   - Chunk 1 → Node 2
   - Chunk 2 → Node 3
   - Chunk 3 → Node 4
   - Chunk 4 → Node 5
   - Chunk 5 → Node 6
   - Chunk 6 → Node 1 (cycles back)
5. **Records** each chunk's metadata (path, hash, size, node_id) in the database
6. **Creates** 2 replicas per chunk on different nodes

```
File (2.1MB)              Chunks                  Nodes
─────────────    ───────────────────────────    ──────────────
                 ┌─ chunk_0 (512KB) ─────────→  node1
                 ├─ chunk_1 (512KB) ─────────→  node2
my_file.zip  ──→ ├─ chunk_2 (512KB) ─────────→  node3
                 ├─ chunk_3 (512KB) ─────────→  node4
                 └─ chunk_4 (100KB) ─────────→  node5
```

---

## 🔁 Replication Strategy

After primary distribution, **2 replicas** are created for each chunk:

- Each replica is placed on a **different node** than the primary
- The replication algorithm tracks all nodes holding a chunk and avoids duplicating on the same node
- Replica metadata includes a `replica_of` foreign key pointing to the primary chunk

```
Primary Chunk        Replica 1           Replica 2
─────────────────    ─────────────────   ─────────────────
chunk_0 on node1 →  replica on node2  + replica on node3
chunk_1 on node2 →  replica on node3  + replica on node4
chunk_2 on node3 →  replica on node4  + replica on node5
```

This ensures that **up to 2 simultaneous node failures** can be tolerated without data loss.

---

## 🚨 Disaster Recovery Workflow

When a node is marked as "failed" (via the UI toggle):

```
Node Failure Detected
        │
        ▼
Identify affected primary chunks on failed node
        │
        ▼
For each primary chunk:
  └── Find valid replica on healthy node
      ├── [SUCCESS] Read replica bytes
      │       │
      │       ▼
      │   Select target node (least used)
      │       │
      │       ▼
      │   Write recovered chunk to new node
      │       │
      │       ▼
      │   Update DB: chunk.node_id = new_node
      │       │
      │       ▼
      │   Log: CHUNK_RECOVERED
      │
      └── [FAIL] Log: CHUNK_UNRECOVERABLE
        │
        ▼
Update file health statuses
        │
        ▼
Reset failed node's used_space to 0
        │
        ▼
Log: RECOVERY_COMPLETE with summary
```

**File Health States:**
- `healthy` — all chunks accessible
- `degraded` — some chunks missing but recoverable
- `recovering` — recovery in progress
- `lost` — chunks unrecoverable (all copies gone)

---

## 🚀 Setup Instructions

### Prerequisites
- Python 3.9+
- Node.js 18+
- npm or yarn

### 1. Clone & Setup

```bash
git clone <repo-url>
cd cloudvault
```

### 2. Backend Setup

```bash
cd backend

# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate       # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start the server (auto-initializes DB and storage nodes)
uvicorn app.main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`
Interactive docs: `http://localhost:8000/docs`

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start dev server
npm run dev
```

The UI will be available at `http://localhost:5173`

### 4. First Use

1. Navigate to `http://localhost:5173`
2. Click "Create Account" and register
3. Upload a file from the **Files** page
4. View chunk distribution in the file details
5. Go to **Storage Nodes** and toggle a node to "fail"
6. Watch the automatic recovery happen in real-time
7. Check the **Dashboard** for system health updates

---

## 📡 API Documentation

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/register` | Register new user |
| POST | `/auth/login` | Login and get JWT |
| GET | `/auth/me` | Get current user |

**Register/Login Response:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "user": {
    "id": 1,
    "username": "alice",
    "email": "alice@example.com",
    "created_at": "2024-01-01T00:00:00Z"
  }
}
```

### Files

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/files/upload` | Upload file (multipart) |
| GET | `/files/` | List user's files |
| GET | `/files/{id}` | Get file with chunk details |
| GET | `/files/{id}/download` | Download reassembled file |
| DELETE | `/files/{id}` | Delete file + all chunks |

### Storage Nodes

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/nodes/` | List all nodes with status |
| GET | `/nodes/{id}` | Get node details |
| POST | `/nodes/{id}/toggle-fail` | Toggle node failure/restore |
| GET | `/nodes/{id}/chunks` | List chunks on node |

### Dashboard

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/dashboard/stats` | System statistics |
| GET | `/dashboard/activity` | Recent activity log |

**All endpoints (except auth) require:**
```
Authorization: Bearer <token>
```

---

## 🗄️ Database Schema

```sql
CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    username VARCHAR UNIQUE NOT NULL,
    email VARCHAR UNIQUE NOT NULL,
    password_hash VARCHAR NOT NULL,
    created_at DATETIME DEFAULT NOW
);

CREATE TABLE nodes (
    id INTEGER PRIMARY KEY,
    name VARCHAR UNIQUE NOT NULL,
    path VARCHAR NOT NULL,
    status VARCHAR DEFAULT 'active',
    capacity_mb FLOAT DEFAULT 1024,
    used_space_mb FLOAT DEFAULT 0
);

CREATE TABLE files (
    id INTEGER PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    filename VARCHAR NOT NULL,
    original_filename VARCHAR NOT NULL,
    original_size INTEGER NOT NULL,
    mime_type VARCHAR,
    chunk_count INTEGER DEFAULT 0,
    file_hash VARCHAR,
    upload_date DATETIME DEFAULT NOW,
    status VARCHAR DEFAULT 'healthy'
);

CREATE TABLE chunks (
    id INTEGER PRIMARY KEY,
    file_id INTEGER REFERENCES files(id) ON DELETE CASCADE,
    node_id INTEGER REFERENCES nodes(id),
    chunk_index INTEGER NOT NULL,
    chunk_path VARCHAR NOT NULL,
    chunk_size INTEGER DEFAULT 0,
    chunk_hash VARCHAR,
    is_replica BOOLEAN DEFAULT FALSE,
    replica_of INTEGER REFERENCES chunks(id),
    created_at DATETIME DEFAULT NOW
);

CREATE TABLE activity_logs (
    id INTEGER PRIMARY KEY,
    event_type VARCHAR NOT NULL,
    description VARCHAR NOT NULL,
    user_id INTEGER,
    file_id INTEGER,
    node_id INTEGER,
    created_at DATETIME DEFAULT NOW
);
```

---

## 📁 Project Structure

```
cloudvault/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, startup, CORS
│   │   ├── database.py          # SQLAlchemy engine + session
│   │   ├── models/
│   │   │   └── models.py        # User, Node, File, Chunk, ActivityLog
│   │   ├── schemas/
│   │   │   └── schemas.py       # Pydantic request/response models
│   │   ├── routers/
│   │   │   ├── auth.py          # /auth endpoints
│   │   │   ├── files.py         # /files endpoints
│   │   │   ├── nodes.py         # /nodes endpoints
│   │   │   └── dashboard.py     # /dashboard endpoints
│   │   └── services/
│   │       ├── auth_service.py   # JWT, password hashing
│   │       ├── chunking_service.py # File splitting, distribution
│   │       └── recovery_service.py # Node failure + recovery
│   └── requirements.txt
│
├── storage/
│   ├── node1/   # Simulated storage node 1 (1024MB)
│   ├── node2/   # Simulated storage node 2 (1024MB)
│   ├── node3/   # Simulated storage node 3 (1024MB)
│   ├── node4/   # Simulated storage node 4 (2048MB)
│   ├── node5/   # Simulated storage node 5 (2048MB)
│   └── node6/   # Simulated storage node 6 (512MB)
│
└── frontend/
    ├── src/
    │   ├── App.tsx              # Router + Auth provider
    │   ├── main.tsx             # React entry point
    │   ├── index.css            # Tailwind + custom styles
    │   ├── types/index.ts       # TypeScript interfaces
    │   ├── services/api.ts      # Axios API layer
    │   ├── hooks/useAuth.tsx    # Auth context + hook
    │   ├── components/
    │   │   └── Layout.tsx       # Sidebar nav + header
    │   └── pages/
    │       ├── LoginPage.tsx    # Login form
    │       ├── RegisterPage.tsx # Registration form
    │       ├── DashboardPage.tsx # Stats, nodes overview, activity
    │       ├── FilesPage.tsx    # File upload, list, manage
    │       └── NodesPage.tsx    # Node management + recovery
    ├── package.json
    ├── vite.config.ts
    └── tailwind.config.js
```

---

## 🛡️ Security Features

- **JWT Authentication** — HS256 signed tokens, 24h expiry
- **bcrypt Password Hashing** — Industry standard cost factor
- **Protected Routes** — All data endpoints require valid token
- **User Data Isolation** — Users can only access their own files
- **Input Validation** — Pydantic schemas validate all requests

---

## 🔮 Future Improvements

1. **Erasure Coding** — Replace simple replication with Reed-Solomon erasure coding for more efficient storage
2. **Consistent Hashing** — Use a ring-based hash for smarter chunk distribution
3. **Real Network Nodes** — Connect to actual remote servers via SSH/SFTP
4. **End-to-End Encryption** — Encrypt chunks before storage
5. **Deduplication** — Skip uploading duplicate chunks using content-addressed storage
6. **RAID-like Parity** — Add parity chunks for XOR-based recovery
7. **WebSocket Updates** — Real-time push updates instead of polling
8. **Multi-tenant Isolation** — Virtual node partitioning per user
9. **Object Versioning** — Keep previous versions of updated files
10. **Tiered Storage** — Hot/cold tier migration based on access patterns

---

## 📊 Performance Characteristics

| Operation | Complexity | Notes |
|-----------|-----------|-------|
| Upload (n bytes) | O(n/chunk_size × replicas) | 3× storage overhead |
| Download | O(chunk_count) | Sequential read |
| Node failure recovery | O(chunks_on_node) | Proportional to node usage |
| File listing | O(1) | DB index lookup |
| Chunk lookup | O(log n) | Indexed by file_id + chunk_index |

---

*Built with FastAPI, React, SQLAlchemy, and Tailwind CSS.*
*Designed to demonstrate distributed systems principles in a runnable local environment.*
