import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Server, AlertTriangle, CheckCircle, Power, RefreshCw,
  Database, HardDrive, Cpu, Activity, Zap, ChevronDown
} from 'lucide-react';
import toast from 'react-hot-toast';
import { nodesApi } from '../services/api';
import type { Node, Chunk } from '../types';

function NodeCard({ node, onToggle, loading }: {
  node: Node;
  onToggle: (id: number) => void;
  loading: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const isActive = node.status === 'active';
  const usagePercent = Math.min((node.used_space_mb / node.capacity_mb) * 100, 100);

  const loadChunks = async () => {
    if (!expanded) {
      try {
        const data = await nodesApi.getChunks(node.id);
        setChunks(data);
      } catch { }
    }
    setExpanded(!expanded);
  };

  return (
    <motion.div
      layout
      className={`glass-card overflow-hidden transition-all duration-500
        ${isActive ? 'node-active' : 'node-failed'}`}
    >
      <div className="p-5">
        {/* Node header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center
              ${isActive
                ? 'bg-vault-success/10 border border-vault-success/30'
                : 'bg-vault-danger/10 border border-vault-danger/30'
              }`}
            >
              <Server size={18} className={isActive ? 'text-vault-success' : 'text-vault-danger'} />
            </div>
            <div>
              <div className="font-display font-semibold text-white uppercase tracking-wider">
                {node.name}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <div className={`w-1.5 h-1.5 rounded-full
                  ${isActive ? 'bg-vault-success node-pulse' : 'bg-vault-danger'}`} />
                <span className={`text-xs font-mono
                  ${isActive ? 'text-vault-success' : 'text-vault-danger'}`}>
                  {isActive ? 'ONLINE' : 'OFFLINE'}
                </span>
              </div>
            </div>
          </div>
          
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onToggle(node.id)}
            disabled={loading}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-display font-semibold
              transition-all duration-200
              ${isActive
                ? 'bg-vault-danger/10 text-vault-danger border border-vault-danger/30 hover:bg-vault-danger/20'
                : 'bg-vault-success/10 text-vault-success border border-vault-success/30 hover:bg-vault-success/20'
              } disabled:opacity-50`}
          >
            {loading ? (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                className="w-3.5 h-3.5 border border-current border-t-transparent rounded-full"
              />
            ) : (
              <Power size={12} />
            )}
            {isActive ? 'Simulate Fail' : 'Restore'}
          </motion.button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-vault-border/20 rounded-xl p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <Database size={12} className="text-white/30" />
              <span className="text-[10px] text-white/30 font-display uppercase tracking-wider">Chunks</span>
            </div>
            <div className="text-lg font-display font-bold text-white">{node.chunk_count}</div>
          </div>
          <div className="bg-vault-border/20 rounded-xl p-3">
            <div className="flex items-center gap-1.5 mb-1">
              <HardDrive size={12} className="text-white/30" />
              <span className="text-[10px] text-white/30 font-display uppercase tracking-wider">Used</span>
            </div>
            <div className="text-lg font-display font-bold text-white">
              {node.used_space_mb.toFixed(1)}
              <span className="text-xs text-white/30 font-normal ml-0.5">MB</span>
            </div>
          </div>
        </div>

        {/* Capacity bar */}
        <div>
          <div className="flex justify-between text-[10px] text-white/30 mb-1.5 font-mono">
            <span>{node.used_space_mb.toFixed(1)} MB used</span>
            <span>{node.capacity_mb.toFixed(0)} MB total</span>
          </div>
          <div className="h-2 bg-vault-border/30 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${usagePercent}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
              className={`h-full rounded-full ${
                isActive
                  ? usagePercent > 80 ? 'bg-vault-warning' : 'bg-vault-success'
                  : 'bg-vault-danger'
              }`}
            />
          </div>
          <div className="text-right text-[10px] text-white/20 mt-0.5 font-mono">
            {usagePercent.toFixed(1)}% utilized
          </div>
        </div>

        {/* Expand button */}
        <button
          onClick={loadChunks}
          className="w-full flex items-center justify-center gap-1.5 mt-3 py-1.5 
                     text-xs text-white/30 hover:text-white/60 transition-colors"
        >
          <span className="font-display">View Chunks</span>
          <motion.div animate={{ rotate: expanded ? 180 : 0 }}>
            <ChevronDown size={12} />
          </motion.div>
        </button>
      </div>

      {/* Chunk list */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-vault-border/30 overflow-hidden"
          >
            <div className="p-4 max-h-48 overflow-y-auto">
              {chunks.length === 0 ? (
                <div className="text-xs text-white/30 text-center py-4">No chunks stored</div>
              ) : (
                <div className="space-y-1.5">
                  {chunks.slice(0, 20).map(chunk => (
                    <div key={chunk.id}
                      className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-xs
                        ${chunk.is_replica ? 'bg-vault-purple/10' : 'bg-vault-accent/10'}`}
                    >
                      <span className="font-mono text-white/60">File #{chunk.file_id} · Chunk {chunk.chunk_index}</span>
                      <span className={`font-display ${chunk.is_replica ? 'text-vault-purple' : 'text-vault-accent'}`}>
                        {chunk.is_replica ? 'Replica' : 'Primary'}
                      </span>
                    </div>
                  ))}
                  {chunks.length > 20 && (
                    <div className="text-xs text-white/20 text-center pt-1">+{chunks.length - 20} more</div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function NodesPage() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggleLoading, setToggleLoading] = useState<number | null>(null);
  const [recoveryLog, setRecoveryLog] = useState<string[]>([]);

  const fetchNodes = useCallback(async () => {
    try {
      const data = await nodesApi.list();
      setNodes(data);
    } catch {
      toast.error('Failed to load nodes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchNodes(); }, [fetchNodes]);

  const handleToggle = async (nodeId: number) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;

    setToggleLoading(nodeId);
    try {
      const result = await nodesApi.toggleFail(nodeId);
      
      const msg = node.status === 'active'
        ? `⚡ ${node.name} failed — ${result.recovery?.recovered ?? 0} chunks recovered`
        : `✅ ${node.name} restored successfully`;
      
      setRecoveryLog(prev => [msg, ...prev].slice(0, 10));
      
      if (node.status === 'active') {
        toast.error(`${node.name} simulated failure — recovery initiated`, { duration: 4000 });
      } else {
        toast.success(`${node.name} restored online`);
      }
      
      await fetchNodes();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Toggle failed');
    } finally {
      setToggleLoading(null);
    }
  };

  const activeCount = nodes.filter(n => n.status === 'active').length;
  const failedCount = nodes.filter(n => n.status !== 'active').length;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="w-10 h-10 border-2 border-vault-border border-t-vault-accent rounded-full" />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-white">Storage Nodes</h1>
          <p className="text-white/40 text-sm">
            {activeCount} active · {failedCount} failed — Toggle to simulate disaster recovery
          </p>
        </div>
        <button onClick={fetchNodes} className="btn-ghost flex items-center gap-2 text-sm">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Status summary */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Active Nodes', value: activeCount, color: 'text-vault-success', bg: 'bg-vault-success/10 border-vault-success/20' },
          { label: 'Failed Nodes', value: failedCount, color: 'text-vault-danger', bg: 'bg-vault-danger/10 border-vault-danger/20' },
          {
            label: 'System Health',
            value: `${nodes.length > 0 ? Math.round((activeCount / nodes.length) * 100) : 100}%`,
            color: failedCount === 0 ? 'text-vault-success' : 'text-vault-warning',
            bg: failedCount === 0 ? 'bg-vault-success/10 border-vault-success/20' : 'bg-vault-warning/10 border-vault-warning/20'
          },
        ].map(({ label, value, color, bg }) => (
          <div key={label} className={`glass-card p-4 border ${bg}`}>
            <div className={`text-2xl font-display font-bold ${color}`}>{value}</div>
            <div className="text-xs text-white/40 mt-0.5 font-display">{label}</div>
          </div>
        ))}
      </div>

      {/* Cluster visualization */}
      <div className="glass-card p-5">
        <h2 className="font-display font-semibold text-white mb-4 flex items-center gap-2">
          <Cpu size={16} className="text-vault-accent" />
          Cluster Topology
        </h2>
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {nodes.map((node, i) => (
            <motion.div
              key={node.id}
              animate={{
                scale: node.status === 'active' ? [1, 1.02, 1] : 1,
              }}
              transition={{ duration: 2, repeat: Infinity, delay: i * 0.3 }}
              className={`relative flex flex-col items-center justify-center w-16 h-16 rounded-2xl
                border-2 transition-all duration-500 cursor-pointer
                ${node.status === 'active'
                  ? 'border-vault-success/50 bg-vault-success/10 glow-green'
                  : 'border-vault-danger/50 bg-vault-danger/10 glow-red'
                }`}
              onClick={() => handleToggle(node.id)}
              title={`Click to ${node.status === 'active' ? 'fail' : 'restore'} ${node.name}`}
            >
              <Server size={16} className={node.status === 'active' ? 'text-vault-success' : 'text-vault-danger'} />
              <span className="text-[9px] font-mono text-white/60 mt-0.5 uppercase">{node.name}</span>
              <div className={`absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-vault-bg
                ${node.status === 'active' ? 'bg-vault-success' : 'bg-vault-danger'}`} />
            </motion.div>
          ))}
        </div>
        <p className="text-center text-xs text-white/20 mt-3 font-mono">Click a node to toggle failure state</p>
      </div>

      {/* Node Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {nodes.map(node => (
          <NodeCard
            key={node.id}
            node={node}
            onToggle={handleToggle}
            loading={toggleLoading === node.id}
          />
        ))}
      </div>

      {/* Recovery log */}
      {recoveryLog.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-5"
        >
          <h2 className="font-display font-semibold text-white flex items-center gap-2 mb-4">
            <Zap size={16} className="text-vault-warning" />
            Recovery Events
          </h2>
          <div className="space-y-2">
            {recoveryLog.map((msg, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-center gap-3 p-2.5 rounded-lg bg-vault-border/20 text-sm text-white/70 font-mono"
              >
                <Activity size={12} className="text-vault-warning flex-shrink-0" />
                {msg}
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
