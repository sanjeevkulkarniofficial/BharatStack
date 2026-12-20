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

const PIE_COLORS = ['#22D3EE', '#818CF8', '#10B981', '#F59E0B', '#F43F5E', '#A78BFA', '#64748B'];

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

  // Build Consent-by-Purpose chart dataset from real Mongo aggregation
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Users" value={m.totalUsers} sub={`${m.activeUsers || 0} active · ${m.erasedUsers || 0} erased`} icon={Users} accent="cyan" />
        <StatCard label="Total Orders" value={m.totalOrders} sub={`${m.pendingOrders || 0} active · ${m.completedOrders || 0} done`} icon={Package} accent="indigo" />
        <StatCard label="Consent Granted" value={m.consentGranted} sub={`${m.consentNotGiven || 0} optional off`} icon={ShieldCheck} accent="emerald" />
        <StatCard label="Consent Withdrawn" value={m.consentWithdrawn} sub={`${m.blockedActions || 0} gateway blocks`} icon={ShieldOff} accent="rose" />
        <StatCard label="Erasure Requests" value={(m.pendingErasures || 0) + (m.completedErasures || 0)} sub={`${m.completedErasures || 0} verified · ${m.pendingErasures || 0} open`} icon={Trash2} accent="amber" />
        <StatCard label="Open Incidents" value={m.openIncidents} sub={`${m.totalIncidents || 0} total breaches`} icon={AlertTriangle} accent="rose" />
        <StatCard label="Provider Records" value={m.providerRecords} sub={`${m.providerAcks || 0} deletion acks`} icon={Truck} accent="amber" />
        <StatCard label="Audit Chain Blocks" value={m.auditCount} sub="SHA-256 tamper-evident" icon={FileKey2} accent="emerald" />
      </div>

      {/* Live Infrastructure Health Bar */}
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {[
          { label: 'bharatstack_main', ok: data?.dbHealth?.main?.connected, info: `${m.totalUsers || 0} users · ${m.totalOrders || 0} orders` },
          { label: 'bharatstack_logs', ok: data?.dbHealth?.logs?.connected, info: `${m.auditCount || 0} audit · ${m.seedAppLogCount || 0} app logs` },
          { label: 'bharatstack_provider', ok: data?.providerHealth?.reachable, info: `${m.providerRecords || 0} active tokens · via Log Gateway` },
        ].map((db) => (
          <GlassCard key={db.label} className="flex items-center justify-between py-3.5">
            <div className="flex items-center gap-2.5">
              <Database className={`h-4 w-4 ${db.ok ? 'text-emerald-400' : 'text-amber-400'}`} />
              <div>
                <p className="font-mono text-xs font-semibold text-white">{db.label}</p>
                <p className="text-[11px] text-slate-400">{db.info}</p>
              </div>
            </div>
            <StatusBadge status={db.ok ? 'active' : 'unreachable'} />
          </GlassCard>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <GlassCard className="lg:col-span-7">
          <h2 className="mb-4 text-sm font-semibold text-white">Consent States by Purpose (Live Aggregation)</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={consentChartData} margin={{ top: 8, right: 12, left: -12, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="purpose" tick={{ fill: '#475569', fontSize: 10 }} angle={-18} textAnchor="end" interval={0} />
                <YAxis tick={{ fill: '#475569', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: 12, fontSize: 12, color: '#0F172A' }} />
                <Bar dataKey="given" stackId="a" fill="#10B981" name="Given" />
                <Bar dataKey="not_given" stackId="a" fill="#475569" name="Not Given" />
                <Bar dataKey="withdrawn" stackId="a" fill="#F43F5E" name="Withdrawn" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5">
          <h2 className="mb-4 text-sm font-semibold text-white">Order Lifecycle Distribution</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={orderChartData} dataKey="value" nameKey="name" cx="50%" cy="48%" innerRadius={56} outerRadius={88} paddingAngle={3}>
                  {orderChartData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', borderRadius: 12, fontSize: 12, color: '#0F172A' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <GlassCard>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Latest Audit Chain Events
          </h2>
          <div className="space-y-2">
            {(data?.recentAudits || []).map((a) => (
              <div key={a.eventId} className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-cyan-300">#{a.index} {a.eventType}</span>
                  <span className="font-mono text-[10px] text-slate-500">{a.subjectRef}</span>
                </div>
                <p className="mt-0.5 text-slate-300">{a.action}</p>
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <AlertTriangle className="h-4 w-4 text-rose-400" /> Recent Breach Incidents
          </h2>
          {(data?.recentIncidents || []).length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-400">No active security incidents detected.</p>
          ) : (
            <div className="space-y-2">
              {data.recentIncidents.map((inc) => (
                <div key={inc.incidentId} className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-rose-300">{inc.incidentId}</span>
                    <div className="flex gap-1.5">
                      <StatusBadge status={inc.severity} />
                      <StatusBadge status={inc.status} />
                    </div>
                  </div>
                  <p className="mt-1 text-slate-400">Actor: {inc.actorId} · {inc.affectedUsers?.length || 0} user(s)</p>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
