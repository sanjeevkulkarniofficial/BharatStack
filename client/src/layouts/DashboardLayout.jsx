import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  LogOut,
  Menu,
  Search,
  Shield,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { api } from '../services/api';
import { DisclaimerBar, LivePulseBadge, StatusBadge } from '../components/UI';

const ACCENT = {
  customer: {
    ring: 'border-cyan-400/30',
    glow: 'shadow-glowCyan',
    active: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/35',
    badge: 'text-cyan-300 bg-cyan-500/10 border-cyan-400/25',
    label: 'CUSTOMER TRUST PORTAL',
  },
  company_admin: {
    ring: 'border-indigo-400/30',
    glow: 'shadow-glowIndigo',
    active: 'bg-indigo-500/15 text-indigo-200 border-indigo-400/35',
    badge: 'text-indigo-300 bg-indigo-500/10 border-indigo-400/25',
    label: 'COMPANY CONTROL CENTER',
  },
  support: {
    ring: 'border-indigo-400/30',
    glow: 'shadow-glowIndigo',
    active: 'bg-indigo-500/15 text-indigo-200 border-indigo-400/35',
    badge: 'text-indigo-300 bg-indigo-500/10 border-indigo-400/25',
    label: 'SUPPORT CONSOLE',
  },
  provider: {
    ring: 'border-amber-400/30',
    glow: 'shadow-glowAmber',
    active: 'bg-amber-500/15 text-amber-200 border-amber-400/35',
    badge: 'text-amber-300 bg-amber-500/10 border-amber-400/25',
    label: 'ISOLATED PROVIDER TERMINAL',
  },
};

export function DashboardLayout({ navItems, basePath }) {
  const { user, logout, toast, clearToast } = useAuth();
  const { connected, lastEvent } = useSocket();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [search, setSearch] = useState('');

  const theme = ACCENT[user?.role] || ACCENT.customer;
  const unreadCount = notifications.filter((n) => n.status === 'unread').length;

  const loadNotifications = async () => {
    try {
      const res = await api.get('/users/me/notifications');
      setNotifications(res.data.data || []);
    } catch (_err) {
      // ignore if DB in standby
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [lastEvent?._ts]);

  const markRead = async (id) => {
    try {
      await api.patch(`/users/me/notifications/${id}/read`);
      loadNotifications();
    } catch (_err) {}
  };

  const markAllRead = async () => {
    try {
      await api.patch('/users/me/notifications/read-all');
      loadNotifications();
    } catch (_err) {}
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (!search.trim()) return;
    if (user?.role === 'company_admin' || user?.role === 'support') {
      navigate(`/company/users?search=${encodeURIComponent(search.trim())}`);
    } else if (user?.role === 'customer') {
      navigate(`/user/orders`);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen text-slate-100">
      {/* Toast Notification Overlay */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] flex max-w-sm items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur-xl animate-fade-in ${
            toast.type === 'error'
              ? 'border-rose-400/50 bg-rose-950/90 text-rose-100'
              : toast.type === 'success'
                ? 'border-emerald-400/50 bg-emerald-950/90 text-emerald-100'
                : 'border-cyan-400/40 bg-slate-900/95 text-cyan-100'
          }`}
        >
          <span className="flex-1">{toast.message}</span>
          <button onClick={clearToast} className="text-slate-400 hover:text-white" aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-800/80 bg-[#060B1A]/95 backdrop-blur-xl transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
          <div className="flex items-center gap-2.5">
            <div className={`flex h-9 w-9 items-center justify-center rounded-xl border bg-slate-900 ${theme.ring} ${theme.glow}`}>
              <Shield className="h-5 w-5 text-cyan-300" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide text-white">BharatStack</p>
              <p className="font-mono text-[9px] uppercase tracking-widest text-cyan-400">Consent Engine</p>
            </div>
          </div>
          <button className="lg:hidden text-slate-400" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-3">
          <div className={`rounded-lg border px-2.5 py-1.5 text-center font-mono text-[10px] font-semibold tracking-wider ${theme.badge}`}>
            {theme.label}
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === basePath}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? theme.active
                      : 'border-transparent text-slate-400 hover:border-slate-800 hover:bg-slate-900/60 hover:text-slate-100'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/80 p-4">
          <div className="mb-3 rounded-xl bg-slate-900/70 p-3">
            <p className="truncate text-xs font-semibold text-white">{user?.name}</p>
            <p className="truncate font-mono text-[11px] text-cyan-400">{user?.userKey}</p>
            {user?.providerId && (
              <p className="mt-0.5 truncate font-mono text-[10px] text-amber-400">{user.providerId}</p>
            )}
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/50 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#050A18]/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              className="rounded-lg border border-slate-700 p-2 text-slate-300 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <form onSubmit={handleSearch} className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={user?.role === 'customer' ? 'Jump to orders...' : 'Search userKey, name, email...'}
                className="w-64 rounded-xl border border-slate-700/70 bg-slate-900/70 py-1.5 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-cyan-400/60"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            <LivePulseBadge connected={connected} />
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-xl border border-slate-700/80 bg-slate-900/70 p-2 text-slate-300 hover:border-cyan-400/40 hover:text-white"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="glass-panel absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-slate-700 p-3 shadow-2xl">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="text-xs font-semibold text-white">Live Notifications</span>
                    <button onClick={markAllRead} className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300">
                      <CheckCheck className="h-3 w-3" /> Mark all
                    </button>
                  </div>
                  <div className="max-h-72 space-y-1.5 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500">No notifications yet.</p>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          key={n.notificationId}
                          onClick={() => markRead(n.notificationId)}
                          className={`w-full rounded-xl border p-2.5 text-left transition ${
                            n.status === 'unread'
                              ? 'border-cyan-500/35 bg-cyan-500/10'
                              : 'border-slate-800 bg-slate-900/40 opacity-75'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold text-white">{n.title}</span>
                            <StatusBadge status={n.category} />
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
          <Outlet />
          <DisclaimerBar />
        </main>
      </div>
    </div>
  );
}
