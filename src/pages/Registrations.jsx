import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Download, Search, Ticket, Trash2, UserCheck, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync, useDebounced } from '../hooks/useAsync.js';
import { useAuth, useToast } from '../context/AppProviders.jsx';
import { PageHeader } from '../components/AppShell.jsx';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  SegmentedControl,
  Select,
  Skeleton,
  cx,
} from '../components/ui.jsx';
import { REGISTRATION_STATUSES, labelFor, toneFor } from '../lib/constants.js';
import { downloadCsv, formatDateTime, money, number, relativeTime } from '../lib/format.js';

const CHECKED_IN_FILTERS = [
  { value: 'all', label: 'Everyone' },
  { value: 'true', label: 'Checked in' },
  { value: 'false', label: 'Not yet' },
];

export default function Registrations() {
  const { canManage } = useAuth();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();

  const eventId = params.get('eventId') || '';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [checkedIn, setCheckedIn] = useState('all');
  const [pendingDelete, setPendingDelete] = useState(null);

  const q = useDebounced(search, 280);
  const events = useAsync((signal) => api.events.list({}, signal), []);
  const registrations = useAsync(
    (signal) => api.registrations.list({ q, status, checkedIn, eventId }, signal),
    [q, status, checkedIn, eventId],
  );

  const rows = registrations.data?.registrations ?? [];
  const activeEvent = (events.data?.events ?? []).find((e) => e.id === eventId);

  const stats = useMemo(
    () => ({
      total: rows.length,
      tickets: rows.reduce((s, r) => s + r.tickets, 0),
      revenue: rows.filter((r) => r.status !== 'cancelled').reduce((s, r) => s + r.amount, 0),
      checkedIn: rows.filter((r) => r.checkedIn).length,
      pending: rows.filter((r) => r.status === 'pending').length,
    }),
    [rows],
  );

  const setEventFilter = (value) => {
    const next = new URLSearchParams(params);
    if (value) next.set('eventId', value);
    else next.delete('eventId');
    setParams(next, { replace: true });
  };

  const toggleCheckIn = async (reg) => {
    try {
      await api.registrations.checkIn(reg.id, !reg.checkedIn);
      toast.success(`${reg.attendeeName} ${reg.checkedIn ? 'checked out' : 'checked in'}.`);
      registrations.reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const changeStatus = async (reg, nextStatus) => {
    try {
      await api.registrations.update(reg.id, { status: nextStatus });
      toast.success(`Marked ${labelFor(REGISTRATION_STATUSES, nextStatus).toLowerCase()}.`);
      registrations.reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const exportCsv = () => {
    if (!rows.length) return toast.warn('Nothing to export with these filters.');
    downloadCsv(
      `registrations-${new Date().toISOString().slice(0, 10)}.csv`,
      rows.map((r) => ({
        Name: r.attendeeName,
        Email: r.attendeeEmail,
        Phone: r.attendeePhone,
        Event: r.event?.title ?? '',
        Ticket: r.ticketCode,
        Tickets: r.tickets,
        Amount: r.amount,
        Status: r.status,
        CheckedIn: r.checkedIn ? 'yes' : 'no',
        Booked: formatDateTime(r.createdAt),
      })),
    );
    toast.success(`Exported ${rows.length} registrations.`);
  };

  return (
    <div className="animate-fade-up mx-auto max-w-[1400px]">
      <PageHeader
        title="Registrations"
        subtitle={
          activeEvent ? `Filtered to ${activeEvent.title}` : 'Every ticket sold across your whole portfolio'
        }
        actions={
          <Button variant="outline" icon={Download} onClick={exportCsv}>
            <span className="hidden sm:inline">Export CSV</span>
          </Button>
        }
      />

      {/* Stat strip */}
      <div className="mb-4 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {[
          { label: 'Registrations', value: number(stats.total), tone: 'text-ink' },
          { label: 'Tickets', value: number(stats.tickets), tone: 'text-ink' },
          { label: 'Checked in', value: number(stats.checkedIn), tone: 'text-good' },
          { label: 'Revenue', value: money(stats.revenue), tone: 'text-ink' },
        ].map((stat) => (
          <Card key={stat.label} className="px-4 py-3.5">
            <p className={cx('tabular text-[20px] leading-none font-semibold', stat.tone)}>{stat.value}</p>
            <p className="mt-1.5 text-[11.5px] text-ink-3">{stat.label}</p>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="min-w-[200px] flex-1">
          <Input
            icon={Search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email or ticket code…"
          />
        </div>
        <Select value={eventId} onChange={(e) => setEventFilter(e.target.value)} className="w-full sm:w-56">
          <option value="">All events</option>
          {(events.data?.events ?? []).map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full sm:w-44">
          <option value="all">Any status</option>
          {REGISTRATION_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
        <SegmentedControl options={CHECKED_IN_FILTERS} value={checkedIn} onChange={setCheckedIn} />
      </div>

      {stats.pending > 0 && (
        <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-warn/25 bg-warn-soft px-4 py-3">
          <Ticket size={15} className="shrink-0 text-warn" strokeWidth={2.3} />
          <p className="text-[13px] font-medium text-ink-2">
            {number(stats.pending)} registration{stats.pending === 1 ? '' : 's'} still awaiting payment.
          </p>
          <button
            onClick={() => setStatus('pending')}
            className="ml-auto shrink-0 text-[12.5px] font-semibold text-warn hover:underline"
          >
            Show only those
          </button>
        </div>
      )}

      {/* Table */}
      {registrations.error ? (
        <Card>
          <ErrorState error={registrations.error} onRetry={registrations.reload} />
        </Card>
      ) : registrations.loading && !registrations.data ? (
        <Card className="p-5">
          <div className="space-y-2.5">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={Ticket}
            title="No registrations match this view"
            description="Loosen a filter, or open an event and add an attendee manually."
            action={
              <Button
                variant="outline"
                icon={X}
                onClick={() => {
                  setSearch('');
                  setStatus('all');
                  setCheckedIn('all');
                  setEventFilter('');
                }}
              >
                Reset filters
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead>
                <tr className="border-b border-line bg-surface-2 text-[11.5px] tracking-wide text-ink-3 uppercase">
                  <th className="px-5 py-2.5 font-semibold">Attendee</th>
                  <th className="px-3 py-2.5 font-semibold">Event</th>
                  <th className="px-3 py-2.5 font-semibold">Ticket</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Amount</th>
                  <th className="px-3 py-2.5 font-semibold">Booked</th>
                  {canManage && <th className="px-5 py-2.5 text-right font-semibold">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 200).map((reg) => (
                  <tr key={reg.id} className="border-b border-line last:border-0 hover:bg-surface-2">
                    <td className="px-5 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={reg.attendeeName} color={reg.event?.coverColor} size={30} />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium text-ink">{reg.attendeeName}</p>
                          <p className="truncate text-[11.5px] text-ink-3">{reg.attendeeEmail}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      {reg.event ? (
                        <Link
                          to={`/events/${reg.event.id}`}
                          className="block max-w-[190px] truncate text-[12.5px] text-ink-2 hover:text-brand"
                        >
                          {reg.event.title}
                        </Link>
                      ) : (
                        <span className="text-[12.5px] text-ink-3">Deleted event</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-mono text-[11.5px] text-ink-2">{reg.ticketCode}</p>
                      <p className="text-[11px] text-ink-3">
                        {reg.tickets} ticket{reg.tickets === 1 ? '' : 's'}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={toneFor(REGISTRATION_STATUSES, reg.status)}>
                          {labelFor(REGISTRATION_STATUSES, reg.status)}
                        </Badge>
                        {reg.checkedIn && (
                          <Badge tone="brand" icon={CheckCircle2}>
                            In
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="tabular px-3 py-2.5 text-right text-[13px] font-semibold text-ink">
                      {reg.amount > 0 ? money(reg.amount) : 'Free'}
                    </td>
                    <td className="px-3 py-2.5 text-[11.5px] whitespace-nowrap text-ink-3">
                      {relativeTime(reg.createdAt)}
                    </td>
                    {canManage && (
                      <td className="px-5 py-2.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {reg.status === 'pending' && (
                            <Button variant="quiet" size="sm" onClick={() => changeStatus(reg, 'confirmed')}>
                              Confirm
                            </Button>
                          )}
                          <Button
                            variant={reg.checkedIn ? 'secondary' : 'outline'}
                            size="sm"
                            icon={UserCheck}
                            onClick={() => toggleCheckIn(reg)}
                            disabled={reg.status === 'cancelled'}
                          >
                            {reg.checkedIn ? 'Undo' : 'Check in'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setPendingDelete(reg)}
                            aria-label="Delete registration"
                          >
                            <Trash2 size={14} className="text-critical" />
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 200 && (
            <p className="border-t border-line px-5 py-3 text-center text-[12px] text-ink-3">
              Showing the 200 most recent of {number(rows.length)}. Narrow the filters or export to see the rest.
            </p>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        title="Delete this registration?"
        message={`${pendingDelete?.attendeeName}'s ticket ${pendingDelete?.ticketCode} will be released back to the pool.`}
        confirmLabel="Delete registration"
        onConfirm={async () => {
          try {
            await api.registrations.remove(pendingDelete.id);
            toast.success('Registration deleted.');
            setPendingDelete(null);
            registrations.reload();
          } catch (err) {
            toast.error(err.message);
          }
        }}
      />
    </div>
  );
}
