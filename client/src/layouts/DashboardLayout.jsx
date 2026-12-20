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
    logoBg: 'bg-sky-50 border-sky-200/80 text-sky-700',
    active: 'bg-slate-900 text-white border-slate-900 shadow-sm',
    badge: 'text-sky-700 bg-sky-50 border-sky-200/80',
    label: 'CUSTOMER PORTAL',
  },
  company_admin: {
    logoBg: 'bg-indigo-50 border-indigo-200/80 text-indigo-700',
    active: 'bg-slate-900 text-white border-slate-900 shadow-sm',
    badge: 'text-indigo-700 bg-indigo-50 border-indigo-200/80',
    label: 'CONTROL CENTER',
  },
  support: {
    logoBg: 'bg-violet-50 border-violet-200/80 text-violet-700',
    active: 'bg-slate-900 text-white border-slate-900 shadow-sm',
    badge: 'text-violet-700 bg-violet-50 border-violet-200/80',
    label: 'SUPPORT CONSOLE',
  },
  provider: {
    logoBg: 'bg-amber-50 border-amber-200/80 text-amber-700',
    active: 'bg-slate-900 text-white border-slate-900 shadow-sm',
    badge: 'text-amber-700 bg-amber-50 border-amber-200/80',
    label: 'PROVIDER TERMINAL',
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
    <div className="flex min-h-screen bg-white text-slate-900">
      {/* Toast Notification Overlay */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-[60] flex max-w-sm items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-popover animate-fade-in ${
            toast.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : toast.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-800'
          }`}
        >
          <span className="flex-1">{toast.message}</span>
          <button onClick={clearToast} className="rounded-lg p-0.5 text-slate-400 hover:bg-black/5 hover:text-slate-700" aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-slate-900/25 backdrop-blur-xs lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-slate-200/80 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0 shadow-popover' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
          <div className="flex items-center gap-3">
            <img
              src="/bharatstack-logo.png"
              alt="BharatStack logo"
              className="h-9 w-9 rounded-xl border border-slate-200/80 bg-white object-contain p-0.5 shadow-bento"
            />
            <div>
              <p className="font-display text-sm font-bold tracking-tight text-slate-900">BharatStack</p>
              <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-slate-400">Consent Engine</p>
            </div>
          </div>
          <button
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 pt-4 pb-2">
          <div className={`rounded-xl border px-3 py-1.5 text-center font-mono text-[10px] font-semibold tracking-[0.1em] ${theme.badge}`}>
            {theme.label}
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === basePath}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-[13.5px] font-medium transition ${
                    isActive
                      ? theme.active
                      : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0 transition-transform group-hover:scale-105" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="mb-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <p className="truncate text-xs font-semibold text-slate-900">{user?.name}</p>
            <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">{user?.userKey}</p>
            {user?.providerId && (
              <p className="mt-0.5 truncate font-mono text-[10px] font-medium text-amber-700">{user.providerId}</p>
            )}
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-5 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <form onSubmit={handleSearch} className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={user?.role === 'customer' ? 'Jump to orders...' : 'Search userKey, name, email...'}
                className="w-72 rounded-full border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-4 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-slate-400 focus:bg-white"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            <LivePulseBadge connected={connected} />
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-full border border-slate-200 bg-white p-2 text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-bold text-white ring-2 ring-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="bento-card absolute right-0 mt-2.5 w-80 max-w-[90vw] animate-fade-in rounded-2xl p-3.5 shadow-popover">
                  <div className="mb-2.5 flex items-center justify-between px-1">
                    <span className="font-display text-xs font-bold text-slate-900">Notifications</span>
                    <button onClick={markAllRead} className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 hover:text-sky-900">
                      <CheckCheck className="h-3.5 w-3.5" /> Mark all
                    </button>
                  </div>
                  <div className="max-h-72 space-y-1.5 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-8 text-center text-xs text-slate-400">No notifications yet.</p>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          key={n.notificationId}
                          onClick={() => markRead(n.notificationId)}
                          className={`w-full rounded-xl border p-2.5 text-left transition ${
                            n.status === 'unread'
                              ? 'border-sky-200 bg-sky-50/70'
                              : 'border-slate-100 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold text-slate-900">{n.title}</span>
                            <StatusBadge status={n.category} />
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 py-8 sm:px-8 lg:px-10">
          <Outlet />
          <DisclaimerBar />
        </main>
      </div>
    </div>
  );
}
