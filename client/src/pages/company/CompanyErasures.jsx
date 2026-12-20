import { useEffect, useState } from 'react';
import { FileDown, Trash2 } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { EmptyState, ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function CompanyErasures() {
  const { showToast } = useAuth();
  const { lastEvent } = useSocket();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.get('/company/erasures');
      setData(res.data.data);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    load();
  }, [lastEvent?._ts]);

  const downloadCert = async (certId) => {
    try {
      const res = await api.get(`/privacy/certificates/${certId}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${certId}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  if (!data && !error) return <LoadingState />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Erasure Requests & Adapter Verification"
        subtitle="No administrator action may falsely mark an erasure complete — only verified operations generate certificates."
      />
      <ErrorBanner message={error} onRetry={load} />

      {(data?.requests || []).length === 0 ? (
        <EmptyState icon={Trash2} title="No erasure requests yet" message="User-triggered erasures or retention policy executions appear here with full per-store results." />
      ) : (
        <div className="space-y-5">
          {data.requests.map((r) => (
            <GlassCard key={r.requestId}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold text-slate-900">
                    {r.requestId} <span className="ml-2 text-xs font-normal text-sky-700">{r.pseudonym}</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Type: {r.requestType} · Trigger: {r.trigger} · Requested: {new Date(r.requestedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <StatusBadge status={r.status} />
                  {r.certificateId && (
                    <button
                      onClick={() => downloadCert(r.certificateId)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <FileDown className="h-3.5 w-3.5" /> PDF Cert
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(r.storeResults || []).map((sr, i) => (
                  <div key={i} className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono font-medium text-sky-700">{sr.store}</span>
                      <StatusBadge status={sr.verification} />
                    </div>
                    <p className="mt-1.5 text-slate-500">{sr.recordsAffected} records · {sr.details}</p>
                  </div>
                ))}
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
