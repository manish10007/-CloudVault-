import React, { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Files, HardDrive, Server, Activity,
  TrendingUp, AlertTriangle, CheckCircle, Clock,
  Database, Copy, Zap, RefreshCw
} from 'lucide-react';
import { dashboardApi, nodesApi } from '../services/api';
import type { DashboardStats, ActivityLog, Node } from '../types';
import { format, formatDistanceToNow } from 'date-fns';

const activityIcons: Record<string, { icon: React.ElementType; color: string }> = {
  FILE_UPLOAD: { icon: Files, color: 'text-vault-accent' },
  FILE_DOWNLOAD: { icon: HardDrive, color: 'text-vault-teal' },
  FILE_DELETE: { icon: AlertTriangle, color: 'text-vault-warning' },
  NODE_FAILURE: { icon: AlertTriangle, color: 'text-vault-danger' },
  NODE_RESTORED: { icon: CheckCircle, color: 'text-vault-success' },
  CHUNK_RECOVERED: { icon: RefreshCw, color: 'text-vault-success' },
  RECOVERY_COMPLETE: { icon: Zap, color: 'text-vault-purple' },
  CHUNK_UNRECOVERABLE: { icon: AlertTriangle, color: 'text-vault-danger' },
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } }
};
const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 }
};

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchData = useCallback(async () => {
    try {
      const [s, a, n] = await Promise.all([
        dashboardApi.stats(),
        dashboardApi.activity(10),
        nodesApi.list(),
      ]);
      setStats(s);
      setActivity(a);
      setNodes(n);
    } catch (err) {
      console.error('Dashboard fetch error', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 15000);
    return () => clearInterval(interval);
  }, [fetchData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="w-10 h-10 border-2 border-vault-border border-t-vault-accent rounded-full"
        />
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Files',
      value: stats?.total_files ?? 0,
      icon: Files,
      color: 'from-vault-accent to-blue-600',
      glow: 'rgba(59,130,246,0.15)',
    },
    {
      label: 'Storage Used',
      value: `${stats?.total_size_mb?.toFixed(1) ?? 0} MB`,
      icon: HardDrive,
      color: 'from-vault-purple to-indigo-600',
      glow: 'rgba(139,92,246,0.15)',
    },
    {
      label: 'Active Nodes',
      value: `${stats?.active_nodes ?? 0}/${(stats?.active_nodes ?? 0) + (stats?.failed_nodes ?? 0)}`,
      icon: Server,
      color: 'from-vault-teal to-emerald-600',
      glow: 'rgba(20,184,166,0.15)',
    },
    {
      label: 'System Health',
      value: `${stats?.system_health ?? 100}%`,
      icon: Activity,
      color: stats?.system_health === 100 ? 'from-vault-success to-green-600' : 'from-vault-warning to-orange-500',
      glow: stats?.system_health === 100 ? 'rgba(34,197,94,0.15)' : 'rgba(245,158,11,0.15)',
    },
  ];

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-white">Dashboard</h1>
          <p className="text-white/40 text-sm mt-0.5">System overview and real-time monitoring</p>
        </div>
        <button
          onClick={fetchData}
          className="btn-ghost flex items-center gap-2 text-sm"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </motion.div>

      {/* Stat Cards */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(({ label, value, icon: Icon, color, glow }) => (
          <motion.div
            key={label}
            whileHover={{ scale: 1.02, y: -2 }}
            className="glass-card p-5 relative overflow-hidden"
            style={{ boxShadow: `0 4px 24px ${glow}` }}
          >
            <div className="flex items-start justify-between mb-3">
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center`}>
                <Icon size={18} className="text-white" />
              </div>
            </div>
            <div className="text-2xl font-display font-bold text-white">{value}</div>
            <div className="text-xs text-white/40 mt-0.5 font-display">{label}</div>
            {/* Decoration */}
            <div className={`absolute -right-4 -bottom-4 w-20 h-20 rounded-full bg-gradient-to-br ${color} opacity-5`} />
          </motion.div>
        ))}
      </motion.div>

      {/* Storage details row */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 gap-4">
        <div className="glass-card p-5">
          <div className="flex items-center gap-2 mb-1">
            <Database size={14} className="text-vault-accent" />
            <span className="text-xs text-white/40 font-display uppercase tracking-wider">Total Chunks</span>
          </div>
          <div className="text-xl font-display font-bold text-white">{stats?.total_chunks ?? 0}</div>
          <div className="text-xs text-white/30">Primary data chunks</div>
        </div>
        <div className="glass-card p-5">
          <div className="flex items-center gap-2 mb-1">
            <Copy size={14} className="text-vault-purple" />
            <span className="text-xs text-white/40 font-display uppercase tracking-wider">Replica Chunks</span>
          </div>
          <div className="text-xl font-display font-bold text-white">{stats?.replica_chunks ?? 0}</div>
          <div className="text-xs text-white/30">Backup copies distributed</div>
        </div>
      </motion.div>

      {/* Nodes grid + Activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Storage Nodes */}
        <motion.div variants={itemVariants} className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-white flex items-center gap-2">
              <Server size={16} className="text-vault-accent" />
              Storage Nodes
            </h2>
            <button
              onClick={() => navigate('/nodes')}
              className="text-xs text-vault-accent hover:text-vault-glow transition-colors font-display"
            >
              Manage →
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {nodes.map((node) => (
              <motion.div
                key={node.id}
                whileHover={{ scale: 1.03 }}
                className={`rounded-xl border p-3 text-center transition-all duration-300 cursor-pointer
                  ${node.status === 'active'
                    ? 'border-vault-success/30 bg-vault-success/5'
                    : 'border-vault-danger/30 bg-vault-danger/5'
                  }`}
                onClick={() => navigate('/nodes')}
              >
                <div className={`w-2.5 h-2.5 rounded-full mx-auto mb-1.5
                  ${node.status === 'active'
                    ? 'bg-vault-success node-pulse'
                    : 'bg-vault-danger'
                  }`}
                />
                <div className="text-xs font-mono text-white/70 uppercase">{node.name}</div>
                <div className="text-[10px] text-white/30 mt-0.5">
                  {node.chunk_count} chunks
                </div>
                <div className="mt-1.5 h-1 bg-vault-border/30 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${node.status === 'active' ? 'bg-vault-success' : 'bg-vault-danger'}`}
                    style={{ width: `${Math.min((node.used_space_mb / node.capacity_mb) * 100, 100)}%` }}
                  />
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Activity Log */}
        <motion.div variants={itemVariants} className="glass-card p-5">
          <h2 className="font-display font-semibold text-white flex items-center gap-2 mb-4">
            <Clock size={16} className="text-vault-purple" />
            Recent Activity
          </h2>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {activity.length === 0 ? (
              <div className="text-white/30 text-sm text-center py-8">No activity yet</div>
            ) : (
              activity.map((log) => {
                const { icon: Icon, color } = activityIcons[log.event_type] || { icon: Activity, color: 'text-white/40' };
                return (
                  <motion.div
                    key={log.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-start gap-3 py-2 border-b border-vault-border/20 last:border-0"
                  >
                    <div className={`mt-0.5 flex-shrink-0 ${color}`}>
                      <Icon size={13} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-white/70 leading-relaxed truncate">{log.description}</div>
                      <div className="text-[10px] text-white/30 mt-0.5 font-mono">
                        {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
