import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage } from '../../services/api';
import { DisclaimerBar, ErrorBanner, GlassCard } from '../../components/UI';

export function RegisterPage() {
  const { register, showToast } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    address: '',
    city: '',
    pincode: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (k) => (e) => setForm((prev) => ({ ...prev, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await register(form);
      showToast(`Account ${resp.data.userKey} created! Optional consents start OFF.`, 'success');
      navigate('/login');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="cyber-grid flex min-h-screen flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl">
        <Link to="/login" className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-cyan-300">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
        </Link>
        <GlassCard className="border-cyan-500/20 p-6 sm:p-8 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-2.5">
              <ShieldCheck className="h-5 w-5 text-cyan-300" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Create Customer Account</h1>
              <p className="text-xs text-slate-400">
                No bundled &ldquo;I agree&rdquo; checkbox — all optional marketing, analytics &amp; provider sharing default to <span className="font-mono text-cyan-300">not_given</span>.
              </p>
            </div>
          </div>

          <div className="mt-5">
            <ErrorBanner message={error} />
          </div>

          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            {[
              { id: 'name', label: 'Full Name', placeholder: 'Riya Deshmukh', full: true },
              { id: 'email', label: 'Email Address', type: 'email', placeholder: 'riya@example.com' },
              { id: 'phone', label: 'Phone Number', placeholder: '9999912345' },
              { id: 'address', label: 'Address', placeholder: '24, 2nd Cross, Dharwad', full: true },
              { id: 'city', label: 'City', placeholder: 'Dharwad' },
              { id: 'pincode', label: 'Pincode', placeholder: '580001' },
              { id: 'password', label: 'Password (min 8 chars)', type: 'password', placeholder: 'Strong password' },
              { id: 'confirmPassword', label: 'Confirm Password', type: 'password', placeholder: 'Repeat password' },
            ].map((f) => (
              <div key={f.id} className={f.full ? 'sm:col-span-2' : ''}>
                <label htmlFor={`reg-${f.id}`} className="block text-xs font-medium uppercase tracking-wider text-slate-300">
                  {f.label}
                </label>
                <input
                  id={`reg-${f.id}`}
                  type={f.type || 'text'}
                  required
                  value={form[f.id]}
                  onChange={set(f.id)}
                  placeholder={f.placeholder}
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400"
                />
              </div>
            ))}

            <div className="sm:col-span-2 mt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-glowCyan transition hover:opacity-95 disabled:opacity-50"
              >
                {submitting ? 'Creating Account & Consent Records...' : 'Register Account'}
              </button>
            </div>
          </form>
        </GlassCard>
        <DisclaimerBar />
      </div>
    </div>
  );
}
