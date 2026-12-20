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
              className="w-40 rounded-full border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
            />
            <select
              value={purposeFilter}
              onChange={(e) => setPurposeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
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
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="">All states</option>
              <option value="given">given</option>
              <option value="withdrawn">withdrawn</option>
              <option value="not_given">not_given</option>
            </select>
            <button onClick={load} className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">Apply</button>
          </div>
        }
      />
      <ErrorBanner message={error} onRetry={load} />

      <div className="grid gap-6 lg:grid-cols-12">
        <GlassCard className="lg:col-span-7">
          <h2 className="mb-4 font-display text-base font-bold text-slate-900">Consent Records ({data?.consents?.length || 0})</h2>
          <div className="max-h-[500px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-white text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr className="border-b border-slate-200">
                  <th className="py-2.5 pr-4">User Key</th>
                  <th className="py-2.5 pr-4">Purpose</th>
                  <th className="py-2.5 pr-4">State</th>
                  <th className="py-2.5">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.consents || []).slice(0, 120).map((c) => (
                  <tr key={`${c.userKey}-${c.purposeId}`} className="hover:bg-slate-50/80">
                    <td className="py-2.5 pr-4 font-mono text-sky-700">{c.userKey}</td>
                    <td className="py-2.5 pr-4 font-mono text-slate-600">{c.purposeId}</td>
                    <td className="py-2.5 pr-4"><StatusBadge status={c.state} /></td>
                    <td className="py-2.5 font-mono text-[10.5px] text-slate-400">{c.updatedAt ? new Date(c.updatedAt).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-5">
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <ShieldOff className="h-4 w-4 text-rose-600" /> Blocked Gateway Actions ({data?.blockedActions?.length || 0})
          </h2>
          <div className="max-h-[500px] space-y-2.5 overflow-y-auto">
            {(data?.blockedActions || []).length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">No blocked actions recorded yet.</p>
            ) : (
              data.blockedActions.map((b, i) => (
                <div key={i} className="rounded-xl border border-rose-200/80 bg-rose-50/45 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-rose-700">{b.userKey} · {b.purposeId}</span>
                    <span className="font-mono text-[10px] text-slate-400">{new Date(b.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-slate-700">{b.method} {b.route}</p>
                  <p className="mt-0.5 text-slate-500">{b.reason}</p>
                </div>
              ))
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
