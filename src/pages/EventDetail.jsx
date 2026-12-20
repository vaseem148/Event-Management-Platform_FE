import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  IndianRupee,
  MapPin,
  Pencil,
  Plus,
  QrCode,
  Share2,
  Ticket,
  UserPlus,
  Users,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth, useToast } from '../context/AppProviders.jsx';
import { PageHeader } from '../components/AppShell.jsx';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  ProgressBar,
  Skeleton,
  cx,
} from '../components/ui.jsx';
import { Gauge } from '../components/charts.jsx';
import { EVENT_STATUSES, REGISTRATION_STATUSES, labelFor, toneFor } from '../lib/constants.js';
import { countdown, formatDateTime, money, number, percent, relativeTime } from '../lib/format.js';

function RegisterModal({ open, onClose, event, onDone }) {
  const { toast } = useToast();
  const [form, setForm] = useState({ attendeeName: '', attendeeEmail: '', attendeePhone: '', tickets: 1 });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    setBusy(true);
    try {
      const { registration } = await api.registrations.create({
        ...form,
        tickets: Number(form.tickets),
        eventId: event.id,
      });
      toast.success(`${registration.attendeeName} registered — ticket ${registration.ticketCode}.`);
      setForm({ attendeeName: '', attendeeEmail: '', attendeePhone: '', tickets: 1 });
      onDone();
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add a registration"
      description={`${event?.title} · ${number(event?.seatsLeft ?? 0)} seats left`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button icon={UserPlus} loading={busy} onClick={submit}>
            Register attendee
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Attendee name" required>
          <Input value={form.attendeeName} onChange={set('attendeeName')} placeholder="Aarav Sharma" autoFocus />
        </Field>
        <Field label="Email" required>
          <Input type="email" value={form.attendeeEmail} onChange={set('attendeeEmail')} placeholder="aarav@example.com" />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Phone">
            <Input value={form.attendeePhone} onChange={set('attendeePhone')} placeholder="+91 98400 00000" />
          </Field>
          <Field label="Tickets" hint={event?.price > 0 ? `${money(event.price)} each` : 'Free event'}>
            <Input
              type="number"
              min="1"
              max={Math.max(1, event?.seatsLeft ?? 1)}
              value={form.tickets}
              onChange={set('tickets')}
            />
          </Field>
        </div>
        {event?.price > 0 && (
          <div className="flex items-center justify-between rounded-xl bg-surface-2 px-4 py-3">
            <span className="text-[13px] text-ink-2">Total due</span>
            <span className="tabular text-[15px] font-semibold text-ink">
              {money(event.price * Math.max(1, Number(form.tickets) || 1))}
            </span>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { canManage } = useAuth();
  const { toast } = useToast();
  const [registerOpen, setRegisterOpen] = useState(false);

  const detail = useAsync((signal) => api.events.get(id, signal), [id]);
  const registrations = useAsync((signal) => api.registrations.list({ eventId: id }, signal), [id]);
  const tasks = useAsync((signal) => api.tasks.list({ eventId: id }, signal), [id]);

  const event = detail.data?.event;
  const regs = registrations.data?.registrations ?? [];
  const taskRows = tasks.data?.tasks ?? [];
  const doneTasks = taskRows.filter((t) => t.status === 'done').length;

  if (detail.loading && !detail.data) {
    return (
      <div className="mx-auto max-w-[1400px] space-y-3.5">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-40" rounded="rounded-2xl" />
        <div className="grid gap-3.5 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-64" rounded="rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (detail.error) {
    return (
      <Card className="mx-auto max-w-2xl">
        <ErrorState error={detail.error} onRetry={detail.reload} />
      </Card>
    );
  }

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Event link copied to your clipboard.');
    } catch {
      toast.error('Could not copy the link.');
    }
  };

  const refreshAll = () => {
    detail.reload();
    registrations.reload();
  };

  return (
    <div className="animate-fade-up mx-auto max-w-[1400px]">
      <PageHeader
        title={event.title}
        subtitle={`${event.category} · ${countdown(event.startAt)}`}
        badge={<Badge tone={toneFor(EVENT_STATUSES, event.status)}>{labelFor(EVENT_STATUSES, event.status)}</Badge>}
        actions={
          <>
            <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate('/events')}>
              <span className="hidden sm:inline">Events</span>
            </Button>
            <Button variant="outline" icon={Share2} onClick={share}>
              <span className="hidden sm:inline">Share</span>
            </Button>
            {canManage && (
              <>
                <Button variant="outline" icon={Pencil} onClick={() => navigate(`/events/${id}/edit`)}>
                  <span className="hidden sm:inline">Edit</span>
                </Button>
                <Button icon={UserPlus} onClick={() => setRegisterOpen(true)} disabled={event.seatsLeft === 0}>
                  {event.seatsLeft === 0 ? 'Sold out' : 'Register'}
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Hero */}
      <Card className="mb-3.5 overflow-hidden">
        <div
          className="relative h-32 sm:h-40"
          style={{ background: `linear-gradient(135deg, ${event.coverColor}, ${event.coverColor}77)` }}
        >
          <div className="absolute inset-0 opacity-25 [background-image:radial-gradient(circle_at_15%_20%,white,transparent_50%)]" />
          {event.status === 'ongoing' && (
            <span className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1.5 text-[11.5px] font-semibold text-white backdrop-blur">
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-white" />
              Happening now
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-4 p-5 sm:grid-cols-4">
          {[
            { icon: CalendarDays, label: 'Starts', value: formatDateTime(event.startAt) },
            { icon: Clock, label: 'Ends', value: formatDateTime(event.endAt) },
            {
              icon: MapPin,
              label: 'Venue',
              value: event.venue ? `${event.venue.name}, ${event.venue.city}` : 'Online / TBC',
            },
            { icon: IndianRupee, label: 'Ticket price', value: event.price > 0 ? money(event.price) : 'Free' },
          ].map((item) => (
            <div key={item.label} className="flex items-start gap-2.5">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-3 text-ink-2">
                <item.icon size={15} strokeWidth={2.1} />
              </span>
              <div className="min-w-0">
                <p className="text-[11.5px] text-ink-3">{item.label}</p>
                <p className="truncate text-[13px] font-medium text-ink">{item.value}</p>
              </div>
            </div>
          ))}
        </div>

        {event.description && (
          <p className="border-t border-line px-5 py-4 text-[13.5px] leading-relaxed text-ink-2">
            {event.description}
          </p>
        )}

        {event.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-t border-line px-5 py-3.5">
            {event.tags.map((tag) => (
              <Badge key={tag}>#{tag}</Badge>
            ))}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[1fr_340px]">
        {/* Attendees */}
        <Card className="overflow-hidden">
          <CardHeader
            title="Attendees"
            subtitle={`${number(regs.length)} registrations · ${number(event.checkedInCount)} checked in`}
            action={
              <Link
                to={`/registrations?eventId=${event.id}`}
                className="text-[12.5px] font-semibold text-brand hover:underline"
              >
                Manage all
              </Link>
            }
          />
          {registrations.loading && !registrations.data ? (
            <div className="space-y-2 px-5 pb-5">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : regs.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No one has registered yet"
              description="Share the event link or add attendees manually."
              action={canManage && <Button icon={UserPlus} onClick={() => setRegisterOpen(true)}>Add the first attendee</Button>}
            />
          ) : (
            <div className="max-h-[520px] overflow-y-auto">
              <table className="w-full text-left">
                <thead className="sticky top-0 z-10 bg-surface-2">
                  <tr className="border-y border-line text-[11.5px] tracking-wide text-ink-3 uppercase">
                    <th className="px-5 py-2.5 font-semibold">Attendee</th>
                    <th className="px-3 py-2.5 font-semibold">Ticket</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Booked</th>
                  </tr>
                </thead>
                <tbody>
                  {regs.slice(0, 60).map((reg) => (
                    <tr key={reg.id} className="border-b border-line last:border-0 hover:bg-surface-2">
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={reg.attendeeName} color={event.coverColor} size={28} />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-medium text-ink">{reg.attendeeName}</p>
                            <p className="truncate text-[11.5px] text-ink-3">{reg.attendeeEmail}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-mono text-[11.5px] text-ink-2">{reg.ticketCode}</p>
                        <p className="text-[11px] text-ink-3">
                          {reg.tickets} × {money(reg.amount / reg.tickets)}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={toneFor(REGISTRATION_STATUSES, reg.status)}>
                            {labelFor(REGISTRATION_STATUSES, reg.status)}
                          </Badge>
                          {reg.checkedIn && <Badge tone="brand">In</Badge>}
                        </div>
                      </td>
                      <td className="px-5 py-2.5 text-right text-[11.5px] whitespace-nowrap text-ink-3">
                        {relativeTime(reg.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {regs.length > 60 && (
                <p className="px-5 py-3 text-center text-[12px] text-ink-3">
                  Showing the 60 most recent of {number(regs.length)} —{' '}
                  <Link to={`/registrations?eventId=${event.id}`} className="font-semibold text-brand hover:underline">
                    see all
                  </Link>
                </p>
              )}
            </div>
          )}
        </Card>

        {/* Side rail */}
        <div className="space-y-3.5">
          <Card>
            <CardHeader title="Seat capacity" />
            <div className="flex items-center gap-4 px-5 pb-5">
              <Gauge value={event.fillRate * 100} label="Seats filled" color={event.coverColor} size={86} />
              <div className="min-w-0 flex-1 space-y-2">
                {[
                  ['Sold', number(event.ticketsSold)],
                  ['Left', number(event.seatsLeft)],
                  ['Capacity', number(event.capacity)],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between text-[12.5px]">
                    <span className="text-ink-3">{label}</span>
                    <span className="tabular font-semibold text-ink">{value}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Revenue" subtitle="Confirmed and pending combined" />
            <div className="px-5 pb-5">
              <p className="tabular text-[26px] leading-none font-semibold text-ink">{money(event.revenue)}</p>
              <div className="mt-3 space-y-2 text-[12.5px]">
                <div className="flex items-center justify-between">
                  <span className="text-ink-3">Confirmed</span>
                  <span className="tabular font-semibold text-good">
                    {money(regs.filter((r) => r.status === 'confirmed').reduce((s, r) => s + r.amount, 0))}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-ink-3">Awaiting payment</span>
                  <span className="tabular font-semibold text-warn">
                    {money(regs.filter((r) => r.status === 'pending').reduce((s, r) => s + r.amount, 0))}
                  </span>
                </div>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Run sheet"
              subtitle={taskRows.length ? `${doneTasks} of ${taskRows.length} done` : 'No tasks yet'}
              action={
                <Link to={`/tasks?eventId=${event.id}`} className="text-[12.5px] font-semibold text-brand hover:underline">
                  Open
                </Link>
              }
            />
            <div className="px-5 pb-5">
              {taskRows.length > 0 && (
                <ProgressBar
                  className="mb-3"
                  value={doneTasks}
                  max={taskRows.length}
                  color="var(--series-3)"
                  label="Run sheet progress"
                />
              )}
              <div className="space-y-1.5">
                {taskRows.slice(0, 5).map((task) => (
                  <div key={task.id} className="flex items-center gap-2.5 text-[12.5px]">
                    <span
                      className={cx(
                        'h-1.5 w-1.5 shrink-0 rounded-full',
                        task.status === 'done'
                          ? 'bg-good'
                          : task.status === 'blocked'
                            ? 'bg-critical'
                            : 'bg-ink-3',
                      )}
                    />
                    <span className={cx('truncate', task.status === 'done' ? 'text-ink-3 line-through' : 'text-ink-2')}>
                      {task.title}
                    </span>
                  </div>
                ))}
                {taskRows.length === 0 && (
                  <Link
                    to={`/tasks?eventId=${event.id}`}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-strong py-2.5 text-[12.5px] font-medium text-ink-2 hover:border-brand hover:text-brand"
                  >
                    <Plus size={13} /> Add the first task
                  </Link>
                )}
              </div>
            </div>
          </Card>

          {canManage && (
            <Link
              to={`/check-in?eventId=${event.id}`}
              className="surface-card flex items-center gap-3 p-4 transition-colors hover:border-brand"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                <QrCode size={18} strokeWidth={2.1} />
              </span>
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-ink">Open check-in desk</p>
                <p className="text-[12px] text-ink-3">Scan or type a ticket code at the door</p>
              </div>
            </Link>
          )}

          {event.organizer && (
            <Card>
              <CardHeader title="Organiser" />
              <div className="flex items-center gap-3 px-5 pb-5">
                <Avatar name={event.organizer.name} color={event.organizer.avatarColor} size={38} />
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-medium text-ink">{event.organizer.name}</p>
                  <p className="text-[12px] text-ink-3">Owns this event</p>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>

      <RegisterModal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        event={event}
        onDone={refreshAll}
      />
    </div>
  );
}
