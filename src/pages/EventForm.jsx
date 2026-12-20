import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Save, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync } from '../hooks/useAsync.js';
import { useToast } from '../context/AppProviders.jsx';
import { PageHeader } from '../components/AppShell.jsx';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  Field,
  Input,
  ProgressBar,
  Select,
  Skeleton,
  Textarea,
  cx,
} from '../components/ui.jsx';
import { COVER_COLORS, EVENT_CATEGORIES, EVENT_STATUSES } from '../lib/constants.js';
import { formatDateTime, money, number, toLocalInput } from '../lib/format.js';

const BLANK = {
  title: '',
  description: '',
  category: 'Conference',
  status: 'draft',
  startAt: '',
  endAt: '',
  venueId: '',
  capacity: 100,
  price: 0,
  coverColor: COVER_COLORS[0],
  tags: '',
};

export default function EventForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const editing = Boolean(id);

  const existing = useAsync((signal) => api.events.get(id, signal), [id], { skip: !editing });
  const venues = useAsync((signal) => api.venues.list({}, signal), []);

  const [form, setForm] = useState(BLANK);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const event = existing.data?.event;
    if (!event) return;
    setForm({
      title: event.title,
      description: event.description,
      category: event.category,
      status: event.status,
      startAt: toLocalInput(event.startAt),
      endAt: toLocalInput(event.endAt),
      venueId: event.venueId ?? '',
      capacity: event.capacity,
      price: event.price,
      coverColor: event.coverColor,
      tags: (event.tags ?? []).join(', '),
    });
  }, [existing.data]);

  const set = (key) => (e) => {
    const value = e?.target ? e.target.value : e;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const selectedVenue = useMemo(
    () => (venues.data?.venues ?? []).find((v) => v.id === form.venueId),
    [venues.data, form.venueId],
  );

  const overCapacity = selectedVenue && Number(form.capacity) > selectedVenue.capacity;

  const validate = () => {
    const next = {};
    if (!form.title.trim()) next.title = 'Give the event a name.';
    if (!form.startAt) next.startAt = 'Pick a start date and time.';
    if (form.endAt && form.startAt && new Date(form.endAt) < new Date(form.startAt)) {
      next.endAt = 'The end must come after the start.';
    }
    if (Number(form.capacity) < 1) next.capacity = 'Capacity must be at least 1.';
    if (Number(form.price) < 0) next.price = 'Price cannot be negative.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return toast.error('Fix the highlighted fields first.');

    const payload = {
      ...form,
      capacity: Number(form.capacity),
      price: Number(form.price),
      venueId: form.venueId || null,
      startAt: new Date(form.startAt).toISOString(),
      endAt: form.endAt ? new Date(form.endAt).toISOString() : new Date(form.startAt).toISOString(),
      tags: form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    };

    setBusy(true);
    try {
      const { event } = editing ? await api.events.update(id, payload) : await api.events.create(payload);
      toast.success(editing ? 'Event updated.' : `“${event.title}” created.`);
      navigate(`/events/${event.id}`, { replace: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (editing && existing.loading && !existing.data) {
    return (
      <div className="mx-auto max-w-[1100px] space-y-3.5">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-[480px]" rounded="rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="animate-fade-up mx-auto max-w-[1100px]">
      <PageHeader
        title={editing ? 'Edit event' : 'Create an event'}
        subtitle={
          editing ? 'Changes go live for attendees as soon as you save.' : 'Drafts stay private until you publish.'
        }
        actions={
          <>
            <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate(-1)}>
              Back
            </Button>
            {editing && (
              <Button variant="danger" icon={Trash2} onClick={() => setConfirmDelete(true)}>
                Delete
              </Button>
            )}
            <Button icon={editing ? Save : Check} loading={busy} onClick={submit}>
              {editing ? 'Save changes' : 'Create event'}
            </Button>
          </>
        }
      />

      <form onSubmit={submit} className="grid grid-cols-1 gap-3.5 lg:grid-cols-[1.55fr_1fr]" noValidate>
        <div className="space-y-3.5">
          <Card>
            <CardHeader title="The basics" subtitle="What attendees see first" />
            <div className="space-y-4 px-5 pb-5">
              <Field label="Event name" error={errors.title} required>
                <Input
                  value={form.title}
                  onChange={set('title')}
                  placeholder="DevSummit South 2026"
                  invalid={!!errors.title}
                  autoFocus
                />
              </Field>

              <Field label="Description" hint="A short paragraph beats a long one.">
                <Textarea
                  value={form.description}
                  onChange={set('description')}
                  rows={4}
                  placeholder="Two tracks of engineering talks, a systems-design clinic, and an open hallway track…"
                />
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Category">
                  <Select value={form.category} onChange={set('category')}>
                    {EVENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Status" hint="Draft events accept no registrations.">
                  <Select value={form.status} onChange={set('status')}>
                    {EVENT_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <Field label="Tags" hint="Comma separated — used by search.">
                <Input value={form.tags} onChange={set('tags')} placeholder="tech, developers, keynote" />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Schedule & place" subtitle="Times are in your local timezone" />
            <div className="space-y-4 px-5 pb-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Starts" error={errors.startAt} required>
                  <Input
                    type="datetime-local"
                    value={form.startAt}
                    onChange={set('startAt')}
                    invalid={!!errors.startAt}
                  />
                </Field>
                <Field label="Ends" error={errors.endAt}>
                  <Input type="datetime-local" value={form.endAt} onChange={set('endAt')} invalid={!!errors.endAt} />
                </Field>
              </div>

              <Field
                label="Venue"
                hint={
                  selectedVenue
                    ? `${selectedVenue.address || selectedVenue.city} · holds ${number(selectedVenue.capacity)}`
                    : 'Leave empty for an online or undecided venue.'
                }
              >
                <Select value={form.venueId} onChange={set('venueId')}>
                  <option value="">No venue / online</option>
                  {(venues.data?.venues ?? []).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} — {v.city}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Tickets" subtitle="Capacity is enforced at registration time" />
            <div className="grid grid-cols-1 gap-4 px-5 pb-5 sm:grid-cols-2">
              <Field
                label="Capacity"
                error={errors.capacity}
                hint={overCapacity ? undefined : 'Total seats available.'}
                required
              >
                <Input
                  type="number"
                  min="1"
                  value={form.capacity}
                  onChange={set('capacity')}
                  invalid={!!errors.capacity || overCapacity}
                />
              </Field>
              <Field label="Ticket price (₹)" error={errors.price} hint="Set 0 for a free event.">
                <Input type="number" min="0" step="50" value={form.price} onChange={set('price')} />
              </Field>

              {overCapacity && (
                <p className="rounded-lg bg-warn-soft px-3 py-2 text-[12.5px] font-medium text-warn sm:col-span-2">
                  {selectedVenue.name} seats {number(selectedVenue.capacity)}. You are selling{' '}
                  {number(form.capacity)}.
                </p>
              )}
            </div>
          </Card>
        </div>

        {/* Live preview */}
        <div className="space-y-3.5">
          <Card className="overflow-hidden">
            <CardHeader title="Preview" subtitle="How this card reads on the events board" />
            <div className="px-5 pb-5">
              <div className="surface-card overflow-hidden">
                <div
                  className="relative h-24"
                  style={{ background: `linear-gradient(135deg, ${form.coverColor}, ${form.coverColor}88)` }}
                >
                  <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(circle_at_20%_20%,white,transparent_45%)]" />
                  <span className="absolute bottom-3 left-3 rounded-lg bg-black/25 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                    {form.category}
                  </span>
                </div>
                <div className="p-4">
                  <p className="text-[14.5px] leading-snug font-semibold text-ink">
                    {form.title || 'Your event name'}
                  </p>
                  <p className="mt-1.5 text-[12px] text-ink-3">
                    {form.startAt ? formatDateTime(new Date(form.startAt).toISOString()) : 'Date to be set'}
                  </p>
                  <p className="mt-1 text-[12px] text-ink-3">
                    {selectedVenue ? `${selectedVenue.name}, ${selectedVenue.city}` : 'Venue TBC'}
                  </p>
                  <ProgressBar className="mt-3" value={0} max={100} color={form.coverColor} height={5} label="Preview" />
                  <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                    <span className="text-[13px] font-semibold text-ink">
                      {Number(form.price) > 0 ? money(form.price) : 'Free'}
                    </span>
                    <span className="text-[11.5px] text-ink-3">{number(form.capacity)} seats</span>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Cover colour" subtitle="Also colours this event across every chart" />
            <div className="flex flex-wrap gap-2 px-5 pb-5">
              {COVER_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => set('coverColor')(color)}
                  aria-label={`Use ${color}`}
                  className={cx(
                    'h-9 w-9 rounded-xl transition-transform hover:scale-105',
                    form.coverColor === color && 'ring-2 ring-brand ring-offset-2 ring-offset-[var(--c-surface)]',
                  )}
                  style={{ background: color }}
                />
              ))}
            </div>
          </Card>

          {editing && existing.data?.event && (
            <Card>
              <CardHeader title="Live numbers" subtitle="Read-only — updates as tickets move" />
              <div className="space-y-2.5 px-5 pb-5">
                {[
                  ['Tickets sold', number(existing.data.event.ticketsSold)],
                  ['Seats left', number(existing.data.event.seatsLeft)],
                  ['Revenue', money(existing.data.event.revenue)],
                  ['Checked in', number(existing.data.event.checkedInCount)],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between text-[13px]">
                    <span className="text-ink-3">{label}</span>
                    <span className="tabular font-semibold text-ink">{value}</span>
                  </div>
                ))}
                <Badge tone="warn" className="mt-1">
                  Lowering capacity below tickets sold is rejected
                </Badge>
              </div>
            </Card>
          )}
        </div>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this event?"
        message="Its registrations and run-sheet tasks are deleted with it. This cannot be undone."
        confirmLabel="Delete event"
        onConfirm={async () => {
          try {
            await api.events.remove(id);
            toast.success('Event deleted.');
            navigate('/events', { replace: true });
          } catch (err) {
            toast.error(err.message);
          }
        }}
      />
    </div>
  );
}
