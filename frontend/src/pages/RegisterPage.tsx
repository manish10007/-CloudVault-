import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CloudLightning, Eye, EyeOff, Lock, User, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';

export default function RegisterPage() {
  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const update = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.username || !form.email || !form.password) {
      toast.error('Please fill all fields');
      return;
    }
    if (form.password !== form.confirm) {
      toast.error('Passwords do not match');
      return;
    }
    if (form.password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      await register(form.username, form.email, form.password);
      toast.success('Account created!');
      navigate('/dashboard');
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen mesh-bg flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="flex flex-col items-center mb-8"
        >
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-vault-accent to-vault-purple
                          flex items-center justify-center mb-4 shadow-[0_0_40px_rgba(59,130,246,0.4)]">
            <CloudLightning size={32} className="text-white" />
          </div>
          <h1 className="text-3xl font-display font-bold text-gradient">CloudVault</h1>
          <p className="text-white/40 text-sm mt-1">Create your storage vault</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass-card p-8"
        >
          <h2 className="text-xl font-display font-semibold text-white mb-1">Create Account</h2>
          <p className="text-white/40 text-sm mb-6">Join the distributed storage network</p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {[
              { k: 'username', label: 'Username', icon: User, type: 'text', placeholder: 'Choose a username' },
              { k: 'email', label: 'Email', icon: Mail, type: 'email', placeholder: 'your@email.com' },
            ].map(({ k, label, icon: Icon, type, placeholder }) => (
              <div key={k}>
                <label className="block text-xs text-white/50 mb-1.5 font-display uppercase tracking-wider">{label}</label>
                <div className="relative">
                  <Icon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" />
                  <input
                    type={type}
                    value={form[k as keyof typeof form]}
                    onChange={update(k)}
                    className="input-field pl-10"
                    placeholder={placeholder}
                  />
                </div>
              </div>
            ))}

            {['password', 'confirm'].map((k, i) => (
              <div key={k}>
                <label className="block text-xs text-white/50 mb-1.5 font-display uppercase tracking-wider">
                  {i === 0 ? 'Password' : 'Confirm Password'}
                </label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/30" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={form[k as keyof typeof form]}
                    onChange={update(k)}
                    className="input-field pl-10 pr-10"
                    placeholder={i === 0 ? 'Min. 6 characters' : 'Repeat password'}
                  />
                  {i === 0 && (
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  )}
                </div>
              </div>
            ))}

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className="btn-primary w-full mt-6 flex items-center justify-center h-11"
            >
              {loading ? (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                  className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
                />
              ) : 'Create Account'}
            </motion.button>
          </form>

          <div className="mt-6 text-center">
            <span className="text-white/30 text-sm">Already have an account? </span>
            <Link to="/login" className="text-vault-accent hover:text-vault-glow text-sm font-display transition-colors">
              Sign in
            </Link>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
