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

      <div className="grid gap-5 md:grid-cols-2">
        {consents.map((c) => {
          const isGiven = c.state === 'given';
          const isBusy = busyId === c.purposeId;
          return (
            <GlassCard key={c.purposeId} hover className={isGiven ? 'border-emerald-200/90' : ''}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-bold text-slate-900">{c.purposeName}</h3>
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-slate-500">
                      {c.classification}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-sky-700">{c.purposeId}</p>
                </div>
                <StatusBadge status={c.state} />
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-600">{c.explanation}</p>

              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {(c.dataFields || []).map((f) => (
                  <span key={f} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[10.5px] text-slate-600">
                    {f}
                  </span>
                ))}
              </div>

              <p className="mt-3.5 font-mono text-[10.5px] text-slate-400">
                v{c.version} · Updated: {c.updatedAt ? new Date(c.updatedAt).toLocaleString() : 'initial'}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  disabled={isBusy || isGiven}
                  onClick={() => act(c.purposeId, 'grant')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" /> Grant
                </button>
                <button
                  disabled={isBusy || c.state === 'withdrawn'}
                  onClick={() => act(c.purposeId, 'withdraw')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <X className="h-3.5 w-3.5" /> Withdraw
                </button>
              </div>
            </GlassCard>
          );
        })}
      </div>

      <GlassCard className="mt-6 border-indigo-200/80 bg-indigo-50/25">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
              <Play className="h-4 w-4 text-indigo-600" /> Live Main Gateway Enforcement Test
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Trigger real protected API calls right now to verify server-side HTTP 403 blocking when consent is withdrawn.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => testProtectedAction('marketing_sms')} className="rounded-xl border border-sky-200 bg-white px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-50">
              Test Marketing SMS
            </button>
            <button onClick={() => testProtectedAction('analytics')} className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">
              Test Analytics Event
            </button>
            <button onClick={() => testProtectedAction('receipt')} className="rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">
              Test Receipt Email
            </button>
          </div>
        </div>

        {testResult && (
          <div
            className={`mt-4 flex items-center gap-2.5 rounded-xl border px-4 py-3 font-mono text-xs ${
              testResult.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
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
