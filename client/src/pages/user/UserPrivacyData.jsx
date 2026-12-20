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
        <div className="space-y-6">
          <GlassCard>
            <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Eye className="h-4 w-4 text-sky-600" /> Interactive Cross-Storage Lineage Graph
            </h2>
            <LineageGraph graph={lineage.graph} />
          </GlassCard>

          <GlassCard>
            <h2 className="mb-5 flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Database className="h-4 w-4 text-indigo-600" /> Exact Storage Inventory ({lineage.userKey})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Layer</th>
                    <th className="py-2.5 pr-4">Store</th>
                    <th className="py-2.5 pr-4">Records</th>
                    <th className="py-2.5 pr-4">Fields Found</th>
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
                      <td className="py-3 pr-4 text-slate-500">{(l.fieldsFound || []).join(', ') || '—'}</td>
                      <td className="py-3 pr-4"><StatusBadge status={l.status} /></td>
                      <td className="py-3 text-slate-600">{l.proposedAction}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </div>
      )}

      <GlassCard className="mt-6 bg-slate-50/50">
        <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-bold text-slate-900">
          <Info className="h-4 w-4 text-amber-600" /> Known Architectural Limitations
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-600">
          {(data?.limitations || []).map((lim, i) => (
            <li key={i}>{lim}</li>
          ))}
        </ul>
      </GlassCard>
    </div>
  );
}
