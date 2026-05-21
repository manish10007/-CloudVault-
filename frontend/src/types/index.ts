export interface User {
  id: number;
  username: string;
  email: string;
  created_at: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
}

export interface Node {
  id: number;
  name: string;
  path: string;
  status: 'active' | 'failed' | 'degraded';
  capacity_mb: number;
  used_space_mb: number;
  chunk_count: number;
}

export interface Chunk {
  id: number;
  file_id: number;
  node_id: number;
  chunk_index: number;
  chunk_path: string;
  chunk_size: number;
  is_replica: boolean;
  created_at: string;
}

export interface FileItem {
  id: number;
  user_id: number;
  filename: string;
  original_filename: string;
  original_size: number;
  mime_type: string;
  chunk_count: number;
  file_hash?: string;
  upload_date: string;
  status: 'healthy' | 'degraded' | 'recovering' | 'lost';
  chunks?: Chunk[];
}

export interface DashboardStats {
  total_files: number;
  total_size_mb: number;
  active_nodes: number;
  failed_nodes: number;
  total_chunks: number;
  replica_chunks: number;
  system_health: number;
}

export interface ActivityLog {
  id: number;
  event_type: string;
  description: string;
  user_id?: number;
  file_id?: number;
  node_id?: number;
  created_at: string;
}

export interface UploadProgress {
  percent: number;
  stage: 'uploading' | 'chunking' | 'distributing' | 'replicating' | 'complete';
  message: string;
}
