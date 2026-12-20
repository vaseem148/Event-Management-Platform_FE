import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, AtSign, Lock, Sparkles, User } from 'lucide-react';
import { useAuth, useToast } from '../context/AppProviders.jsx';
import { Button, Field, Input } from '../components/ui.jsx';
import { Sparkline } from '../components/charts.jsx';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@ems.io', password: 'admin123', blurb: 'Full access, team management' },
  { label: 'Organiser', email: 'priya@ems.io', password: 'organizer123', blurb: 'Runs events and check-ins' },
];

const PREVIEW_TREND = [4, 9, 7, 14, 11, 19, 16, 24, 21, 30, 27, 36].map((value) => ({ value }));

export default function Login() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const { login, register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (mode === 'register' && !form.name.trim()) next.name = 'Tell us your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email)) next.email = 'Enter a valid email address.';
    if (form.password.length < 6) next.password = 'At least 6 characters.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      const user =
        mode === 'login'
          ? await login(form.email, form.password)
          : await register({ name: form.name, email: form.email, password: form.password });
      toast.success(`Welcome${mode === 'register' ? '' : ' back'}, ${user.name.split(' ')[0]}.`);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      toast.error(err.message);
      if (/email/i.test(err.message)) setErrors({ email: err.message });
    } finally {
      setBusy(false);
    }
  };

  const fillDemo = (account) => {
    setMode('login');
    setForm({ name: '', email: account.email, password: account.password });
    setErrors({});
  };

  return (
    <div className="aurora grid-veil relative grid min-h-dvh bg-canvas lg:grid-cols-[1.05fr_1fr]">
      {/* Marketing panel */}
      <section className="relative z-10 hidden flex-col justify-between p-10 lg:flex xl:p-14">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-brand-ink">
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M3 13h3l2-6 3.5 12L15 8l1.5 5H21" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="text-[15px] font-semibold text-ink">Pulse</span>
        </div>

        <div className="max-w-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/70 px-3 py-1 text-[11.5px] font-medium text-ink-2 backdrop-blur">
            <Sparkles size={12} className="text-brand" />
            Everything an event needs, in one console
          </span>
          <h1 className="mt-5 text-[38px] leading-[1.1] font-semibold tracking-[-0.02em] text-ink xl:text-[46px]">
            Run the whole event,
            <br />
            not just the guest list.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-2">
            Publish an event, watch tickets move in real time, work the run sheet with your team, and check
            people in at the door — without switching tools once.
          </p>

          <div className="mt-9 grid grid-cols-3 gap-3">
            {[
              { value: '12', label: 'Live events' },
              { value: '3.3k', label: 'Registrations' },
              { value: '94%', label: 'Check-in rate' },
            ].map((stat) => (
              <div key={stat.label} className="surface-card px-4 py-3.5">
                <p className="tabular text-[22px] leading-none font-semibold text-ink">{stat.value}</p>
                <p className="mt-1.5 text-[11.5px] text-ink-3">{stat.label}</p>
              </div>
            ))}
          </div>

          <div className="surface-card mt-3 flex items-center justify-between gap-4 px-4 py-3.5">
            <div>
              <p className="text-[12.5px] font-medium text-ink-2">Ticket sales, last 12 weeks</p>
              <p className="mt-0.5 text-[11.5px] text-ink-3">Trending up, week on week</p>
            </div>
            <Sparkline data={PREVIEW_TREND} width={130} height={36} />
          </div>
        </div>

        <p className="text-[12px] text-ink-3">Built for organisers who would rather be at the venue than in a spreadsheet.</p>
      </section>

      {/* Auth panel */}
      <section className="relative z-10 flex items-center justify-center p-5 sm:p-8">
        <div className="animate-fade-up w-full max-w-[400px]">
          <div className="surface-card p-6 sm:p-7">
            <div className="mb-6 flex items-center gap-2.5 lg:hidden">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-brand-ink">
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M3 13h3l2-6 3.5 12L15 8l1.5 5H21" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className="text-[15px] font-semibold text-ink">Pulse</span>
            </div>

            <h2 className="text-[20px] leading-tight font-semibold tracking-[-0.01em] text-ink">
              {mode === 'login' ? 'Sign in to Pulse' : 'Create your account'}
            </h2>
            <p className="mt-1.5 text-[13.5px] text-ink-3">
              {mode === 'login'
                ? 'Pick up where your events left off.'
                : 'New accounts start with organiser access.'}
            </p>

            <form onSubmit={submit} className="mt-6 space-y-3.5" noValidate>
              {mode === 'register' && (
                <Field label="Full name" error={errors.name} required>
                  <Input
                    icon={User}
                    value={form.name}
                    onChange={set('name')}
                    placeholder="Priya Raghavan"
                    autoComplete="name"
                    invalid={!!errors.name}
                  />
                </Field>
              )}

              <Field label="Email" error={errors.email} required>
                <Input
                  icon={AtSign}
                  type="email"
                  value={form.email}
                  onChange={set('email')}
                  placeholder="you@company.com"
                  autoComplete="email"
                  invalid={!!errors.email}
                />
              </Field>

              <Field label="Password" error={errors.password} required>
                <Input
                  icon={Lock}
                  type="password"
                  value={form.password}
                  onChange={set('password')}
                  placeholder="••••••••"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  invalid={!!errors.password}
                />
              </Field>

              <Button type="submit" size="lg" loading={busy} iconRight={ArrowRight} className="w-full justify-center">
                {mode === 'login' ? 'Sign in' : 'Create account'}
              </Button>
            </form>

            <p className="mt-5 text-center text-[13px] text-ink-3">
              {mode === 'login' ? "Don't have an account?" : 'Already have one?'}{' '}
              <button
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setErrors({});
                }}
                className="font-semibold text-brand hover:underline"
              >
                {mode === 'login' ? 'Sign up' : 'Sign in'}
              </button>
            </p>
          </div>

          <div className="mt-4 rounded-xl border border-dashed border-line-strong p-3.5">
            <p className="mb-2.5 text-[11.5px] font-semibold tracking-wide text-ink-3 uppercase">Demo accounts</p>
            <div className="space-y-1.5">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  onClick={() => fillDemo(account)}
                  className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-surface-2"
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-brand-soft text-[10.5px] font-bold text-brand">
                    {account.label[0]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium text-ink">{account.email}</span>
                    <span className="block truncate text-[11px] text-ink-3">{account.blurb}</span>
                  </span>
                  <span className="shrink-0 text-[11px] font-medium text-brand">Use</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
