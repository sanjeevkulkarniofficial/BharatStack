import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Database, Eye, EyeOff, Lock, Shield, Truck, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api, extractErrorMessage } from '../../services/api';
import { DisclaimerBar, ErrorBanner, GlassCard } from '../../components/UI';

const DEMO_IDENTITIES = [
  { label: 'Judging Customer (user_402)', email: 'ananya.kulkarni402@example.com', role: 'customer', color: 'border-cyan-400/35 text-cyan-200 hover:bg-cyan-500/15' },
  { label: 'Company Privacy Admin', email: 'admin@bharatstack.local', role: 'company_admin', color: 'border-indigo-400/35 text-indigo-200 hover:bg-indigo-500/15' },
  { label: 'Support Officer', email: 'support@bharatstack.local', role: 'support', color: 'border-violet-400/35 text-violet-200 hover:bg-violet-500/15' },
  { label: 'Provider (SwiftShip)', email: 'dispatch@swiftship.local', role: 'provider', color: 'border-amber-400/35 text-amber-200 hover:bg-amber-500/15' },
];

export function LoginPage() {
  const { login, showToast } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    api.get('/health').then((r) => setHealth(r.data)).catch(() => {});
  }, []);

  const redirectForRole = (role) => {
    if (role === 'company_admin' || role === 'support') return '/company';
    if (role === 'provider') return '/provider';
    return '/user';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      showToast(`Signed in as ${user.userKey} (${user.role})`, 'success');
      navigate(redirectForRole(user.role));
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const dbConnected = health?.databases?.main?.connected && health?.databases?.logs?.connected;

  return (
    <div className="cyber-grid flex min-h-screen flex-col items-center justify-center p-4 sm:p-6">
      <div className="grid w-full max-w-5xl gap-8 lg:grid-cols-12">
        {/* Left Futuristic Hero */}
        <div className="flex flex-col justify-center lg:col-span-6">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-cyan-300">
            <Shield className="h-3.5 w-3.5" />
            TEAM BHARATSTACK · CODEBHARAT 2026 · PS-6
          </div>
          <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl">
            The Consent <span className="bg-gradient-to-r from-cyan-600 via-indigo-600 to-emerald-600 bg-clip-text text-transparent">Paradox</span>
          </h1>
          <p className="mt-3 text-base text-slate-300">
            When Every Click Says Yes — a real-time privacy governance engine uniting separate Main, Log, and Provider databases behind dual controlled gateways.
          </p>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="glass-panel rounded-xl p-3">
              <Database className="h-4 w-4 text-cyan-400" />
              <p className="mt-2 font-mono text-xs font-semibold text-white">3 Logical DBs</p>
              <p className="text-[11px] text-slate-400">Main · Log · Provider</p>
            </div>
            <div className="glass-panel rounded-xl p-3">
              <Lock className="h-4 w-4 text-indigo-400" />
              <p className="mt-2 font-mono text-xs font-semibold text-white">Dual Gateways</p>
              <p className="text-[11px] text-slate-400">Fail-closed enforcement</p>
            </div>
            <div className="glass-panel rounded-xl p-3">
              <Truck className="h-4 w-4 text-amber-400" />
              <p className="mt-2 font-mono text-xs font-semibold text-white">Pseudonymous</p>
              <p className="text-[11px] text-slate-400">Zero userKey leak</p>
            </div>
          </div>

          {/* Live Infrastructure Status Pill */}
          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono ${dbConnected ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300' : 'border-amber-400/35 bg-amber-500/10 text-amber-300'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${dbConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              MongoDB Atlas: {dbConnected ? 'Connected' : 'Awaiting MONGODB_URI'}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono ${health?.providerService?.connected ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300' : 'border-slate-600 bg-slate-800/50 text-slate-300'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${health?.providerService?.connected ? 'bg-emerald-400' : 'bg-slate-400'}`} />
              Provider Service: {health?.providerService?.connected ? 'Online' : 'Standby'}
            </span>
          </div>
        </div>

        {/* Right Glass Login Card */}
        <div className="lg:col-span-6">
          <GlassCard className="border-cyan-500/20 p-6 sm:p-8 shadow-2xl">
            <h2 className="text-xl font-bold text-white">Sign in to Command Portal</h2>
            <p className="mt-1 text-xs text-slate-400">Role-based JWT routing redirects you to your isolated dashboard.</p>

            <div className="mt-5">
              <ErrorBanner message={error} />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium uppercase tracking-wider text-slate-300">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ananya.kulkarni402@example.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="block text-xs font-medium uppercase tracking-wider text-slate-300">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 py-2.5 pl-3.5 pr-10 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-glowCyan transition hover:opacity-95 disabled:opacity-50"
              >
                {submitting ? 'Authenticating...' : 'Authenticate & Enter'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 border-t border-slate-800 pt-5">
              <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <UserCheck className="h-3.5 w-3.5 text-cyan-400" />
                Quick-Fill Synthetic Identities (use setup password)
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {DEMO_IDENTITIES.map((id) => (
                  <button
                    key={id.email}
                    type="button"
                    onClick={() => setEmail(id.email)}
                    className={`rounded-xl border bg-slate-900/50 px-3 py-2 text-left text-xs transition ${id.color}`}
                  >
                    <p className="font-semibold">{id.label}</p>
                    <p className="truncate font-mono text-[10px] opacity-75">{id.email}</p>
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-5 text-center text-xs text-slate-400">
              New customer?{' '}
              <Link to="/register" className="font-semibold text-cyan-400 hover:text-cyan-300">
                Create an account with unbundled consent
              </Link>
            </p>
          </GlassCard>
        </div>
      </div>
      <div className="w-full max-w-5xl">
        <DisclaimerBar />
      </div>
    </div>
  );
}
