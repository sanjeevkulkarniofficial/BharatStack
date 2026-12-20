import { useEffect, useState } from 'react';
import { Check, Play, ShieldCheck, ShieldOff, X } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function UserConsent() {
  const { user, showToast } = useAuth();
  const { lastEvent } = useSocket();
  const [consents, setConsents] = useState([]);
  const [blockedCount, setBlockedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [testResult, setTestResult] = useState(null);

  const load = async () => {
    try {
      const res = await api.get('/consent/me');
      setConsents(res.data.data || []);
      setBlockedCount(res.data.blockedActionsCount || 0);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [lastEvent?._ts]);

  const act = async (purposeId, action) => {
    setBusyId(purposeId);
    setError('');
    try {
      const res = await api.post(`/consent/${purposeId}/${action}`, {
        reason: `Customer ${action} via My Consent dashboard`,
      });
      showToast(
        `${purposeId}: ${action === 'grant' ? 'GRANTED' : 'WITHDRAWN'} (audit block #${res.data.data.auditEvent.index})`,
        action === 'grant' ? 'success' : 'info'
      );
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusyId('');
    }
  };

  const testProtectedAction = async (type) => {
    setTestResult(null);
    try {
      let res;
      if (type === 'marketing_sms') {
        res = await api.post(`/marketing/send/${user.userKey}`, { message: 'Demo festive offer' });
      } else if (type === 'analytics') {
        res = await api.post('/analytics/events', { event: 'demo_click', device: 'web' });
      } else {
        res = await api.post('/receipts/email', { userKey: user.userKey, orderId: 'ORD-DEMO' });
      }
      setTestResult({ ok: true, type, message: `ALLOWED (HTTP 200): Main Gateway permitted '${type}' and logged the audit event.` });
    } catch (err) {
      const status = err?.response?.status || 403;
      setTestResult({
        ok: false,
        type,
        message: `BLOCKED (HTTP ${status}): ${extractErrorMessage(err)}`,
      });
      load();
    }
  };

  if (loading) return <LoadingState />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="My Consent Control"
        subtitle={`Independent, purpose-by-purpose control · No bundled "I agree" · ${blockedCount} blocked action(s) logged on Main Gateway`}
      />
      <ErrorBanner message={error} onRetry={load} />

      <div className="grid gap-4 md:grid-cols-2">
        {consents.map((c) => {
          const isGiven = c.state === 'given';
          const isBusy = busyId === c.purposeId;
          return (
            <GlassCard key={c.purposeId} hover className={`border ${isGiven ? 'border-emerald-500/25' : 'border-slate-700/70'}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-white">{c.purposeName}</h3>
                    <span className="rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                      {c.classification}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-cyan-400">{c.purposeId}</p>
                </div>
                <StatusBadge status={c.state} />
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-300">{c.explanation}</p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {(c.dataFields || []).map((f) => (
                  <span key={f} className="rounded-md border border-slate-700/80 bg-slate-900/70 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                    {f}
                  </span>
                ))}
              </div>

              <p className="mt-3 font-mono text-[10px] text-slate-500">
                v{c.version} · Updated: {c.updatedAt ? new Date(c.updatedAt).toLocaleString() : 'initial'}
              </p>

              {/* Equal-ease Grant and Withdraw buttons */}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  disabled={isBusy || isGiven}
                  onClick={() => act(c.purposeId, 'grant')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" /> Grant
                </button>
                <button
                  disabled={isBusy || c.state === 'withdrawn'}
                  onClick={() => act(c.purposeId, 'withdraw')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <X className="h-3.5 w-3.5" /> Withdraw
                </button>
              </div>
            </GlassCard>
          );
        })}
      </div>

      {/* Live Server-Side Enforcement Proof Panel */}
      <GlassCard className="mt-6 border-indigo-500/25">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Play className="h-4 w-4 text-cyan-400" /> Live Main Gateway Enforcement Test
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Trigger real protected API calls right now to verify server-side HTTP 403 blocking when consent is withdrawn.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => testProtectedAction('marketing_sms')} className="rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20">
              Test Marketing SMS
            </button>
            <button onClick={() => testProtectedAction('analytics')} className="rounded-xl border border-indigo-400/35 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/20">
              Test Analytics Event
            </button>
            <button onClick={() => testProtectedAction('receipt')} className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20">
              Test Receipt Email
            </button>
          </div>
        </div>

        {testResult && (
          <div
            className={`mt-4 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-mono ${
              testResult.ok
                ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-400/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            {testResult.ok ? <ShieldCheck className="h-4 w-4 shrink-0" /> : <ShieldOff className="h-4 w-4 shrink-0" />}
            <span>{testResult.message}</span>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
