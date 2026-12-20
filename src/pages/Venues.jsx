import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, MapPin, Pencil, Phone, Plus, Search, Trash2, Users } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAsync, useDebounced } from '../hooks/useAsync.js';
import { useAuth, useToast } from '../context/AppProviders.jsx';
import { PageHeader } from '../components/AppShell.jsx';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  Skeleton,
} from '../components/ui.jsx';
import { number } from '../lib/format.js';

const BLANK = { name: '', city: '', address: '', capacity: 200, contact: '', amenities: '' };

export default function Venues() {
  const { canManage } = useAuth();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  const q = useDebounced(search, 280);
  const venues = useAsync((signal) => api.venues.list({ q }, signal), [q]);
  const rows = venues.data?.venues ?? [];

  // /venues?new=1 (from the command palette) opens the create sheet straight away.
  useEffect(() => {
    if (params.get('new') === '1' && canManage) {
      setForm(BLANK);
      setEditing('new');
      const next = new URLSearchParams(params);
      next.delete('new');
      setParams(next, { replace: true });
    }
  }, [params, canManage, setParams]);

  const openCreate = () => {
    setForm(BLANK);
    setEditing('new');
  };

  const openEdit = (venue) => {
    setForm({
      name: venue.name,
      city: venue.city,
      address: venue.address,
      capacity: venue.capacity,
      contact: venue.contact,
      amenities: (venue.amenities ?? []).join(', '),
    });
    setEditing(venue.id);
  };

  const save = async () => {
    if (!form.name.trim() || !form.city.trim()) return toast.error('Name and city are required.');
    setBusy(true);
    const payload = {
      ...form,
      capacity: Number(form.capacity),
      amenities: form.amenities
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
    };
    try {
      if (editing === 'new') await api.venues.create(payload);
      else await api.venues.update(editing, payload);
      toast.success(editing === 'new' ? 'Venue added.' : 'Venue updated.');
      setEditing(null);
      venues.reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <div className="animate-fade-up mx-auto max-w-[1400px]">
      <PageHeader
        title="Venues"
        subtitle="The places you run events — capacity here warns you when an event oversells."
        actions={
          <>
            <div className="w-full sm:w-56">
              <Input
                icon={Search}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search venues…"
              />
            </div>
            {canManage && (
              <Button icon={Plus} onClick={openCreate}>
                Add venue
              </Button>
            )}
          </>
        }
      />

      {venues.error ? (
        <Card>
          <ErrorState error={venues.error} onRetry={venues.reload} />
        </Card>
      ) : venues.loading && !venues.data ? (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-52" rounded="rounded-2xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card className="grid-veil relative overflow-hidden">
          <EmptyState
            icon={Building2}
            title={search ? 'No venue matches that search' : 'No venues yet'}
            description={
              search
                ? 'Try a different name or city.'
                : 'Add the halls, studios and grounds you use, and they become selectable on every event.'
            }
            action={canManage && !search && <Button icon={Plus} onClick={openCreate}>Add your first venue</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((venue) => (
            <Card key={venue.id} className="group flex flex-col p-5 transition-shadow hover:shadow-pop">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                    <Building2 size={18} strokeWidth={2} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-[14.5px] leading-tight font-semibold text-ink">{venue.name}</h3>
                    <p className="mt-1 flex items-center gap-1 text-[12px] text-ink-3">
                      <MapPin size={11.5} strokeWidth={2.2} className="shrink-0" />
                      <span className="truncate">{venue.address || venue.city}</span>
                    </p>
                  </div>
                </div>
                {canManage && (
                  <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <Button variant="ghost" size="icon-sm" onClick={() => openEdit(venue)} aria-label="Edit venue">
                      <Pencil size={13} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setPendingDelete(venue)}
                      aria-label="Delete venue"
                    >
                      <Trash2 size={13} className="text-critical" />
                    </Button>
                  </div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { label: 'Seats', value: number(venue.capacity) },
                  { label: 'Events', value: number(venue.eventCount) },
                  { label: 'Upcoming', value: number(venue.upcomingCount) },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-lg bg-surface-2 px-2.5 py-2 text-center">
                    <p className="tabular text-[15px] leading-none font-semibold text-ink">{stat.value}</p>
                    <p className="mt-1 text-[10.5px] text-ink-3">{stat.label}</p>
                  </div>
                ))}
              </div>

              {venue.amenities?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {venue.amenities.slice(0, 4).map((amenity) => (
                    <Badge key={amenity}>{amenity}</Badge>
                  ))}
                </div>
              )}

              {venue.contact && (
                <p className="mt-auto flex items-center gap-1.5 pt-3 text-[12px] text-ink-3">
                  <Phone size={11.5} strokeWidth={2.2} />
                  {venue.contact}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add a venue' : 'Edit venue'}
        description="Capacity is used to warn you when an event sells past what the room holds."
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button loading={busy} onClick={save}>
              {editing === 'new' ? 'Add venue' : 'Save changes'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Venue name" required>
            <Input value={form.name} onChange={set('name')} placeholder="Chennai Trade Centre" autoFocus />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="City" required>
              <Input value={form.city} onChange={set('city')} placeholder="Chennai" />
            </Field>
            <Field label="Capacity">
              <Input type="number" min="0" value={form.capacity} onChange={set('capacity')} />
            </Field>
          </div>
          <Field label="Address">
            <Input value={form.address} onChange={set('address')} placeholder="Nandambakkam, Mount Poonamallee Rd" />
          </Field>
          <Field label="Contact">
            <Input value={form.contact} onChange={set('contact')} placeholder="+91 44 2231 0000" />
          </Field>
          <Field label="Amenities" hint="Comma separated.">
            <Input value={form.amenities} onChange={set('amenities')} placeholder="Parking, Wi-Fi, AV rig" />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        title={`Delete ${pendingDelete?.name}?`}
        message="Venues attached to an event cannot be deleted — move those events first."
        confirmLabel="Delete venue"
        onConfirm={async () => {
          try {
            await api.venues.remove(pendingDelete.id);
            toast.success('Venue deleted.');
            setPendingDelete(null);
            venues.reload();
          } catch (err) {
            toast.error(err.message);
            setPendingDelete(null);
          }
        }}
      />
    </div>
  );
}
