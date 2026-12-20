import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarClock, GripVertical, ListChecks, Plus, Trash2, User } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync } from '../hooks/useAsync.js';
import { useAuth, useToast } from '../context/AppProviders.jsx';
import { PageHeader } from '../components/AppShell.jsx';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  ProgressBar,
  Select,
  Skeleton,
  cx,
} from '../components/ui.jsx';
import { TASK_PRIORITIES, TASK_STATUSES, labelFor, toneFor } from '../lib/constants.js';
import { formatDay, number, percent, toLocalInput } from '../lib/format.js';

const COLUMN_ACCENTS = {
  todo: 'var(--c-ink-3)',
  in_progress: 'var(--series-1)',
  blocked: 'var(--series-8)',
  done: 'var(--series-3)',
};

function TaskCard({ task, onDragStart, onDelete, canManage }) {
  const overdue = task.dueAt && new Date(task.dueAt) < new Date() && task.status !== 'done';
  return (
    <div
      draggable={canManage}
      onDragStart={(e) => onDragStart(e, task)}
      className={cx(
        'group rounded-xl border border-line bg-surface p-3 transition-all duration-150',
        canManage && 'cursor-grab hover:border-line-strong hover:shadow-card active:cursor-grabbing',
      )}
    >
      <div className="flex items-start gap-2">
        {canManage && (
          <GripVertical size={13} className="mt-0.5 shrink-0 text-ink-3 opacity-0 group-hover:opacity-100" />
        )}
        <p
          className={cx(
            'min-w-0 flex-1 text-[13px] leading-snug font-medium',
            task.status === 'done' ? 'text-ink-3 line-through' : 'text-ink',
          )}
        >
          {task.title}
        </p>
        {canManage && (
          <button
            onClick={() => onDelete(task)}
            className="shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 hover:text-critical"
            aria-label="Delete task"
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>

      {task.event && (
        <div className="mt-2 flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: task.event.coverColor }} />
          <span className="truncate text-[11px] text-ink-3">{task.event.title}</span>
        </div>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Badge tone={toneFor(TASK_PRIORITIES, task.priority)}>{labelFor(TASK_PRIORITIES, task.priority)}</Badge>
        {task.dueAt && (
          <span
            className={cx(
              'inline-flex items-center gap-1 text-[11px] font-medium',
              overdue ? 'text-critical' : 'text-ink-3',
            )}
          >
            <CalendarClock size={11} strokeWidth={2.3} />
            {formatDay(task.dueAt)}
          </span>
        )}
        {task.assignee && (
          <span className="inline-flex items-center gap-1 text-[11px] text-ink-3">
            <User size={11} strokeWidth={2.3} />
            {task.assignee.split(' ')[0]}
          </span>
        )}
      </div>
    </div>
  );
}

export default function Tasks() {
  const { canManage, user } = useAuth();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const eventId = params.get('eventId') || '';

  const [dragOver, setDragOver] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [draft, setDraft] = useState({ title: '', eventId: '', priority: 'medium', assignee: '', dueAt: '' });
  const [busy, setBusy] = useState(false);

  const events = useAsync((signal) => api.events.list({}, signal), []);
  const tasks = useAsync((signal) => api.tasks.list({ eventId }, signal), [eventId]);
  const rows = tasks.data?.tasks ?? [];

  const columns = useMemo(
    () => TASK_STATUSES.map((status) => ({ ...status, items: rows.filter((t) => t.status === status.value) })),
    [rows],
  );

  const progress = rows.length ? (rows.filter((t) => t.status === 'done').length / rows.length) * 100 : 0;

  const setEvent = (value) => {
    const next = new URLSearchParams(params);
    if (value) next.set('eventId', value);
    else next.delete('eventId');
    setParams(next, { replace: true });
  };

  const onDragStart = (e, task) => {
    e.dataTransfer.setData('text/plain', task.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const onDrop = async (e, status) => {
    e.preventDefault();
    setDragOver(null);
    const taskId = e.dataTransfer.getData('text/plain');
    const task = rows.find((t) => t.id === taskId);
    if (!task || task.status === status) return;

    // Optimistic move — the board should never feel like it's waiting on the network.
    tasks.setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
    }));
    try {
      await api.tasks.update(taskId, { status });
    } catch (err) {
      toast.error(err.message);
      tasks.reload();
    }
  };

  const create = async () => {
    if (!draft.title.trim()) return toast.error('Give the task a title.');
    if (!draft.eventId) return toast.error('Pick which event this belongs to.');
    setBusy(true);
    try {
      await api.tasks.create({
        ...draft,
        assignee: draft.assignee || user.name,
        dueAt: draft.dueAt ? new Date(draft.dueAt).toISOString() : null,
      });
      toast.success('Task added to the run sheet.');
      setDraft({ title: '', eventId: draft.eventId, priority: 'medium', assignee: '', dueAt: '' });
      setCreateOpen(false);
      tasks.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (task) => {
    tasks.setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== task.id) }));
    try {
      await api.tasks.remove(task.id);
      toast.success('Task removed.');
    } catch (err) {
      toast.error(err.message);
      tasks.reload();
    }
  };

  return (
    <div className="animate-fade-up mx-auto max-w-[1400px]">
      <PageHeader
        title="Run sheet"
        subtitle="Everything that has to happen before the doors open — drag a card to move it."
        actions={
          <>
            <Select value={eventId} onChange={(e) => setEvent(e.target.value)} className="w-full sm:w-56">
              <option value="">All events</option>
              {(events.data?.events ?? []).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </Select>
            {canManage && (
              <Button
                icon={Plus}
                onClick={() => {
                  setDraft((d) => ({ ...d, eventId: eventId || d.eventId }));
                  setCreateOpen(true);
                }}
              >
                New task
              </Button>
            )}
          </>
        }
      />

      {rows.length > 0 && (
        <Card className="mb-4 flex flex-wrap items-center gap-4 px-5 py-4">
          <div className="min-w-[180px] flex-1">
            <div className="mb-1.5 flex items-baseline justify-between">
              <span className="text-[12.5px] font-medium text-ink-2">Overall progress</span>
              <span className="tabular text-[12.5px] font-semibold text-ink">{percent(progress)}</span>
            </div>
            <ProgressBar value={progress} color="var(--series-3)" label="Run sheet progress" />
          </div>
          {columns.map((column) => (
            <div key={column.value} className="text-center">
              <p className="tabular text-[18px] leading-none font-semibold" style={{ color: COLUMN_ACCENTS[column.value] }}>
                {number(column.items.length)}
              </p>
              <p className="mt-1 text-[11px] text-ink-3">{column.label}</p>
            </div>
          ))}
        </Card>
      )}

      {tasks.error ? (
        <Card>
          <ErrorState error={tasks.error} onRetry={tasks.reload} />
        </Card>
      ) : tasks.loading && !tasks.data ? (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-72" rounded="rounded-2xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card className="grid-veil relative overflow-hidden">
          <EmptyState
            icon={ListChecks}
            title="The run sheet is empty"
            description="Break the event down into the things that must happen — venue, badges, AV, catering, briefing."
            action={canManage && <Button icon={Plus} onClick={() => setCreateOpen(true)}>Add the first task</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
          {columns.map((column) => (
            <div
              key={column.value}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(column.value);
              }}
              onDragLeave={() => setDragOver((c) => (c === column.value ? null : c))}
              onDrop={(e) => onDrop(e, column.value)}
              className={cx(
                'flex flex-col rounded-2xl border bg-surface-2/60 transition-colors duration-150',
                dragOver === column.value ? 'border-brand bg-brand-soft' : 'border-line',
              )}
            >
              <div className="flex items-center gap-2 px-4 py-3">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: COLUMN_ACCENTS[column.value] }}
                />
                <h3 className="text-[13px] font-semibold text-ink">{column.label}</h3>
                <span className="tabular ml-auto rounded-full bg-surface-3 px-2 py-0.5 text-[11px] font-semibold text-ink-2">
                  {column.items.length}
                </span>
              </div>

              <div className="min-h-[120px] flex-1 space-y-2 px-2.5 pb-3">
                {column.items.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-line py-6 text-center text-[11.5px] text-ink-3">
                    Drop a card here
                  </p>
                ) : (
                  column.items.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      onDragStart={onDragStart}
                      onDelete={remove}
                      canManage={canManage}
                    />
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add a run-sheet task"
        description="Small, checkable steps beat one big vague one."
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button icon={Plus} loading={busy} onClick={create}>
              Add task
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="What needs doing" required>
            <Input
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
              placeholder="Confirm catering headcount"
              autoFocus
            />
          </Field>
          <Field label="Event" required>
            <Select value={draft.eventId} onChange={(e) => setDraft((d) => ({ ...d, eventId: e.target.value }))}>
              <option value="">Choose an event…</option>
              {(events.data?.events ?? []).map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Priority">
              <Select value={draft.priority} onChange={(e) => setDraft((d) => ({ ...d, priority: e.target.value }))}>
                {TASK_PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Due">
              <Input
                type="datetime-local"
                value={draft.dueAt}
                onChange={(e) => setDraft((d) => ({ ...d, dueAt: e.target.value }))}
              />
            </Field>
          </div>
          <Field label="Assignee" hint={`Defaults to you (${user?.name}).`}>
            <Input
              value={draft.assignee}
              onChange={(e) => setDraft((d) => ({ ...d, assignee: e.target.value }))}
              placeholder={user?.name}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
