import { useEffect, useState } from 'react';
import { AlertTriangle, BellRing, FileText, Printer, ShieldBan, Zap } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { EmptyState, ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function CompanyBreaches() {
  const { showToast } = useAuth();
  const { lastEvent } = useSocket();
  const [incidents, setIncidents] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [simBusy, setSimBusy] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await api.get('/breach/incidents');
      setIncidents(res.data.data || []);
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

  const simulate = async (mode) => {
    setSimBusy(mode);
    setError('');
    try {
      const res = await api.post('/breach/simulate', { mode });
      showToast(
        `Simulated ${mode} (${res.data.simulatedRecordsAccessed} real user rows logged) -> ${res.data.detectedIncident?.incidentId || 'check'}`,
        'error'
      );
      load();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSimBusy('');
    }
  };

  const contain = async (incidentId, action) => {
    try {
      await api.post(`/breach/incidents/${incidentId}/contain`, { action, notes: `Contained via Company Console (${action})` });
      showToast(`Incident ${incidentId} updated (${action}).`, 'success');
      load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const alertUsers = async (incidentId) => {
    try {
      const res = await api.post(`/breach/incidents/${incidentId}/alerts`);
      showToast(`Sent plain-language alert to ${res.data.data.sentCount} affected user(s).`, 'success');
      load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const openReport = async (incidentId) => {
    try {
      const res = await api.get(`/breach/incidents/${incidentId}/report`);
      setSelectedReport({ incidentId, report: res.data.data });
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Breach Detection & Incident Response"
        subtitle="Detects anomalies (R1–R5) strictly from real accessLogs — never fabricates affected users or fields."
        actions={
          <>
            <button
              disabled={Boolean(simBusy)}
              onClick={() => simulate('bulk_read')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
            >
              <Zap className="h-3.5 w-3.5" /> Simulate Bulk Read (R1)
            </button>
            <button
              disabled={Boolean(simBusy)}
              onClick={() => simulate('export')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white shadow-glowRose hover:bg-rose-500"
            >
              <Zap className="h-3.5 w-3.5" /> Simulate Export Breach (R2)
            </button>
          </>
        }
      />
      <ErrorBanner message={error} onRetry={load} />

      {selectedReport && (
        <GlassCard className="mb-6 border-rose-500/40">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="rounded-md bg-rose-500/20 px-2.5 py-1 font-mono text-[11px] font-bold text-rose-200">
                {selectedReport.report?.banner || 'GUIDANCE ONLY – HUMAN REVIEW REQUIRED'}
              </span>
              <h2 className="mt-2 text-base font-bold text-white">Regulator Report Draft — {selectedReport.incidentId}</h2>
            </div>
            <div className="no-print flex gap-2">
              <button onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200">
                <Printer className="h-3.5 w-3.5" /> Print Draft
              </button>
              <button onClick={() => setSelectedReport(null)} className="rounded-xl border border-slate-600 px-3 py-1.5 text-xs text-slate-300">
                Close
              </button>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-slate-200">{selectedReport.report?.incidentSummary}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl bg-slate-950/70 p-3">
              <p className="text-slate-400">Affected Users</p>
              <p className="mt-1 font-mono text-lg font-bold text-white">{selectedReport.report?.affectedUserCount}</p>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-3">
              <p className="text-slate-400">Severity</p>
              <p className="mt-1"><StatusBadge status={selectedReport.report?.severity} /></p>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-3">
              <p className="text-slate-400">Exposed Fields</p>
              <p className="mt-1 font-mono text-cyan-300">{(selectedReport.report?.exposedFields || []).join(', ')}</p>
            </div>
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Recommended Human Review Steps</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-slate-300">
              {(selectedReport.report?.recommendedHumanActions || []).map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        </GlassCard>
      )}

      {loading ? (
        <LoadingState />
      ) : incidents.length === 0 ? (
        <EmptyState icon={AlertTriangle} title="No breach incidents detected" message="Trigger the controlled simulator above (uses dedicated synthetic staff_sim_tester actor) to observe real-time detection and containment." />
      ) : (
        <div className="space-y-4">
          {incidents.map((inc) => (
            <GlassCard key={inc.incidentId} className={inc.status === 'open' ? 'border-rose-500/35' : ''}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-white">{inc.incidentId}</span>
                    <StatusBadge status={inc.severity} />
                    <StatusBadge status={inc.status} />
                  </div>
                  <p className="mt-1 font-mono text-xs text-slate-400">
                    Actor: <span className="text-rose-300">{inc.actorId}</span> · Affected: {inc.affectedUsers?.length || 0} user(s) · Fields: {(inc.exposedFields || []).join(', ')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {inc.status !== 'contained' && inc.status !== 'closed' && (
                    <button
                      onClick={() => contain(inc.incidentId, 'revoke_session')}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                    >
                      <ShieldBan className="h-3.5 w-3.5" /> Contain &amp; Revoke Session
                    </button>
                  )}
                  <button
                    onClick={() => alertUsers(inc.incidentId)}
                    className="inline-flex items-center gap-1 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
                  >
                    <BellRing className="h-3.5 w-3.5" /> {inc.notificationStatus === 'sent' ? 'Resend Alerts' : 'Send User Alerts'}
                  </button>
                  <button
                    onClick={() => openReport(inc.incidentId)}
                    className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
                  >
                    <FileText className="h-3.5 w-3.5" /> Regulator Draft
                  </button>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-300">{inc.plainLanguageExplanation}</p>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
