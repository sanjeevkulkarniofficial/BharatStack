import { useEffect, useState } from 'react';
import { ShieldOff } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function CompanyConsents() {
  const { lastEvent } = useSocket();
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [purposeFilter, setPurposeFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (purposeFilter) qs.set('purposeId', purposeFilter);
      if (stateFilter) qs.set('state', stateFilter);
      const res = await api.get(`/company/consents?${qs.toString()}`);
      setData(res.data.data);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    load();
  }, [purposeFilter, stateFilter, lastEvent?._ts]);

  if (!data && !error) return <LoadingState />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Consent Monitoring & Blocked Actions"
        subtitle="Live view of user consent states and every action blocked server-side by the Main Gateway."
        actions={
          <div className="flex flex-wrap gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Filter userKey..."
              className="w-40 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white outline-none focus:border-indigo-400"
            />
            <select
              value={purposeFilter}
              onChange={(e) => setPurposeFilter(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            >
              <option value="">All purposes</option>
              <option value="order_processing">order_processing</option>
              <option value="order_updates">order_updates</option>
              <option value="marketing_sms">marketing_sms</option>
              <option value="marketing_email">marketing_email</option>
              <option value="analytics">analytics</option>
              <option value="service_provider_sharing">service_provider_sharing</option>
            </select>
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            >
              <option value="">All states</option>
              <option value="given">given</option>
              <option value="withdrawn">withdrawn</option>
              <option value="not_given">not_given</option>
            </select>
            <button onClick={load} className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">Apply</button>
          </div>
        }
      />
      <ErrorBanner message={error} onRetry={load} />

      <div className="grid gap-6 lg:grid-cols-12">
        <GlassCard className="lg:col-span-7">
          <h2 className="mb-3 text-sm font-semibold text-white">Consent Records ({data?.consents?.length || 0})</h2>
          <div className="max-h-[480px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#0b1124] text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2 pr-3">User Key</th>
                  <th className="py-2 pr-3">Purpose</th>
                  <th className="py-2 pr-3">State</th>
                  <th className="py-2">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(data?.consents || []).slice(0, 120).map((c) => (
                  <tr key={`${c.userKey}-${c.purposeId}`}>
                    <td className="py-2 pr-3 font-mono text-cyan-300">{c.userKey}</td>
                    <td className="py-2 pr-3 font-mono text-slate-300">{c.purposeId}</td>
                    <td className="py-2 pr-3"><StatusBadge status={c.state} /></td>
                    <td className="py-2 font-mono text-[10px] text-slate-500">{c.updatedAt ? new Date(c.updatedAt).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldOff className="h-4 w-4 text-rose-400" /> Blocked Gateway Actions ({data?.blockedActions?.length || 0})
          </h2>
          <div className="max-h-[480px] space-y-2 overflow-y-auto">
            {(data?.blockedActions || []).length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">No blocked actions recorded yet.</p>
            ) : (
              data.blockedActions.map((b, i) => (
                <div key={i} className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-rose-300">{b.userKey} · {b.purposeId}</span>
                    <span className="font-mono text-[10px] text-slate-500">{new Date(b.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-slate-300">{b.method} {b.route}</p>
                  <p className="mt-0.5 text-slate-400">{b.reason}</p>
                </div>
              ))
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
