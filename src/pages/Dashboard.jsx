import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CircleAlert,
  IndianRupee,
  ListChecks,
  Plus,
  Ticket,
  Users,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync, useCountUp } from '../hooks/useAsync.js';
import { useAuth } from '../context/AppProviders.jsx';
import { PageHeader } from '../components/AppShell.jsx';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  ProgressBar,
  SegmentedControl,
  Skeleton,
  cx,
} from '../components/ui.jsx';
import { Donut, Funnel, Gauge, TrendChart } from '../components/charts.jsx';
import {
  countdown,
  formatDay,
  formatDateTime,
  money,
  moneyCompact,
  number,
  numberCompact,
  percent,
} from '../lib/format.js';
import { EVENT_STATUSES, labelFor, toneFor } from '../lib/constants.js';

const RANGES = [
  { value: '7', label: '7d' },
  { value: '30', label: '30d' },
  { value: '90', label: '90d' },
];

function KpiTile({ label, value, delta, icon: Icon, format, accent, invertDelta = false }) {
  const animated = useCountUp(value);
  const positive = delta > 0;
  const good = invertDelta ? !positive : positive;
  const DeltaIcon = positive ? ArrowUpRight : ArrowDownRight;

  return (
    <Card className="group relative overflow-hidden p-5">
      <div
        className="absolute inset-x-0 top-0 h-[2px] opacity-70 transition-opacity group-hover:opacity-100"
        style={{ background: accent }}
      />
      <div className="flex items-start justify-between gap-3">
        <p className="text-[12.5px] font-medium text-ink-2">{label}</p>
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
          style={{ background: `color-mix(in srgb, ${accent} 14%, transparent)`, color: accent }}
        >
          <Icon size={15} strokeWidth={2.2} />
        </span>
      </div>
      <p className="tabular mt-3 text-[27px] leading-none font-semibold tracking-[-0.02em] text-ink">
        {format(animated)}
      </p>
      {delta !== undefined && (
        <div className="mt-2.5 flex items-center gap-1.5">
          <span
            className={cx(
              'inline-flex items-center gap-0.5 text-[12px] font-semibold',
              delta === 0 ? 'text-ink-3' : good ? 'text-good' : 'text-critical',
            )}
          >
            {delta !== 0 && <DeltaIcon size={13} strokeWidth={2.6} />}
            {Math.abs(delta)}%
          </span>
          <span className="text-[12px] text-ink-3">vs previous period</span>
        </div>
      )}
    </Card>
  );
}

function KpiSkeleton() {
  return (
    <Card className="p-5">
      <Skeleton className="h-3.5 w-24" />
      <Skeleton className="mt-4 h-7 w-32" />
      <Skeleton className="mt-3 h-3 w-36" />
    </Card>
  );
}

export default function Dashboard() {
  const { user, canManage } = useAuth();
  const navigate = useNavigate();
  const [range, setRange] = useState('30');

  const overview = useAsync((signal) => api.stats.overview({ days: range }, signal), [range]);
  const timeseries = useAsync((signal) => api.stats.timeseries({ days: range }, signal), [range]);
  const categories = useAsync((signal) => api.stats.categories(signal), []);
  const funnel = useAsync((signal) => api.stats.funnel(signal), []);
  const topEvents = useAsync((signal) => api.stats.topEvents({ limit: 5 }, signal), []);
  const upcoming = useAsync(
    (signal) => api.events.list({ status: 'published', from: new Date().toISOString() }, signal),
    [],
  );
  const openTasks = useAsync((signal) => api.tasks.list({ status: 'todo' }, signal), []);

  const kpis = overview.data?.kpis;
  const totals = overview.data?.totals;

  const trendSeries = useMemo(
    () => [
      { key: 'registrations', label: 'Registrations', color: 'var(--series-1)', format: number },
      { key: 'tickets', label: 'Tickets', color: 'var(--series-3)', format: number },
    ],
    [],
  );

  const statusBreakdown = useMemo(() => {
    const rows = topEvents.data?.events ?? [];
    if (!rows.length) return [];
    const counts = new Map();
    for (const row of rows) counts.set(row.category, (counts.get(row.category) || 0) + row.tickets);
    return [...counts.entries()]
      .map(([category, tickets], i) => ({ category, tickets, color: `var(--series-${(i % 8) + 1})` }))
      .sort((a, b) => b.tickets - a.tickets);
  }, [topEvents.data]);

  const nextEvents = (upcoming.data?.events ?? []).slice(0, 4);
  const urgentTasks = (openTasks.data?.tasks ?? []).filter((t) => t.priority === 'high').slice(0, 4);
  const firstName = user?.name?.split(' ')[0] ?? 'there';

  return (
    <div className="animate-fade-up mx-auto max-w-[1400px]">
      <PageHeader
        title={`Good to see you, ${firstName}`}
        subtitle="Here is how your events are tracking right now."
        badge={
          totals?.liveNow > 0 && (
            <Badge tone="brand" dot>
              {totals.liveNow} live now
            </Badge>
          )
        }
        actions={
          <>
            <SegmentedControl options={RANGES} value={range} onChange={setRange} />
            {canManage && (
              <Button icon={Plus} onClick={() => navigate('/events/new')}>
                New event
              </Button>
            )}
          </>
        }
      />

      {/* KPI row */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {overview.loading && !kpis ? (
          Array.from({ length: 4 }, (_, i) => <KpiSkeleton key={i} />)
        ) : overview.error ? (
          <Card className="sm:col-span-2 xl:col-span-4">
            <ErrorState error={overview.error} onRetry={overview.reload} />
          </Card>
        ) : (
          <>
            <KpiTile
              label="Revenue booked"
              value={kpis.revenue.value}
              delta={kpis.revenue.delta}
              icon={IndianRupee}
              accent="var(--series-1)"
              format={(v) => money(v)}
            />
            <KpiTile
              label="New registrations"
              value={kpis.registrations.value}
              delta={kpis.registrations.delta}
              icon={Ticket}
              accent="var(--series-3)"
              format={(v) => number(Math.round(v))}
            />
            <KpiTile
              label="Tickets issued"
              value={kpis.ticketsSold.value}
              delta={kpis.ticketsSold.delta}
              icon={Users}
              accent="var(--series-2)"
              format={(v) => number(Math.round(v))}
            />
            <KpiTile
              label="Seats filled"
              value={kpis.seatFillRate.value}
              icon={CalendarDays}
              accent="var(--series-7)"
              format={(v) => percent(v, 1)}
            />
          </>
        )}
      </div>

      {/* Trend + health */}
      <div className="mt-3.5 grid grid-cols-1 gap-3.5 xl:grid-cols-[1.65fr_1fr]">
        <Card>
          <CardHeader
            title="Registration flow"
            subtitle={`Daily sign-ups and tickets over the last ${range} days`}
            action={
              <div className="flex items-center gap-3.5">
                {trendSeries.map((s) => (
                  <span key={s.key} className="inline-flex items-center gap-1.5 text-[12px] text-ink-2">
                    <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                    {s.label}
                  </span>
                ))}
              </div>
            }
          />
          <div className="px-2 pb-4">
            {timeseries.loading && !timeseries.data ? (
              <Skeleton className="mx-3 h-[260px]" />
            ) : (
              <TrendChart
                data={timeseries.data?.series ?? []}
                series={trendSeries}
                formatX={(v, long) => (long ? formatDateTime(v).split(' ·')[0] : formatDay(v))}
                formatValue={numberCompact}
              />
            )}
          </div>
        </Card>

        <Card className="flex flex-col">
          <CardHeader title="Operational health" subtitle="Where the whole portfolio stands today" />
          <div className="flex-1 space-y-4 px-5 pb-5">
            {overview.loading && !totals ? (
              <Skeleton className="h-[236px]" />
            ) : (
              <>
                <div className="flex items-center gap-4 rounded-xl bg-surface-2 p-4">
                  <Gauge value={totals.checkInRate} label="Check-in rate" color="var(--series-3)" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-ink">Check-in rate</p>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-ink-3">
                      {number(totals.attendees)} tickets issued across {number(totals.events)} events.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { label: 'Published', value: totals.published, tone: 'text-good' },
                    { label: 'Drafts', value: totals.drafts, tone: 'text-ink-2' },
                    { label: 'Upcoming', value: totals.upcoming, tone: 'text-brand' },
                    { label: 'Open tasks', value: totals.openTasks, tone: 'text-warn' },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-xl border border-line px-3.5 py-3">
                      <p className={cx('tabular text-[19px] leading-none font-semibold', stat.tone)}>
                        {number(stat.value)}
                      </p>
                      <p className="mt-1.5 text-[11.5px] text-ink-3">{stat.label}</p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-line px-4 py-3.5">
                  <div className="flex items-baseline justify-between">
                    <p className="text-[12.5px] font-medium text-ink-2">Lifetime revenue</p>
                    <p className="tabular text-[15px] font-semibold text-ink">{money(totals.revenue)}</p>
                  </div>
                  <ProgressBar
                    className="mt-2.5"
                    value={totals.revenue}
                    max={Math.max(totals.revenue * 1.25, 1)}
                    color="var(--series-1)"
                    label="Lifetime revenue"
                  />
                </div>
              </>
            )}
          </div>
        </Card>
      </div>

      {/* Funnel + mix + upcoming */}
      <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader title="Attendance funnel" subtitle="Seats offered through to doors walked" />
          <div className="px-5 pb-5">
            {funnel.loading && !funnel.data ? (
              <Skeleton className="h-[180px]" />
            ) : (
              <Funnel stages={funnel.data?.stages ?? []} formatValue={number} />
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Ticket mix" subtitle="Which categories are actually selling" />
          <div className="px-5 pb-5">
            {topEvents.loading && !topEvents.data ? (
              <Skeleton className="h-[180px]" />
            ) : statusBreakdown.length ? (
              <Donut
                data={statusBreakdown}
                labelKey="category"
                valueKey="tickets"
                centerLabel="tickets"
                centerValue={numberCompact(statusBreakdown.reduce((s, r) => s + r.tickets, 0))}
              />
            ) : (
              <EmptyState icon={Ticket} title="No ticket data yet" description="Publish an event to start tracking." />
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2 xl:col-span-1">
          <CardHeader
            title="Next up"
            subtitle="Events on the near horizon"
            action={
              <Link to="/events" className="text-[12.5px] font-semibold text-brand hover:underline">
                All events
              </Link>
            }
          />
          <div className="space-y-1 px-3 pb-4">
            {upcoming.loading && !upcoming.data ? (
              Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-16 w-full" />)
            ) : nextEvents.length ? (
              nextEvents.map((event) => (
                <Link
                  key={event.id}
                  to={`/events/${event.id}`}
                  className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-surface-2"
                >
                  <span
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[11px] font-bold text-white"
                    style={{ background: event.coverColor }}
                  >
                    <span className="text-center leading-tight">
                      {formatDay(event.startAt).split(' ')[0]}
                      <br />
                      <span className="text-[9px] font-semibold opacity-90">
                        {formatDay(event.startAt).split(' ')[1]}
                      </span>
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium text-ink">{event.title}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-ink-3">
                      {countdown(event.startAt)} · {event.venue?.city ?? 'Venue TBC'}
                    </span>
                    <ProgressBar
                      className="mt-1.5"
                      height={3}
                      value={event.ticketsSold}
                      max={event.capacity}
                      color={event.coverColor}
                      label={`${event.title} fill rate`}
                    />
                  </span>
                  <span className="tabular shrink-0 text-right">
                    <span className="block text-[12.5px] font-semibold text-ink">
                      {percent(event.fillRate * 100)}
                    </span>
                    <span className="block text-[11px] text-ink-3">{number(event.seatsLeft)} left</span>
                  </span>
                </Link>
              ))
            ) : (
              <EmptyState
                icon={CalendarDays}
                title="Nothing scheduled"
                description="Your calendar is clear from here on."
                action={
                  canManage && (
                    <Button icon={Plus} onClick={() => navigate('/events/new')}>
                      Create an event
                    </Button>
                  )
                }
              />
            )}
          </div>
        </Card>
      </div>

      {/* Leaderboard + tasks */}
      <div className="mt-3.5 grid grid-cols-1 gap-3.5 xl:grid-cols-[1.6fr_1fr]">
        <Card className="overflow-hidden">
          <CardHeader title="Top performing events" subtitle="Ranked by revenue booked" />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="border-y border-line bg-surface-2 text-[11.5px] tracking-wide text-ink-3 uppercase">
                  <th className="px-5 py-2.5 font-semibold">Event</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Tickets</th>
                  <th className="px-3 py-2.5 font-semibold">Fill</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {topEvents.loading && !topEvents.data
                  ? Array.from({ length: 5 }, (_, i) => (
                      <tr key={i}>
                        <td colSpan={5} className="px-5 py-2">
                          <Skeleton className="h-9 w-full" />
                        </td>
                      </tr>
                    ))
                  : (topEvents.data?.events ?? []).map((event) => (
                      <tr key={event.id} className="border-b border-line last:border-0 hover:bg-surface-2">
                        <td className="px-5 py-3">
                          <Link to={`/events/${event.id}`} className="flex items-center gap-2.5 group">
                            <span
                              className="h-7 w-1 shrink-0 rounded-full"
                              style={{ background: event.coverColor }}
                            />
                            <span className="min-w-0">
                              <span className="block truncate text-[13px] font-medium text-ink group-hover:text-brand">
                                {event.title}
                              </span>
                              <span className="block text-[11.5px] text-ink-3">{event.category}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone={toneFor(EVENT_STATUSES, event.status)}>
                            {labelFor(EVENT_STATUSES, event.status)}
                          </Badge>
                        </td>
                        <td className="tabular px-3 py-3 text-right text-[13px] text-ink-2">
                          {number(event.tickets)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <ProgressBar
                              value={event.fillRate}
                              color={event.coverColor}
                              height={5}
                              className="w-16"
                              label={`${event.title} fill`}
                            />
                            <span className="tabular text-[11.5px] text-ink-3">{percent(event.fillRate)}</span>
                          </div>
                        </td>
                        <td className="tabular px-5 py-3 text-right text-[13px] font-semibold text-ink">
                          {moneyCompact(event.revenue)}
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Needs attention"
            subtitle="High-priority run-sheet items still open"
            action={
              <Link to="/tasks" className="text-[12.5px] font-semibold text-brand hover:underline">
                Run sheet
              </Link>
            }
          />
          <div className="space-y-1.5 px-3 pb-4">
            {openTasks.loading && !openTasks.data ? (
              Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-14 w-full" />)
            ) : urgentTasks.length ? (
              urgentTasks.map((task) => (
                <div key={task.id} className="flex items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-surface-2">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-critical-soft text-critical">
                    <CircleAlert size={14} strokeWidth={2.3} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-ink">{task.title}</p>
                    <p className="mt-0.5 truncate text-[11.5px] text-ink-3">
                      {task.event?.title ?? 'Unassigned event'} · due {formatDay(task.dueAt)}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <EmptyState
                icon={ListChecks}
                title="Nothing urgent"
                description="No high-priority tasks are open right now."
              />
            )}
            <Link
              to="/tasks"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-strong py-2.5 text-[12.5px] font-medium text-ink-2 transition-colors hover:border-brand hover:text-brand"
            >
              Open the full run sheet <ArrowRight size={13} />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
