import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AppProviders.jsx';
import { AppShell } from './components/AppShell.jsx';
import { ToastViewport } from './components/ui.jsx';

import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Events from './pages/Events.jsx';
import EventDetail from './pages/EventDetail.jsx';
import EventForm from './pages/EventForm.jsx';
import Registrations from './pages/Registrations.jsx';
import CheckIn from './pages/CheckIn.jsx';
import Tasks from './pages/Tasks.jsx';
import Venues from './pages/Venues.jsx';
import Analytics from './pages/Analytics.jsx';
import Team from './pages/Team.jsx';
import SettingsPage from './pages/Settings.jsx';
import NotFound from './pages/NotFound.jsx';

function BootScreen() {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas">
      <div className="flex flex-col items-center gap-4">
        <span className="grid h-12 w-12 animate-pulse place-items-center rounded-2xl bg-brand text-brand-ink">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M3 13h3l2-6 3.5 12L15 8l1.5 5H21" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <p className="text-[13px] text-ink-3">Loading your workspace…</p>
      </div>
    </div>
  );
}

function Protected({ children }) {
  const { user, booting } = useAuth();
  const location = useLocation();

  if (booting) return <BootScreen />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return <AppShell>{children}</AppShell>;
}

export default function App() {
  const { user, booting } = useAuth();

  return (
    <>
      <Routes>
        <Route path="/login" element={booting ? <BootScreen /> : user ? <Navigate to="/" replace /> : <Login />} />

        <Route path="/" element={<Protected><Dashboard /></Protected>} />
        <Route path="/events" element={<Protected><Events /></Protected>} />
        <Route path="/events/new" element={<Protected><EventForm /></Protected>} />
        <Route path="/events/:id" element={<Protected><EventDetail /></Protected>} />
        <Route path="/events/:id/edit" element={<Protected><EventForm /></Protected>} />
        <Route path="/calendar" element={<Protected><Events initialView="calendar" /></Protected>} />
        <Route path="/registrations" element={<Protected><Registrations /></Protected>} />
        <Route path="/check-in" element={<Protected><CheckIn /></Protected>} />
        <Route path="/tasks" element={<Protected><Tasks /></Protected>} />
        <Route path="/venues" element={<Protected><Venues /></Protected>} />
        <Route path="/analytics" element={<Protected><Analytics /></Protected>} />
        <Route path="/team" element={<Protected><Team /></Protected>} />
        <Route path="/settings" element={<Protected><SettingsPage /></Protected>} />

        <Route path="*" element={<Protected><NotFound /></Protected>} />
      </Routes>
      <ToastViewport />
    </>
  );
}
