import { AlertTriangle, CheckCircle2, Info, Loader2, ShieldAlert, X } from 'lucide-react';

export const DISCLAIMER_TEXT =
  'Guidance only. This output helps your team act on privacy duties. It is not legal advice and does not state that any organisation is legally compliant.';

export function GlassCard({ children, className = '', hover = false }) {
  return (
    <div className={`bento-card rounded-2xl p-6 ${hover ? 'bento-card-hover' : ''} ${className}`}>
      {children}
    </div>
  );
}

export function StatCard({ label, value, sub, icon: Icon, accent = 'cyan' }) {
  const accentStyles = {
    cyan: 'text-sky-700 bg-sky-50 border-sky-200/80',
    indigo: 'text-indigo-700 bg-indigo-50 border-indigo-200/80',
    emerald: 'text-emerald-700 bg-emerald-50 border-emerald-200/80',
    amber: 'text-amber-700 bg-amber-50 border-amber-200/80',
    rose: 'text-rose-700 bg-rose-50 border-rose-200/80',
  };
  return (
    <GlassCard hover className="relative overflow-hidden p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
          <p className="mt-2.5 font-display text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {value ?? '—'}
          </p>
          {sub && <p className="mt-1.5 text-xs text-slate-500">{sub}</p>}
        </div>
        {Icon && (
          <div className={`shrink-0 rounded-xl border p-2.5 ${accentStyles[accent] || accentStyles.cyan}`}>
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
    given: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    clean: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    acknowledged_deleted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    contained: 'bg-sky-50 text-sky-700 border-sky-200',
    confirmed: 'bg-sky-50 text-sky-700 border-sky-200',
    accepted: 'bg-sky-50 text-sky-700 border-sky-200',
    processing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dispatched: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    out_for_delivery: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    tracked: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    retained_audit: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    pending: 'bg-amber-50 text-amber-700 border-amber-200',
    in_progress: 'bg-amber-50 text-amber-700 border-amber-200',
    investigating: 'bg-amber-50 text-amber-700 border-amber-200',
    medium: 'bg-amber-50 text-amber-700 border-amber-200',
    contains_pii: 'bg-amber-50 text-amber-700 border-amber-200',
    retry_queued: 'bg-amber-50 text-amber-700 border-amber-200',
    not_given: 'bg-slate-100 text-slate-600 border-slate-200',
    empty: 'bg-slate-50 text-slate-500 border-slate-200',
    fixture_immutable: 'bg-slate-100 text-slate-600 border-slate-200',
    cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
    anonymised: 'bg-teal-50 text-teal-700 border-teal-200',
    erased: 'bg-teal-50 text-teal-700 border-teal-200',
    withdrawn: 'bg-rose-50 text-rose-700 border-rose-200',
    rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    failed: 'bg-rose-50 text-rose-700 border-rose-200',
    partial_failure: 'bg-rose-50 text-rose-700 border-rose-200',
    comm_failed: 'bg-rose-50 text-rose-700 border-rose-200',
    unreachable: 'bg-rose-50 text-rose-700 border-rose-200',
    open: 'bg-rose-50 text-rose-700 border-rose-200',
    high: 'bg-rose-50 text-rose-700 border-rose-200',
    critical: 'bg-rose-100 text-rose-800 border-rose-300',
  };
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-medium uppercase tracking-wide ${
        styles[s] || styles.not_given
      }`}
    >
      {String(status || 'unknown').replace(/_/g, ' ')}
    </span>
  );
}

export function LivePulseBadge({ connected }) {
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-semibold tracking-wide ${
        connected
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-amber-200 bg-amber-50 text-amber-700'
      }`}
    >
      <span className="relative flex h-2 w-2">
        {connected && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        )}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      </span>
      {connected ? 'LIVE SYNC' : 'REST SYNC'}
    </div>
  );
}

export function DisclaimerBar() {
  return (
    <div className="no-print mt-10 flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-xs text-slate-500">
      <Info className="h-4 w-4 shrink-0 text-slate-400" />
      <span>{DISCLAIMER_TEXT}</span>
    </div>
  );
}

export function LoadingState({ label = 'Loading live database records...' }) {
  return (
    <div className="space-y-5 py-4" role="status" aria-live="polite">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl border border-slate-200/80 bg-white p-6">
            <div className="skeleton-shimmer h-3 w-24 rounded-full" />
            <div className="skeleton-shimmer mt-3.5 h-8 w-20 rounded-lg" />
            <div className="skeleton-shimmer mt-3 h-2.5 w-32 rounded-full" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6">
        <div className="skeleton-shimmer h-4 w-44 rounded-full" />
        <div className="skeleton-shimmer mt-4 h-36 w-full rounded-xl" />
      </div>
      <div className="flex items-center justify-center gap-2 pt-1 text-xs text-slate-500">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
        <span>{label}</span>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon = Info, title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-14 text-center">
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-bento">
        <Icon className="h-6 w-6 text-slate-400" />
      </div>
      <h3 className="mt-4 font-display text-sm font-semibold text-slate-900">{title}</h3>
      {message && <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <div className="flex items-center gap-2.5">
        <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function ConfirmModal({ open, title, description, confirmLabel = 'Confirm', danger = false, loading = false, onClose, onConfirm, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-sm">
      <div className="bento-card w-full max-w-lg animate-fade-in rounded-3xl p-7 shadow-popover">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`rounded-xl border p-2 ${danger ? 'border-rose-200 bg-rose-50 text-rose-600' : 'border-sky-200 bg-sky-50 text-sky-600'}`}>
              {danger ? <AlertTriangle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900">{title}</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {description && <p className="mt-3 text-sm leading-relaxed text-slate-600">{description}</p>}
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            disabled={loading}
            onClick={onConfirm}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition disabled:opacity-50 ${
              danger ? 'bg-rose-600 hover:bg-rose-700 shadow-glowRose' : 'bg-slate-900 hover:bg-slate-800'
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
