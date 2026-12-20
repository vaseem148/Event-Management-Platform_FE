import { useState } from 'react';
import { Mail, Phone, ShieldCheck, Trash2, Users } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync } from '../hooks/useAsync.js';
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
  Select,
  Skeleton,
} from '../components/ui.jsx';
import { formatDate, number } from '../lib/format.js';

const ROLE_TONES = { admin: 'brand', organizer: 'good', attendee: 'neutral' };
const ROLE_BLURBS = {
  admin: 'Full access, including team management',
  organizer: 'Creates events, runs check-ins',
  attendee: 'Read-only view of events',
};

export default function Team() {
  const { user, isAdmin } = useAuth();
  const { toast } = useToast();
  const [pendingDelete, setPendingDelete] = useState(null);

  const users = useAsync((signal) => api.users.list(signal), []);
  const rows = users.data?.users ?? [];

  const changeRole = async (member, role) => {
    try {
      await api.users.setRole(member.id, role);
      toast.success(`${member.name} is now a${role === 'admin' ? 'n' : ''} ${role}.`);
      users.reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="animate-fade-up mx-auto max-w-[1200px]">
      <PageHeader
        title="Team"
        subtitle={
          isAdmin
            ? 'Change what each person can do. Only admins can manage roles.'
            : 'Everyone with access to this workspace.'
        }
        badge={<Badge tone="neutral">{number(rows.length)} people</Badge>}
      />

      {users.error ? (
        <Card>
          <ErrorState error={users.error} onRetry={users.reload} />
        </Card>
      ) : users.loading && !users.data ? (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-44" rounded="rounded-2xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={Users} title="No team members yet" />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((member) => {
            const isSelf = member.id === user.id;
            return (
              <Card key={member.id} className="flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <Avatar name={member.name} color={member.avatarColor} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-[14.5px] leading-tight font-semibold text-ink">{member.name}</h3>
                      {isSelf && <Badge tone="brand">You</Badge>}
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-ink-3">{member.title || 'Team member'}</p>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 text-[12.5px] text-ink-3">
                  <p className="flex items-center gap-1.5">
                    <Mail size={12} strokeWidth={2.2} className="shrink-0" />
                    <span className="truncate">{member.email}</span>
                  </p>
                  {member.phone && (
                    <p className="flex items-center gap-1.5">
                      <Phone size={12} strokeWidth={2.2} className="shrink-0" />
                      {member.phone}
                    </p>
                  )}
                  <p className="flex items-center gap-1.5">
                    <ShieldCheck size={12} strokeWidth={2.2} className="shrink-0" />
                    Joined {formatDate(member.createdAt)}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-4">
                  <div className="min-w-0">
                    <Badge tone={ROLE_TONES[member.role]} dot>
                      {member.role}
                    </Badge>
                    <p className="mt-1.5 text-[11px] text-ink-3">{ROLE_BLURBS[member.role]}</p>
                  </div>
                  <span className="tabular shrink-0 text-right">
                    <span className="block text-[16px] leading-none font-semibold text-ink">
                      {number(member.eventCount)}
                    </span>
                    <span className="block text-[10.5px] text-ink-3">events</span>
                  </span>
                </div>

                {isAdmin && !isSelf && (
                  <div className="mt-3 flex items-center gap-2">
                    <Select
                      value={member.role}
                      onChange={(e) => changeRole(member, e.target.value)}
                      className="h-9 flex-1 text-[12.5px]"
                    >
                      <option value="admin">Admin</option>
                      <option value="organizer">Organiser</option>
                      <option value="attendee">Attendee</option>
                    </Select>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setPendingDelete(member)}
                      aria-label={`Remove ${member.name}`}
                    >
                      <Trash2 size={14} className="text-critical" />
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        title={`Remove ${pendingDelete?.name}?`}
        message="They lose access immediately. Events they created stay in the workspace."
        confirmLabel="Remove member"
        onConfirm={async () => {
          try {
            await api.users.remove(pendingDelete.id);
            toast.success('Team member removed.');
            setPendingDelete(null);
            users.reload();
          } catch (err) {
            toast.error(err.message);
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
}
