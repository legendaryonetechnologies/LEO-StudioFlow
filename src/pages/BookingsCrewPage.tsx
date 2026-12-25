import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  AlertTriangle,
  CalendarClock,
  Eye,
  Pencil,
  Archive,
  RotateCcw,
  FolderPlus,
  Download,
} from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import type { BookingCrewRecord, BookingStatus } from '@/types/studio';
import { hasPermission } from '@/lib/constants';
import { detectBookingConflicts } from '@/lib/calculations';
import { validateBooking, type ValidationErrors } from '@/lib/validation';
import { formatDate, formatDateTime, formatINR } from '@/lib/utils';
import { exportToCsv } from '@/lib/exports';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Tabs,
  Textarea,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';

const STATUS_OPTIONS: BookingStatus[] = [
  'Tentative',
  'Confirmed',
  'In Progress',
  'Completed',
  'Rescheduled',
  'Cancelled',
];

export function BookingsCrewPage() {
  const { toast } = useToast();
  const {
    bookings,
    clients,
    staff,
    equipment,
    branches,
    projects,
    activeBranchId,
    activeRole,
    settings,
    addBooking,
    updateBooking,
    archiveBooking,
    createProjectFromBooking,
  } = useStudioStore();

  const canCreate = hasPermission(activeRole, 'bookings', 'create');
  const canEdit = hasPermission(activeRole, 'bookings', 'edit');
  const canArchive = hasPermission(activeRole, 'bookings', 'archive');
  const canExport = hasPermission(activeRole, 'bookings', 'export');

  const [viewTab, setViewTab] = useState<'list' | 'calendar' | 'archived'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [staffFilter, setStaffFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BookingCrewRecord | null>(null);
  const [detail, setDetail] = useState<BookingCrewRecord | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<BookingCrewRecord | null>(null);

  const defaultClient = clients.find((c) => !c.archived) ?? clients[0];
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const emptyForm = {
    branchId: activeBranchId === 'all' ? branches[0]?.id ?? 'br_chn' : activeBranchId,
    clientRecordId: defaultClient?.id ?? '',
    shootTitle: '',
    venue: '',
    startDateTime: `${tomorrow}T09:00`,
    endDateTime: `${tomorrow}T17:00`,
    photographerId: staff.find((s) => s.role === 'photographer')?.id ?? staff[0]?.id ?? '',
    secondShooterId: '',
    equipmentIds: [] as string[],
    durationHours: 8,
    depositAmount: 15000,
    depositPaid: false,
    quotedTotalSnapshot: defaultClient ? Math.max(0, defaultClient.price - defaultClient.discount) : 50000,
    specialInstructions: '',
    status: 'Tentative' as BookingStatus,
  };

  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<ValidationErrors>({});

  const liveConflicts = useMemo(
    () =>
      detectBookingConflicts(
        {
          id: editing?.id,
          startDateTime: form.startDateTime,
          endDateTime: form.endDateTime,
          photographerId: form.photographerId,
          secondShooterId: form.secondShooterId || undefined,
          equipmentIds: form.equipmentIds,
          status: form.status,
        },
        bookings
      ),
    [form, editing, bookings]
  );

  const staffName = (id?: string) => staff.find((s) => s.id === id)?.name ?? 'Unassigned';
  const eqName = (id: string) => equipment.find((e) => e.id === id)?.name ?? id;
  const clientName = (id: string) => clients.find((c) => c.id === id)?.clientName ?? 'Client';

  const activeBookingsAll = useMemo(() => bookings.filter((b) => !b.archived), [bookings]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings
      .filter((b) => (viewTab === 'archived' ? b.archived : !b.archived))
      .filter((b) => activeBranchId === 'all' || b.branchId === activeBranchId)
      .filter((b) => statusFilter === 'all' || b.status === statusFilter)
      .filter((b) => staffFilter === 'all' || b.photographerId === staffFilter || b.secondShooterId === staffFilter)
      .filter(
        (b) =>
          !q ||
          b.refId.toLowerCase().includes(q) ||
          b.shootTitle.toLowerCase().includes(q) ||
          b.venue.toLowerCase().includes(q) ||
          staffName(b.photographerId).toLowerCase().includes(q)
      )
      .sort((a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime());
  }, [bookings, viewTab, activeBranchId, statusFilter, staffFilter, search, staff]);

  // Group bookings by date for Calendar Agenda View
  const calendarGroups = useMemo(() => {
    const map = new Map<string, BookingCrewRecord[]>();
    for (const b of filtered) {
      const dayKey = b.startDateTime.slice(0, 10);
      const list = map.get(dayKey) ?? [];
      list.push(b);
      map.set(dayKey, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (b: BookingCrewRecord) => {
    setEditing(b);
    setForm({
      branchId: b.branchId,
      clientRecordId: b.clientRecordId,
      shootTitle: b.shootTitle,
      venue: b.venue,
      startDateTime: b.startDateTime.slice(0, 16),
      endDateTime: b.endDateTime.slice(0, 16),
      photographerId: b.photographerId,
      secondShooterId: b.secondShooterId ?? '',
      equipmentIds: [...b.equipmentIds],
      durationHours: b.durationHours,
      depositAmount: b.depositAmount,
      depositPaid: b.depositPaid,
      quotedTotalSnapshot: b.quotedTotalSnapshot,
      specialInstructions: b.specialInstructions,
      status: b.status,
    });
    setErrors({});
    setModalOpen(true);
  };

  const toggleEquipment = (id: string) => {
    setForm((prev) => ({
      ...prev,
      equipmentIds: prev.equipmentIds.includes(id)
        ? prev.equipmentIds.filter((e) => e !== id)
        : [...prev.equipmentIds, id],
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateBooking(form);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    const payload = {
      ...form,
      secondShooterId: form.secondShooterId || undefined,
    };
    if (editing) {
      updateBooking(editing.id, payload);
      toast('Booking updated', `${payload.shootTitle} saved.`);
    } else {
      const created = addBooking(payload);
      toast(
        liveConflicts.length > 0 ? 'Booking created with conflict warning' : 'Booking scheduled',
        `${created.refId} created locally.`,
        liveConflicts.length > 0 ? 'warning' : 'success'
      );
    }
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToCsv(
      'bookings-crew.csv',
      ['Ref ID', 'Shoot', 'Client', 'Venue', 'Start', 'End', 'Lead Photographer', 'Duration (h)', 'Deposit (INR)', 'Status'],
      filtered.map((b) => [
        b.refId,
        b.shootTitle,
        clientName(b.clientRecordId),
        b.venue,
        b.startDateTime,
        b.endDateTime,
        staffName(b.photographerId),
        b.durationHours,
        b.depositAmount,
        b.status,
      ])
    );
    toast('Bookings CSV exported', `${filtered.length} records exported.`);
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <PageHeader
        title="Bookings & Crew"
        description="Schedule shoots, assign photographers and gear, and detect overlapping resource conflicts automatically."
        actions={
          <>
            {canExport && (
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </Button>
            )}
            {canCreate && (
              <Button variant="brass" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" />
                New Booking
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={viewTab}
          onChange={setViewTab}
          items={[
            { value: 'list', label: 'Booking List', count: bookings.filter((b) => !b.archived).length },
            { value: 'calendar', label: 'Calendar Agenda' },
            { value: 'archived', label: 'Archived', count: bookings.filter((b) => b.archived).length },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search shoot, venue, crew..."
              className="w-52 pl-8 text-xs"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-36 text-xs">
            <option value="all">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
          <Select value={staffFilter} onChange={(e) => setStaffFilter(e.target.value)} className="w-44 text-xs">
            <option value="all">All Crew Members</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>
        </div>
      </div>

      {viewTab === 'calendar' ? (
        calendarGroups.length === 0 ? (
          <EmptyState icon={CalendarClock} title="No scheduled shoots" description="Add a booking to populate the calendar agenda." />
        ) : (
          <div className="space-y-4">
            {calendarGroups.map(([day, list]) => (
              <Card key={day} className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-2.5">
                  <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                    {formatDate(day, settings.dateFormat)}
                  </h3>
                  <span className="text-xs text-[var(--text-muted)]">{list.length} shoot(s)</span>
                </div>
                <div className="divide-y divide-[var(--border-default)]">
                  {list.map((b) => {
                    const conflicts = detectBookingConflicts(b, activeBookingsAll);
                    return (
                      <div key={b.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] text-[var(--accent-brass-ink)]">{b.refId}</span>
                            <button
                              type="button"
                              onClick={() => setDetail(b)}
                              className="font-semibold text-sm text-[var(--text-primary)] hover:underline"
                            >
                              {b.shootTitle}
                            </button>
                            <Badge>{b.status}</Badge>
                            {conflicts.length > 0 && (
                              <Badge tone="danger">
                                <AlertTriangle className="h-3 w-3" />
                                Overlap Conflict
                              </Badge>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            {b.venue} &middot; Crew: {staffName(b.photographerId)}
                            {b.secondShooterId ? `, ${staffName(b.secondShooterId)}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 text-xs">
                          <span className="font-mono tabular-nums text-[var(--text-primary)]">
                            {b.startDateTime.slice(11, 16)}–{b.endDateTime.slice(11, 16)}
                          </span>
                          {canEdit && (
                            <Button variant="outline" size="sm" onClick={() => openEdit(b)}>
                              Edit
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={CalendarClock} title="No bookings found" description="Adjust filters or schedule a new shoot." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[940px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    <th className="px-4 py-3">Ref ID</th>
                    <th className="px-4 py-3">Shoot</th>
                    <th className="px-4 py-3">Venue</th>
                    <th className="px-4 py-3">Date / Time</th>
                    <th className="px-4 py-3">Lead Crew</th>
                    <th className="px-4 py-3">Equipment</th>
                    <th className="px-4 py-3 text-right">Duration</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)]">
                  {filtered.map((b) => {
                    const conflicts = detectBookingConflicts(b, activeBookingsAll);
                    const hasLinkedProject = projects.some((p) => p.bookingId === b.id);
                    return (
                      <tr key={b.id} className={conflicts.length > 0 ? 'bg-amber-500/[0.06] hover:bg-amber-500/[0.1]' : 'hover:bg-[var(--bg-elevated)]/70'}>
                        <td className="px-4 py-3 font-mono text-[11px] font-medium text-[var(--accent-brass-ink)]">
                          {b.refId}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setDetail(b)}
                            className="font-semibold text-[var(--text-primary)] hover:underline"
                          >
                            {b.shootTitle}
                          </button>
                          {conflicts.length > 0 && (
                            <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-red-700 dark:text-red-400">
                              <AlertTriangle className="h-3 w-3" />
                              Conflicts with {conflicts.map((c) => c.refId).filter((v, i, a) => a.indexOf(v) === i).join(', ')}
                            </p>
                          )}
                        </td>
                        <td className="max-w-[180px] truncate px-4 py-3 text-[var(--text-secondary)]" title={b.venue}>
                          {b.venue}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-[var(--text-primary)]">
                          {formatDateTime(b.startDateTime, settings.dateFormat)}
                        </td>
                        <td className="px-4 py-3 text-[var(--text-primary)]">{staffName(b.photographerId)}</td>
                        <td className="max-w-[160px] truncate px-4 py-3 text-[var(--text-muted)]">
                          {b.equipmentIds.map(eqName).join(', ') || '—'}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[var(--text-secondary)]">{b.durationHours}h</td>
                        <td className="px-4 py-3"><Badge>{b.status}</Badge></td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={() => setDetail(b)} title="View booking">
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            {canEdit && !b.archived && (
                              <Button variant="ghost" size="icon" onClick={() => openEdit(b)} title="Edit booking">
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {canCreate && !b.archived && !hasLinkedProject && b.status !== 'Cancelled' && (
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Create Shoot Project"
                                onClick={() => {
                                  const pr = createProjectFromBooking(b.id);
                                  if (pr) toast('Project created', `${pr.refId} linked to ${b.refId}.`);
                                }}
                              >
                                <FolderPlus className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
                              </Button>
                            )}
                            {canArchive && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  if (b.archived) {
                                    archiveBooking(b.id, false);
                                    toast('Booking restored', `${b.refId} restored.`);
                                  } else {
                                    setArchiveTarget(b);
                                  }
                                }}
                                title={b.archived ? 'Restore' : 'Archive'}
                              >
                                {b.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Booking — ${editing.refId}` : 'Schedule New Shoot Booking'}
        subtitle="Real-time overlap verification checks assigned crew and equipment."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="brass" onClick={handleSubmit}>
              {editing ? 'Update Booking' : 'Save Booking'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {liveConflicts.length > 0 && (
            <div className="sm:col-span-2 rounded-md border border-red-600/35 bg-red-500/10 p-3 text-xs text-red-800 dark:text-red-300">
              <p className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-4 w-4" />
                Schedule Conflict Warning ({liveConflicts.length})
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {liveConflicts.map((c, idx) => (
                  <li key={idx}>
                    {c.type === 'equipment' ? eqName(c.resourceId) : staffName(c.resourceId)} overlaps with{' '}
                    <strong>{c.refId}</strong> ({c.shootTitle})
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Field label="Linked Client" required error={errors.clientRecordId}>
            <Select
              value={form.clientRecordId}
              onChange={(e) => {
                const cl = clients.find((c) => c.id === e.target.value);
                setForm({
                  ...form,
                  clientRecordId: e.target.value,
                  quotedTotalSnapshot: cl ? Math.max(0, cl.price - cl.discount) : form.quotedTotalSnapshot,
                });
              }}
            >
              {clients.filter((c) => !c.archived).map((c) => (
                <option key={c.id} value={c.id}>{c.refId} — {c.clientName}</option>
              ))}
            </Select>
          </Field>
          <Field label="Branch">
            <Select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
              {branches.map((br) => (
                <option key={br.id} value={br.id}>{br.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Shoot Title" required error={errors.shootTitle} className="sm:col-span-2">
            <Input value={form.shootTitle} onChange={(e) => setForm({ ...form, shootTitle: e.target.value })} placeholder="e.g., Ananya & Siddharth Muhurtham" />
          </Field>
          <Field label="Venue" required error={errors.venue} className="sm:col-span-2">
            <Input value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} placeholder="Full venue & city" />
          </Field>
          <Field label="Start Date & Time" required error={errors.startDateTime}>
            <Input type="datetime-local" value={form.startDateTime} onChange={(e) => setForm({ ...form, startDateTime: e.target.value })} />
          </Field>
          <Field label="End Date & Time" required error={errors.endDateTime}>
            <Input type="datetime-local" value={form.endDateTime} onChange={(e) => setForm({ ...form, endDateTime: e.target.value })} />
          </Field>
          <Field label="Lead Photographer" required error={errors.photographerId}>
            <Select value={form.photographerId} onChange={(e) => setForm({ ...form, photographerId: e.target.value })}>
              {staff.filter((s) => s.active).map((s) => (
                <option key={s.id} value={s.id}>{s.name} — {s.title}</option>
              ))}
            </Select>
          </Field>
          <Field label="Second Shooter (Optional)">
            <Select value={form.secondShooterId} onChange={(e) => setForm({ ...form, secondShooterId: e.target.value })}>
              <option value="">None</option>
              {staff.filter((s) => s.active && s.id !== form.photographerId).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Duration (Hours)" required error={errors.durationHours}>
            <Input type="number" min={1} step={0.5} value={form.durationHours} onChange={(e) => setForm({ ...form, durationHours: Number(e.target.value) })} />
          </Field>
          <Field label="Deposit Amount (INR)" error={errors.depositAmount}>
            <Input type="number" min={0} step={500} value={form.depositAmount} onChange={(e) => setForm({ ...form, depositAmount: Number(e.target.value) })} />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as BookingStatus })}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={form.depositPaid}
                onChange={(e) => setForm({ ...form, depositPaid: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent-brass)]"
              />
              Deposit received (demo record)
            </label>
          </div>
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-xs font-medium text-[var(--text-secondary)]">Assign Equipment Kit</p>
            <div className="flex flex-wrap gap-1.5">
              {equipment.map((eq) => {
                const active = form.equipmentIds.includes(eq.id);
                return (
                  <button
                    key={eq.id}
                    type="button"
                    disabled={eq.status !== 'Available'}
                    onClick={() => toggleEquipment(eq.id)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-[var(--accent-brass)] bg-[var(--accent-brass-soft)] text-[var(--accent-brass-ink)]'
                        : 'border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    } ${eq.status !== 'Available' ? 'opacity-45 cursor-not-allowed' : ''}`}
                  >
                    {eq.code} &middot; {eq.name}
                  </button>
                );
              })}
            </div>
          </div>
          <Field label="Call Sheet / Special Instructions" className="sm:col-span-2">
            <Textarea value={form.specialInstructions} onChange={(e) => setForm({ ...form, specialInstructions: e.target.value })} />
          </Field>
        </form>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.shootTitle ?? ''}
        subtitle={detail ? `${detail.refId} • ${detail.venue}` : ''}
        badge={detail ? <Badge>{detail.status}</Badge> : undefined}
        footer={
          detail && canEdit && (
            <Button variant="outline" size="sm" onClick={() => { openEdit(detail); setDetail(null); }}>
              <Pencil className="h-3.5 w-3.5" /> Edit Booking
            </Button>
          )
        }
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3.5">
              <div>
                <p className="text-[var(--text-muted)]">Client</p>
                <p className="font-semibold text-[var(--text-primary)]">{clientName(detail.clientRecordId)}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Lead Photographer</p>
                <p className="font-semibold text-[var(--text-primary)]">{staffName(detail.photographerId)}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Start</p>
                <p className="font-medium">{formatDateTime(detail.startDateTime, settings.dateFormat)}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">End</p>
                <p className="font-medium">{formatDateTime(detail.endDateTime, settings.dateFormat)}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Deposit</p>
                <p className="font-semibold tabular-nums">
                  {formatINR(detail.depositAmount)} ({detail.depositPaid ? 'Paid' : 'Pending'})
                </p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Quote Snapshot</p>
                <p className="font-semibold tabular-nums">{formatINR(detail.quotedTotalSnapshot)}</p>
              </div>
            </div>
            <div>
              <h4 className="font-semibold uppercase tracking-wide text-[var(--text-muted)]">Assigned Gear</h4>
              <p className="mt-1 text-[var(--text-primary)]">
                {detail.equipmentIds.map(eqName).join(', ') || 'None assigned'}
              </p>
            </div>
            <div>
              <h4 className="font-semibold uppercase tracking-wide text-[var(--text-muted)]">Instructions</h4>
              <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">
                {detail.specialInstructions || 'No special instructions recorded.'}
              </p>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) {
            archiveBooking(archiveTarget.id, true);
            toast('Booking archived', `${archiveTarget.refId} moved to archive.`);
          }
        }}
        title="Archive Booking?"
        description={`Archive "${archiveTarget?.shootTitle ?? ''}"? You can restore it later from the Archived tab.`}
        confirmLabel="Archive"
      />
    </div>
  );
}
