import { useEffect, useState } from 'react';
import { Database, Eye, Info } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { LineageGraph } from '../../components/LineageGraph';
import { ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function UserPrivacyData() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.get('/privacy/my-data');
      setData(res.data.data);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (!data && !error) return <LoadingState label="Scanning your records across Main, Log, Runtime Copies, and Provider databases..." />;

  const lineage = data?.lineage;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Privacy & My Data Lineage"
        subtitle="Live transparency map showing every storage layer where your personal records exist."
      />
      <ErrorBanner message={error} onRetry={load} />

      {lineage && (
        <>
          <GlassCard className="mb-6">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <Eye className="h-4 w-4 text-cyan-400" /> Interactive Cross-Storage Lineage Graph
            </h2>
            <LineageGraph graph={lineage.graph} />
          </GlassCard>

          <GlassCard className="mb-6">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
              <Database className="h-4 w-4 text-indigo-400" /> Exact Storage Inventory ({lineage.userKey})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Layer</th>
                    <th className="py-2 pr-3">Store</th>
                    <th className="py-2 pr-3">Records</th>
                    <th className="py-2 pr-3">Fields Found</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Proposed Erasure Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {lineage.layers.map((l, i) => (
                    <tr key={i} className="hover:bg-slate-900/40">
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-cyan-300">{l.layer}</td>
                      <td className="py-2.5 pr-3 font-medium text-white">{l.store}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-200">{l.recordCount}</td>
                      <td className="py-2.5 pr-3 text-slate-400">{(l.fieldsFound || []).join(', ') || '—'}</td>
                      <td className="py-2.5 pr-3"><StatusBadge status={l.status} /></td>
                      <td className="py-2.5 text-slate-300">{l.proposedAction}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </>
      )}

      <GlassCard>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
          <Info className="h-4 w-4 text-amber-400" /> Known Architectural Limitations
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-xs text-slate-300">
          {(data?.limitations || []).map((lim, i) => (
            <li key={i}>{lim}</li>
          ))}
        </ul>
      </GlassCard>
    </div>
  );
}
