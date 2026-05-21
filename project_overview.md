# ☁️ CloudVault Project Overview

CloudVault is a full-stack cloud storage simulation designed to demonstrate core distributed systems concepts. It goes beyond simple file uploads by implementing **file chunking**, **data replication**, **fault tolerance**, and **automated disaster recovery**.

> [!NOTE]
> The project simulates a multi-node distributed storage system entirely on your local machine using individual directories as "storage nodes."

---

## 🛠️ Technology Stack

The project is divided into a modern frontend and a high-performance Python backend.

### Frontend
- **Framework:** React 18 with TypeScript, built using Vite.
- **Styling:** Tailwind CSS for utility-first styling.
- **Animations & UI:** Framer Motion for dynamic animations, Lucide React for iconography.
- **Data Visualization:** Recharts for the analytics dashboard.
- **Networking:** Axios for REST API communication.
- **Routing:** React Router DOM (v6).

### Backend
- **Framework:** FastAPI, running on Uvicorn (ASGI server).
- **Language:** Python 3.9+.
- **Database:** SQLite (local file `cloudvault.db`) interacted with via **SQLAlchemy** ORM.
- **Authentication:** JWT (JSON Web Tokens) using `python-jose` and `passlib` (bcrypt password hashing).
- **File Handling:** `aiofiles` and `python-multipart` for async file uploads and chunking.

---

## 📐 Architecture & Components

The application follows a standard client-server architecture with a specialized "services layer" on the backend to handle the distributed storage logic.

### 1. The Database (`cloudvault.db`)
Stores the state of the system with the following tables:
- **`users`**: User accounts and hashed credentials.
- **`files`**: Metadata about uploaded files (name, size, hash, health status).
- **`chunks`**: Mapping of file chunks to specific storage nodes, including replicas.
- **`nodes`**: The 6 simulated storage nodes, tracking their capacity and health status.
- **`activity_logs`**: System events (uploads, node failures, recoveries).

### 2. The Storage Layer
The backend creates 6 local directories (`storage/node1` through `storage/node6`) to act as independent storage drives. They have simulated capacities ranging from 512MB to 2048MB.

---

## ⚙️ How It Works: The Core Mechanics

The real magic of CloudVault lies in how it processes files.

### File Chunking & Distribution
1. When a user uploads a file, it is read into memory and hashed (SHA-256) for integrity.
2. The `ChunkingService` splits the file into **512KB chunks**.
3. These chunks are distributed across the 6 storage nodes using a **round-robin strategy** (e.g., Chunk 0 -> Node 1, Chunk 1 -> Node 2, etc.).

### Data Replication (Fault Tolerance)
To ensure data isn't lost if a node fails, the `ReplicationService` kicks in.
- For every primary chunk, the system creates **2 additional replicas**.
- These replicas are guaranteed to be placed on *different* nodes than the primary chunk.
- **Result:** The system can tolerate up to 2 simultaneous node failures without losing any data.

> [!TIP]
> You can view the exact distribution of chunks and replicas for any uploaded file by clicking on it in the UI.

### Automated Disaster Recovery
The project includes a simulation of disaster recovery:
1. **Node Failure:** Through the "Nodes" page in the frontend, you can manually mark a node as "Failed".
2. **Detection:** The `RecoveryService` immediately identifies all primary chunks that were stored on that failed node.
3. **Reconstruction:** For each lost chunk, the system looks up a healthy replica on another node, reads its data, and writes a new copy to a different, healthy node.
4. **Resolution:** The database is updated to point to the new chunk locations, and the file's health status is restored to `healthy`.

> [!IMPORTANT]
> If a node fails and there are no valid replicas left (e.g., you fail 3 nodes simultaneously), the file status becomes `lost` as the chunks are unrecoverable.
