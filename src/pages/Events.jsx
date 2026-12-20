import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Search,
  SlidersHorizontal,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync, useDebounced } from '../hooks/useAsync.js';
import { useAuth, useToast } from '../context/AppProviders.jsx';
import { PageHeader } from '../components/AppShell.jsx';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  ProgressBar,
  SegmentedControl,
  Select,
  Skeleton,
  cx,
} from '../components/ui.jsx';
import { EVENT_CATEGORIES, EVENT_STATUSES, labelFor, toneFor } from '../lib/constants.js';
import {
  countdown,
  downloadCsv,
  formatDate,
  formatDateTime,
  formatTime,
  money,
  number,
  percent,
} from '../lib/format.js';

const VIEWS = [
  { value: 'grid', label: 'Grid', icon: LayoutGrid },
  { value: 'list', label: 'List', icon: List },
  { value: 'calendar', label: 'Calendar', icon: CalendarDays },
];

/* ------------------------------------------------------------------ card --- */

function EventCard({ event }) {
  const soldOut = event.seatsLeft === 0 && event.capacity > 0;
  return (
    <Link
      to={`/events/${event.id}`}
      className="surface-card group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-pop"
    >
      <div
        className="relative h-24 shrink-0 overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${event.coverColor}, ${event.coverColor}88)` }}
      >
        <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(circle_at_20%_20%,white,transparent_45%)]" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-3">
          <span className="rounded-lg bg-black/25 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            {event.category}
          </span>
          <span className="rounded-lg bg-black/25 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            {countdown(event.startAt)}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-[14.5px] leading-snug font-semibold text-ink transition-colors group-hover:text-brand">
            {event.title}
          </h3>
          <Badge tone={toneFor(EVENT_STATUSES, event.status)}>{labelFor(EVENT_STATUSES, event.status)}</Badge>
        </div>

        <div className="mt-2.5 space-y-1.5 text-[12px] text-ink-3">
          <p className="flex items-center gap-1.5">
            <CalendarDays size={12.5} strokeWidth={2.1} className="shrink-0" />
            <span className="truncate">
              {formatDate(event.startAt)} · {formatTime(event.startAt)}
            </span>
          </p>
          <p className="flex items-center gap-1.5">
            <MapPin size={12.5} strokeWidth={2.1} className="shrink-0" />
            <span className="truncate">{event.venue ? `${event.venue.name}, ${event.venue.city}` : 'Venue TBC'}</span>
          </p>
        </div>

        <div className="mt-auto pt-4">
          <div className="mb-1.5 flex items-baseline justify-between">
            <span className="tabular text-[12px] text-ink-2">
              {number(event.ticketsSold)} / {number(event.capacity)} seats
            </span>
            <span
              className={cx(
                'tabular text-[12px] font-semibold',
                soldOut ? 'text-critical' : event.fillRate > 0.75 ? 'text-warn' : 'text-ink-2',
              )}
            >
              {soldOut ? 'Sold out' : percent(event.fillRate * 100)}
            </span>
          </div>
          <ProgressBar
            value={event.ticketsSold}
            max={Math.max(1, event.capacity)}
            color={event.coverColor}
            height={5}
            label={`${event.title} fill rate`}
          />
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
            <span className="tabular text-[13px] font-semibold text-ink">
              {event.price > 0 ? money(event.price) : 'Free'}
            </span>
            <span className="tabular text-[11.5px] text-ink-3">{money(event.revenue)} booked</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

/* -------------------------------------------------------------- calendar --- */

function CalendarView({ events }) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
  });

  const { cells, monthLabel } = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leading = first.getDay();

    const byDay = new Map();
    for (const event of events) {
      const d = new Date(event.startAt);
      if (d.getFullYear() !== year || d.getMonth() !== month) continue;
      const key = d.getDate();
      byDay.set(key, [...(byDay.get(key) || []), event]);
    }

    const out = [];
    for (let i = 0; i < leading; i++) out.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      out.push({ day, date: new Date(year, month, day), events: byDay.get(day) || [] });
    }
    return {
      cells: out,
      monthLabel: first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    };
  }, [cursor, events]);

  const today = new Date();
  const shift = (delta) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + delta, 1));

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <h3 className="text-[15px] font-semibold text-ink">{monthLabel}</h3>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setCursor(new Date(today.getFullYear(), today.getMonth(), 1))}>
            Today
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={() => shift(-1)} aria-label="Previous month">
            <ChevronLeft size={15} />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={() => shift(1)} aria-label="Next month">
            <ChevronRight size={15} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 border-b border-line bg-surface-2">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <div key={day} className="px-2 py-2 text-center text-[11px] font-semibold tracking-wide text-ink-3 uppercase">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((cell, i) => {
          const isToday =
            cell &&
            cell.date.getDate() === today.getDate() &&
            cell.date.getMonth() === today.getMonth() &&
            cell.date.getFullYear() === today.getFullYear();

          return (
            <div
              key={i}
              className={cx(
                'min-h-[104px] border-r border-b border-line p-1.5 last:border-r-0 [&:nth-child(7n)]:border-r-0',
                !cell && 'bg-surface-2/50',
              )}
            >
              {cell && (
                <>
                  <span
                    className={cx(
                      'tabular mb-1 inline-grid h-6 w-6 place-items-center rounded-md text-[11.5px] font-semibold',
                      isToday ? 'bg-brand text-brand-ink' : 'text-ink-3',
                    )}
                  >
                    {cell.day}
                  </span>
                  <div className="space-y-1">
                    {cell.events.slice(0, 3).map((event) => (
                      <Link
                        key={event.id}
                        to={`/events/${event.id}`}
                        title={`${event.title} · ${formatTime(event.startAt)}`}
                        className="block truncate rounded-md px-1.5 py-1 text-[10.5px] font-medium text-white transition-transform hover:scale-[1.02]"
                        style={{ background: event.coverColor }}
                      >
                        {event.title}
                      </Link>
                    ))}
                    {cell.events.length > 3 && (
                      <span className="block px-1.5 text-[10.5px] text-ink-3">+{cell.events.length - 3} more</span>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ page --- */

export default function Events({ initialView = 'grid' }) {
  const { canManage } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [view, setView] = useState(initialView);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [showFilters, setShowFilters] = useState(false);

  const q = useDebounced(search, 280);
  const events = useAsync((signal) => api.events.list({ q, status, category }, signal), [q, status, category]);
  const rows = events.data?.events ?? [];

  const summary = useMemo(() => {
    const seats = rows.reduce((s, e) => s + e.capacity, 0);
    const sold = rows.reduce((s, e) => s + e.ticketsSold, 0);
    return {
      count: rows.length,
      revenue: rows.reduce((s, e) => s + e.revenue, 0),
      fill: seats ? (sold / seats) * 100 : 0,
    };
  }, [rows]);

  const activeFilters = (status !== 'all' ? 1 : 0) + (category !== 'all' ? 1 : 0);

  const exportCsv = () => {
    if (!rows.length) return toast.warn('Nothing to export with these filters.');
    downloadCsv(
      `events-${new Date().toISOString().slice(0, 10)}.csv`,
      rows.map((e) => ({
        Title: e.title,
        Category: e.category,
        Status: e.status,
        Starts: formatDateTime(e.startAt),
        Venue: e.venue?.name ?? '',
        City: e.venue?.city ?? '',
        Capacity: e.capacity,
        Sold: e.ticketsSold,
        Revenue: e.revenue,
      })),
    );
    toast.success(`Exported ${rows.length} events.`);
  };

  return (
    <div className="animate-fade-up mx-auto max-w-[1400px]">
      <PageHeader
        title="Events"
        subtitle={
          events.loading
            ? 'Loading your event portfolio…'
            : `${number(summary.count)} events · ${money(summary.revenue)} booked · ${percent(summary.fill)} of seats filled`
        }
        actions={
          <>
            <SegmentedControl options={VIEWS} value={view} onChange={setView} />
            <Button variant="outline" icon={Download} onClick={exportCsv}>
              <span className="hidden sm:inline">Export</span>
            </Button>
            {canManage && (
              <Button icon={Plus} onClick={() => navigate('/events/new')}>
                New event
              </Button>
            )}
          </>
        }
      />

      {/* Filter bar — one row above the content */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="min-w-[220px] flex-1">
          <Input
            icon={Search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events, venues, tags…"
          />
        </div>

        <Button
          variant={activeFilters ? 'quiet' : 'outline'}
          icon={SlidersHorizontal}
          onClick={() => setShowFilters((f) => !f)}
        >
          Filters
          {activeFilters > 0 && (
            <span className="ml-0.5 rounded-full bg-brand px-1.5 text-[10px] text-brand-ink">{activeFilters}</span>
          )}
        </Button>

        {showFilters && (
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full sm:w-40">
              <option value="all">Any status</option>
              {EVENT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
            <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full sm:w-44">
              <option value="all">Any category</option>
              {EVENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            {activeFilters > 0 && (
              <Button
                variant="ghost"
                size="sm"
                icon={X}
                onClick={() => {
                  setStatus('all');
                  setCategory('all');
                }}
              >
                Clear
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Content */}
      {events.error ? (
        <Card>
          <ErrorState error={events.error} onRetry={events.reload} />
        </Card>
      ) : events.loading && !events.data ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[290px]" rounded="rounded-2xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card className="grid-veil relative overflow-hidden">
          <EmptyState
            icon={CalendarDays}
            title="No events match this view"
            description={
              search || activeFilters
                ? 'Try loosening the search or clearing a filter.'
                : 'Create your first event and it will show up here with live ticket numbers.'
            }
            action={
              search || activeFilters ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch('');
                    setStatus('all');
                    setCategory('all');
                  }}
                >
                  Reset filters
                </Button>
              ) : (
                canManage && (
                  <Button icon={Plus} onClick={() => navigate('/events/new')}>
                    Create an event
                  </Button>
                )
              )
            }
          />
        </Card>
      ) : view === 'calendar' ? (
        <CalendarView events={rows} />
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left">
              <thead>
                <tr className="border-b border-line bg-surface-2 text-[11.5px] tracking-wide text-ink-3 uppercase">
                  <th className="px-5 py-2.5 font-semibold">Event</th>
                  <th className="px-3 py-2.5 font-semibold">When</th>
                  <th className="px-3 py-2.5 font-semibold">Venue</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 font-semibold">Seats</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((event) => (
                  <tr
                    key={event.id}
                    onClick={() => navigate(`/events/${event.id}`)}
                    className="cursor-pointer border-b border-line last:border-0 hover:bg-surface-2"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: event.coverColor }} />
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-medium text-ink">{event.title}</p>
                          <p className="text-[11.5px] text-ink-3">{event.category}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <p className="tabular text-[12.5px] text-ink-2">{formatDate(event.startAt)}</p>
                      <p className="text-[11.5px] text-ink-3">{countdown(event.startAt)}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="max-w-[180px] truncate text-[12.5px] text-ink-2">
                        {event.venue?.name ?? 'Venue TBC'}
                      </p>
                      <p className="text-[11.5px] text-ink-3">{event.venue?.city ?? '—'}</p>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={toneFor(EVENT_STATUSES, event.status)}>
                        {labelFor(EVENT_STATUSES, event.status)}
                      </Badge>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <ProgressBar
                          value={event.ticketsSold}
                          max={Math.max(1, event.capacity)}
                          color={event.coverColor}
                          height={5}
                          className="w-14"
                          label={`${event.title} fill`}
                        />
                        <span className="tabular text-[11.5px] whitespace-nowrap text-ink-3">
                          {number(event.ticketsSold)}/{number(event.capacity)}
                        </span>
                      </div>
                    </td>
                    <td className="tabular px-5 py-3 text-right text-[13px] font-semibold text-ink">
                      {money(event.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {rows.length > 0 && view !== 'calendar' && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-ink-3">
          <span className="inline-flex items-center gap-1.5">
            <Ticket size={13} /> {number(rows.reduce((s, e) => s + e.ticketsSold, 0))} tickets issued
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Users size={13} /> {number(rows.reduce((s, e) => s + e.registrationCount, 0))} registrations across{' '}
            {number(rows.length)} events
          </span>
        </div>
      )}
    </div>
  );
}
