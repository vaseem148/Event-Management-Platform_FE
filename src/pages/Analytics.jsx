import { useMemo, useState } from 'react';
import { Download, TrendingUp } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync } from '../hooks/useAsync.js';
import { useToast } from '../context/AppProviders.jsx';
import { PageHeader } from '../components/AppShell.jsx';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  SegmentedControl,
  Skeleton,
  cx,
} from '../components/ui.jsx';
import { BarChart, ColumnChart, Donut, Funnel, Legend, TrendChart } from '../components/charts.jsx';
import {
  downloadCsv,
  formatDay,
  money,
  moneyCompact,
  number,
  numberCompact,
  percent,
} from '../lib/format.js';

const RANGES = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: '180', label: '6 months' },
];

/** A table view is always available alongside the charts — identity is never colour-alone. */
function DataTable({ columns, rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] text-left">
        <thead>
          <tr className="border-y border-line bg-surface-2 text-[11.5px] tracking-wide text-ink-3 uppercase">
            {columns.map((col) => (
              <th key={col.key} className={cx('px-4 py-2 font-semibold', col.align === 'right' && 'text-right')}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-line last:border-0">
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cx(
                    'px-4 py-2 text-[12.5px] text-ink-2',
                    col.align === 'right' && 'tabular text-right font-medium text-ink',
                  )}
                >
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Analytics() {
  const { toast } = useToast();
  const [range, setRange] = useState('90');
  const [tableView, setTableView] = useState(false);

  const overview = useAsync((signal) => api.stats.overview({ days: range }, signal), [range]);
  const timeseries = useAsync((signal) => api.stats.timeseries({ days: range }, signal), [range]);
  const categories = useAsync((signal) => api.stats.categories(signal), []);
  const funnel = useAsync((signal) => api.stats.funnel(signal), []);
  const topEvents = useAsync((signal) => api.stats.topEvents({ limit: 10 }, signal), []);

  const series = timeseries.data?.series ?? [];
  const categoryRows = categories.data?.categories ?? [];
  const totals = overview.data?.totals;

  const revenueSeries = useMemo(() => [{ key: 'revenue', label: 'Revenue', color: 'var(--series-1)', format: money }], []);
  const signupSeries = useMemo(
    () => [{ key: 'registrations', label: 'Registrations', color: 'var(--series-3)', format: number }],
    [],
  );

  /** Registrations rolled up per weekday — shows when people actually book. */
  const byWeekday = useMemo(() => {
    const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const buckets = names.map((day) => ({ day, registrations: 0 }));
    for (const row of series) buckets[new Date(row.date).getDay()].registrations += row.registrations;
    return buckets;
  }, [series]);

  const categoryColors = useMemo(
    () => categoryRows.map((row, i) => ({ ...row, color: `var(--series-${(i % 8) + 1})` })),
    [categoryRows],
  );

  const exportAll = () => {
    if (!series.length) return toast.warn('Nothing to export yet.');
    downloadCsv(
      `analytics-${range}d-${new Date().toISOString().slice(0, 10)}.csv`,
      series.map((row) => ({
        Date: row.date,
        Registrations: row.registrations,
        Tickets: row.tickets,
        Revenue: row.revenue,
      })),
    );
    toast.success('Daily numbers exported.');
  };

  const loading = timeseries.loading && !timeseries.data;

  return (
    <div className="animate-fade-up mx-auto max-w-[1400px]">
      <PageHeader
        title="Analytics"
        subtitle="Where the money and the attendance actually come from."
        badge={totals && <Badge tone="brand">{money(totals.revenue)} lifetime</Badge>}
        actions={
          <>
            <SegmentedControl options={RANGES} value={range} onChange={setRange} />
            <SegmentedControl
              options={[
                { value: 'chart', label: 'Charts' },
                { value: 'table', label: 'Table' },
              ]}
              value={tableView ? 'table' : 'chart'}
              onChange={(v) => setTableView(v === 'table')}
            />
            <Button variant="outline" icon={Download} onClick={exportAll}>
              <span className="hidden sm:inline">Export</span>
            </Button>
          </>
        }
      />

      {timeseries.error ? (
        <Card>
          <ErrorState error={timeseries.error} onRetry={timeseries.reload} />
        </Card>
      ) : (
        <div className="space-y-3.5">
          {/* Two measures, two charts — never a second y-axis. */}
          <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
            <Card>
              <CardHeader
                title="Revenue booked per day"
                subtitle={`Rupees collected across the last ${range} days`}
              />
              <div className="px-2 pb-4">
                {loading ? (
                  <Skeleton className="mx-3 h-[240px]" />
                ) : tableView ? (
                  <div className="max-h-[240px] overflow-y-auto">
                    <DataTable
                      columns={[
                        { key: 'date', label: 'Date', render: (r) => formatDay(r.date) },
                        { key: 'revenue', label: 'Revenue', align: 'right', render: (r) => money(r.revenue) },
                      ]}
                      rows={[...series].reverse().filter((r) => r.revenue > 0)}
                    />
                  </div>
                ) : (
                  <TrendChart
                    data={series}
                    series={revenueSeries}
                    height={240}
                    formatX={formatDay}
                    formatValue={moneyCompact}
                    emptyLabel="No revenue in this window"
                  />
                )}
              </div>
            </Card>

            <Card>
              <CardHeader title="Registrations per day" subtitle="Sign-up volume, same window" />
              <div className="px-2 pb-4">
                {loading ? (
                  <Skeleton className="mx-3 h-[240px]" />
                ) : tableView ? (
                  <div className="max-h-[240px] overflow-y-auto">
                    <DataTable
                      columns={[
                        { key: 'date', label: 'Date', render: (r) => formatDay(r.date) },
                        { key: 'registrations', label: 'Sign-ups', align: 'right' },
                        { key: 'tickets', label: 'Tickets', align: 'right' },
                      ]}
                      rows={[...series].reverse().filter((r) => r.registrations > 0)}
                    />
                  </div>
                ) : (
                  <TrendChart
                    data={series}
                    series={signupSeries}
                    height={240}
                    formatX={formatDay}
                    formatValue={numberCompact}
                    emptyLabel="No sign-ups in this window"
                  />
                )}
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2 xl:grid-cols-3">
            <Card>
              <CardHeader title="Tickets by category" subtitle="Which formats sell" />
              <div className="px-5 pb-5">
                {categories.loading && !categories.data ? (
                  <Skeleton className="h-[220px]" />
                ) : categoryRows.length === 0 ? (
                  <EmptyState icon={TrendingUp} title="No category data yet" />
                ) : tableView ? (
                  <DataTable
                    columns={[
                      { key: 'category', label: 'Category' },
                      { key: 'events', label: 'Events', align: 'right' },
                      { key: 'tickets', label: 'Tickets', align: 'right' },
                    ]}
                    rows={categoryRows}
                  />
                ) : (
                  <BarChart
                    data={categoryColors}
                    labelKey="category"
                    valueKey="tickets"
                    colorKey="color"
                    formatValue={number}
                  />
                )}
              </div>
            </Card>

            <Card>
              <CardHeader title="Revenue mix" subtitle="Share of rupees by category" />
              <div className="px-5 pb-5">
                {categories.loading && !categories.data ? (
                  <Skeleton className="h-[220px]" />
                ) : categoryRows.length === 0 ? (
                  <EmptyState icon={TrendingUp} title="No revenue data yet" />
                ) : (
                  <Donut
                    data={categoryColors.filter((r) => r.revenue > 0)}
                    labelKey="category"
                    valueKey="revenue"
                    centerLabel="total"
                    centerValue={moneyCompact(categoryRows.reduce((s, r) => s + r.revenue, 0))}
                  />
                )}
              </div>
            </Card>

            <Card className="lg:col-span-2 xl:col-span-1">
              <CardHeader title="Attendance funnel" subtitle="Seats offered through to doors walked" />
              <div className="px-5 pb-5">
                {funnel.loading && !funnel.data ? (
                  <Skeleton className="h-[220px]" />
                ) : (
                  <Funnel stages={funnel.data?.stages ?? []} formatValue={number} />
                )}
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[1fr_1.4fr]">
            <Card>
              <CardHeader
                title="When people book"
                subtitle="Registrations rolled up by weekday"
                action={<Legend items={[{ label: 'Registrations', color: 'var(--series-1)' }]} />}
              />
              <div className="px-5 pb-5">
                {loading ? (
                  <Skeleton className="h-[200px]" />
                ) : (
                  <>
                    <ColumnChart
                      data={byWeekday}
                      labelKey="day"
                      valueKey="registrations"
                      color="var(--series-1)"
                      formatValue={number}
                      height={190}
                    />
                    <div className="mt-2 flex justify-between">
                      {byWeekday.map((row) => (
                        <span key={row.day} className="flex-1 text-center text-[10.5px] text-ink-3">
                          {row.day}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader title="Event leaderboard" subtitle="Every event ranked by revenue" />
              {topEvents.loading && !topEvents.data ? (
                <div className="space-y-2 px-5 pb-5">
                  {Array.from({ length: 6 }, (_, i) => (
                    <Skeleton key={i} className="h-10" />
                  ))}
                </div>
              ) : (
                <DataTable
                  columns={[
                    {
                      key: 'title',
                      label: 'Event',
                      render: (row) => (
                        <span className="flex items-center gap-2">
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: row.coverColor }} />
                          <span className="max-w-[210px] truncate font-medium text-ink">{row.title}</span>
                        </span>
                      ),
                    },
                    { key: 'category', label: 'Category' },
                    { key: 'tickets', label: 'Tickets', align: 'right', render: (r) => number(r.tickets) },
                    { key: 'fillRate', label: 'Fill', align: 'right', render: (r) => percent(r.fillRate) },
                    { key: 'revenue', label: 'Revenue', align: 'right', render: (r) => money(r.revenue) },
                  ]}
                  rows={topEvents.data?.events ?? []}
                />
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
