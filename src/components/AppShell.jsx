import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  CalendarDays,
  ChevronLeft,
  LayoutDashboard,
  ListChecks,
  LogOut,
  MapPin,
  Menu,
  Moon,
  QrCode,
  Search,
  Settings,
  Sun,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { useAuth, useTheme } from '../context/AppProviders.jsx';
import { Avatar, Badge, Button, MenuItem, Popover, cx } from './ui.jsx';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/events', label: 'Events', icon: CalendarDays },
  { to: '/calendar', label: 'Calendar', icon: Activity },
  { to: '/registrations', label: 'Registrations', icon: Ticket },
  { to: '/check-in', label: 'Check-in', icon: QrCode },
  { to: '/tasks', label: 'Run sheet', icon: ListChecks },
  { to: '/venues', label: 'Venues', icon: MapPin },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/team', label: 'Team', icon: Users },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function BrandMark({ collapsed }) {
  return (
    <div className="flex h-16 items-center gap-2.5 px-4">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand text-brand-ink">
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.4">
          <path d="M3 13h3l2-6 3.5 12L15 8l1.5 5H21" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {!collapsed && (
        <div className="min-w-0">
          <p className="truncate text-[15px] leading-tight font-semibold text-ink">Pulse</p>
          <p className="truncate text-[11px] text-ink-3">Event operations</p>
        </div>
      )}
    </div>
  );
}

function Sidebar({ collapsed, onToggle, mobileOpen, onCloseMobile }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const nav = (
    <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-2">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onCloseMobile}
          title={collapsed ? item.label : undefined}
          className={({ isActive }) =>
            cx(
              'group relative flex items-center gap-3 rounded-[10px] px-2.5 py-2.5 text-[13.5px] font-medium transition-all duration-150',
              isActive ? 'bg-brand-soft text-brand' : 'text-ink-2 hover:bg-surface-3 hover:text-ink',
              collapsed && 'justify-center px-0',
            )
          }
        >
          {({ isActive }) => (
            <>
              {isActive && !collapsed && (
                <span className="absolute top-1/2 left-0 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-brand" />
              )}
              <item.icon size={17} strokeWidth={2.1} className="shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );

  const footer = (
    <div className="border-t border-line p-2.5">
      <Popover
        align="left"
        width="w-52"
        trigger={
          <button
            className={cx(
              'flex w-full items-center gap-2.5 rounded-[10px] p-2 transition-colors hover:bg-surface-3',
              collapsed && 'justify-center',
            )}
          >
            <Avatar name={user?.name} color={user?.avatarColor} size={30} />
            {!collapsed && (
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[13px] font-semibold text-ink">{user?.name}</span>
                <span className="block truncate text-[11px] text-ink-3 capitalize">{user?.role}</span>
              </span>
            )}
          </button>
        }
      >
        <MenuItem icon={Settings} onClick={() => navigate('/settings')}>
          Profile & settings
        </MenuItem>
        <MenuItem icon={LogOut} tone="danger" onClick={logout}>
          Sign out
        </MenuItem>
      </Popover>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside
        className={cx(
          'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[68px]' : 'w-[236px]',
        )}
      >
        <BrandMark collapsed={collapsed} />
        {nav}
        {footer}
        <button
          onClick={onToggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute top-[72px] -right-3 grid h-6 w-6 place-items-center rounded-full border border-line bg-surface text-ink-3 shadow-card transition-colors hover:text-ink"
        >
          <ChevronLeft size={13} className={cx('transition-transform duration-200', collapsed && 'rotate-180')} />
        </button>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" onClick={onCloseMobile} />
          <aside className="animate-slide-in absolute inset-y-0 left-0 flex w-[260px] flex-col border-r border-line bg-surface">
            <div className="flex items-center justify-between pr-2.5">
              <BrandMark collapsed={false} />
              <Button variant="ghost" size="icon-sm" onClick={onCloseMobile} aria-label="Close menu">
                <X size={16} />
              </Button>
            </div>
            {nav}
            {footer}
          </aside>
        </div>
      )}
    </>
  );
}

/* -------------------------------------------------------- command palette --- */

function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef(null);

  const actions = useMemo(
    () => [
      ...NAV_ITEMS.map((i) => ({ ...i, group: 'Navigate', run: () => navigate(i.to) })),
      { label: 'Create a new event', icon: CalendarDays, group: 'Actions', run: () => navigate('/events/new') },
      { label: 'Open the check-in scanner', icon: QrCode, group: 'Actions', run: () => navigate('/check-in') },
      { label: 'Add a venue', icon: MapPin, group: 'Actions', run: () => navigate('/venues?new=1') },
    ],
    [navigate],
  );

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return actions;
    return actions.filter((a) => a.label.toLowerCase().includes(needle));
  }, [actions, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  useEffect(() => setCursor(0), [query]);

  if (!open) return null;

  const run = (action) => {
    action?.run();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-[3px]" onClick={onClose} />
      <div className="animate-pop-in relative w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search size={16} className="shrink-0 text-ink-3" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setCursor((c) => Math.min(results.length - 1, c + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setCursor((c) => Math.max(0, c - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                run(results[cursor]);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder="Jump to a page or start an action…"
            className="h-13 flex-1 bg-transparent py-4 text-sm text-ink outline-none placeholder:text-ink-3"
          />
          <kbd className="rounded border border-line px-1.5 py-0.5 text-[10px] font-medium text-ink-3">ESC</kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="px-3 py-8 text-center text-[13px] text-ink-3">Nothing matches “{query}”.</p>
          ) : (
            results.map((action, i) => (
              <button
                key={action.label}
                onMouseEnter={() => setCursor(i)}
                onClick={() => run(action)}
                className={cx(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13.5px] transition-colors',
                  i === cursor ? 'bg-brand-soft text-brand' : 'text-ink-2',
                )}
              >
                <action.icon size={15} strokeWidth={2.1} />
                <span className="flex-1 font-medium">{action.label}</span>
                <span className="text-[11px] text-ink-3">{action.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- topbar --- */

function Topbar({ onOpenMobile, onOpenPalette }) {
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const current = NAV_ITEMS.find((i) => (i.end ? pathname === i.to : pathname.startsWith(i.to)));

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-overlay px-4 backdrop-blur-xl sm:px-6">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenMobile} aria-label="Open menu">
        <Menu size={18} />
      </Button>

      <h1 className="hidden text-[15px] font-semibold text-ink sm:block">{current?.label ?? 'Pulse'}</h1>

      <button
        onClick={onOpenPalette}
        className="ml-auto flex h-9 items-center gap-2 rounded-[10px] border border-line bg-surface-2 px-3 text-[13px] text-ink-3 transition-colors hover:border-line-strong hover:text-ink-2 sm:w-64"
      >
        <Search size={15} strokeWidth={2.2} />
        <span className="hidden flex-1 text-left sm:block">Search or jump to…</span>
        <kbd className="hidden rounded border border-line px-1.5 py-0.5 text-[10px] font-medium sm:block">Ctrl K</kbd>
      </button>

      <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
        {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
      </Button>
    </header>
  );
}

/* ----------------------------------------------------------------- shell --- */

export function AppShell({ children }) {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('ems-rail') === 'collapsed';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    try {
      localStorage.setItem('ems-rail', collapsed ? 'collapsed' : 'expanded');
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => setMobileOpen(false), [pathname]);

  return (
    <div className="flex min-h-dvh bg-canvas">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMobile={() => setMobileOpen(true)} onOpenPalette={() => setPaletteOpen(true)} />
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6">{children}</main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

/** Shared page heading — title, blurb, and a slot for page actions. */
export function PageHeader({ title, subtitle, badge, actions, className }) {
  return (
    <div className={cx('mb-5 flex flex-wrap items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <h2 className="truncate text-[21px] leading-tight font-semibold tracking-[-0.01em] text-ink">{title}</h2>
          {badge}
        </div>
        {subtitle && <p className="mt-1 text-[13.5px] text-ink-3">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export { Badge };
