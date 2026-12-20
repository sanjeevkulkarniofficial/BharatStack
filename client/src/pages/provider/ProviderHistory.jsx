import { useEffect, useState } from 'react';
import { History, ShieldCheck } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function ProviderHistory() {
  const [history, setHistory] = useState([]);
  const [acks, setAcks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/provider/history'), api.get('/provider/acknowledgements')])
      .then(([hRes, aRes]) => {
        setHistory(hRes.data.data || []);
        setAcks(aRes.data.data || []);
      })
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState />;

  return (
    <div className="animate-fade-in">
      <PageHeader title="Provider Activity & Erasure Acknowledgements" subtitle="All transitions routed and recorded via the Log Gateway." />
      <ErrorBanner message={error} />

      <div className="grid gap-6 lg:grid-cols-2">
        <GlassCard>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <History className="h-4 w-4 text-amber-400" /> Delivery Transition History ({history.length})
          </h2>
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {history.map((h, i) => (
              <div key={i} className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-amber-300">{h.orderId}</span>
                  <span className="font-mono text-[10px] text-slate-500">{new Date(h.timestamp).toLocaleString()}</span>
                </div>
                <p className="mt-0.5 text-slate-300">{h.oldStatus || 'new'} → <strong>{h.newStatus}</strong> · {h.note}</p>
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-400" /> Erasure Acknowledgements ({acks.length})
          </h2>
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {acks.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No erasure acknowledgements recorded yet.</p>
            ) : (
              acks.map((a) => (
                <div key={a.acknowledgementId} className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-emerald-300">{a.acknowledgementId}</span>
                    <StatusBadge status={a.deletionStatus} />
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">Token: {a.providerToken} · Deleted: {a.recordsDeleted}</p>
                </div>
              ))
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
