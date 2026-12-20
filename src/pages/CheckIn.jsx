import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, QrCode, RotateCcw, ScanLine, UserCheck, XCircle } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync } from '../hooks/useAsync.js';
import { useToast } from '../context/AppProviders.jsx';
import { PageHeader } from '../components/AppShell.jsx';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  ProgressBar,
  Select,
  Skeleton,
  cx,
} from '../components/ui.jsx';
import { Gauge } from '../components/charts.jsx';
import { REGISTRATION_STATUSES, labelFor, toneFor } from '../lib/constants.js';
import { formatTime, money, number, percent, relativeTime } from '../lib/format.js';

export default function CheckIn() {
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const eventId = params.get('eventId') || '';

  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [log, setLog] = useState([]);
  const inputRef = useRef(null);

  const events = useAsync((signal) => api.events.list({}, signal), []);
  const registrations = useAsync(
    (signal) => api.registrations.list({ eventId }, signal),
    [eventId],
    { skip: false },
  );

  const rows = registrations.data?.registrations ?? [];
  const activeEvent = (events.data?.events ?? []).find((e) => e.id === eventId);

  const stats = useMemo(() => {
    const active = rows.filter((r) => r.status !== 'cancelled');
    const inCount = active.filter((r) => r.checkedIn).length;
    return {
      expected: active.length,
      arrived: inCount,
      rate: active.length ? (inCount / active.length) * 100 : 0,
      tickets: active.reduce((s, r) => s + r.tickets, 0),
    };
  }, [rows]);

  useEffect(() => inputRef.current?.focus(), [eventId]);

  const setEvent = (value) => {
    const next = new URLSearchParams(params);
    if (value) next.set('eventId', value);
    else next.delete('eventId');
    setParams(next, { replace: true });
  };

  const scan = async (e) => {
    e?.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;

    setBusy(true);
    try {
      const { registration } = await api.registrations.lookup(trimmed);

      if (eventId && registration.eventId !== eventId) {
        setResult({ kind: 'wrong-event', registration });
        toast.error(`That ticket belongs to ${registration.event?.title ?? 'another event'}.`);
      } else if (registration.status === 'cancelled') {
        setResult({ kind: 'cancelled', registration });
        toast.error('This registration was cancelled.');
      } else if (registration.checkedIn) {
        setResult({ kind: 'duplicate', registration });
        toast.warn(`${registration.attendeeName} already checked in ${relativeTime(registration.checkedInAt)}.`);
      } else {
        const { registration: updated } = await api.registrations.checkIn(registration.id, true);
        setResult({ kind: 'ok', registration: updated });
        setLog((entries) => [updated, ...entries].slice(0, 12));
        toast.success(`${updated.attendeeName} is in.`);
        registrations.reload();
      }
      setCode('');
    } catch (err) {
      setResult({ kind: 'not-found', message: err.message });
      toast.error(err.message);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const manualCheckIn = async (reg) => {
    try {
      const { registration } = await api.registrations.checkIn(reg.id, !reg.checkedIn);
      toast.success(`${registration.attendeeName} ${registration.checkedIn ? 'checked in' : 'checked out'}.`);
      registrations.reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const RESULT_STYLES = {
    ok: { tone: 'border-good/35 bg-good-soft', icon: CheckCircle2, color: 'text-good', label: 'Checked in' },
    duplicate: { tone: 'border-warn/35 bg-warn-soft', icon: RotateCcw, color: 'text-warn', label: 'Already checked in' },
    cancelled: { tone: 'border-critical/35 bg-critical-soft', icon: XCircle, color: 'text-critical', label: 'Cancelled ticket' },
    'wrong-event': { tone: 'border-critical/35 bg-critical-soft', icon: XCircle, color: 'text-critical', label: 'Wrong event' },
    'not-found': { tone: 'border-critical/35 bg-critical-soft', icon: XCircle, color: 'text-critical', label: 'Ticket not found' },
  };
  const style = result ? RESULT_STYLES[result.kind] : null;
  const notArrived = rows.filter((r) => !r.checkedIn && r.status !== 'cancelled');

  return (
    <div className="animate-fade-up mx-auto max-w-[1300px]">
      <PageHeader
        title="Check-in desk"
        subtitle={activeEvent ? activeEvent.title : 'Pick an event, then scan or type ticket codes'}
        badge={
          activeEvent && (
            <Badge tone="brand" dot>
              {formatTime(activeEvent.startAt)} start
            </Badge>
          )
        }
        actions={
          <Select value={eventId} onChange={(e) => setEvent(e.target.value)} className="w-full sm:w-64">
            <option value="">All events</option>
            {(events.data?.events ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </Select>
        }
      />

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[1fr_380px]">
        {/* Scanner */}
        <div className="space-y-3.5">
          <Card className="relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-[2px] bg-brand" />
            <div className="p-6 sm:p-8">
              <div className="mx-auto max-w-md text-center">
                <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand">
                  <QrCode size={26} strokeWidth={1.9} />
                </span>
                <h3 className="text-[17px] font-semibold text-ink">Scan a ticket</h3>
                <p className="mt-1.5 text-[13px] text-ink-3">
                  A barcode scanner types the code and presses Enter — this box is ready for it.
                </p>

                <form onSubmit={scan} className="mt-5 flex gap-2">
                  <Input
                    ref={inputRef}
                    icon={ScanLine}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="TKT-XXXX-XXXX"
                    className="font-mono tracking-wider"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <Button type="submit" loading={busy} disabled={!code.trim()}>
                    Check in
                  </Button>
                </form>
              </div>

              {result && (
                <div
                  className={cx(
                    'animate-pop-in mx-auto mt-6 flex max-w-md items-start gap-3 rounded-xl border px-4 py-3.5',
                    style.tone,
                  )}
                >
                  <style.icon size={19} strokeWidth={2.2} className={cx('mt-0.5 shrink-0', style.color)} />
                  <div className="min-w-0 flex-1 text-left">
                    <p className={cx('text-[13px] font-semibold', style.color)}>{style.label}</p>
                    {result.registration ? (
                      <>
                        <p className="mt-0.5 truncate text-[14px] font-semibold text-ink">
                          {result.registration.attendeeName}
                        </p>
                        <p className="truncate text-[12px] text-ink-3">
                          {result.registration.event?.title} · {result.registration.tickets} ticket
                          {result.registration.tickets === 1 ? '' : 's'} ·{' '}
                          <span className="font-mono">{result.registration.ticketCode}</span>
                        </p>
                      </>
                    ) : (
                      <p className="mt-0.5 text-[12.5px] text-ink-2">{result.message}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Not arrived yet"
              subtitle={`${number(notArrived.length)} still expected at the door`}
            />
            <div className="max-h-[420px] overflow-y-auto px-3 pb-4">
              {registrations.loading && !registrations.data ? (
                <div className="space-y-2 px-2">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Skeleton key={i} className="h-12" />
                  ))}
                </div>
              ) : notArrived.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="Everyone is in"
                  description="No outstanding attendees for this selection."
                />
              ) : (
                notArrived.slice(0, 50).map((reg) => (
                  <div key={reg.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2">
                    <Avatar name={reg.attendeeName} color={reg.event?.coverColor} size={30} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-ink">{reg.attendeeName}</p>
                      <p className="truncate font-mono text-[11px] text-ink-3">{reg.ticketCode}</p>
                    </div>
                    <Badge tone={toneFor(REGISTRATION_STATUSES, reg.status)}>
                      {labelFor(REGISTRATION_STATUSES, reg.status)}
                    </Badge>
                    <Button variant="outline" size="sm" icon={UserCheck} onClick={() => manualCheckIn(reg)}>
                      In
                    </Button>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Live counters */}
        <div className="space-y-3.5">
          <Card>
            <CardHeader title="Door progress" subtitle="Updates as each ticket is scanned" />
            <div className="flex items-center gap-4 px-5 pb-5">
              <Gauge value={stats.rate} label="Arrival rate" color="var(--series-3)" size={96} />
              <div className="min-w-0 flex-1 space-y-2.5">
                <div>
                  <p className="tabular text-[22px] leading-none font-semibold text-ink">
                    {number(stats.arrived)}
                    <span className="text-[14px] font-medium text-ink-3"> / {number(stats.expected)}</span>
                  </p>
                  <p className="mt-1 text-[11.5px] text-ink-3">attendees through the door</p>
                </div>
                <ProgressBar
                  value={stats.arrived}
                  max={Math.max(1, stats.expected)}
                  color="var(--series-3)"
                  label="Arrival progress"
                />
                <p className="text-[11.5px] text-ink-3">{percent(stats.rate, 1)} arrival rate</p>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Just checked in" subtitle="This session" />
            <div className="space-y-1 px-3 pb-4">
              {log.length === 0 ? (
                <p className="px-2 py-6 text-center text-[12.5px] text-ink-3">
                  Scans from this session appear here.
                </p>
              ) : (
                log.map((reg, i) => (
                  <div
                    key={`${reg.id}-${i}`}
                    className="animate-slide-in flex items-center gap-2.5 rounded-lg px-2 py-2"
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-good-soft text-good">
                      <CheckCircle2 size={14} strokeWidth={2.4} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-ink">{reg.attendeeName}</p>
                      <p className="truncate text-[11px] text-ink-3">{reg.event?.title}</p>
                    </div>
                    <span className="shrink-0 text-[11px] text-ink-3">{formatTime(reg.checkedInAt)}</span>
                  </div>
                ))
              )}
            </div>
          </Card>

          {activeEvent && (
            <Card>
              <CardHeader title="Event snapshot" />
              <div className="space-y-2 px-5 pb-5 text-[12.5px]">
                {[
                  ['Capacity', number(activeEvent.capacity)],
                  ['Tickets issued', number(stats.tickets)],
                  ['Revenue', money(activeEvent.revenue)],
                  ['Venue', activeEvent.venue?.name ?? 'Online / TBC'],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3">
                    <span className="shrink-0 text-ink-3">{label}</span>
                    <span className="tabular truncate font-semibold text-ink">{value}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
