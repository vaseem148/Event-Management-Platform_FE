import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cx } from './ui.jsx';
import { numberCompact } from '../lib/format.js';

/** Measures a container so charts render at real pixel width (no viewBox stretch). */
function useMeasure() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(node);
    setWidth(node.getBoundingClientRect().width);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}

/** "Nice" axis ceiling so ticks land on round numbers. */
function niceMax(value) {
  if (value <= 0) return 10;
  const exponent = Math.floor(Math.log10(value));
  const base = Math.pow(10, exponent);
  const scaled = value / base;
  const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
  return step * base;
}

const ticksFor = (max, count = 4) => Array.from({ length: count + 1 }, (_, i) => (max / count) * i);

/* ------------------------------------------------------------- tooltip ---- */

function ChartTooltip({ x, y, containerWidth, title, rows }) {
  const width = 172;
  const left = Math.min(Math.max(8, x - width / 2), Math.max(8, containerWidth - width - 8));
  return (
    <div
      className="pointer-events-none absolute z-20 rounded-xl border border-line bg-surface px-3 py-2.5 shadow-pop"
      style={{ left, top: Math.max(4, y - 14), width }}
    >
      <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-ink-3 uppercase">{title}</p>
      {rows.map((row) => (
        <div key={row.label} className="flex items-center gap-2 py-0.5">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: row.color }} />
          <span className="flex-1 text-[12px] text-ink-2">{row.label}</span>
          <span className="tabular text-[12px] font-semibold text-ink">{row.value}</span>
        </div>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- legend ---- */

export function Legend({ items, className }) {
  if (items.length < 2) return null;
  return (
    <div className={cx('flex flex-wrap items-center gap-x-4 gap-y-1.5', className)}>
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5 text-[12px] text-ink-2">
          <span className="h-2 w-2 rounded-full" style={{ background: item.color }} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------- trend chart ---- */

/**
 * Area + line over time. One y-scale only — a second measure of a different
 * scale gets its own chart, never a second axis.
 */
export function TrendChart({
  data,
  series,
  height = 260,
  xKey = 'date',
  formatX = (v) => v,
  formatValue = (v) => numberCompact(v),
  emptyLabel = 'No activity in this window',
}) {
  const [ref, width] = useMeasure();
  const [hover, setHover] = useState(null);
  const gradientId = useRef(`grad-${Math.random().toString(36).slice(2, 9)}`).current;

  const pad = { top: 16, right: 12, bottom: 26, left: 44 };
  const plotW = Math.max(0, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;

  const max = useMemo(() => {
    const peak = Math.max(0, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)));
    return niceMax(peak || 1);
  }, [data, series]);

  const xAt = useCallback(
    (i) => (data.length <= 1 ? plotW / 2 : (i / (data.length - 1)) * plotW),
    [data.length, plotW],
  );
  const yAt = useCallback((v) => plotH - ((Number(v) || 0) / max) * plotH, [plotH, max]);

  const paths = useMemo(() => {
    if (!plotW || !data.length) return [];
    return series.map((s) => {
      const points = data.map((d, i) => [xAt(i), yAt(d[s.key])]);
      const line = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
      const area = `${line} L${points.at(-1)[0].toFixed(1)},${plotH} L${points[0][0].toFixed(1)},${plotH} Z`;
      return { ...s, line, area, points };
    });
  }, [data, series, plotW, plotH, xAt, yAt]);

  const onMove = (event) => {
    if (!data.length || !plotW) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relative = event.clientX - rect.left - pad.left;
    const index = Math.round((relative / plotW) * (data.length - 1));
    const clamped = Math.min(data.length - 1, Math.max(0, index));
    setHover(Number.isFinite(clamped) ? clamped : null);
  };

  const total = data.reduce((sum, d) => sum + series.reduce((s, ser) => s + (Number(d[ser.key]) || 0), 0), 0);
  const xLabelEvery = Math.max(1, Math.ceil(data.length / (plotW > 560 ? 7 : 4)));

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <>
          <svg
            width={width}
            height={height}
            role="img"
            aria-label="Trend over time"
            onMouseMove={onMove}
            onMouseLeave={() => setHover(null)}
          >
            <defs>
              {series.map((s, i) => (
                <linearGradient key={s.key} id={`${gradientId}-${i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={s.color} stopOpacity="0.01" />
                </linearGradient>
              ))}
            </defs>

            <g transform={`translate(${pad.left},${pad.top})`}>
              {/* Recessive gridlines + y ticks */}
              {ticksFor(max).map((tick) => (
                <g key={tick}>
                  <line
                    x1={0}
                    x2={plotW}
                    y1={yAt(tick)}
                    y2={yAt(tick)}
                    stroke="var(--viz-grid)"
                    strokeWidth="1"
                  />
                  <text
                    x={-10}
                    y={yAt(tick)}
                    dy="0.32em"
                    textAnchor="end"
                    className="tabular"
                    fill="var(--viz-muted)"
                    fontSize="10.5"
                  >
                    {formatValue(tick)}
                  </text>
                </g>
              ))}

              {total === 0 ? (
                <text x={plotW / 2} y={plotH / 2} textAnchor="middle" fill="var(--viz-muted)" fontSize="12.5">
                  {emptyLabel}
                </text>
              ) : (
                paths.map((p, i) => (
                  <g key={p.key}>
                    <path d={p.area} fill={`url(#${gradientId}-${i})`} />
                    <path
                      d={p.line}
                      fill="none"
                      stroke={p.color}
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="animate-draw"
                      style={{ '--dash': 2400 }}
                    />
                  </g>
                ))
              )}

              {/* x labels */}
              {data.map((d, i) =>
                i % xLabelEvery === 0 || i === data.length - 1 ? (
                  <text
                    key={d[xKey]}
                    x={xAt(i)}
                    y={plotH + 17}
                    textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}
                    fill="var(--viz-muted)"
                    fontSize="10.5"
                  >
                    {formatX(d[xKey])}
                  </text>
                ) : null,
              )}

              {/* crosshair */}
              {hover !== null && total > 0 && (
                <g>
                  <line
                    x1={xAt(hover)}
                    x2={xAt(hover)}
                    y1={0}
                    y2={plotH}
                    stroke="var(--viz-axis)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  {series.map((s) => (
                    <circle
                      key={s.key}
                      cx={xAt(hover)}
                      cy={yAt(data[hover][s.key])}
                      r="4.5"
                      fill={s.color}
                      stroke="var(--viz-surface)"
                      strokeWidth="2"
                    />
                  ))}
                </g>
              )}
            </g>
          </svg>

          {hover !== null && total > 0 && (
            <ChartTooltip
              x={pad.left + xAt(hover)}
              y={pad.top}
              containerWidth={width}
              title={formatX(data[hover][xKey], true)}
              rows={series.map((s) => ({
                label: s.label,
                color: s.color,
                value: s.format ? s.format(data[hover][s.key]) : numberCompact(data[hover][s.key]),
              }))}
            />
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- bar chart ---- */

/** Horizontal bars — best for ranked categories with long names. */
export function BarChart({ data, labelKey, valueKey, colorKey, formatValue = numberCompact, height = 'auto' }) {
  const max = useMemo(() => Math.max(1, ...data.map((d) => Number(d[valueKey]) || 0)), [data, valueKey]);

  return (
    <div className="space-y-3" style={height === 'auto' ? undefined : { height }}>
      {data.map((row, i) => {
        const value = Number(row[valueKey]) || 0;
        const color = row[colorKey] || `var(--series-${(i % 8) + 1})`;
        return (
          <div key={row[labelKey]} className="group">
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="truncate text-[12.5px] font-medium text-ink-2">{row[labelKey]}</span>
              <span className="tabular shrink-0 text-[12.5px] font-semibold text-ink">{formatValue(value)}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-3">
              <div
                className="h-full rounded-full transition-all duration-700 ease-out group-hover:brightness-110"
                style={{ width: `${(value / max) * 100}%`, background: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------- column chart ---- */

/** Vertical columns with per-bar hover — 2px surface gap between adjacent bars. */
export function ColumnChart({ data, labelKey, valueKey, height = 200, formatValue = numberCompact, color }) {
  const [hover, setHover] = useState(null);
  const max = useMemo(() => niceMax(Math.max(1, ...data.map((d) => Number(d[valueKey]) || 0))), [data, valueKey]);

  return (
    <div className="relative" style={{ height }}>
      <div className="flex h-full items-end gap-[2px]">
        {data.map((row, i) => {
          const value = Number(row[valueKey]) || 0;
          const pct = (value / max) * 100;
          const active = hover === i;
          return (
            <div
              key={row[labelKey]}
              className="group relative flex h-full flex-1 flex-col justify-end"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <div
                className="animate-rise w-full rounded-t-[4px] transition-[filter,opacity] duration-150"
                style={{
                  height: `${Math.max(2, pct)}%`,
                  background: color || `var(--series-${(i % 8) + 1})`,
                  opacity: hover === null || active ? 1 : 0.45,
                  animationDelay: `${i * 24}ms`,
                }}
              />
              {active && (
                <div className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-10 -translate-x-1/2 rounded-lg border border-line bg-surface px-2 py-1 whitespace-nowrap shadow-pop">
                  <span className="text-[11px] text-ink-3">{row[labelKey]}</span>
                  <span className="tabular ml-1.5 text-[11.5px] font-semibold text-ink">{formatValue(value)}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- donut ---- */

export function Donut({ data, labelKey, valueKey, size = 168, thickness = 18, centerLabel, centerValue }) {
  const [hover, setHover] = useState(null);
  const total = data.reduce((sum, d) => sum + (Number(d[valueKey]) || 0), 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;
  const arcs = data.map((row, i) => {
    const value = Number(row[valueKey]) || 0;
    const fraction = total ? value / total : 0;
    // 2px surface gap between adjacent segments.
    const dash = Math.max(0, fraction * circumference - 2);
    const arc = {
      key: row[labelKey],
      color: row.color || `var(--series-${(i % 8) + 1})`,
      dash,
      gap: circumference - dash,
      offset: -offset * circumference,
      value,
      fraction,
    };
    offset += fraction;
    return arc;
  });

  return (
    <div className="flex items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" role="img" aria-label={centerLabel}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--c-surface-3)"
            strokeWidth={thickness}
          />
          {arcs.map((arc, i) => (
            <circle
              key={arc.key}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={arc.color}
              strokeWidth={hover === i ? thickness + 4 : thickness}
              strokeDasharray={`${arc.dash} ${arc.gap}`}
              strokeDashoffset={arc.offset}
              strokeLinecap="butt"
              className="cursor-pointer transition-all duration-200"
              style={{ opacity: hover === null || hover === i ? 1 : 0.4 }}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="tabular text-2xl font-semibold text-ink">
            {hover !== null ? numberCompact(arcs[hover].value) : centerValue}
          </span>
          <span className="mt-0.5 max-w-[80%] truncate text-[11px] text-ink-3">
            {hover !== null ? arcs[hover].key : centerLabel}
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        {arcs.map((arc, i) => (
          <button
            key={arc.key}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            className="flex w-full items-center gap-2 rounded-md px-1 py-0.5 text-left transition-colors hover:bg-surface-2"
          >
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: arc.color }} />
            <span className="flex-1 truncate text-[12.5px] text-ink-2">{arc.key}</span>
            <span className="tabular shrink-0 text-[12px] font-semibold text-ink">
              {(arc.fraction * 100).toFixed(0)}%
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- funnel ---- */

/** Ordinal blue ramp — steps chosen to clear 2:1 against both surfaces. */
const FUNNEL_STEPS = ['#6da7ec', '#3987e5', '#256abf', '#1c5cab'];

export function Funnel({ stages, formatValue = numberCompact }) {
  const top = Math.max(1, ...stages.map((s) => s.value));
  return (
    <div className="space-y-3">
      {stages.map((stage, i) => {
        const pct = (stage.value / top) * 100;
        const dropoff = i > 0 && stages[i - 1].value > 0 ? (stage.value / stages[i - 1].value) * 100 : null;
        return (
          <div key={stage.stage}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="text-[12.5px] font-medium text-ink-2">{stage.stage}</span>
              <span className="flex items-baseline gap-2">
                {dropoff !== null && (
                  <span className="tabular text-[11px] text-ink-3">{dropoff.toFixed(0)}% of prior</span>
                )}
                <span className="tabular text-[13px] font-semibold text-ink">{formatValue(stage.value)}</span>
              </span>
            </div>
            <div className="h-7 w-full overflow-hidden rounded-lg bg-surface-3">
              <div
                className="flex h-full items-center rounded-lg transition-[width] duration-700 ease-out"
                style={{ width: `${Math.max(2, pct)}%`, background: FUNNEL_STEPS[i % FUNNEL_STEPS.length] }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------- sparkline ---- */

export function Sparkline({ data, valueKey = 'value', color = 'var(--series-1)', width = 96, height = 30 }) {
  const points = useMemo(() => {
    if (!data?.length) return '';
    const values = data.map((d) => Number(d[valueKey]) || 0);
    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const span = max - min || 1;
    return values
      .map((v, i) => {
        const x = (i / (values.length - 1 || 1)) * (width - 3) + 1.5;
        const y = height - 2 - ((v - min) / span) * (height - 4);
        return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [data, valueKey, width, height]);

  if (!points) return null;
  return (
    <svg width={width} height={height} className="overflow-visible" aria-hidden="true">
      <path d={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Ring gauge for a single percentage — the fill-rate tile. */
export function Gauge({ value, size = 92, thickness = 9, color = 'var(--series-1)', label }) {
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const [drawn, setDrawn] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setDrawn(Math.min(100, Math.max(0, value))), 60);
    return () => clearTimeout(timer);
  }, [value]);

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label={`${label}: ${value}%`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--c-surface-3)" strokeWidth={thickness} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - (drawn / 100) * circumference}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.33,1,0.68,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="tabular text-[15px] font-semibold text-ink">{Math.round(value)}%</span>
      </div>
    </div>
  );
}
