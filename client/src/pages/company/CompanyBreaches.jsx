import { useEffect, useState } from 'react';
import { AlertTriangle, BellRing, FileText, ListFilter, Printer, ShieldBan, Zap } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { EmptyState, ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function CompanyBreaches() {
  const { showToast } = useAuth();
  const { lastEvent } = useSocket();
  const [incidents, setIncidents] = useState([]);
  const [accessLogs, setAccessLogs] = useState([]);
  const [showLogs, setShowLogs] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [simBusy, setSimBusy] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const [res, logRes] = await Promise.all([api.get('/breach/incidents'), api.get('/company/access-logs?limit=40')]);
      setIncidents(res.data.data || []);
      setAccessLogs(logRes.data.data || []);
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
              onClick={() => setShowLogs((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ListFilter className="h-3.5 w-3.5 text-sky-600" /> {showLogs ? 'Hide Access Logs' : `Access Logs (${accessLogs.length})`}
            </button>
            <button
              disabled={Boolean(simBusy)}
              onClick={() => simulate('bulk_read')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <Zap className="h-3.5 w-3.5" /> Simulate Bulk Read (R1)
            </button>
            <button
              disabled={Boolean(simBusy)}
              onClick={() => simulate('export')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-glowRose hover:bg-rose-700"
            >
              <Zap className="h-3.5 w-3.5" /> Simulate Export Breach (R2)
            </button>
          </>
        }
      />
      <ErrorBanner message={error} onRetry={load} />

      {showLogs && (
        <GlassCard className="mb-6">
          <h2 className="mb-3 font-display text-base font-bold text-slate-900">Recent Raw Access Logs (Source for R1–R5)</h2>
          <div className="max-h-72 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-white text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr className="border-b border-slate-200">
                  <th className="py-2 pr-3">Actor</th>
                  <th className="py-2 pr-3">Route</th>
                  <th className="py-2 pr-3">Rows</th>
                  <th className="py-2 pr-3">Export</th>
                  <th className="py-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accessLogs.map((l, i) => (
                  <tr key={i} className="hover:bg-slate-50/80">
                    <td className="py-2 pr-3 font-mono text-sky-700">{l.actorId}</td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-600">{l.method} {l.route}</td>
                    <td className="py-2 pr-3 font-mono text-slate-900 tabular-nums">{l.recordCount}</td>
                    <td className="py-2 pr-3">{l.exportOperation ? <StatusBadge status="high" /> : <span className="text-slate-400">no</span>}</td>
                    <td className="py-2 font-mono text-[10px] text-slate-400">{new Date(l.timestamp).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {selectedReport && (
        <GlassCard className="mb-6 border-rose-200 bg-rose-50/20">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-block rounded-full border border-rose-200 bg-rose-50 px-3 py-1 font-mono text-[10.5px] font-bold text-rose-700">
                {selectedReport.report?.banner || 'GUIDANCE ONLY – HUMAN REVIEW REQUIRED'}
              </span>
              <h2 className="mt-2 font-display text-lg font-bold text-slate-900">Regulator Report Draft — {selectedReport.incidentId}</h2>
            </div>
            <div className="no-print flex gap-2">
              <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <Printer className="h-3.5 w-3.5" /> Print Draft
              </button>
              <button onClick={() => setSelectedReport(null)} className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
                Close
              </button>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-slate-700">{selectedReport.report?.incidentSummary}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] font-medium text-slate-500">Affected Users</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">{selectedReport.report?.affectedUserCount}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] font-medium text-slate-500">Severity</p>
              <p className="mt-2"><StatusBadge status={selectedReport.report?.severity} /></p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <p className="text-[11px] font-medium text-slate-500">Exposed Fields</p>
              <p className="mt-1.5 font-mono text-sky-700">{(selectedReport.report?.exposedFields || []).join(', ')}</p>
            </div>
          </div>
          <div className="mt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Recommended Human Review Steps</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600">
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
            <GlassCard key={inc.incidentId} hover className={inc.status === 'open' ? 'border-rose-200' : ''}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">{inc.incidentId}</span>
                    <StatusBadge status={inc.severity} />
                    <StatusBadge status={inc.status} />
                  </div>
                  <p className="mt-1.5 font-mono text-xs text-slate-500">
                    Actor: <span className="font-semibold text-rose-700">{inc.actorId}</span> · Affected: {inc.affectedUsers?.length || 0} user(s) · Fields: {(inc.exposedFields || []).join(', ')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {inc.status !== 'contained' && inc.status !== 'closed' && (
                    <button
                      onClick={() => contain(inc.incidentId, 'revoke_session')}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      <ShieldBan className="h-3.5 w-3.5" /> Contain &amp; Revoke Session
                    </button>
                  )}
                  <button
                    onClick={() => alertUsers(inc.incidentId)}
                    className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <BellRing className="h-3.5 w-3.5" /> {inc.notificationStatus === 'sent' ? 'Resend Alerts' : 'Send User Alerts'}
                  </button>
                  <button
                    onClick={() => openReport(inc.incidentId)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FileText className="h-3.5 w-3.5" /> Regulator Draft
                  </button>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-600">{inc.plainLanguageExplanation}</p>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
