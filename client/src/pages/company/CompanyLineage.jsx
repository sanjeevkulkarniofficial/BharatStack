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
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                value={userKey}
                onChange={(e) => setUserKey(e.target.value)}
                placeholder="user_402"
                className="w-44 rounded-xl border border-slate-700 bg-slate-950 py-1.5 pl-9 pr-3 font-mono text-xs text-white outline-none focus:border-cyan-400"
              />
            </div>
            <button type="submit" className="rounded-xl bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500">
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
          <>
            <GlassCard className="mb-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Live Architecture Graph — <span className="font-mono text-cyan-300">{lineage.userKey}</span>
                    {lineage.pseudonym && <span className="ml-2 font-mono text-xs text-teal-300">({lineage.pseudonym})</span>}
                  </h2>
                  <p className="text-xs text-slate-400">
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
                  <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="py-2 pr-3">Layer</th>
                      <th className="py-2 pr-3">Store</th>
                      <th className="py-2 pr-3">Records</th>
                      <th className="py-2 pr-3">Matching Method</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">Proposed Erasure Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {lineage.layers.map((l, i) => (
                      <tr key={i} className="hover:bg-slate-900/40">
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-cyan-300">{l.layer}</td>
                        <td className="py-2.5 pr-3 font-medium text-white">{l.store}</td>
                        <td className="py-2.5 pr-3 font-mono text-white">{l.recordCount}</td>
                        <td className="py-2.5 pr-3 text-slate-400">{l.matchingMethod}</td>
                        <td className="py-2.5 pr-3"><StatusBadge status={l.status} /></td>
                        <td className="py-2.5 text-slate-300">{l.proposedAction}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          </>
        )
      )}
    </div>
  );
}
