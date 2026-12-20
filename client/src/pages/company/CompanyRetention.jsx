import { useEffect, useState } from 'react';
import { Clock, FastForward, Play, RotateCcw } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function CompanyRetention() {
  const { showToast } = useAuth();
  const [policies, setPolicies] = useState([]);
  const [notices, setNotices] = useState([]);
  const [clock, setClock] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [advanceDays, setAdvanceDays] = useState(10);

  const load = async () => {
    try {
      const [pRes, nRes] = await Promise.all([api.get('/retention/policies'), api.get('/retention/notices')]);
      setPolicies(pRes.data.data || []);
      setClock(pRes.data.clock);
      setNotices(nRes.data.data || []);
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

  const advanceClock = async () => {
    try {
      const res = await api.post('/retention/clock/advance', { days: advanceDays, hours: 0 });
      showToast(`Clock advanced +${advanceDays}d · ${res.data.data.createdCount} notice(s) created, ${res.data.data.cancelledCount} cancelled.`, 'success');
      load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const resetClock = async () => {
    await api.post('/retention/clock/reset');
    showToast('Simulated clock reset to real time.', 'info');
    load();
  };

  const executeNotice = async (noticeId) => {
    try {
      await api.post(`/retention/notices/${noticeId}/execute`);
      showToast(`Retention erasure executed for ${noticeId}.`, 'success');
      load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const updateDays = async (policyId, current) => {
    const val = window.prompt(`Update example retention duration (days) for ${policyId}:`, String(current));
    if (val === null) return;
    const days = Number(val);
    if (!Number.isFinite(days) || days < 0) return;
    try {
      await api.patch(`/retention/policies/${policyId}`, { durationDays: days });
      showToast(`Updated ${policyId} to ${days} days.`, 'success');
      load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  if (loading) return <LoadingState />;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Retention Policies & Simulated Clock"
        subtitle="All retention values are example demonstration values — an authorised human must determine actual retention requirements."
      />
      <ErrorBanner message={error} onRetry={load} />

      <GlassCard className="mb-6 border-indigo-500/30">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-indigo-400/35 bg-indigo-500/15 p-3">
              <Clock className="h-5 w-5 text-indigo-300" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Simulated Time</p>
              <p className="font-mono text-lg font-bold text-white">
                {clock?.simulatedNow ? new Date(clock.simulatedNow).toLocaleString() : '—'}
              </p>
              <p className="font-mono text-xs text-cyan-300">Offset: +{clock?.offsetDays || 0} days</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={1}
              max={3650}
              value={advanceDays}
              onChange={(e) => setAdvanceDays(Number(e.target.value))}
              className="w-24 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
            />
            <button onClick={advanceClock} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
              <FastForward className="h-3.5 w-3.5" /> Advance Days &amp; Evaluate
            </button>
            <button onClick={resetClock} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800">
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>
      </GlassCard>

      <div className="grid gap-4 md:grid-cols-2 mb-6">
        {policies.map((p) => (
          <GlassCard key={p.policyId}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">{p.label}</h3>
                <p className="font-mono text-[11px] text-cyan-300">{p.targetStore}</p>
              </div>
              <button
                onClick={() => updateDays(p.policyId, p.durationDays)}
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:border-indigo-400 hover:text-indigo-200"
              >
                Edit
              </button>
            </div>
            <p className="mt-2 font-mono text-xl font-bold text-white">
              {p.policyId === 'advance_notice' ? `${p.durationHours} hours` : `${p.durationDays} days`}
            </p>
            <p className="mt-1 text-xs text-slate-400">{p.description}</p>
          </GlassCard>
        ))}
      </div>

      <GlassCard>
        <h2 className="mb-3 text-sm font-semibold text-white">Advance Retention Notices ({notices.length})</h2>
        {notices.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">No notices generated yet. Advance the simulated clock to evaluate inactive users.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Notice ID</th>
                  <th className="py-2 pr-3">User Key</th>
                  <th className="py-2 pr-3">Scheduled Erasure</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {notices.map((n) => (
                  <tr key={n.noticeId}>
                    <td className="py-2.5 pr-3 font-mono text-cyan-300">{n.noticeId}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-200">{n.userKey}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-400">{new Date(n.scheduledErasureDate).toLocaleString()}</td>
                    <td className="py-2.5 pr-3"><StatusBadge status={n.status} /></td>
                    <td className="py-2.5">
                      {n.status === 'pending' && (
                        <button
                          onClick={() => executeNotice(n.noticeId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
                        >
                          <Play className="h-3 w-3" /> Execute Erasure
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
