import { AlertTriangle, CheckCircle2, Info, Loader2, ShieldAlert, X } from 'lucide-react';

export const DISCLAIMER_TEXT =
  'Guidance only. This output helps your team act on privacy duties. It is not legal advice and does not state that any organisation is legally compliant.';

export function GlassCard({ children, className = '', hover = false }) {
  return (
    <div className={`glass-panel rounded-2xl p-5 ${hover ? 'glass-panel-hover' : ''} ${className}`}>
      {children}
    </div>
  );
}

export function StatCard({ label, value, sub, icon: Icon, accent = 'cyan' }) {
  const accentStyles = {
    cyan: 'text-cyan-300 bg-cyan-500/10 border-cyan-400/25',
    indigo: 'text-indigo-300 bg-indigo-500/10 border-indigo-400/25',
    emerald: 'text-emerald-300 bg-emerald-500/10 border-emerald-400/25',
    amber: 'text-amber-300 bg-amber-500/10 border-amber-400/25',
    rose: 'text-rose-300 bg-rose-500/10 border-rose-400/25',
  };
  return (
    <GlassCard hover className="relative overflow-hidden">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">{label}</p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-white">{value ?? '—'}</p>
          {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
        </div>
        {Icon && (
          <div className={`rounded-xl border p-2.5 ${accentStyles[accent] || accentStyles.cyan}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </GlassCard>
  );
}

export function StatusBadge({ status }) {
  const s = String(status || 'unknown').toLowerCase();
  const styles = {
    given: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    verified: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    delivered: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    active: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    clean: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    acknowledged_deleted: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    contained: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
    confirmed: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
    accepted: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
    processing: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
    dispatched: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
    out_for_delivery: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
    tracked: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
    retained_audit: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
    pending: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    in_progress: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    investigating: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    medium: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    not_given: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
    empty: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
    fixture_immutable: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
    anonymised: 'bg-teal-500/15 text-teal-300 border-teal-400/30',
    erased: 'bg-teal-500/15 text-teal-300 border-teal-400/30',
    cancelled: 'bg-slate-500/20 text-slate-300 border-slate-400/30',
    withdrawn: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    rejected: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    failed: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    partial_failure: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    comm_failed: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    unreachable: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    open: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    high: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
    critical: 'bg-rose-600/25 text-rose-200 border-rose-400/50',
    contains_pii: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
    retry_queued: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wide ${styles[s] || styles.not_given}`}>
      {String(status || 'unknown').replace(/_/g, ' ')}
    </span>
  );
}

export function LivePulseBadge({ connected }) {
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold tracking-wider ${
        connected
          ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300'
          : 'border-amber-400/35 bg-amber-500/10 text-amber-300'
      }`}
    >
      <span className="relative flex h-2 w-2">
        {connected && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
      </span>
      {connected ? 'LIVE SYNC' : 'REST SYNC'}
    </div>
  );
}

export function DisclaimerBar() {
  return (
    <div className="no-print mt-6 flex items-center gap-2.5 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2.5 text-xs text-slate-400">
      <Info className="h-4 w-4 shrink-0 text-cyan-400" />
      <span>{DISCLAIMER_TEXT}</span>
    </div>
  );
}

export function LoadingState({ label = 'Loading live database records...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-slate-400">
      <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon = Info, title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700/80 bg-slate-900/30 px-6 py-12 text-center">
      <Icon className="h-8 w-8 text-slate-500" />
      <h3 className="mt-3 text-sm font-semibold text-slate-200">{title}</h3>
      {message && <p className="mt-1 max-w-md text-xs text-slate-400">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
      <div className="flex items-center gap-2.5">
        <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="rounded-lg border border-rose-400/40 px-3 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function ConfirmModal({ open, title, description, confirmLabel = 'Confirm', danger = false, loading = false, onClose, onConfirm, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="glass-panel w-full max-w-lg animate-fade-in rounded-2xl border border-slate-600/50 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {danger ? <AlertTriangle className="h-5 w-5 text-rose-400" /> : <CheckCircle2 className="h-5 w-5 text-cyan-400" />}
            <h3 className="text-lg font-semibold text-white">{title}</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        {description && <p className="mt-2 text-sm text-slate-300">{description}</p>}
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-6 flex justify-end gap-2.5">
          <button onClick={onClose} className="rounded-xl border border-slate-600 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">
            Cancel
          </button>
          <button
            disabled={loading}
            onClick={onConfirm}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition disabled:opacity-50 ${
              danger ? 'bg-rose-600 hover:bg-rose-500 shadow-glowRose' : 'bg-cyan-600 hover:bg-cyan-500 shadow-glowCyan'
            }`}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
