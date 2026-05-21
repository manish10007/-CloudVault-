import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, FolderOpen, Server,
  LogOut, Menu, X, CloudLightning, ChevronDown
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/files', icon: FolderOpen, label: 'Files' },
  { to: '/nodes', icon: Server, label: 'Storage Nodes' },
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-vault-border/50">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-vault-accent to-vault-purple
                        flex items-center justify-center shadow-[0_0_20px_rgba(59,130,246,0.4)] flex-shrink-0">
          <CloudLightning size={18} className="text-white" />
        </div>
        <div className="min-w-0">
          <span className="font-display font-bold text-white text-lg">CloudVault</span>
          <div className="text-[10px] text-white/40 font-mono tracking-widest uppercase">Distributed Storage</div>
        </div>
        <button
          className="ml-auto lg:hidden text-white/50 hover:text-white flex-shrink-0"
          onClick={() => setSidebarOpen(false)}
        >
          <X size={18} />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200
               ${isActive
                 ? 'bg-vault-accent/10 text-vault-accent border border-vault-accent/20'
                 : 'text-white/50 hover:text-white hover:bg-vault-border/30'
               }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={18} className={isActive ? 'text-vault-accent' : ''} />
                <span className="font-display font-medium text-sm">{label}</span>
                {isActive && (
                  <motion.div
                    layoutId="nav-indicator"
                    className="ml-auto w-1.5 h-1.5 rounded-full bg-vault-accent"
                  />
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Storage indicator */}
      <div className="px-4 py-3 mx-3 mb-3 rounded-xl bg-vault-border/20 border border-vault-border/30">
        <div className="flex justify-between text-xs text-white/40 mb-1.5">
          <span className="font-mono">System Storage</span>
          <span className="font-mono">42%</span>
        </div>
        <div className="h-1.5 bg-vault-border/40 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: '42%' }}
            transition={{ delay: 0.5, duration: 1, ease: 'easeOut' }}
            className="h-full bg-gradient-to-r from-vault-accent to-vault-purple rounded-full"
          />
        </div>
      </div>

      {/* User section */}
      <div className="border-t border-vault-border/50 p-3">
        <button
          onClick={() => setUserMenuOpen(!userMenuOpen)}
          className="w-full flex items-center gap-3 px-3 py-3 rounded-xl
                     hover:bg-vault-border/30 transition-all duration-200"
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-vault-purple to-vault-accent
                          flex items-center justify-center text-xs font-bold text-white uppercase flex-shrink-0">
            {user?.username?.[0] || 'U'}
          </div>
          <div className="flex-1 text-left min-w-0">
            <div className="text-sm font-display font-medium text-white truncate">{user?.username}</div>
            <div className="text-xs text-white/40 truncate">{user?.email}</div>
          </div>
          <ChevronDown size={14} className={`text-white/40 transition-transform flex-shrink-0 ${userMenuOpen ? 'rotate-180' : ''}`} />
        </button>

        <AnimatePresence>
          {userMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              className="mt-1"
            >
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl
                           text-vault-danger hover:bg-vault-danger/10 transition-all duration-200 text-sm"
              >
                <LogOut size={15} />
                <span className="font-display">Sign Out</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen mesh-bg overflow-hidden">

      {/* ── DESKTOP SIDEBAR (always visible on lg+) ── */}
      <aside className="hidden lg:flex flex-col w-64 flex-shrink-0 h-full
                        bg-vault-surface/90 backdrop-blur-xl border-r border-vault-border/50">
        <SidebarContent />
      </aside>

      {/* ── MOBILE SIDEBAR OVERLAY ── */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 z-40 lg:hidden"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'tween', duration: 0.25 }}
              className="fixed left-0 top-0 z-50 w-64 h-full flex flex-col lg:hidden
                         bg-vault-surface/95 backdrop-blur-xl border-r border-vault-border/50"
            >
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ── MAIN CONTENT ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-16 border-b border-vault-border/50 bg-vault-surface/60 backdrop-blur-md
                           flex items-center px-4 lg:px-6 gap-4 flex-shrink-0">
          {/* Hamburger - mobile only */}
          <button
            className="lg:hidden text-white/60 hover:text-white transition-colors"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={22} />
          </button>

          <div className="flex-1" />

          {/* Status indicator */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg
                          bg-vault-success/10 border border-vault-success/20">
            <div className="w-2 h-2 rounded-full bg-vault-success animate-pulse" />
            <span className="text-xs text-vault-success font-mono">All Systems Operational</span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
