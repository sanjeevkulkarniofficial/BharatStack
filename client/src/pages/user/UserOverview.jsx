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
        subtitle={`Identity Key: ${user?.userKey || ''} · Synced live from bharatstack_main & bharatstack_logs`}
        actions={
          <>
            <Link to="/user/orders" className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-slate-800">
              Place Order
            </Link>
            <Link to="/user/consent" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              Manage Consent
            </Link>
          </>
        }
      />
      <ErrorBanner message={error} onRetry={load} />

      {/* Bento KPI Row */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Orders" value={stats.totalOrders} sub={`${stats.completedOrders || 0} delivered`} icon={ShoppingBag} accent="cyan" />
        <StatCard label="Active Orders" value={stats.activeOrders} sub="Real-time delivery sync" icon={Package} accent="indigo" />
        <StatCard label="Consents Granted" value={stats.consentGranted} sub={`${stats.consentNotGiven || 0} optional off`} icon={ShieldCheck} accent="emerald" />
        <StatCard label="Consents Withdrawn" value={stats.consentWithdrawn} sub="Blocked server-side" icon={ShieldOff} accent="rose" />
      </div>

      {/* Asymmetric Bento Row: 8-col Orders + 4-col Identity */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <GlassCard className="lg:col-span-8">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900">Recent Orders</h2>
            <Link to="/user/orders" className="text-xs font-semibold text-sky-700 hover:text-sky-900">View all →</Link>
          </div>
          {(data?.recentOrders || []).length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">No orders placed yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Order ID</th>
                    <th className="py-2.5 pr-4">Item</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentOrders.map((o) => (
                    <tr key={o.orderId} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-4 font-mono text-sky-700">{o.orderId}</td>
                      <td className="py-3 pr-4 font-medium text-slate-800">{o.items?.[0]?.name || 'Order'}</td>
                      <td className="py-3 pr-4 font-mono text-slate-900 tabular-nums">₹{o.amount}</td>
                      <td className="py-3"><StatusBadge status={o.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>

        <GlassCard className="lg:col-span-4">
          <h2 className="mb-5 flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <Activity className="h-4 w-4 text-sky-600" />
            Account Identity
          </h2>
          <dl className="space-y-3 text-xs">
            {[
              ['User Key', user?.userKey],
              ['Email', user?.email],
              ['Phone', user?.phone],
              ['City / Pincode', `${user?.city || '—'} ${user?.pincode || ''}`],
              ['Address', user?.address],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-slate-100 pb-2.5 last:border-b-0 last:pb-0">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-right font-mono text-slate-800">{v || '—'}</dd>
              </div>
            ))}
          </dl>
        </GlassCard>
      </div>

      {/* Bento Activity & Notifications Row */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <GlassCard>
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Recent Privacy Activity
          </h2>
          <div className="space-y-2.5">
            {(data?.recentActivity || []).slice(0, 6).map((a) => (
              <div key={a.eventId} className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-medium text-sky-700">{a.eventType}</span>
                  <span className="font-mono text-[10px] text-slate-400">#{a.index}</span>
                </div>
                <p className="mt-1 text-slate-600">{a.action}</p>
              </div>
            ))}
            {!(data?.recentActivity || []).length && <p className="py-6 text-center text-xs text-slate-400">No recorded audit events yet.</p>}
          </div>
        </GlassCard>

        <GlassCard>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Bell className="h-4 w-4 text-indigo-600" /> Latest Notifications
            </h2>
            <Link to="/user/notifications" className="text-xs font-semibold text-sky-700 hover:text-sky-900">All →</Link>
          </div>
          <div className="space-y-2.5">
            {(data?.recentNotifications || []).slice(0, 5).map((n) => (
              <div key={n.notificationId} className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{n.title}</span>
                  <StatusBadge status={n.category} />
                </div>
                <p className="mt-1 text-slate-500">{n.message}</p>
              </div>
            ))}
            {!(data?.recentNotifications || []).length && <p className="py-6 text-center text-xs text-slate-400">No notifications yet.</p>}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
