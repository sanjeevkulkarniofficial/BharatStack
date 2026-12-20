import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileKey2,
  Package,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { ErrorBanner, GlassCard, LoadingState, PageHeader, StatCard, StatusBadge } from '../../components/UI';

const PIE_COLORS = ['#0284C7', '#4F46E5', '#059669', '#D97706', '#E11D48', '#7C3AED', '#64748B'];

export function CompanyOverview() {
  const { lastEvent } = useSocket();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.get('/company/overview');
      setData(res.data.data);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    load();
  }, [lastEvent?._ts]);

  if (!data && !error) return <LoadingState label="Querying live metrics across 3 MongoDB databases..." />;

  const m = data?.metrics || {};

  const purposeMap = {};
  for (const row of data?.consentByPurpose || []) {
    const p = row._id.purposeId;
    if (!purposeMap[p]) purposeMap[p] = { purpose: p.replace(/_/g, ' '), given: 0, withdrawn: 0, not_given: 0 };
    purposeMap[p][row._id.state] = row.count;
  }
  const consentChartData = Object.values(purposeMap);
  const orderChartData = (data?.ordersByStatus || []).map((r) => ({ name: r._id, value: r.count }));

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Privacy Command Center"
        subtitle="Real-time governance telemetry across bharatstack_main, bharatstack_logs, and bharatstack_provider"
      />
      <ErrorBanner message={error} onRetry={load} />

      {/* Bento Row 1: Primary KPIs */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Users" value={m.totalUsers} sub={`${m.activeUsers || 0} active · ${m.erasedUsers || 0} erased`} icon={Users} accent="cyan" />
        <StatCard label="Total Orders" value={m.totalOrders} sub={`${m.pendingOrders || 0} active · ${m.completedOrders || 0} done`} icon={Package} accent="indigo" />
        <StatCard label="Consent Granted" value={m.consentGranted} sub={`${m.consentNotGiven || 0} optional off`} icon={ShieldCheck} accent="emerald" />
        <StatCard label="Consent Withdrawn" value={m.consentWithdrawn} sub={`${m.blockedActions || 0} gateway blocks`} icon={ShieldOff} accent="rose" />
      </div>

      {/* Bento Row 2: 3-DB Live Health Strip */}
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {[
          { label: 'bharatstack_main', ok: data?.dbHealth?.main?.connected, info: `${m.totalUsers || 0} users · ${m.totalOrders || 0} orders` },
          { label: 'bharatstack_logs', ok: data?.dbHealth?.logs?.connected, info: `${m.auditCount || 0} audit · ${m.seedAppLogCount || 0} app logs` },
          { label: 'bharatstack_provider', ok: data?.providerHealth?.reachable, info: `${m.providerRecords || 0} active tokens · via Log Gateway` },
        ].map((db) => (
          <GlassCard key={db.label} className="flex items-center justify-between bg-slate-50/45 py-4">
            <div className="flex items-center gap-3">
              <div className={`rounded-xl border p-2 ${db.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>
                <Database className="h-4 w-4" />
              </div>
              <div>
                <p className="font-mono text-xs font-semibold text-slate-900">{db.label}</p>
                <p className="text-[11px] text-slate-500">{db.info}</p>
              </div>
            </div>
            <StatusBadge status={db.ok ? 'active' : 'unreachable'} />
          </GlassCard>
        ))}
      </div>

      {/* Bento Row 3: Asymmetric Charts (7 / 5) */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <GlassCard className="lg:col-span-7">
          <h2 className="mb-4 font-display text-base font-bold text-slate-900">Consent States by Purpose</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={consentChartData} margin={{ top: 8, right: 12, left: -12, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="purpose" tick={{ fill: '#64748B', fontSize: 10 }} angle={-18} textAnchor="end" interval={0} />
                <YAxis tick={{ fill: '#64748B', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: 12, fontSize: 12, color: '#0F172A', boxShadow: '0 10px 25px -10px rgba(15,23,42,0.12)' }} />
                <Bar dataKey="given" stackId="a" fill="#10B981" name="Given" />
                <Bar dataKey="not_given" stackId="a" fill="#CBD5E1" name="Not Given" />
                <Bar dataKey="withdrawn" stackId="a" fill="#E11D48" name="Withdrawn" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5">
          <h2 className="mb-4 font-display text-base font-bold text-slate-900">Order Lifecycle Distribution</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={orderChartData} dataKey="value" nameKey="name" cx="50%" cy="48%" innerRadius={58} outerRadius={90} paddingAngle={3}>
                  {orderChartData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: 12, fontSize: 12, color: '#0F172A', boxShadow: '0 10px 25px -10px rgba(15,23,42,0.12)' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>

      {/* Bento Row 4: Secondary KPIs */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Erasure Requests" value={(m.pendingErasures || 0) + (m.completedErasures || 0)} sub={`${m.completedErasures || 0} verified · ${m.pendingErasures || 0} open`} icon={Trash2} accent="amber" />
        <StatCard label="Open Incidents" value={m.openIncidents} sub={`${m.totalIncidents || 0} total breaches`} icon={AlertTriangle} accent="rose" />
        <StatCard label="Provider Records" value={m.providerRecords} sub={`${m.providerAcks || 0} deletion acks`} icon={Truck} accent="amber" />
        <StatCard label="Audit Chain Blocks" value={m.auditCount} sub="SHA-256 tamper-evident" icon={FileKey2} accent="emerald" />
      </div>

      {/* Bento Row 5: Feeds */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <GlassCard>
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Latest Audit Chain Events
          </h2>
          <div className="space-y-2.5">
            {(data?.recentAudits || []).map((a) => (
              <div key={a.eventId} className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-medium text-sky-700">#{a.index} {a.eventType}</span>
                  <span className="font-mono text-[10px] text-slate-400">{a.subjectRef}</span>
                </div>
                <p className="mt-1 text-slate-600">{a.action}</p>
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard>
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <AlertTriangle className="h-4 w-4 text-rose-600" /> Recent Breach Incidents
          </h2>
          {(data?.recentIncidents || []).length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">No active security incidents detected.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recentIncidents.map((inc) => (
                <div key={inc.incidentId} className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-rose-700">{inc.incidentId}</span>
                    <div className="flex gap-1.5">
                      <StatusBadge status={inc.severity} />
                      <StatusBadge status={inc.status} />
                    </div>
                  </div>
                  <p className="mt-1 text-slate-500">Actor: {inc.actorId} · {inc.affectedUsers?.length || 0} user(s)</p>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Bento Row 6: Recent Orders + Secondary Migrated Stores Summary */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <GlassCard className="lg:col-span-7">
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <Package className="h-4 w-4 text-indigo-600" /> Recent Orders
          </h2>
          {(data?.recentOrders || []).length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No orders found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Order ID</th>
                    <th className="py-2 pr-3">User Key</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recentOrders.map((o) => (
                    <tr key={o.orderId} className="hover:bg-slate-50/80">
                      <td className="py-2.5 pr-3 font-mono text-sky-700">{o.orderId}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">{o.userKey}</td>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 tabular-nums">₹{o.amount}</td>
                      <td className="py-2.5"><StatusBadge status={o.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>

        <GlassCard className="lg:col-span-5">
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <Database className="h-4 w-4 text-emerald-600" /> Migrated Seed &amp; Log Stores
          </h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {[
              ['Access Logs', m.accessLogCount || 0],
              ['App Log Lines', m.seedAppLogCount || 0],
              ['Analytics Events', m.seedAnalyticsCount || 0],
              ['Backup Copies', m.seedBackupCount || 0],
            ].map(([lbl, val]) => (
              <div key={lbl} className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3">
                <p className="text-[11px] font-medium text-slate-500">{lbl}</p>
                <p className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums">{val}</p>
              </div>
            ))}
          </div>
          {data?.migrationSummary?.migratedAt && (
            <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3 py-2 font-mono text-[10.5px] text-emerald-800">
              Seed migration verified · {new Date(data.migrationSummary.migratedAt).toLocaleString()}
            </p>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
