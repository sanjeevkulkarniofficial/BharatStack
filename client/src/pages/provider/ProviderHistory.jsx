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
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <History className="h-4 w-4 text-amber-600" /> Delivery Transition History ({history.length})
          </h2>
          <div className="max-h-96 space-y-2.5 overflow-y-auto">
            {history.map((h, i) => (
              <div key={i} className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-medium text-amber-700">{h.orderId}</span>
                  <span className="font-mono text-[10px] text-slate-400">{new Date(h.timestamp).toLocaleString()}</span>
                </div>
                <p className="mt-1 text-slate-600">{h.oldStatus || 'new'} → <strong className="text-slate-900">{h.newStatus}</strong> · {h.note}</p>
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard>
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-emerald-600" /> Erasure Acknowledgements ({acks.length})
          </h2>
          <div className="max-h-96 space-y-2.5 overflow-y-auto">
            {acks.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">No erasure acknowledgements recorded yet.</p>
            ) : (
              acks.map((a) => (
                <div key={a.acknowledgementId} className="rounded-xl border border-emerald-200 bg-emerald-50/45 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-medium text-emerald-800">{a.acknowledgementId}</span>
                    <StatusBadge status={a.deletionStatus} />
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-slate-600">Token: {a.providerToken} · Deleted: {a.recordsDeleted}</p>
                </div>
              ))
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
