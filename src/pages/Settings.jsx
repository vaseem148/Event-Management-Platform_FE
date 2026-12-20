import { useEffect, useState } from 'react';
import { Check, LogOut, Monitor, Moon, Save, Sun } from 'lucide-react';
import { useAuth, useTheme, useToast } from '../context/AppProviders.jsx';
import { PageHeader } from '../components/AppShell.jsx';
import { Avatar, Badge, Button, Card, CardHeader, Field, Input, cx } from '../components/ui.jsx';
import { COVER_COLORS } from '../lib/constants.js';
import { formatDate } from '../lib/format.js';
import { api } from '../lib/api.js';

export default function Settings() {
  const { user, updateProfile, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [profile, setProfile] = useState({ name: '', title: '', phone: '', avatarColor: COVER_COLORS[0] });
  const [password, setPassword] = useState({ next: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    if (!user) return;
    setProfile({
      name: user.name ?? '',
      title: user.title ?? '',
      phone: user.phone ?? '',
      avatarColor: user.avatarColor ?? COVER_COLORS[0],
    });
  }, [user]);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
  }, []);

  const set = (key) => (e) => setProfile((p) => ({ ...p, [key]: e?.target ? e.target.value : e }));

  const saveProfile = async () => {
    if (!profile.name.trim()) return toast.error('Your name cannot be empty.');
    setBusy(true);
    try {
      await updateProfile(profile);
      toast.success('Profile saved.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async () => {
    if (password.next.length < 6) return toast.error('Password must be at least 6 characters.');
    if (password.next !== password.confirm) return toast.error('The two passwords do not match.');
    setBusy(true);
    try {
      await updateProfile({ password: password.next });
      setPassword({ next: '', confirm: '' });
      toast.success('Password changed.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const THEMES = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
  ];

  return (
    <div className="animate-fade-up mx-auto max-w-[900px]">
      <PageHeader
        title="Settings"
        subtitle="Your profile, how the app looks, and what the workspace holds."
        actions={
          <Button variant="danger" icon={LogOut} onClick={logout}>
            Sign out
          </Button>
        }
      />

      <div className="space-y-3.5">
        <Card>
          <CardHeader title="Profile" subtitle="Shown on events you organise and across the team page" />
          <div className="px-5 pb-5">
            <div className="mb-5 flex items-center gap-4">
              <Avatar name={profile.name || user?.name} color={profile.avatarColor} size={56} />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-ink">{profile.name || user?.name}</p>
                <p className="text-[12.5px] text-ink-3">{user?.email}</p>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <Badge tone="brand" dot>
                    {user?.role}
                  </Badge>
                  <span className="text-[11.5px] text-ink-3">since {formatDate(user?.createdAt)}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Full name" required>
                <Input value={profile.name} onChange={set('name')} />
              </Field>
              <Field label="Job title">
                <Input value={profile.title} onChange={set('title')} placeholder="Senior Event Manager" />
              </Field>
              <Field label="Phone">
                <Input value={profile.phone} onChange={set('phone')} placeholder="+91 98400 00000" />
              </Field>
              <Field label="Email" hint="Email is your sign-in and cannot be changed here.">
                <Input value={user?.email ?? ''} disabled />
              </Field>
            </div>

            <div className="mt-4">
              <span className="mb-2 block text-[12.5px] font-medium text-ink-2">Avatar colour</span>
              <div className="flex flex-wrap gap-2">
                {COVER_COLORS.map((color) => (
                  <button
                    key={color}
                    onClick={() => set('avatarColor')(color)}
                    aria-label={`Use ${color}`}
                    className={cx(
                      'h-8 w-8 rounded-lg transition-transform hover:scale-105',
                      profile.avatarColor === color &&
                        'ring-2 ring-brand ring-offset-2 ring-offset-[var(--c-surface)]',
                    )}
                    style={{ background: color }}
                  />
                ))}
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <Button icon={Save} loading={busy} onClick={saveProfile}>
                Save profile
              </Button>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Appearance" subtitle="Applies instantly and is remembered on this device" />
          <div className="flex flex-wrap gap-2.5 px-5 pb-5">
            {THEMES.map((option) => (
              <button
                key={option.value}
                onClick={() => setTheme(option.value)}
                className={cx(
                  'flex flex-1 items-center gap-3 rounded-xl border px-4 py-3.5 transition-all duration-150',
                  theme === option.value
                    ? 'border-brand bg-brand-soft'
                    : 'border-line hover:border-line-strong hover:bg-surface-2',
                )}
              >
                <span
                  className={cx(
                    'grid h-9 w-9 shrink-0 place-items-center rounded-lg',
                    theme === option.value ? 'bg-brand text-brand-ink' : 'bg-surface-3 text-ink-2',
                  )}
                >
                  <option.icon size={16} strokeWidth={2.1} />
                </span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="block text-[13.5px] font-semibold text-ink">{option.label}</span>
                  <span className="block text-[11.5px] text-ink-3">
                    {option.value === 'dark' ? 'Easier at the venue' : 'Better in daylight'}
                  </span>
                </span>
                {theme === option.value && <Check size={16} className="shrink-0 text-brand" />}
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Password" subtitle="At least 6 characters" />
          <div className="grid grid-cols-1 gap-4 px-5 pb-5 sm:grid-cols-2">
            <Field label="New password">
              <Input
                type="password"
                value={password.next}
                onChange={(e) => setPassword((p) => ({ ...p, next: e.target.value }))}
                autoComplete="new-password"
                placeholder="••••••••"
              />
            </Field>
            <Field
              label="Confirm password"
              error={
                password.confirm && password.next !== password.confirm ? 'These do not match.' : undefined
              }
            >
              <Input
                type="password"
                value={password.confirm}
                onChange={(e) => setPassword((p) => ({ ...p, confirm: e.target.value }))}
                autoComplete="new-password"
                placeholder="••••••••"
              />
            </Field>
            <div className="sm:col-span-2 flex justify-end">
              <Button
                variant="outline"
                loading={busy}
                onClick={savePassword}
                disabled={!password.next || !password.confirm}
              >
                Change password
              </Button>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Workspace" subtitle="What the API is currently holding" />
          <div className="px-5 pb-5">
            {health ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {Object.entries(health.counts).map(([key, value]) => (
                  <div key={key} className="rounded-xl bg-surface-2 px-3 py-2.5 text-center">
                    <p className="tabular text-[17px] leading-none font-semibold text-ink">{value}</p>
                    <p className="mt-1 text-[10.5px] text-ink-3 capitalize">{key}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2.5 rounded-xl bg-critical-soft px-4 py-3">
                <Monitor size={15} className="shrink-0 text-critical" />
                <p className="text-[12.5px] font-medium text-ink-2">
                  Cannot reach the API. Start it with <span className="font-mono">npm run dev</span> in{' '}
                  <span className="font-mono">ems_backend</span>.
                </p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
