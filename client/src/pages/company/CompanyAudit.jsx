import { useEffect, useState } from 'react';
import { CheckCircle2, FileKey2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ErrorBanner, GlassCard, LoadingState, PageHeader } from '../../components/UI';

export function CompanyAudit() {
  const { showToast } = useAuth();
  const [events, setEvents] = useState([]);
  const [verification, setVerification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.get('/company/audit');
      setEvents(res.data.data.events || []);
      setVerification(res.data.data.verification);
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

  const verifyNow = async () => {
    setVerifying(true);
    try {
      const res = await api.get('/audit/verify');
      setVerification(res.data.data);
      showToast(res.data.data.valid ? 'Audit chain integrity VERIFIED!' : 'Audit chain TAMPERING DETECTED!', res.data.data.valid ? 'success' : 'error');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setVerifying(false);
    }
  };

  if (loading) return <LoadingState />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="SHA-256 Audit Chain Explorer"
        subtitle="Hash chaining is tamper-evident, not impossible to tamper with. Verified against HMAC signatures & external anchors."
        actions={
          <button
            disabled={verifying}
            onClick={verifyNow}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" /> {verifying ? 'Verifying Hashes...' : 'Verify Full Chain'}
          </button>
        }
      />
      <ErrorBanner message={error} onRetry={load} />

      {verification && (
        <GlassCard className={`mb-6 border ${verification.valid ? 'border-emerald-500/35' : 'border-rose-500/45'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {verification.valid ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-400" />
              ) : (
                <ShieldAlert className="h-6 w-6 text-rose-400" />
              )}
              <div>
                <h2 className="text-sm font-bold text-white">
                  Chain Status: {verification.valid ? 'VERIFIED INTACT' : `BROKEN (${verification.status})`}
                </h2>
                <p className="text-xs text-slate-300">{verification.reason}</p>
              </div>
            </div>
            <div className="text-right font-mono text-xs text-slate-400">
              <p>{verification.totalBlocks} blocks</p>
              <p className="text-cyan-300">Head: {verification.chainHead?.slice(0, 16)}…</p>
            </div>
          </div>
        </GlassCard>
      )}

      <GlassCard>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">Event Type</th>
                <th className="py-2 pr-3">Actor</th>
                <th className="py-2 pr-3">Subject</th>
                <th className="py-2 pr-3">Prev Hash</th>
                <th className="py-2">Current Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {events.map((ev) => (
                <tr key={ev.eventId} className="hover:bg-slate-900/40">
                  <td className="py-2.5 pr-3 font-mono text-cyan-300">{ev.index}</td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-1.5">
                      <FileKey2 className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="font-mono text-white">{ev.eventType}</span>
                    </div>
                    <p className="text-[11px] text-slate-400">{ev.action}</p>
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-slate-300">{ev.actorId}</td>
                  <td className="py-2.5 pr-3 font-mono text-indigo-300">{ev.subjectRef}</td>
                  <td className="py-2.5 pr-3 font-mono text-[10px] text-slate-500">{ev.previousHash?.slice(0, 14)}…</td>
                  <td className="py-2.5 font-mono text-[10px] text-emerald-300">{ev.currentHash?.slice(0, 14)}…</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
