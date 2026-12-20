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
          <button
            onClick={markAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <CheckCheck className="h-3.5 w-3.5 text-sky-600" /> Mark All Read
          </button>
        }
      />
      <ErrorBanner message={error} onRetry={load} />
      {loading ? (
        <LoadingState />
      ) : items.length === 0 ? (
        <EmptyState icon={Bell} title="All quiet" message="Notifications appear here in real time whenever your consent, orders, or privacy state changes." />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <GlassCard key={n.notificationId} hover className={n.status === 'unread' ? 'border-sky-200 bg-sky-50/35' : ''}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-sm font-bold text-slate-900">{n.title}</h3>
                    <StatusBadge status={n.category} />
                    {n.status === 'unread' && <span className="h-2 w-2 rounded-full bg-sky-500" />}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{n.message}</p>
                  <p className="mt-1.5 font-mono text-[10.5px] text-slate-400">{new Date(n.createdAt).toLocaleString()}</p>
                </div>
                {n.status === 'unread' && (
                  <button
                    onClick={() => markRead(n.notificationId)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
