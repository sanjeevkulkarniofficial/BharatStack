import { useEffect, useState } from 'react';
import { FileCheck2, FileDown } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { EmptyState, ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function UserCertificates() {
  const { showToast } = useAuth();
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.get('/privacy/certificates');
      setCerts(res.data.data || []);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const download = async (certId) => {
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

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="My Erasure Certificates"
        subtitle="Cryptographically hashed PDF verification records issued only after all configured checks pass."
      />
      <ErrorBanner message={error} onRetry={load} />
      {loading ? (
        <LoadingState />
      ) : certs.length === 0 ? (
        <EmptyState icon={FileCheck2} title="No certificates issued yet" message="Completed erasure or provider-revocation operations appear here with downloadable PDF proof." />
      ) : (
        <div className="grid gap-4">
          {certs.map((c) => (
            <GlassCard key={c.certificateId} hover>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-mono text-sm font-bold text-sky-700">{c.certificateId}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Request: <span className="font-mono text-slate-800">{c.requestId}</span> · Completed:{' '}
                    {c.completedAt ? new Date(c.completedAt).toLocaleString() : '—'}
                  </p>
                  <p className="mt-1.5 break-all font-mono text-[10.5px] text-slate-400">SHA-256: {c.certificateHash}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={c.status} />
                  <button
                    onClick={() => download(c.certificateId)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <FileDown className="h-3.5 w-3.5" /> Download PDF
                  </button>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
