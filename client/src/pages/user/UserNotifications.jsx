import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { EmptyState, ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function UserNotifications() {
  const { lastEvent } = useSocket();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.get('/users/me/notifications');
      setItems(res.data.data || []);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [lastEvent?._ts]);

  const markRead = async (id) => {
    await api.patch(`/users/me/notifications/${id}/read`);
    load();
  };

  const markAll = async () => {
    await api.patch('/users/me/notifications/read-all');
    load();
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Notifications & Alerts"
        subtitle="Persisted consent changes, order updates, retention notices, erasure updates, and privacy alerts."
        actions={
          <button onClick={markAll} className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20">
            <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
          </button>
        }
      />
      <ErrorBanner message={error} onRetry={load} />
      {loading ? (
        <LoadingState />
      ) : items.length === 0 ? (
        <EmptyState icon={Bell} title="All quiet" message="Notifications appear here in real time whenever your consent, orders, or privacy state changes." />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <GlassCard key={n.notificationId} className={n.status === 'unread' ? 'border-cyan-400/35' : 'opacity-80'}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">{n.title}</h3>
                    <StatusBadge status={n.category} />
                    {n.status === 'unread' && <span className="h-2 w-2 rounded-full bg-cyan-400" />}
                  </div>
                  <p className="mt-1 text-xs text-slate-300">{n.message}</p>
                  <p className="mt-1 font-mono text-[10px] text-slate-500">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
                {n.status === 'unread' && (
                  <button
                    onClick={() => markRead(n.notificationId)}
                    className="rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-300 hover:border-cyan-400 hover:text-cyan-200"
                  >
                    Mark read
                  </button>
                )}
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
