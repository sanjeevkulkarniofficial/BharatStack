import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { LineageGraph } from '../../components/LineageGraph';
import { ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function CompanyLineage() {
  const [params, setParams] = useSearchParams();
  const [userKey, setUserKey] = useState(params.get('userKey') || 'user_402');
  const [lineage, setLineage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async (key = userKey) => {
    setLoading(true);
    try {
      const res = await api.get(`/company/lineage?userKey=${encodeURIComponent(key)}`);
      setLineage(res.data.data);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
      setLineage(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const k = params.get('userKey') || 'user_402';
    setUserKey(k);
    load(k);
  }, [params]);

  const onSubmit = (e) => {
    e.preventDefault();
    setParams({ userKey: userKey.trim() || 'user_402' });
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Data Storage & Cross-Layer Lineage"
        subtitle="Inspect exact records across Main DB, Log DB, migrated seed stores, runtime file copies, and isolated Provider DB."
        actions={
          <form onSubmit={onSubmit} className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={userKey}
                onChange={(e) => setUserKey(e.target.value)}
                placeholder="user_402"
                className="w-44 rounded-full border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-4 font-mono text-xs text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
              />
            </div>
            <button type="submit" className="rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">
              Map Lineage
            </button>
          </form>
        }
      />
      <ErrorBanner message={error} onRetry={() => load()} />

      {loading ? (
        <LoadingState />
      ) : (
        lineage && (
          <div className="space-y-6">
            <GlassCard>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Live Architecture Graph — <span className="font-mono text-sky-700">{lineage.userKey}</span>
                    {lineage.pseudonym && <span className="ml-2 font-mono text-xs font-medium text-teal-700">({lineage.pseudonym})</span>}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {lineage.summary.storesWithPii} store(s) currently contain identifiable fields · Provider DB reachable: {lineage.summary.reachable ? 'Yes' : 'No'}
                  </p>
                </div>
                <StatusBadge status={lineage.isAnonymised ? 'erased' : 'active'} />
              </div>
              <LineageGraph graph={lineage.graph} />
            </GlassCard>

            <GlassCard>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4">Layer</th>
                      <th className="py-2.5 pr-4">Store</th>
                      <th className="py-2.5 pr-4">Records</th>
                      <th className="py-2.5 pr-4">Matching Method</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5">Proposed Erasure Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lineage.layers.map((l, i) => (
                      <tr key={i} className="hover:bg-slate-50/80">
                        <td className="py-3 pr-4 font-mono text-[11px] text-sky-700">{l.layer}</td>
                        <td className="py-3 pr-4 font-semibold text-slate-900">{l.store}</td>
                        <td className="py-3 pr-4 font-mono text-slate-800 tabular-nums">{l.recordCount}</td>
                        <td className="py-3 pr-4 text-slate-500">{l.matchingMethod}</td>
                        <td className="py-3 pr-4"><StatusBadge status={l.status} /></td>
                        <td className="py-3 text-slate-600">{l.proposedAction}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          </div>
        )
      )}
    </div>
  );
}
