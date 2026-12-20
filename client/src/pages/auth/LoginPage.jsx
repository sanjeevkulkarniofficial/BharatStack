import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Database, Eye, EyeOff, Lock, Shield, Truck, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api, extractErrorMessage } from '../../services/api';
import { DisclaimerBar, ErrorBanner, GlassCard } from '../../components/UI';

const DEMO_IDENTITIES = [
  { label: 'Judging Customer (user_402)', email: 'ananya.kulkarni402@example.com', role: 'customer', color: 'border-sky-200 bg-sky-50/50 text-sky-900 hover:border-sky-300 hover:bg-sky-50' },
  { label: 'Company Privacy Admin', email: 'admin@bharatstack.local', role: 'company_admin', color: 'border-indigo-200 bg-indigo-50/50 text-indigo-900 hover:border-indigo-300 hover:bg-indigo-50' },
  { label: 'Support Officer', email: 'support@bharatstack.local', role: 'support', color: 'border-violet-200 bg-violet-50/50 text-violet-900 hover:border-violet-300 hover:bg-violet-50' },
  { label: 'Provider (SwiftShip)', email: 'dispatch@swiftship.local', role: 'provider', color: 'border-amber-200 bg-amber-50/50 text-amber-900 hover:border-amber-300 hover:bg-amber-50' },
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
    <div className="bento-dot-bg flex min-h-screen flex-col items-center justify-center p-5 sm:p-8">
      <div className="grid w-full max-w-6xl items-center gap-8 lg:grid-cols-12">
        {/* Left Bento Hero */}
        <div className="flex flex-col justify-center lg:col-span-6">
          <div className="mb-5 flex items-center gap-3.5">
            <img
              src="/bharatstack-logo.png"
              alt="BharatStack logo"
              className="h-12 w-12 rounded-2xl border border-slate-200/90 bg-white object-contain p-1 shadow-bento"
            />
            <div>
              <p className="font-display text-lg font-extrabold tracking-tight text-slate-900">BharatStack</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500">Privacy Governance Engine</p>
            </div>
          </div>

          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 font-mono text-[10.5px] font-semibold tracking-[0.1em] text-slate-600 shadow-bento">
            <Shield className="h-3.5 w-3.5 text-sky-600" />
            TEAM BHARATSTACK · CODEBHARAT 2026 · PS-6
          </div>

          <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl">
            The Consent <span className="text-sky-600">Paradox</span>
          </h1>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-slate-600">
            When Every Click Says Yes — a real-time privacy governance engine uniting separate Main, Log, and Provider databases behind dual controlled gateways.
          </p>

          {/* Mini Bento Feature Strip */}
          <div className="mt-8 grid grid-cols-3 gap-3.5">
            <div className="bento-card bento-card-hover rounded-2xl p-4">
              <div className="w-fit rounded-lg border border-sky-200/80 bg-sky-50 p-2">
                <Database className="h-4 w-4 text-sky-700" />
              </div>
              <p className="mt-3 font-display text-xs font-bold text-slate-900">3 Logical DBs</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Main · Log · Provider</p>
            </div>
            <div className="bento-card bento-card-hover rounded-2xl p-4">
              <div className="w-fit rounded-lg border border-indigo-200/80 bg-indigo-50 p-2">
                <Lock className="h-4 w-4 text-indigo-700" />
              </div>
              <p className="mt-3 font-display text-xs font-bold text-slate-900">Dual Gateways</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Fail-closed rules</p>
            </div>
            <div className="bento-card bento-card-hover rounded-2xl p-4">
              <div className="w-fit rounded-lg border border-amber-200/80 bg-amber-50 p-2">
                <Truck className="h-4 w-4 text-amber-700" />
              </div>
              <p className="mt-3 font-display text-xs font-bold text-slate-900">Pseudonymous</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Zero userKey leak</p>
            </div>
          </div>

          {/* Live Infrastructure Status Pills */}
          <div className="mt-6 flex flex-wrap items-center gap-2.5 text-xs">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-[11px] font-medium ${
                dbConnected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${dbConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              MongoDB Atlas: {dbConnected ? 'Connected' : 'Awaiting MONGODB_URI'}
            </span>
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-[11px] font-medium ${
                health?.providerService?.connected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${health?.providerService?.connected ? 'bg-emerald-500' : 'bg-slate-400'}`} />
              Provider Service: {health?.providerService?.connected ? 'Online' : 'Standby'}
            </span>
          </div>
        </div>

        {/* Right Bento Sign-in Card */}
        <div className="lg:col-span-6">
          <GlassCard className="rounded-3xl p-7 sm:p-9 shadow-bento-hover">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">Sign in to Command Portal</h2>
            <p className="mt-1.5 text-xs text-slate-500">Role-based JWT routing redirects you to your isolated dashboard.</p>

            <div className="mt-5">
              <ErrorBanner message={error} />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ananya.kulkarni402@example.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-slate-400 focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">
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
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-4 pr-11 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-slate-400 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-2.5 rounded-lg p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? 'Authenticating...' : 'Authenticate & Enter'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-7 border-t border-slate-100 pt-5">
              <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                <UserCheck className="h-3.5 w-3.5 text-sky-600" />
                Quick-Fill Synthetic Identities (use setup password)
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {DEMO_IDENTITIES.map((id) => (
                  <button
                    key={id.email}
                    type="button"
                    onClick={() => setEmail(id.email)}
                    className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition hover:-translate-y-0.5 ${id.color}`}
                  >
                    <p className="font-semibold">{id.label}</p>
                    <p className="mt-0.5 truncate font-mono text-[10px] opacity-75">{id.email}</p>
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-6 text-center text-xs text-slate-500">
              New customer?{' '}
              <Link to="/register" className="font-semibold text-sky-700 hover:text-sky-900 hover:underline">
                Create an account with unbundled consent
              </Link>
            </p>
          </GlassCard>
        </div>
      </div>
      <div className="w-full max-w-6xl">
        <DisclaimerBar />
      </div>
    </div>
  );
}
