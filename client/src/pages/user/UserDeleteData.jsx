import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileDown, ShieldAlert, Trash2, Unplug } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ConfirmModal, ErrorBanner, GlassCard, PageHeader, StatusBadge } from '../../components/UI';

export function UserDeleteData() {
  const { showToast, logout } = useAuth();
  const [lineage, setLineage] = useState(null);
  const [mode, setMode] = useState(null); // 'provider_only' | 'full_account'
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');
  const [confirmCheck, setConfirmCheck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    api.get('/privacy/lineage').then((r) => setLineage(r.data.data)).catch(() => {});
  }, []);

  const execute = async () => {
    if (!confirmCheck || !password || reason.trim().length < 3) {
      setError('Please enter a reason, your current password, and tick the confirmation box.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/privacy/erasure', {
        requestType: mode,
        reason,
        confirmation: true,
        password,
      });
      setResult(res.data.data);
      setMode(null);
      setPassword('');
      setConfirmCheck(false);
      showToast(
        res.data.data.status === 'completed'
          ? 'Erasure verified & certificate issued!'
          : `Erasure status: ${res.data.data.status}`,
        res.data.data.status === 'completed' ? 'success' : 'error'
      );
      if (mode === 'full_account' && res.data.data.status === 'completed') {
        // Keep result visible so user can inspect results & download cert before signing out
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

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

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Delete My Data & Revoke Sharing"
        subtitle="Review exactly what will be deleted, anonymised with 'X', or retained before confirming."
      />
      <ErrorBanner message={error} />

      {result && (
        <GlassCard className="mb-6 border-emerald-500/35">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {result.status === 'completed' ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-rose-400" />
              )}
              <div>
                <h2 className="text-sm font-semibold text-white">Erasure Request {result.requestId}</h2>
                <p className="font-mono text-xs text-slate-400">Pseudonym: {result.pseudonym}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={result.status} />
              {result.certificateId && (
                <button
                  onClick={() => downloadCert(result.certificateId)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <FileDown className="h-3.5 w-3.5" /> Download PDF Certificate
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {(result.storeResults || []).map((sr, i) => (
              <div key={i} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-cyan-300">{sr.store}</span>
                  <StatusBadge status={sr.verification} />
                </div>
                <p className="mt-1 text-slate-400">{sr.details} ({sr.recordsAffected} records)</p>
              </div>
            ))}
          </div>

          {result.requestType === 'full_account' && result.status === 'completed' && (
            <div className="mt-4 flex justify-end">
              <button onClick={logout} className="rounded-xl border border-slate-600 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800">
                Sign Out of Erased Account
              </button>
            </div>
          )}
        </GlassCard>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <GlassCard className="border-amber-500/25">
          <div className="flex items-center gap-2.5 text-amber-300">
            <Unplug className="h-5 w-5" />
            <h2 className="text-base font-semibold text-white">Option A — Revoke Provider Sharing</h2>
          </div>
          <p className="mt-2 text-xs text-slate-300">
            Removes all temporary identifiable delivery records from the isolated Service Provider DB via the Log Gateway and revokes your provider tokens. Your main customer account stays active.
          </p>
          <ul className="mt-4 space-y-1.5 text-xs text-slate-400">
            <li>• Deletes records in <span className="font-mono text-slate-200">bharatstack_provider.providerRecords</span></li>
            <li>• Revokes active tokens in <span className="font-mono text-slate-200">providerMappings</span></li>
            <li>• Withdraws <span className="font-mono text-slate-200">service_provider_sharing</span> consent</li>
          </ul>
          <button
            onClick={() => {
              setMode('provider_only');
              setReason('Revoking third-party service provider sharing');
            }}
            className="mt-5 w-full rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-sm font-semibold text-amber-200 hover:bg-amber-500/25"
          >
            Revoke Provider Sharing Only
          </button>
        </GlassCard>

        <GlassCard className="border-rose-500/30">
          <div className="flex items-center gap-2.5 text-rose-400">
            <Trash2 className="h-5 w-5" />
            <h2 className="text-base font-semibold text-white">Option B — Full Account Erasure</h2>
          </div>
          <p className="mt-2 text-xs text-slate-300">
            Executes the complete 15-step cross-storage erasure workflow across Main DB, Log DB, migrated seed stores, managed runtime copies, and Provider DB. Personal fields are replaced with <span className="font-mono text-rose-300">&apos;X&apos;</span> and linked to an irreversible pseudonym.
          </p>
          <div className="mt-4 grid gap-2 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
              <p className="font-semibold text-rose-300">Removed / Anonymised</p>
              <p className="text-slate-400">Name, email, phone, DOB, address, password, cache, marketing list, provider records, free-text log PII, managed backup copy.</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
              <p className="font-semibold text-indigo-300">Retained (Non-Personal)</p>
              <p className="text-slate-400">Order totals &amp; referential IDs ({lineage?.summary?.totalOrders ?? 0} orders) + data-minimal SHA-256 audit chain entries.</p>
            </div>
          </div>
          <button
            onClick={() => {
              setMode('full_account');
              setReason('Requesting full account personal data erasure');
            }}
            className="mt-5 w-full rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-glowRose hover:bg-rose-500"
          >
            Request Full Account Erasure
          </button>
        </GlassCard>
      </div>

      <ConfirmModal
        open={Boolean(mode)}
        danger={mode === 'full_account'}
        loading={busy}
        title={mode === 'full_account' ? 'Confirm Full Account Erasure' : 'Confirm Provider-Only Revocation'}
        description={
          mode === 'full_account'
            ? 'This action irreversibly anonymises your personal fields across all configured writable storage layers and revokes your credentials.'
            : 'This will remove your temporary delivery records from the Service Provider database via the Log Gateway.'
        }
        confirmLabel={mode === 'full_account' ? 'Execute Full Erasure' : 'Revoke Provider Data'}
        onClose={() => setMode(null)}
        onConfirm={execute}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label htmlFor="era-reason" className="block font-medium text-slate-300">Reason</label>
            <input
              id="era-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-rose-400"
            />
          </div>
          <div>
            <label htmlFor="era-pwd" className="block font-medium text-slate-300">Confirm with current password</label>
            <input
              id="era-pwd"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Current account password"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-rose-400"
            />
          </div>
          <label className="flex items-start gap-2 rounded-xl border border-slate-700 bg-slate-900/60 p-3 text-slate-300">
            <input type="checkbox" checked={confirmCheck} onChange={(e) => setConfirmCheck(e.target.checked)} className="mt-0.5" />
            <span>I understand the scope of retained non-personal transactional records and known external backup limitations.</span>
          </label>
          {error && (
            <p className="flex items-center gap-1.5 text-rose-300">
              <ShieldAlert className="h-3.5 w-3.5" /> {error}
            </p>
          )}
        </div>
      </ConfirmModal>
    </div>
  );
}
