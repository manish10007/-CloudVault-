import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload, Download, Trash2, FileText, Image, Film, Archive,
  File, RefreshCw, Search, CheckCircle, AlertTriangle, ChevronDown, X
} from 'lucide-react';
import toast from 'react-hot-toast';
import { filesApi } from '../services/api';
import type { FileItem, UploadProgress } from '../types';
import { format } from 'date-fns';

function getFileIcon(mimeType: string) {
  if (mimeType.startsWith('image/')) return Image;
  if (mimeType.startsWith('video/')) return Film;
  if (mimeType.includes('zip') || mimeType.includes('tar') || mimeType.includes('rar')) return Archive;
  if (mimeType.includes('text') || mimeType.includes('pdf') || mimeType.includes('document')) return FileText;
  return File;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const statusConfig = {
  healthy: { label: 'Healthy', color: 'status-healthy', icon: CheckCircle },
  degraded: { label: 'Degraded', color: 'status-degraded', icon: AlertTriangle },
  recovering: { label: 'Recovering', color: 'status-degraded', icon: RefreshCw },
  lost: { label: 'Lost', color: 'status-lost', icon: AlertTriangle },
};

const UPLOAD_STAGES: Array<{ stage: UploadProgress['stage']; label: string; pct: number }> = [
  { stage: 'uploading', label: 'Uploading file...', pct: 20 },
  { stage: 'chunking', label: 'Splitting into chunks...', pct: 45 },
  { stage: 'distributing', label: 'Distributing across nodes...', pct: 70 },
  { stage: 'replicating', label: 'Creating replicas...', pct: 90 },
  { stage: 'complete', label: 'Upload complete!', pct: 100 },
];

export default function FilesPage() {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [expandedFile, setExpandedFile] = useState<FileItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const fetchFiles = useCallback(async () => {
    try {
      const data = await filesApi.list();
      setFiles(data);
    } catch {
      toast.error('Failed to load files');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchFiles(); }, [fetchFiles]);

  const simulateProgress = async () => {
    for (let i = 0; i < UPLOAD_STAGES.length; i++) {
      const stage = UPLOAD_STAGES[i];
      setProgress({ percent: stage.pct, stage: stage.stage, message: stage.label });
      if (i < UPLOAD_STAGES.length - 1) {
        await new Promise(r => setTimeout(r, 600));
      }
    }
  };

  const handleUpload = async (file: globalThis.File) => {
    if (!file) return;
    setUploading(true);
    setProgress({ percent: 0, stage: 'uploading', message: 'Preparing upload...' });
    
    try {
      const [, result] = await Promise.all([
        simulateProgress(),
        filesApi.upload(file)
      ]);
      await fetchFiles();
      toast.success(`${file.name} uploaded successfully!`);
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Upload failed');
    } finally {
      setTimeout(() => {
        setUploading(false);
        setProgress(null);
      }, 1000);
    }
  };

  const handleDelete = async (file: FileItem) => {
    if (!confirm(`Delete "${file.filename}"? This cannot be undone.`)) return;
    try {
      await filesApi.delete(file.id);
      setFiles(prev => prev.filter(f => f.id !== file.id));
      toast.success('File deleted');
    } catch {
      toast.error('Delete failed');
    }
  };

  const handleDownload = async (file: FileItem) => {
    try {
      await filesApi.download(file.id, file.original_filename);
      toast.success('Download started');
    } catch {
      toast.error('Download failed');
    }
  };

  const toggleExpand = async (file: FileItem) => {
    if (expandedId === file.id) {
      setExpandedId(null);
      setExpandedFile(null);
      return;
    }
    setExpandedId(file.id);
    try {
      const detailed = await filesApi.get(file.id);
      setExpandedFile(detailed);
    } catch {
      setExpandedFile(file);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  };

  const filtered = files.filter(f =>
    f.filename.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white">Files</h1>
          <p className="text-white/40 text-sm">{files.length} files stored across distributed nodes</p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => fileInputRef.current?.click()}
          className="btn-primary flex items-center gap-2"
          disabled={uploading}
        >
          <Upload size={16} />
          Upload File
        </motion.button>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={e => e.target.files?.[0] && handleUpload(e.target.files[0])}
        />
      </div>

      {/* Upload progress */}
      <AnimatePresence>
        {uploading && progress && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="glass-card p-5"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="font-display text-sm text-white/80">{progress.message}</span>
              <span className="font-mono text-xs text-vault-accent">{progress.percent}%</span>
            </div>
            <div className="h-2 bg-vault-border/30 rounded-full overflow-hidden">
              <motion.div
                animate={{ width: `${progress.percent}%` }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
                className="h-full shimmer-bar rounded-full"
              />
            </div>
            {/* Chunk distribution visualization */}
            <div className="mt-4 flex gap-1">
              {['N1', 'N2', 'N3', 'N4', 'N5', 'N6'].map((n, i) => (
                <motion.div
                  key={n}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{
                    opacity: progress.percent > i * 15 ? 1 : 0.2,
                    scale: progress.percent > i * 15 ? 1 : 0.8
                  }}
                  className="flex-1 rounded-lg py-1.5 text-[9px] font-mono text-center"
                  style={{
                    background: progress.percent > i * 15
                      ? 'rgba(59,130,246,0.2)'
                      : 'rgba(255,255,255,0.03)',
                    border: `1px solid ${progress.percent > i * 15 ? 'rgba(59,130,246,0.4)' : 'rgba(255,255,255,0.05)'}`
                  }}
                >
                  {n}
                </motion.div>
              ))}
            </div>
            <div className="text-[10px] text-white/30 mt-1.5 text-center font-mono">
              Distributing chunks across storage nodes
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Drop zone */}
      <div
        ref={dropRef}
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-300
          ${dragging
            ? 'border-vault-accent bg-vault-accent/5 shadow-[0_0_30px_rgba(59,130,246,0.15)]'
            : 'border-vault-border/40 hover:border-vault-border/70'
          }`}
      >
        <Upload size={24} className="mx-auto mb-2 text-white/20" />
        <p className="text-white/40 text-sm">Drop files here or <span className="text-vault-accent">browse</span></p>
        <p className="text-white/20 text-xs mt-1">Automatically chunked and distributed across 6 nodes</p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="input-field pl-10"
          placeholder="Search files..."
        />
      </div>

      {/* Files list */}
      {loading ? (
        <div className="flex items-center justify-center h-32">
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            className="w-8 h-8 border-2 border-vault-border border-t-vault-accent rounded-full" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <File size={40} className="mx-auto mb-4 text-white/10" />
          <p className="text-white/30 font-display">
            {search ? 'No files match your search' : 'No files uploaded yet'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((file, idx) => {
            const Icon = getFileIcon(file.mime_type);
            const { label, color, icon: StatusIcon } = statusConfig[file.status] || statusConfig.healthy;
            const isExpanded = expandedId === file.id;

            return (
              <motion.div
                key={file.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className="glass-card-hover overflow-hidden"
              >
                <div className="flex items-center gap-4 p-4">
                  <div className="w-10 h-10 rounded-xl bg-vault-border/30 flex items-center justify-center flex-shrink-0">
                    <Icon size={18} className="text-vault-accent/70" />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="font-display font-medium text-white truncate text-sm">{file.filename}</div>
                    <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                      <span className="text-xs text-white/30 font-mono">{formatBytes(file.original_size)}</span>
                      <span className="text-xs text-white/30">•</span>
                      <span className="text-xs text-white/30">{file.chunk_count} chunks</span>
                      <span className="text-xs text-white/30">•</span>
                      <span className="text-xs text-white/30">{format(new Date(file.upload_date), 'MMM d, yyyy')}</span>
                    </div>
                  </div>

                  <div className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs ${color}`}>
                    <StatusIcon size={11} />
                    <span className="font-display">{label}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <motion.button
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => handleDownload(file)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white/40 
                                 hover:text-vault-teal hover:bg-vault-teal/10 transition-all"
                    >
                      <Download size={15} />
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => handleDelete(file)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white/40 
                                 hover:text-vault-danger hover:bg-vault-danger/10 transition-all"
                    >
                      <Trash2 size={15} />
                    </motion.button>
                    <motion.button
                      animate={{ rotate: isExpanded ? 180 : 0 }}
                      onClick={() => toggleExpand(file)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white/40 
                                 hover:text-white/70 hover:bg-vault-border/30 transition-all"
                    >
                      <ChevronDown size={15} />
                    </motion.button>
                  </div>
                </div>

                {/* Expanded chunk details */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="border-t border-vault-border/30 overflow-hidden"
                    >
                      <div className="p-4 pt-3">
                        <div className="text-xs text-white/40 font-display uppercase tracking-wider mb-3">
                          Chunk Distribution
                        </div>
                        {expandedFile?.chunks && expandedFile.chunks.length > 0 ? (
                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                            {expandedFile.chunks.slice(0, 12).map(chunk => (
                              <div
                                key={chunk.id}
                                className={`rounded-lg border p-2 text-xs
                                  ${chunk.is_replica
                                    ? 'border-vault-purple/30 bg-vault-purple/5'
                                    : 'border-vault-accent/30 bg-vault-accent/5'
                                  }`}
                              >
                                <div className="font-mono text-white/60">Chunk #{chunk.chunk_index}</div>
                                <div className="font-mono text-[10px] text-white/30 mt-0.5">
                                  Node {chunk.node_id} · {(chunk.chunk_size / 1024).toFixed(0)}KB
                                </div>
                                <div className={`text-[10px] mt-1 ${chunk.is_replica ? 'text-vault-purple' : 'text-vault-accent'}`}>
                                  {chunk.is_replica ? 'Replica' : 'Primary'}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-white/30 text-xs">Loading chunk data...</div>
                        )}
                        {expandedFile?.file_hash && (
                          <div className="mt-3 flex items-center gap-2">
                            <span className="text-xs text-white/30 font-display">Hash:</span>
                            <span className="text-xs text-white/40 font-mono truncate">{expandedFile.file_hash}</span>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
