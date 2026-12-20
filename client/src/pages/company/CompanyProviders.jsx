import { useEffect, useState } from 'react';
import { Truck } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { ErrorBanner, GlassCard, LoadingState, PageHeader, StatCard, StatusBadge } from '../../components/UI';

export function CompanyProviders() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.get('/company/providers');
      setData(res.data.data);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (!data && !error) return <LoadingState />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Service Provider Governance (via Log Gateway)"
        subtitle="Providers never receive userKey, name, email, or direct access to bharatstack_main."
      />
      <ErrorBanner message={error} onRetry={load} />

      <div className="mb-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Registered Providers" value={data?.providers?.length || 0} icon={Truck} accent="amber" />
        <StatCard label="Active Token Mappings" value={data?.activeMappings || 0} accent="cyan" />
        <StatCard label="Erasure Acks" value={data?.acknowledgements?.length || 0} accent="emerald" />
        <StatCard label="Failed / Queued Comms" value={data?.failedComms?.length || 0} accent="rose" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <GlassCard>
          <h2 className="mb-4 font-display text-base font-bold text-slate-900">Log Gateway Communication History</h2>
          <div className="max-h-96 space-y-2.5 overflow-y-auto">
            {(data?.commLogs || []).map((c) => (
              <div key={c.commId} className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-medium text-sky-700">{c.action} · {c.providerId}</span>
                  <StatusBadge status={c.status} />
                </div>
                <p className="mt-1 text-slate-500">
                  {c.orderReference || c.providerToken || 'system'} {c.errorMessage ? `— ${c.errorMessage}` : ''}
                </p>
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard>
          <h2 className="mb-4 font-display text-base font-bold text-slate-900">Provider Erasure Acknowledgements</h2>
          <div className="max-h-96 space-y-2.5 overflow-y-auto">
            {(data?.acknowledgements || []).length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">No provider erasure acknowledgements yet.</p>
            ) : (
              data.acknowledgements.map((a) => (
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
