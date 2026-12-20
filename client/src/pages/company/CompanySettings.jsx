import { useEffect, useState } from 'react';
import { Database, Save, Settings } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function CompanySettings() {
  const { showToast } = useAuth();
  const [data, setData] = useState(null);
  const [thresholds, setThresholds] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const [sRes, tRes] = await Promise.all([api.get('/company/settings'), api.get('/breach/thresholds')]);
      setData(sRes.data.data);
      setThresholds(tRes.data.data);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveThresholds = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch('/breach/thresholds', thresholds);
      setThresholds(res.data.data);
      showToast('Breach detection thresholds saved to bharatstack_main.', 'success');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  if (!data && !error) return <LoadingState />;

  const migSummary = data?.settings?.find((s) => s.key === 'seed_migration_summary')?.value;

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="System Settings & Migration Verification"
        subtitle="Inspect database boundaries, configure anomaly rules (R1–R5), and review known platform limitations."
      />
      <ErrorBanner message={error} onRetry={load} />

      <div className="grid gap-6 lg:grid-cols-2 mb-6">
        <GlassCard>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <Database className="h-4 w-4 text-cyan-400" /> Logical Database Health
          </h2>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3 py-2.5">
              <span className="font-mono text-white">bharatstack_main</span>
              <StatusBadge status={data?.dbHealth?.main?.connected ? 'active' : 'unreachable'} />
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3 py-2.5">
              <span className="font-mono text-white">bharatstack_logs</span>
              <StatusBadge status={data?.dbHealth?.logs?.connected ? 'active' : 'unreachable'} />
            </div>
            <div className="flex items-center justify-between rounded-xl bg-slate-950/60 px-3 py-2.5">
              <span className="font-mono text-white">bharatstack_provider (isolated)</span>
              <StatusBadge status={data?.providerHealth?.connected ? 'active' : 'unreachable'} />
            </div>
          </div>

          {migSummary && (
            <div className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs">
              <p className="font-semibold text-emerald-300">Seed Migration Verified ({new Date(migSummary.migratedAt).toLocaleString()})</p>
              <p className="mt-1 font-mono text-[11px] text-slate-300">
                Users: {migSummary.migratedCounts?.users} · Orders: {migSummary.migratedCounts?.orders} · Tickets: {migSummary.migratedCounts?.tickets} · Logs: {migSummary.migratedCounts?.seedAppLogs}
              </p>
            </div>
          )}
        </GlassCard>

        <GlassCard>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <Settings className="h-4 w-4 text-indigo-400" /> Breach Rules Config (R1–R5)
          </h2>
          {thresholds && (
            <form onSubmit={saveThresholds} className="grid gap-3 sm:grid-cols-2 text-xs">
              {[
                ['R1_distinctUsersIn60s', 'R1 Distinct Users / 60s'],
                ['R2_exportRecordThreshold', 'R2 Export Row Threshold'],
                ['R3_zScoreThreshold', 'R3 Z-Score Multiplier'],
                ['R3_minRecordsPerMinute', 'R3 Min Records / Min'],
                ['R4_offHoursThreshold', 'R4 Off-Hours Threshold'],
                ['R5_unknownCredDistinctUsers', 'R5 Unknown Cred Users'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="block text-[11px] text-slate-400">{label}</label>
                  <input
                    type="number"
                    value={thresholds[key]}
                    onChange={(e) => setThresholds((p) => ({ ...p, [key]: Number(e.target.value) }))}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-white"
                  />
                </div>
              ))}
              <div className="sm:col-span-2">
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
                  <Save className="h-3.5 w-3.5" /> Save Thresholds
                </button>
              </div>
            </form>
          )}
        </GlassCard>
      </div>

      <GlassCard>
        <h2 className="mb-2 text-sm font-semibold text-white">Documented Platform Limitations</h2>
        <ul className="list-disc space-y-1 pl-5 text-xs text-slate-300">
          {(data?.limitations || []).map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      </GlassCard>
    </div>
  );
}
