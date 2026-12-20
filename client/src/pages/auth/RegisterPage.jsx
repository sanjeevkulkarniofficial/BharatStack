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
    <div className="bento-dot-bg flex min-h-screen flex-col items-center justify-center p-5 sm:p-8">
      <div className="w-full max-w-2xl">
        <Link to="/login" className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
        </Link>
        <GlassCard className="rounded-3xl p-7 sm:p-9 shadow-bento-hover">
          <div className="flex items-start gap-3.5">
            <img
              src="/bharatstack-logo.png"
              alt="BharatStack logo"
              className="h-12 w-12 rounded-2xl border border-slate-200/90 bg-white object-contain p-1 shadow-bento"
            />
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">Create Customer Account</h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                No bundled &ldquo;I agree&rdquo; checkbox — all optional marketing, analytics &amp; provider sharing default to{' '}
                <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">not_given</span>.
              </p>
            </div>
          </div>

          <div className="mt-6">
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
                <label htmlFor={`reg-${f.id}`} className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">
                  {f.label}
                </label>
                <input
                  id={`reg-${f.id}`}
                  type={f.type || 'text'}
                  required
                  value={form[f.id]}
                  onChange={set(f.id)}
                  placeholder={f.placeholder}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-slate-400 focus:bg-white"
                />
              </div>
            ))}

            <div className="mt-3 sm:col-span-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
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
