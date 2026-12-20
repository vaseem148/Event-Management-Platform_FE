import { createPortal } from 'react-dom';
import { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, Check, Info, Loader2, X, XCircle } from 'lucide-react';
import { useToast } from '../context/AppProviders.jsx';
import { useDismiss } from '../hooks/useAsync.js';
import { initials } from '../lib/format.js';

export const cx = (...parts) => parts.filter(Boolean).join(' ');

/* ---------------------------------------------------------------- button --- */

const BUTTON_VARIANTS = {
  primary:
    'bg-brand text-brand-ink hover:bg-brand-hover shadow-[0_1px_0_rgba(255,255,255,0.16)_inset] disabled:hover:bg-brand',
  secondary: 'bg-surface-3 text-ink hover:bg-line-strong',
  outline: 'border border-line-strong bg-transparent text-ink hover:bg-surface-3',
  ghost: 'bg-transparent text-ink-2 hover:bg-surface-3 hover:text-ink',
  danger: 'bg-critical-soft text-critical hover:bg-critical hover:text-white',
  quiet: 'bg-brand-soft text-brand hover:bg-brand hover:text-brand-ink',
};

const BUTTON_SIZES = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-[10px]',
  lg: 'h-12 px-6 text-[15px] gap-2 rounded-xl',
  icon: 'h-9 w-9 justify-center rounded-[10px]',
  'icon-sm': 'h-8 w-8 justify-center rounded-lg',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  iconRight: IconRight,
  className,
  children,
  disabled,
  ...props
}) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={cx(
        'inline-flex shrink-0 select-none items-center font-medium transition-all duration-150',
        'active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
    >
      {loading ? (
        <Loader2 size={size === 'lg' ? 18 : 15} className="animate-spin" />
      ) : (
        Icon && <Icon size={size === 'lg' ? 18 : 15} strokeWidth={2.2} />
      )}
      {children}
      {IconRight && !loading && <IconRight size={15} strokeWidth={2.2} />}
    </button>
  );
}

/* ----------------------------------------------------------------- badge --- */

const TONES = {
  neutral: 'bg-surface-3 text-ink-2',
  brand: 'bg-brand-soft text-brand',
  good: 'bg-good-soft text-good',
  warn: 'bg-warn-soft text-warn',
  serious: 'bg-serious-soft text-serious',
  critical: 'bg-critical-soft text-critical',
};

export function Badge({ tone = 'neutral', dot = false, icon: Icon, className, children }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {Icon && <Icon size={12} strokeWidth={2.5} />}
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ card --- */

export function Card({ className, children, ...props }) {
  return (
    <div {...props} className={cx('surface-card', className)}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className }) {
  return (
    <div className={cx('flex items-start justify-between gap-4 px-5 pt-5 pb-4', className)}>
      <div className="min-w-0">
        <h3 className="text-[15px] leading-tight font-semibold text-ink">{title}</h3>
        {subtitle && <p className="mt-1 text-[13px] text-ink-3">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/* ----------------------------------------------------------------- input --- */

const CONTROL =
  'w-full bg-surface-2 border border-line rounded-[10px] px-3 text-sm text-ink placeholder:text-ink-3 ' +
  'transition-all duration-150 focus:outline-none focus:border-brand focus:ring-3 focus:ring-brand-ring/30 ' +
  'disabled:opacity-50 disabled:cursor-not-allowed';

export function Field({ label, hint, error, required, children, className }) {
  return (
    <label className={cx('block', className)}>
      {label && (
        <span className="mb-1.5 flex items-center gap-1 text-[12.5px] font-medium text-ink-2">
          {label}
          {required && <span className="text-critical">*</span>}
        </span>
      )}
      {children}
      {error ? (
        <span className="mt-1.5 flex items-center gap-1 text-[12px] font-medium text-critical">
          <XCircle size={12} /> {error}
        </span>
      ) : (
        hint && <span className="mt-1.5 block text-[12px] text-ink-3">{hint}</span>
      )}
    </label>
  );
}

export function Input({ className, icon: Icon, invalid, ...props }) {
  if (Icon) {
    return (
      <div className="relative">
        <Icon
          size={15}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3"
          strokeWidth={2.2}
        />
        <input
          {...props}
          className={cx(CONTROL, 'h-10 pl-9', invalid && 'border-critical', className)}
        />
      </div>
    );
  }
  return <input {...props} className={cx(CONTROL, 'h-10', invalid && 'border-critical', className)} />;
}

export function Textarea({ className, rows = 4, ...props }) {
  return <textarea {...props} rows={rows} className={cx(CONTROL, 'resize-y py-2.5 leading-relaxed', className)} />;
}

export function Select({ className, children, ...props }) {
  return (
    <div className="relative">
      <select
        {...props}
        className={cx(CONTROL, 'h-10 cursor-pointer appearance-none pr-9', className)}
      >
        {children}
      </select>
      <svg
        viewBox="0 0 12 12"
        className="pointer-events-none absolute top-1/2 right-3 h-3 w-3 -translate-y-1/2 text-ink-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      >
        <path d="M3 4.5 6 7.5 9 4.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/* --------------------------------------------------------------- toggles --- */

export function SegmentedControl({ options, value, onChange, size = 'md', className }) {
  return (
    <div
      role="tablist"
      className={cx(
        'inline-flex gap-0.5 rounded-[10px] border border-line bg-surface-2 p-0.5',
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cx(
              'inline-flex items-center gap-1.5 rounded-lg font-medium transition-all duration-150',
              size === 'sm' ? 'h-7 px-2.5 text-[12px]' : 'h-8 px-3 text-[13px]',
              active ? 'bg-surface text-ink shadow-card' : 'text-ink-3 hover:text-ink',
            )}
          >
            {option.icon && <option.icon size={13} strokeWidth={2.3} />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({ checked, onChange, label }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200',
        checked ? 'bg-brand' : 'bg-surface-3',
      )}
    >
      <span
        className={cx(
          'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200',
          checked ? 'translate-x-[18px]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}

/* ---------------------------------------------------------------- avatar --- */

export function Avatar({ name, color, size = 36, className }) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white',
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(140deg, ${color || 'var(--c-brand)'}, ${color || 'var(--c-brand)'}bb)`,
      }}
      title={name}
    >
      {initials(name)}
    </span>
  );
}

/* -------------------------------------------------------------- progress --- */

export function ProgressBar({ value, max = 100, color = 'var(--c-brand)', height = 6, className, label }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      className={cx('w-full overflow-hidden rounded-full bg-surface-3', className)}
      style={{ height }}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className="h-full rounded-full transition-[width] duration-700 ease-out"
        style={{ width: `${pct}%`, background: color }}
      />
    </div>
  );
}

/* -------------------------------------------------------------- skeleton --- */

export function Skeleton({ className, rounded = 'rounded-lg' }) {
  return <div className={cx('skeleton', rounded, className)} />;
}

export function SkeletonRows({ rows = 5, className }) {
  return (
    <div className={cx('space-y-2.5', className)}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------ empty/error --- */

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cx('relative flex flex-col items-center px-6 py-14 text-center', className)}>
      {Icon && (
        <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-3 text-ink-3">
          <Icon size={24} strokeWidth={1.8} />
        </span>
      )}
      <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-ink-3">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <EmptyState
      icon={AlertTriangle}
      title="That didn't load"
      description={error?.message || 'Something went wrong fetching this data.'}
      action={
        onRetry && (
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    />
  );
}

/* ----------------------------------------------------------------- modal --- */

export function Modal({ open, onClose, title, description, children, footer, width = 'max-w-lg' }) {
  const panel = useRef(null);
  useDismiss(panel, onClose, open);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-[3px]" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'animate-pop-in relative flex max-h-[92vh] w-full flex-col rounded-t-2xl border border-line',
          'bg-surface shadow-pop sm:rounded-2xl',
          width,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
            {description && <p className="mt-1 text-[13px] text-ink-3">{description}</p>}
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-line bg-surface-2 px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'Delete', tone = 'danger' }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      title={title}
      width="max-w-md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={tone}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-[13.5px] leading-relaxed text-ink-2">{message}</p>
    </Modal>
  );
}

/* --------------------------------------------------------------- toasts --- */

const TOAST_ICONS = { success: Check, error: XCircle, warn: AlertTriangle, info: Info };
const TOAST_TONES = {
  success: 'text-good border-good/30',
  error: 'text-critical border-critical/30',
  warn: 'text-warn border-warn/30',
  info: 'text-brand border-brand/30',
};

export function ToastViewport() {
  const { toasts, dismiss } = useToast();
  if (!toasts.length) return null;

  return createPortal(
    <div className="pointer-events-none fixed top-4 right-4 z-[60] flex w-[min(92vw,380px)] flex-col gap-2">
      {toasts.map((t) => {
        const Icon = TOAST_ICONS[t.tone] || Info;
        return (
          <div
            key={t.id}
            role="status"
            className={cx(
              'animate-slide-in pointer-events-auto flex items-start gap-3 rounded-xl border bg-surface',
              'px-3.5 py-3 shadow-pop',
              TOAST_TONES[t.tone],
            )}
          >
            <Icon size={16} strokeWidth={2.4} className="mt-0.5 shrink-0" />
            <p className="flex-1 text-[13px] leading-snug font-medium text-ink">{t.message}</p>
            <button
              onClick={() => dismiss(t.id)}
              className="shrink-0 text-ink-3 transition-colors hover:text-ink"
              aria-label="Dismiss"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}

/* ---------------------------------------------------------------- popover --- */

export function Popover({ trigger, children, align = 'right', width = 'w-56' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useDismiss(ref, () => setOpen(false), open);

  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div
          className={cx(
            'animate-pop-in absolute top-[calc(100%+6px)] z-40 overflow-hidden rounded-xl border border-line',
            'bg-surface p-1 shadow-pop',
            align === 'right' ? 'right-0' : 'left-0',
            width,
          )}
          onClick={() => setOpen(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ icon: Icon, children, tone = 'default', ...props }) {
  return (
    <button
      {...props}
      className={cx(
        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors',
        tone === 'danger' ? 'text-critical hover:bg-critical-soft' : 'text-ink-2 hover:bg-surface-3 hover:text-ink',
      )}
    >
      {Icon && <Icon size={14} strokeWidth={2.2} />}
      {children}
    </button>
  );
}

/* --------------------------------------------------------------- tooltip --- */

export function Tooltip({ label, children, side = 'top' }) {
  const id = useId();
  return (
    <span className="group relative inline-flex" aria-describedby={id}>
      {children}
      <span
        id={id}
        role="tooltip"
        className={cx(
          'pointer-events-none absolute z-50 rounded-lg border border-line bg-surface px-2 py-1',
          'text-[11.5px] font-medium whitespace-nowrap text-ink opacity-0 shadow-pop transition-opacity duration-150',
          'group-hover:opacity-100',
          side === 'top' ? 'bottom-[calc(100%+6px)] left-1/2 -translate-x-1/2' : 'top-[calc(100%+6px)] left-1/2 -translate-x-1/2',
        )}
      >
        {label}
      </span>
    </span>
  );
}
