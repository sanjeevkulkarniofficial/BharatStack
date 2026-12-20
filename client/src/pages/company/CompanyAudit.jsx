import { useEffect, useState } from 'react';
import { CheckCircle2, FileKey2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ErrorBanner, GlassCard, LoadingState, PageHeader } from '../../components/UI';

export function CompanyAudit() {
  const { showToast } = useAuth();
  const [events, setEvents] = useState([]);
  const [anchors, setAnchors] = useState([]);
  const [eventFilter, setEventFilter] = useState('');
  const [verification, setVerification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  const load = async (type = eventFilter) => {
    try {
      const [auditRes, anchorRes] = await Promise.all([
        type ? api.get(`/audit/events?eventType=${encodeURIComponent(type)}`) : api.get('/company/audit'),
        api.get('/audit/anchors'),
      ]);
      if (type) {
        setEvents(auditRes.data.data || []);
      } else {
        setEvents(auditRes.data.data.events || []);
        setVerification(auditRes.data.data.verification);
      }
      setAnchors(anchorRes.data.data || []);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load('');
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
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={eventFilter}
              onChange={(e) => {
                setEventFilter(e.target.value);
                load(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="">All event types</option>
              <option value="CONSENT_GRANTED">CONSENT_GRANTED</option>
              <option value="CONSENT_WITHDRAWN">CONSENT_WITHDRAWN</option>
              <option value="ACTION_BLOCKED_CONSENT">ACTION_BLOCKED_CONSENT</option>
              <option value="ORDER_CREATED">ORDER_CREATED</option>
              <option value="PROVIDER_DELIVERY_DISPATCHED">PROVIDER_DELIVERY_DISPATCHED</option>
              <option value="ERASURE_COMPLETED">ERASURE_COMPLETED</option>
              <option value="BREACH_DETECTED">BREACH_DETECTED</option>
              <option value="LOGIN_SUCCESS">LOGIN_SUCCESS</option>
              <option value="LOGIN_FAILED">LOGIN_FAILED</option>
            </select>
            <button
              disabled={verifying}
              onClick={verifyNow}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" /> {verifying ? 'Verifying Hashes...' : 'Verify Full Chain'}
            </button>
          </div>
        }
      />
      <ErrorBanner message={error} onRetry={load} />

      {verification && (
        <GlassCard className={`mb-6 ${verification.valid ? 'border-emerald-200 bg-emerald-50/35' : 'border-rose-200 bg-rose-50/35'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {verification.valid ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              ) : (
                <ShieldAlert className="h-6 w-6 text-rose-600" />
              )}
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900">
                  Chain Status: {verification.valid ? 'VERIFIED INTACT' : `BROKEN (${verification.status})`}
                </h2>
                <p className="text-xs text-slate-600">{verification.reason}</p>
              </div>
            </div>
            <div className="text-right font-mono text-xs text-slate-500 tabular-nums">
              <p>{verification.totalBlocks} blocks</p>
              <p className="text-sky-700">Head: {verification.chainHead?.slice(0, 16)}…</p>
            </div>
          </div>
        </GlassCard>
      )}

      <GlassCard>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 pr-4">#</th>
                <th className="py-2.5 pr-4">Event Type</th>
                <th className="py-2.5 pr-4">Actor</th>
                <th className="py-2.5 pr-4">Subject</th>
                <th className="py-2.5 pr-4">Prev Hash</th>
                <th className="py-2.5">Current Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((ev) => (
                <tr key={ev.eventId} className="hover:bg-slate-50/80">
                  <td className="py-3 pr-4 font-mono text-sky-700 tabular-nums">{ev.index}</td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-1.5">
                      <FileKey2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="font-mono font-semibold text-slate-900">{ev.eventType}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">{ev.action}</p>
                  </td>
                  <td className="py-3 pr-4 font-mono text-slate-600">{ev.actorId}</td>
                  <td className="py-3 pr-4 font-mono text-indigo-700">{ev.subjectRef}</td>
                  <td className="py-3 pr-4 font-mono text-[10.5px] text-slate-400">{ev.previousHash?.slice(0, 14)}…</td>
                  <td className="py-3 font-mono text-[10.5px] text-emerald-700">{ev.currentHash?.slice(0, 14)}…</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Separate External Chain Anchors (from GET /api/audit/anchors) */}
      <GlassCard className="mt-6">
        <h2 className="mb-3 font-display text-base font-bold text-slate-900">Chain Checkpoint Anchors ({anchors.length})</h2>
        {anchors.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">No anchor checkpoints stored yet.</p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {anchors.slice(0, 9).map((a) => (
              <div key={a.blockIndex} className="rounded-xl border border-slate-200/80 bg-slate-50/55 px-3.5 py-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-indigo-700">Block #{a.blockIndex}</span>
                  <span className="font-mono text-[10px] text-slate-400">{new Date(a.timestamp).toLocaleDateString()}</span>
                </div>
                <p className="mt-1 truncate font-mono text-[10.5px] text-slate-600">{a.chainHead}</p>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
