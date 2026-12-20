import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Bell, CheckCircle2, Package, ShieldCheck, ShieldOff, ShoppingBag } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { ErrorBanner, GlassCard, LoadingState, PageHeader, StatCard, StatusBadge } from '../../components/UI';

export function UserOverview() {
  const { lastEvent } = useSocket();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.get('/users/me');
      setData(res.data.data);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    load();
  }, [lastEvent?._ts]);

  if (!data && !error) return <LoadingState />;

  const user = data?.user;
  const stats = data?.stats || {};

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={`Welcome back, ${user?.name || 'Customer'}`}
        subtitle={`Identity Key: ${user?.userKey || ''} · All data synced live from bharatstack_main & bharatstack_logs`}
        actions={
          <>
            <Link to="/user/orders" className="rounded-xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white shadow-glowCyan hover:bg-cyan-500">
              Place Order
            </Link>
            <Link to="/user/consent" className="rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20">
              Manage Consent
            </Link>
          </>
        }
      />
      <ErrorBanner message={error} onRetry={load} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Orders" value={stats.totalOrders} sub={`${stats.completedOrders || 0} delivered`} icon={ShoppingBag} accent="cyan" />
        <StatCard label="Active Orders" value={stats.activeOrders} sub="Real-time delivery sync" icon={Package} accent="indigo" />
        <StatCard label="Consents Granted" value={stats.consentGranted} sub={`${stats.consentNotGiven || 0} optional off`} icon={ShieldCheck} accent="emerald" />
        <StatCard label="Consents Withdrawn" value={stats.consentWithdrawn} sub="Blocked server-side" icon={ShieldOff} accent="rose" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <GlassCard className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent Orders</h2>
            <Link to="/user/orders" className="text-xs font-medium text-cyan-400 hover:text-cyan-300">View all →</Link>
          </div>
          {(data?.recentOrders || []).length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No orders placed yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Order ID</th>
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {data.recentOrders.map((o) => (
                    <tr key={o.orderId}>
                      <td className="py-2.5 pr-3 font-mono text-cyan-300">{o.orderId}</td>
                      <td className="py-2.5 pr-3 text-slate-200">{o.items?.[0]?.name || 'Order'}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-200">₹{o.amount}</td>
                      <td className="py-2.5"><StatusBadge status={o.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>

        <GlassCard>
          <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
            <Activity className="h-4 w-4 text-cyan-400" />
            Account Identity
          </h2>
          <dl className="space-y-2.5 text-xs">
            {[
              ['User Key', user?.userKey],
              ['Email', user?.email],
              ['Phone', user?.phone],
              ['City / Pincode', `${user?.city || '—'} ${user?.pincode || ''}`],
              ['Address', user?.address],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2 border-b border-slate-800/70 pb-2">
                <dt className="text-slate-400">{k}</dt>
                <dd className="text-right font-mono text-slate-200">{v || '—'}</dd>
              </div>
            ))}
          </dl>
        </GlassCard>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <GlassCard>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Recent Privacy Activity
          </h2>
          <div className="space-y-2">
            {(data?.recentActivity || []).slice(0, 6).map((a) => (
              <div key={a.eventId} className="rounded-xl border border-slate-800 bg-slate-900/50 px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-cyan-300">{a.eventType}</span>
                  <span className="font-mono text-[10px] text-slate-500">#{a.index}</span>
                </div>
                <p className="mt-0.5 text-slate-300">{a.action}</p>
              </div>
            ))}
            {!(data?.recentActivity || []).length && <p className="py-4 text-xs text-slate-500">No recorded audit events yet.</p>}
          </div>
        </GlassCard>

        <GlassCard>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Bell className="h-4 w-4 text-indigo-400" /> Latest Notifications
            </h2>
            <Link to="/user/notifications" className="text-xs text-cyan-400 hover:text-cyan-300">All →</Link>
          </div>
          <div className="space-y-2">
            {(data?.recentNotifications || []).slice(0, 5).map((n) => (
              <div key={n.notificationId} className="rounded-xl border border-slate-800 bg-slate-900/50 px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">{n.title}</span>
                  <StatusBadge status={n.category} />
                </div>
                <p className="mt-0.5 text-slate-400">{n.message}</p>
              </div>
            ))}
            {!(data?.recentNotifications || []).length && <p className="py-4 text-xs text-slate-500">No notifications yet.</p>}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
