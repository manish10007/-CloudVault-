import axios from 'axios';
import type { User, Node, FileItem, DashboardStats, ActivityLog, Chunk } from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || `http://${window.location.hostname}:8000`;

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

// Attach token to all requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cloudvault_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Redirect on 401
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('cloudvault_token');
      localStorage.removeItem('cloudvault_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// Auth
export const authApi = {
  register: async (username: string, email: string, password: string) => {
    const res = await api.post('/auth/register', { username, email, password });
    return res.data as { access_token: string; token_type: string; user: User };
  },
  login: async (username: string, password: string) => {
    const res = await api.post('/auth/login', { username, password });
    return res.data as { access_token: string; token_type: string; user: User };
  },
  me: async () => {
    const res = await api.get('/auth/me');
    return res.data as User;
  },
};

// Files
export const filesApi = {
  upload: async (file: File, onProgress?: (pct: number) => void) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/files/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      },
    });
    return res.data as FileItem;
  },
  list: async () => {
    const res = await api.get('/files/');
    return res.data as FileItem[];
  },
  get: async (id: number) => {
    const res = await api.get(`/files/${id}`);
    return res.data as FileItem;
  },
  download: async (id: number, filename: string) => {
    const res = await api.get(`/files/${id}/download`, { responseType: 'blob' });
    const url = URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },
  delete: async (id: number) => {
    await api.delete(`/files/${id}`);
  },
};

// Nodes
export const nodesApi = {
  list: async () => {
    const res = await api.get('/nodes/');
    return res.data as Node[];
  },
  get: async (id: number) => {
    const res = await api.get(`/nodes/${id}`);
    return res.data as Node;
  },
  toggleFail: async (id: number) => {
    const res = await api.post(`/nodes/${id}/toggle-fail`);
    return res.data;
  },
  getChunks: async (id: number) => {
    const res = await api.get(`/nodes/${id}/chunks`);
    return res.data as Chunk[];
  },
};

// Dashboard
export const dashboardApi = {
  stats: async () => {
    const res = await api.get('/dashboard/stats');
    return res.data as DashboardStats;
  },
  activity: async (limit = 20) => {
    const res = await api.get(`/dashboard/activity?limit=${limit}`);
    return res.data as ActivityLog[];
  },
};

export default api;
