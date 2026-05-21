# CloudVault – Distributed File Storage & Disaster Recovery Documentation

Welcome to the comprehensive documentation for the **CloudVault** project. CloudVault is a full-stack distributed file storage simulation designed to demonstrate core concepts of distributed systems, including file chunking, replication, fault tolerance, load balancing, and automated disaster recovery, all running in a localized environment.

---

## 1. Project Overview

### Purpose
CloudVault was created to simulate the mechanics of a real-world distributed file system (like Google File System or HDFS) on a single local machine. Instead of uploading files directly to a single server or cloud provider, CloudVault splits files into smaller pieces (chunks), duplicates those chunks for safety (replicas), and spreads them across multiple independent simulated "storage nodes" (represented by local system folders).

### Main Features
- **Secure Authentication**: High-security user sign-up and sign-in utilizing JWT (JSON Web Tokens) and bcrypt password hashing.
- **Dynamic File Chunking**: Files of any size are dynamically divided into fixed-size chunks of 512KB.
- **Round-Robin Chunk Distribution**: Distributes chunks evenly across active storage nodes to balance space utilization.
- **Redundant Replication**: Automatically maintains 3 copies of every chunk (1 primary + 2 replicas) across different nodes, allowing the system to survive up to 2 concurrent node failures.
- **Automated Disaster Recovery**: Real-time simulation of node failure. Disabling a node triggers the automatic location of backup replicas, writing of new chunk copies to other healthy nodes, updating of metadata, and restoring of system health.
- **File Integrity Verification**: Uses SHA-256 hashes for files and MD5 hashes for individual chunks to verify that files are neither corrupted nor altered during transmission, chunking, or reconstruction.
- **Interactive Dashboard**: A modern dashboard display highlighting active/failed storage nodes, total files, storage usage, replication metrics, system health, and real-time activity logs.

---

## 2. Architecture & How It Works

CloudVault is built on a decoupled client-server architecture. The frontend React application interacts with the FastAPI backend over REST APIs, securing access via JWT tokens.

```mermaid
graph TD
    Client[React Frontend / Browser] -->|REST API + JWT| FastAPI[FastAPI Backend]
    
    subgraph FastAPI Backend
        main[main.py: App Entry & Startup] --> auth_router[auth.py]
        main --> files_router[files.py]
        main --> nodes_router[nodes.py]
        main --> dash_router[dashboard.py]
        
        files_router --> chunk_svc[chunking_service.py]
        nodes_router --> rec_svc[recovery_service.py]
        
        chunk_svc --> DB[(SQLite Database)]
        rec_svc --> DB
    end
    
    subgraph Storage Layer
        chunk_svc -->|Write chunks & replicas| Nodes[storage/node1 ... storage/node6]
        rec_svc -->|Read & transfer replicas| Nodes
    end
```

### Core Logic & Algorithms

#### A. File Upload and Chunking Algorithm
1. **Upload Initiation**: The client sends a file using a `multipart/form-data` request to the backend.
2. **Metadata Setup**: The backend reads the file bytes, calculates the overall SHA-256 hash, parses the MIME type, and records the file metadata in the database with a status of `healthy`.
3. **Splitting (Chunking)**: The `ChunkingService` splits the file bytes sequentially into `512KB` chunks:
   $$\text{num\_chunks} = \lceil \frac{\text{file\_size}}{512 \times 1024} \rceil$$
4. **Primary Distribution (Round-Robin)**: The chunks are written to the nodes sequentially in a round-robin order. Chunk `i` goes to node `i % number_of_active_nodes`.
5. **Redundant Replication**: For each chunk, the system identifies the primary node. It filters the remaining active nodes to choose 2 candidate nodes with the lowest utilization to store replica copies. The database maps each replica chunk back to its primary chunk record using a `replica_of` foreign key.

```
File Upload (e.g., 1.2MB) ──> Split into 3 Chunks (512KB, 512KB, 204.8KB)
Chunk 0 (Primary) ──> Node 1 | Replica 0.1 ──> Node 2 | Replica 0.2 ──> Node 3
Chunk 1 (Primary) ──> Node 2 | Replica 1.1 ──> Node 3 | Replica 1.2 ──> Node 4
Chunk 2 (Primary) ──> Node 3 | Replica 2.1 ──> Node 4 | Replica 2.2 ──> Node 5
```

#### B. File Reassembly & Download Algorithm
1. **Request**: The client requests a download for a file ID.
2. **Reconstruction**:
   - The backend queries all primary chunks for the file, ordered by their index (`chunk_index`).
   - For each chunk, the backend attempts to read the file from the primary `chunk_path`.
   - If the file is missing (e.g., its node is offline or the file was deleted), it queries the database for replicas of that chunk index.
   - It iterates through the replicas until it finds a healthy, existing file on disk and reads its bytes.
   - If no primary or replica files are found on disk, the system raises an error indicating the chunk is unrecoverable.
3. **Stream Delivery**: All retrieved chunk bytes are concatenated in memory and streamed back to the client as a `StreamingResponse` with appropriate MIME headers.

#### C. Automated Disaster Recovery Algorithm
When a storage node's status is toggled to `failed` (simulating a drive failure or network disconnect):
1. **Identification**: The backend queries the database for all chunks (primary or replica) currently residing on the failed node.
2. **Primary Chunk Recovery**:
   - For each primary chunk on the failed node, the service finds a healthy replica on an active node.
   - It reads the replica's bytes, selects a new healthy target node (choosing the active node with the least amount of used space to balance the storage load), and writes the recovered chunk to that node.
   - The database is updated: the chunk's `node_id` points to the new node, and the `chunk_path` is updated.
   - If no replica exists or is readable, the recovery fails for that chunk.
3. **Replica Chunk Cleanup**: Chunks on the failed node marked as replicas are logged as lost.
4. **Health Recalculation**:
   - The system checks all files affected by the node failure.
   - If all primary chunks of a file are accessible (either intact or recovered), the file is marked as `healthy`.
   - If some chunks are missing but replicas exist, it is marked as `degraded` or `recovering`.
   - If any chunk has lost all primary and replica copies, the file is marked as `lost`.
5. **Storage Balance**: The failed node's `used_space_mb` is reset to `0.0` in the database.

---

## 3. Technology Stack

### Backend
- **Core Framework**: [FastAPI](https://fastapi.tiangolo.com/) (v0.100.0) - High-performance, asynchronous web framework for building APIs.
- **ASGI Server**: [Uvicorn](https://www.uvicorn.org/) (v0.23.2) - Lightning-fast ASGI server implementation.
- **ORM / Database Engine**: [SQLAlchemy](https://www.sqlalchemy.org/) (v2.0.23) with SQLite (local file database).
- **Authentication**: [python-jose](https://github.com/mpdavis/python-jose) (v3.3.0) for JWT generation/decoding and [bcrypt](https://github.com/pyca/bcrypt/) (passlib v1.7.4) for secure password hashing.
- **Rate Limiting**: [SlowAPI](https://github.com/anti-entropy/slowapi) (v0.1.9) - A rate-limiter for FastAPI to prevent API abuse.
- **Asynchronous File Utility**: `aiofiles` (v23.2.1) and `python-multipart` (v0.0.6) for handling high-performance file uploads.

### Frontend
- **Runtime Environment**: [Node.js](https://nodejs.org/) (v18+)
- **Core Library**: [React](https://react.dev/) (v18.2.0) with [TypeScript](https://www.typescriptlang.org/) (v5.2.2).
- **Build Tool**: [Vite](https://vitejs.dev/) (v5.0.0).
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) (v3.3.5) with PostCSS and Autoprefixer.
- **Animations**: [Framer Motion](https://www.framer.com/motion/) (v10.16.4) for physics-based layout and entry transitions.
- **Icons**: [Lucide React](https://lucide.dev/) (v0.294.0).
- **State Management**: React Context API (`AuthProvider`).
- **Network Client**: [Axios](https://axios-http.com/) (v1.6.2).
- **Notifications**: [React Hot Toast](https://react-hot-toast.com/) (v2.4.1).

---

## 4. Directory Structure

The repository is organized into distinct backend (Python API), frontend (React application), and storage (simulated nodes) spaces:

```
cloudvault/
├── backend/                       # Python FastAPI Backend
│   ├── app/                       # Application Core Source Code
│   │   ├── models/                # Database Models
│   │   │   ├── __init__.py        # Exposes models
│   │   │   └── models.py          # SQLAlchemy Models (User, Node, File, etc.)
│   │   ├── routers/               # API Controllers/Endpoints
│   │   │   ├── __init__.py        # Exposes routers
│   │   │   ├── auth.py            # Registration, Login, Current User
│   │   │   ├── dashboard.py       # Metrics, activity logs
│   │   │   ├── files.py           # Upload, list, download, delete
│   │   │   └── nodes.py           # Cluster monitoring, fail simulation
│   │   ├── schemas/               # Data Transfer Objects
│   │   │   ├── __init__.py        # Exposes schemas
│   │   │   └── schemas.py         # Pydantic Schemas (validation)
│   │   ├── services/              # Core System Logic
│   │   │   ├── __init__.py        # Exposes services
│   │   │   ├── auth_service.py    # JWT, password encryption
│   │   │   ├── chunking_service.py# File split, distribution, reassembly
│   │   │   └── recovery_service.py# Disaster recovery, restore, logs
│   │   ├── database.py            # SQLite Connection and Session Setup
│   │   └── main.py                # App Initialization, CORS, Startup
│   ├── .env                       # Unused template config (AWS/MongoDB references)
│   ├── requirements.txt           # Backend dependency list
│   └── start.sh                   # Backend startup script
│
├── frontend/                      # React SPA Frontend
│   ├── src/                       # Frontend Source Files
│   │   ├── components/            # Shared UI Components
│   │   │   └── Layout.tsx         # Sidebar, header, responsive structure
│   │   ├── hooks/                 # Custom React Hooks
│   │   │   └── useAuth.tsx        # Authentication context & persistence
│   │   ├── pages/                 # Full Page Components
│   │   │   ├── DashboardPage.tsx  # Interactive cluster metrics
│   │   │   ├── FilesPage.tsx      # File manager, drag-and-drop
│   │   │   ├── LoginPage.tsx      # Styled Sign-in page
│   │   │   ├── NodesPage.tsx      # Cluster Topology controller
│   │   │   └── RegisterPage.tsx   # Sign-up page
│   │   ├── services/              # API Connection Layer
│   │   │   └── api.ts             # Axios client configuration & API calls
│   │   ├── types/                 # TypeScript Typing Definitions
│   │   │   └── index.ts           # Shared interfaces (User, Node, Chunk)
│   │   ├── App.tsx                # Client Routing and Providers
│   │   ├── index.css              # Custom Tailwind styles and animations
│   │   └── main.tsx               # Client entry point
│   ├── package.json               # Frontend dependency list
│   ├── postcss.config.js          # CSS transformation setup
│   ├── tailwind.config.js         # Custom design tokens (colors, animations)
│   ├── tsconfig.json              # TypeScript compilation setup
│   ├── vite.config.ts             # Build/Proxy configuration
│   └── start.sh                   # Frontend startup script
│
├── storage/                       # Local directories representing physical nodes
│   ├── node1/                     # Node 1 capacity: 1024MB
│   ├── node2/                     # Node 2 capacity: 1024MB
│   ├── node3/                     # Node 3 capacity: 1024MB
│   ├── node4/                     # Node 4 capacity: 2048MB
│   ├── node5/                     # Node 5 capacity: 2048MB
│   └── node6/                     # Node 6 capacity: 512MB
│
├── project_overview.md            # High-level architecture summary
├── start.sh                       # Root shell script to launch both services
└── README.md                      # General documentation
```

---

## 5. File-by-File Analysis

### Root Files

#### 1. [README.md](file:///d:/4th%20sem%20project/cloudvault/README.md)
- **Purpose**: Acts as the main project introduction page, highlighting setup steps, system architecture diagrams, and DB schema.
- **Imports/Dependencies**: None.

#### 2. [project_overview.md](file:///d:/4th%20sem%20project/cloudvault/project_overview.md)
- **Purpose**: Provides a high-level summary of the frontend, backend, database models, and the core chunking/replication mechanics.
- **Imports/Dependencies**: None.

#### 3. [start.sh](file:///d:/4th%20sem%20project/cloudvault/start.sh)
- **Purpose**: Launches the complete application environment (both frontend and backend) simultaneously, checking for Python and Node.js prerequisites beforehand. It traps termination signals to cleanly shut down background processes.
- **Key Commands**: Runs backend on port `8000` and frontend on port `5173` concurrently.

---

### Backend Files

#### 4. [backend/requirements.txt](file:///d:/4th%20sem%20project/cloudvault/backend/requirements.txt)
- **Purpose**: Pinpoints the exact Python packages and versions needed to execute the API.
- **Dependencies**: `fastapi`, `uvicorn`, `sqlalchemy`, `python-jose`, `passlib`, `python-multipart`, `aiofiles`, `pydantic`, `python-dotenv`, `slowapi`.

#### 5. [backend/.env](file:///d:/4th%20sem%20project/cloudvault/backend/.env)
- **Purpose**: A configuration file defining unused variables (MongoDB connection strings and AWS S3 bucket variables). 
- **Setup Detail**: The current application runs strictly on SQLite and local disk directories, so this file is not utilized.

#### 6. [backend/start.sh](file:///d:/4th%20sem%20project/cloudvault/backend/start.sh)
- **Purpose**: Activates the virtual environment, installs dependencies, and runs the uvicorn API reload server on port `8000`.

#### 7. [backend/app/database.py](file:///d:/4th%20sem%20project/cloudvault/backend/app/database.py)
- **Purpose**: Creates the SQLAlchemy database engine, configures the SQLite connection parameters, and exports the request session dependency.
- **Key Functions**:
  - `set_sqlite_pragma()`: Runs performance tweaks on SQLite (`WAL` journal mode for concurrency, `NORMAL` synchronous mode).
  - `get_db()`: Yields a transaction database session and ensures it is closed after a request finishes.
- **Imports**: `sqlalchemy.create_engine`, `sqlalchemy.orm.sessionmaker`, `sqlalchemy.ext.declarative.declarative_base`.

#### 8. [backend/app/main.py](file:///d:/4th%20sem%20project/cloudvault/backend/app/main.py)
- **Purpose**: The backend entry point initializing FastAPI, configuring CORS, setting security headers, mounting rate limiters, and registering routers.
- **Key Functions**:
  - `initialize_nodes()`: Auto-creates 6 storage directories (`storage/node1` through `storage/node6`) and initializes their records in the SQLite database if they don't exist.
  - `startup_event()`: Fires `initialize_nodes()` on server boot.
  - `add_security_headers()`: HTTP middleware injecting headers like `X-Frame-Options` and `Strict-Transport-Security`.
- **Imports**: `fastapi.FastAPI`, `fastapi.middleware.cors.CORSMiddleware`, `slowapi.Limiter`, `app.database`, `app.routers`.

#### 9. [backend/app/models/models.py](file:///d:/4th%20sem%20project/cloudvault/backend/app/models/models.py)
- **Purpose**: Configures the SQLite database schema representation using SQLAlchemy classes.
- **Key Classes**:
  - `User`: User accounts, emails, and bcrypt password hashes.
  - `Node`: Represents physical storage nodes (path, active/failed status, used/total capacity).
  - `File`: Uploaded files (original size, hash, and status: `healthy`, `degraded`, `recovering`, or `lost`).
  - `Chunk`: Individual file chunks (index, file size, hash, storage path, replica state, and references to parent chunk).
  - `ActivityLog`: Record of audit logs (e.g. `FILE_UPLOAD`, `NODE_FAILURE`, `CHUNK_RECOVERED`).
- **Imports**: `sqlalchemy.Column`, `sqlalchemy.orm.relationship`, `app.database.Base`.

#### 10. [backend/app/schemas/schemas.py](file:///d:/4th%20sem%20project/cloudvault/backend/app/schemas/schemas.py)
- **Purpose**: Implements Pydantic schemas to validate data received in requests and format data returned in responses.
- **Key Classes**:
  - `UserCreate` / `UserLogin`: Handles signup and login inputs.
  - `FileOut` / `FileListOut`: Formats file metadata and displays associated chunks.
  - `NodeOut` / `ChunkOut`: Formats storage node metrics and chunk allocation lists.
  - `DashboardStats`: Bundles counts for files, storage used, nodes, and health ratios.

#### 11. [backend/app/routers/auth.py](file:///d:/4th%20sem%20project/cloudvault/backend/app/routers/auth.py)
- **Purpose**: Defines routes handling registration, logins, and reading the user profile.
- **Key Routes**:
  - `POST /auth/register` (limited to 5 requests per minute): Creates user, saves credentials, and returns a bearer JWT token.
  - `POST /auth/login` (limited to 10 requests per minute): Verifies credentials and issues a JWT token.
  - `GET /auth/me`: Authenticates JWT token and returns user details.
- **Imports**: `app.services.auth_service`, `slowapi.Limiter`.

#### 12. [backend/app/routers/dashboard.py](file:///d:/4th%20sem%20project/cloudvault/backend/app/routers/dashboard.py)
- **Purpose**: Endpoints providing high-level metrics and system activity tracking.
- **Key Routes**:
  - `GET /dashboard/stats`: Aggregates file count, total size in MB, active/failed node count, chunk redundancy ratios, and system health.
  - `GET /dashboard/activity`: Returns the recent event logs (ordered chronologically descending).
- **Imports**: `app.database.get_db`, `app.services.auth_service.get_current_user`.

#### 13. [backend/app/routers/files.py](file:///d:/4th%20sem%20project/cloudvault/backend/app/routers/files.py)
- **Purpose**: Handles file processing endpoints: uploading, downloading, listing, and deletion.
- **Key Routes**:
  - `POST /files/upload`: Accepts a multipart file, hashes it, chunks it, writes segments, distributes replicas, and commits metadata.
  - `GET /files/`: Lists all files uploaded by the authenticated user.
  - `GET /files/{file_id}/download`: Reassembles chunk/replica bytes on-the-fly and streams the file back.
  - `DELETE /files/{file_id}`: Removes all chunk files on disk and deletes DB references.
- **Imports**: `app.services.chunking_service`, `app.services.recovery_service.log_activity`.

#### 14. [backend/app/routers/nodes.py](file:///d:/4th%20sem%20project/cloudvault/backend/app/routers/nodes.py)
- **Purpose**: Contains endpoints for cluster visualization and simulated failures.
- **Key Routes**:
  - `GET /nodes/`: Returns all storage nodes along with their chunk counts.
  - `POST /nodes/{node_id}/toggle-fail`: Simulates node failure/recovery, initiating recovery services if going offline.
- **Imports**: `app.services.recovery_service.handle_node_failure`, `app.services.recovery_service.handle_node_restore`.

#### 15. [backend/app/services/auth_service.py](file:///d:/4th%20sem%20project/cloudvault/backend/app/services/auth_service.py)
- **Purpose**: Implements core security logic including password checking and JWT validation.
- **Key Functions**:
  - `get_password_hash()`: Generates random salt and hashes passwords using bcrypt.
  - `verify_password()`: Matches a raw password input with its hashed version.
  - `create_access_token()`: Generates a signed HS256 JWT token with an expiry window (24 hours).
  - `get_current_user()`: Checks the incoming header's JWT, validates signatures, and returns the User object.
- **Imports**: `jose.jwt`, `bcrypt`, `fastapi.security.HTTPBearer`.

#### 16. [backend/app/services/chunking_service.py](file:///d:/4th%20sem%20project/cloudvault/backend/app/services/chunking_service.py)
- **Purpose**: Handles data manipulation (splitting, mapping nodes, and stitching files).
- **Key Functions**:
  - `split_file_into_chunks()`: Splits binary data into list array elements of `512KB` each.
  - `distribute_chunks()`: Assigns chunks to active nodes sequentially (round-robin), saves binary files (e.g. `file_1_chunk_0000.bin`), updates DB mappings, and tracks space consumption.
  - `create_replicas()`: Creates 2 copies of each chunk on different active nodes (e.g., `file_1_chunk_0000_replica_0.bin`), checking candidate disk utilization.
  - `reassemble_file()`: Resolves ordered chunk files, falls back to replicas if the primary path is missing, and combines them back into original files.
- **Imports**: `hashlib`, `math`, `app.models`.

#### 17. [backend/app/services/recovery_service.py](file:///d:/4th%20sem%20project/cloudvault/backend/app/services/recovery_service.py)
- **Purpose**: Manages system state recoveries and audits.
- **Key Functions**:
  - `handle_node_failure()`: Marks node as failed, reads replicas of lost chunks, writes new primary chunks to online nodes, updates metadata, and resets the offline node's space indicator.
  - `handle_node_restore()`: Returns a node to active status.
  - `update_file_health()`: Evaluates chunk integrity, marking files as `healthy`, `degraded`, or `lost`.
  - `log_activity()`: Commits audit logs to the SQLite registry database.
- **Imports**: `sqlalchemy.orm.Session`, `app.models`.

---

### Frontend Files

#### 18. [frontend/index.html](file:///d:/4th%20sem%20project/cloudvault/frontend/index.html)
- **Purpose**: Entry page layout linking fonts (Space Grotesk, DM Sans, JetBrains Mono) and the main React module script.

#### 19. [frontend/package.json](file:///d:/4th%20sem%20project/cloudvault/frontend/package.json)
- **Purpose**: Configures dependency modules (React, Axios, Recharts, Framer Motion, Tailwind) and start commands.

#### 20. [frontend/postcss.config.js](file:///d:/4th%20sem%20project/cloudvault/frontend/postcss.config.js)
- **Purpose**: PostCSS compilation configuration loading Tailwind CSS and Autoprefixer.

#### 21. [frontend/tailwind.config.js](file:///d:/4th%20sem%20project/cloudvault/frontend/tailwind.config.js)
- **Purpose**: Custom design systems definitions, setting up `vault` color classes, default typography settings, and animations (e.g. pulse, glow, scan, float).

#### 22. [frontend/tsconfig.json](file:///d:/4th%20sem%20project/cloudvault/frontend/tsconfig.json)
- **Purpose**: Configuration setting compiler targets and types for TypeScript in the client app.

#### 23. [frontend/vite.config.ts](file:///d:/4th%20sem%20project/cloudvault/frontend/vite.config.ts)
- **Purpose**: Builds the React files and defines proxy rules mapping `/api` to the backend on `localhost:8000`.

#### 24. [frontend/start.sh](file:///d:/4th%20sem%20project/cloudvault/frontend/start.sh)
- **Purpose**: Installs npm dependencies and spins up the Vite development server on port `5173`.

#### 25. [frontend/src/App.tsx](file:///d:/4th%20sem%20project/cloudvault/frontend/src/App.tsx)
- **Purpose**: Manages routes and sets global alert toast providers. It configures lazy loading for pages and wraps endpoints inside authentication guards.
- **Key Components**:
  - `ProtectedRoute` / `PublicRoute`: Restricts page access based on user session status.
  - `App()`: Sets up the main Router context.
- **Imports**: `react-router-dom`, `react-hot-toast`, `useAuth`.

#### 26. [frontend/src/main.tsx](file:///d:/4th%20sem%20project/cloudvault/frontend/src/main.tsx)
- **Purpose**: Mounts the main React component tree to the HTML DOM container under strict mode.

#### 27. [frontend/src/index.css](file:///d:/4th%20sem%20project/cloudvault/frontend/src/index.css)
- **Purpose**: Sets up global Tailwind directives, design utility classes, scrollbar layouts, custom node fail styles, and animations (e.g. node-pulse, shimmer-bar).

#### 28. [frontend/src/types/index.ts](file:///d:/4th%20sem%20project/cloudvault/frontend/src/types/index.ts)
- **Purpose**: Defines TypeScript interfaces (e.g. `User`, `Node`, `Chunk`, `FileItem`, `DashboardStats`) matching API responses.

#### 29. [frontend/src/services/api.ts](file:///d:/4th%20sem%20project/cloudvault/frontend/src/services/api.ts)
- **Purpose**: Configures Axios requests and maps backend API endpoints to frontend helper functions.
- **Key Interceptors**:
  - Request Interceptor: Automatically appends the Bearer token from local storage to outgoing HTTP headers.
  - Response Interceptor: Catches `401 Unauthorized` responses and clears local credentials, redirecting to `/login`.
- **Key APIs**:
  - `authApi`: Handles register, login, and me queries.
  - `filesApi`: Handles upload, list, get, download, and delete queries.
  - `nodesApi`: Handles node list, get, toggle-fail, and chunks queries.
  - `dashboardApi`: Handles dashboard stats and activity log queries.

#### 30. [frontend/src/hooks/useAuth.tsx](file:///d:/4th%20sem%20project/cloudvault/frontend/src/hooks/useAuth.tsx)
- **Purpose**: Provides authentication state (login state, user profiles) globally to components.
- **Key Functions**:
  - `login()`: Authenticates credentials, writes tokens to local storage, and updates state.
  - `register()`: Submits signup credentials, saves tokens, and logins.
  - `logout()`: Clears storage items and resets auth state.
- **Imports**: `react.createContext`, `react.useContext`.

#### 31. [frontend/src/components/Layout.tsx](file:///d:/4th%20sem%20project/cloudvault/frontend/src/components/Layout.tsx)
- **Purpose**: Core application shell rendering a responsive sidebar, user menus, and system health status.
- **Key Components**:
  - `SidebarContent`: Renders app branding, navigation tabs, storage utilization meters, and logout buttons.
- **Imports**: `framer-motion`, `lucide-react`, `useAuth`.

#### 32. [frontend/src/pages/LoginPage.tsx](file:///d:/4th%20sem%20project/cloudvault/frontend/src/pages/LoginPage.tsx)
- **Purpose**: User login screen featuring animations, password visibility toggles, and input verification.
- **Imports**: `framer-motion`, `lucide-react`, `useAuth`.

#### 33. [frontend/src/pages/RegisterPage.tsx](file:///d:/4th%20sem%20project/cloudvault/frontend/src/pages/RegisterPage.tsx)
- **Purpose**: Form allowing new users to sign up, verifying password match logic, and checking password length.
- **Imports**: `framer-motion`, `lucide-react`, `useAuth`.

#### 34. [frontend/src/pages/DashboardPage.tsx](file:///d:/4th%20sem%20project/cloudvault/frontend/src/pages/DashboardPage.tsx)
- **Purpose**: The central dashboard displaying system metrics, replica counts, active storage nodes, and real-time logs.
- **Key Components**:
  - `fetchData`: Fetches system metrics, activity logs, and node lists in parallel, polling updates every 15 seconds.
- **Imports**: `date-fns`, `dashboardApi`, `nodesApi`.

#### 35. [frontend/src/pages/FilesPage.tsx](file:///d:/4th%20sem%20project/cloudvault/frontend/src/pages/FilesPage.tsx)
- **Purpose**: Manage, search, download, delete, and upload files. It supports drag-and-drop file uploads, progress bars, and lists chunk allocations per file.
- **Key Features**:
  - `simulateProgress`: Simulates progress through the upload lifecycle (uploading, chunking, distributing, replicating).
- **Imports**: `filesApi`, `date-fns`.

#### 36. [frontend/src/pages/NodesPage.tsx](file:///d:/4th%20sem%20project/cloudvault/frontend/src/pages/NodesPage.tsx)
- **Purpose**: Visualizes node health topology and controls the active/failed status of storage drives.
- **Key Components**:
  - `NodeCard`: Renders individual node information, storage bars, fail/restore buttons, and lists stored chunks.
  - `handleToggle`: Triggers node failure/restoration on the backend and updates the local logs.
- **Imports**: `nodesApi`, `framer-motion`.

---

## 6. Setup & Installation

### Prerequisites
Make sure you have the following installed on your machine:
- **Python**: version 3.9 or higher (with pip)
- **Node.js**: version 18 or higher (with npm)
- **Operating System**: macOS, Linux, or Windows (commands apply across platforms)

---

### Step-by-Step Installation

#### 1. Clone the Codebase
Navigate to your desired directory and clone the files:
```bash
cd "/your/workspace/path"
```

#### 2. Configure the Backend
Navigate into the backend folder, configure a Python virtual environment, install the requirements, and boot up the server:
```bash
cd backend

# Create a virtual environment
python -m venv venv

# Activate the virtual environment
# On macOS/Linux:
source venv/bin/activate
# On Windows:
venv\Scripts\activate

# Install required packages
pip install -r requirements.txt

# Run the FastAPI server
uvicorn app.main:app --reload --port 8000
```
- The backend API is available at `http://localhost:8000`
- Interactive Swagger documentation is available at `http://localhost:8000/docs`

#### 3. Configure the Frontend
In a new terminal window, navigate to the frontend folder, install dependencies, and run the developer server:
```bash
cd frontend

# Install package dependencies
npm install

# Launch Vite development environment
npm run dev
```
- The user interface is accessible at `http://localhost:5173`

#### 4. Automated Startup (Alternative)
You can run both backend and frontend services using the single startup shell script:
```bash
# Set execute permissions (Mac/Linux only)
chmod +x start.sh

# Run startup script
./start.sh
```

---

## 7. Usage Instructions

### 1. Account Setup
- Open your browser and navigate to `http://localhost:5173`.
- Click on **Create Account** at the bottom of the sign-in form.
- Register a new account by entering a username, email, and password.

### 2. Uploading a File
- Select the **Files** tab on the left sidebar.
- Drag any file from your computer and drop it on the marked dashed container, or click the **Upload File** button to select a file.
- Observe the upload stages (uploading, chunking, distributing, replicating) in the real-time card.

### 3. File Breakdown & Redundancy Verification
- Click the chevron arrow (dropdown button) on the right side of your uploaded file.
- Inspect the **Chunk Distribution** section showing exactly which primary chunks and backup replica chunks are assigned to which storage nodes.

### 4. Simulating Drive Failure
- Navigate to the **Storage Nodes** page.
- Look at the cluster topology diagram (each node is color-coded green for online, red for offline).
- Click **Simulate Fail** on one of the online nodes.
- You will see the node turn offline, and a toast message will notify you that disaster recovery has been initiated.
- The **Recovery Events** feed at the bottom will log exactly which chunks were recovered, where they were written, and when recovery was successfully completed.
- Navigate back to the **Dashboard** or **Files** tab to verify that your files remain functional and healthy due to replica failover.

### 5. Restoring a Drive
- On the **Storage Nodes** page, click **Restore** on the offline node.
- The node will return to active status, ready to host new chunks or replicas during future uploads.
