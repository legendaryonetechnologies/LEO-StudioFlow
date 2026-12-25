import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  FolderKanban,
  CheckSquare,
  Square,
  Eye,
  Pencil,
  Archive,
  RotateCcw,
} from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import type { ProjectStatus, ShootProjectRecord, ShotListItem } from '@/types/studio';
import { hasPermission } from '@/lib/constants';
import { validateProject, type ValidationErrors } from '@/lib/validation';
import { formatDate, relativeDaysFromToday } from '@/lib/utils';
import {
  Badge,
  Button,
  Card,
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

const STATUS_OPTIONS: ProjectStatus[] = [
  'Pre-Production',
  'Shooting',
  'Ingest & Backup',
  'Culling',
  'Editing',
  'Ready for Selection',
  'Selection Complete',
  'Album Design',
  'Ready for Delivery',
  'Delivered',
];

const KANBAN_GROUPS: { label: string; statuses: ProjectStatus[] }[] = [
  { label: 'Pre-Prod & Shoot', statuses: ['Pre-Production', 'Shooting'] },
  { label: 'Ingest, Cull & Edit', statuses: ['Ingest & Backup', 'Culling', 'Editing'] },
  { label: 'Selection & Album', statuses: ['Ready for Selection', 'Selection Complete', 'Album Design'] },
  { label: 'Delivery', statuses: ['Ready for Delivery', 'Delivered'] },
];

export function ShootProjectsPage() {
  const { toast } = useToast();
  const {
    projects,
    bookings,
    staff,
    branches,
    activeBranchId,
    activeRole,
    settings,
    addProject,
    updateProject,
    toggleShotListItem,
    addShotListItem,
    archiveProject,
  } = useStudioStore();

  const canCreate = hasPermission(activeRole, 'projects', 'create');
  const canEdit = hasPermission(activeRole, 'projects', 'edit');
  const canArchive = hasPermission(activeRole, 'projects', 'archive');

  const [viewTab, setViewTab] = useState<'list' | 'kanban' | 'archived'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ShootProjectRecord | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [newShotLabel, setNewShotLabel] = useState('');
  const [newShotCat, setNewShotCat] = useState<ShotListItem['category']>('Ceremony');

  const detail = projects.find((p) => p.id === detailId) ?? null;

  const staffName = (id: string) => staff.find((s) => s.id === id)?.name ?? 'Unassigned';
  const bookingRef = (id: string) => bookings.find((b) => b.id === id)?.refId ?? '—';

  const defaultBooking = bookings.find((b) => !b.archived) ?? bookings[0];
  const emptyForm = {
    branchId: activeBranchId === 'all' ? branches[0]?.id ?? 'br_chn' : activeBranchId,
    bookingId: defaultBooking?.id ?? '',
    clientRecordId: defaultBooking?.clientRecordId ?? '',
    projectTitle: '',
    primaryTask: '',
    assignedStaffId: staff[0]?.id ?? '',
    deadline: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    deliverableSummary: '',
    progressPercent: 0,
    status: 'Pre-Production' as ProjectStatus,
    notes: '',
  };

  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<ValidationErrors>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects
      .filter((p) => (viewTab === 'archived' ? p.archived : !p.archived))
      .filter((p) => activeBranchId === 'all' || p.branchId === activeBranchId)
      .filter((p) => statusFilter === 'all' || p.status === statusFilter)
      .filter(
        (p) =>
          !q ||
          p.refId.toLowerCase().includes(q) ||
          p.projectTitle.toLowerCase().includes(q) ||
          p.primaryTask.toLowerCase().includes(q) ||
          staffName(p.assignedStaffId).toLowerCase().includes(q)
      )
      .sort((a, b) => a.deadline.localeCompare(b.deadline));
  }, [projects, viewTab, activeBranchId, statusFilter, search, staff]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (p: ShootProjectRecord) => {
    setEditing(p);
    setForm({
      branchId: p.branchId,
      bookingId: p.bookingId,
      clientRecordId: p.clientRecordId,
      projectTitle: p.projectTitle,
      primaryTask: p.primaryTask,
      assignedStaffId: p.assignedStaffId,
      deadline: p.deadline,
      deliverableSummary: p.deliverableSummary,
      progressPercent: p.progressPercent,
      status: p.status,
      notes: p.notes,
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateProject(form);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    const linked = bookings.find((b) => b.id === form.bookingId);
    const payload = {
      ...form,
      clientRecordId: linked?.clientRecordId ?? form.clientRecordId,
    };
    if (editing) {
      updateProject(editing.id, payload);
      toast('Project updated', `${payload.projectTitle} saved.`);
    } else {
      const created = addProject({
        ...payload,
        shotList: [
          { id: `sl_${Date.now()}_1`, label: 'RAW ingest & local backup verification', category: 'Post-Edit', completed: false },
          { id: `sl_${Date.now()}_2`, label: 'Hero ceremony & portrait culling', category: 'Portrait', completed: false },
        ],
      });
      toast('Project created', `${created.refId} added to studio queue.`);
    }
    setModalOpen(false);
  };

  const handleAddShot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !newShotLabel.trim()) return;
    addShotListItem(detail.id, newShotLabel, newShotCat);
    setNewShotLabel('');
    toast('Checklist item added', `Updated shot list for ${detail.refId}.`);
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <PageHeader
        title="Shoot Projects"
        description="Track production checklists, shot lists, editing progress, and handoff deadlines."
        actions={
          canCreate && (
            <Button variant="brass" size="sm" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              New Shoot Project
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={viewTab}
          onChange={setViewTab}
          items={[
            { value: 'list', label: 'Project Table', count: projects.filter((p) => !p.archived).length },
            { value: 'kanban', label: 'Stage Board' },
            { value: 'archived', label: 'Archived', count: projects.filter((p) => p.archived).length },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search project, task, staff..."
              className="w-56 pl-8 text-xs"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44 text-xs">
            <option value="all">All Stages</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>
      </div>

      {viewTab === 'kanban' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {KANBAN_GROUPS.map((col) => {
            const items = filtered.filter((p) => col.statuses.includes(p.status));
            return (
              <div key={col.label} className="flex flex-col rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3">
                <div className="mb-2.5 flex items-center justify-between px-1">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    {col.label}
                  </h3>
                  <span className="rounded-full bg-[var(--accent-brass-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-brass-ink)] tabular-nums">
                    {items.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {items.length === 0 ? (
                    <p className="rounded-md border border-dashed border-[var(--border-strong)] p-3 text-center text-[11px] text-[var(--text-muted)]">
                      No projects in this stage
                    </p>
                  ) : (
                    items.map((p) => (
                      <Card
                        key={p.id}
                        className="cursor-pointer p-3 transition-colors hover:border-[var(--accent-brass)]/60"
                        onClick={() => setDetailId(p.id)}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-medium text-[var(--accent-brass-ink)]">
                            {p.refId}
                          </span>
                          <Badge>{p.status}</Badge>
                        </div>
                        <p className="mt-1.5 text-xs font-semibold text-[var(--text-primary)]">{p.projectTitle}</p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--text-secondary)]">{p.primaryTask}</p>
                        <div className="mt-3">
                          <div className="mb-1 flex justify-between text-[10px] text-[var(--text-muted)]">
                            <span>{staffName(p.assignedStaffId)}</span>
                            <span className="tabular-nums font-medium">{p.progressPercent}%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                            <div className="h-full rounded-full bg-[var(--accent-brass)]" style={{ width: `${p.progressPercent}%` }} />
                          </div>
                        </div>
                      </Card>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState icon={FolderKanban} title="No projects match" description="Create a shoot project or link one from Bookings & Crew." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[940px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    <th className="px-4 py-3">Ref ID</th>
                    <th className="px-4 py-3">Booking</th>
                    <th className="px-4 py-3">Project & Task</th>
                    <th className="px-4 py-3">Shot List</th>
                    <th className="px-4 py-3">Assigned Staff</th>
                    <th className="px-4 py-3">Deadline</th>
                    <th className="px-4 py-3">Progress</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-default)]">
                  {filtered.map((p) => {
                    const doneCount = p.shotList.filter((s) => s.completed).length;
                    return (
                      <tr key={p.id} className="hover:bg-[var(--bg-elevated)]/70">
                        <td className="px-4 py-3 font-mono text-[11px] font-medium text-[var(--accent-brass-ink)]">
                          {p.refId}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[var(--text-muted)]">
                          {bookingRef(p.bookingId)}
                        </td>
                        <td className="max-w-[240px] px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setDetailId(p.id)}
                            className="font-semibold text-[var(--text-primary)] hover:underline text-left"
                          >
                            {p.projectTitle}
                          </button>
                          <p className="truncate text-[11px] text-[var(--text-muted)]">{p.primaryTask}</p>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[var(--text-secondary)]">
                          {doneCount}/{p.shotList.length} done
                        </td>
                        <td className="px-4 py-3 text-[var(--text-primary)]">{staffName(p.assignedStaffId)}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-[var(--text-primary)]">{formatDate(p.deadline, settings.dateFormat)}</span>
                          <p className="text-[10px] text-[var(--text-muted)]">{relativeDaysFromToday(p.deadline)}</p>
                        </td>
                        <td className="w-28 px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                              <div className="h-full rounded-full bg-[var(--accent-brass)]" style={{ width: `${p.progressPercent}%` }} />
                            </div>
                            <span className="w-8 text-right tabular-nums text-[11px] font-medium">{p.progressPercent}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3"><Badge>{p.status}</Badge></td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={() => setDetailId(p.id)} title="Open checklist">
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            {canEdit && !p.archived && (
                              <Button variant="ghost" size="icon" onClick={() => openEdit(p)} title="Edit project">
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {canArchive && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  archiveProject(p.id, !p.archived);
                                  toast(p.archived ? 'Project restored' : 'Project archived', p.refId);
                                }}
                                title={p.archived ? 'Restore' : 'Archive'}
                              >
                                {p.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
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
        title={editing ? `Edit Project — ${editing.refId}` : 'New Shoot Project'}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="brass" onClick={handleSubmit}>{editing ? 'Save Changes' : 'Create Project'}</Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Field label="Linked Booking" required error={errors.bookingId}>
            <Select value={form.bookingId} onChange={(e) => setForm({ ...form, bookingId: e.target.value })}>
              {bookings.filter((b) => !b.archived).map((b) => (
                <option key={b.id} value={b.id}>{b.refId} — {b.shootTitle}</option>
              ))}
            </Select>
          </Field>
          <Field label="Assigned Staff" required error={errors.assignedStaffId}>
            <Select value={form.assignedStaffId} onChange={(e) => setForm({ ...form, assignedStaffId: e.target.value })}>
              {staff.filter((s) => s.active).map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.title})</option>
              ))}
            </Select>
          </Field>
          <Field label="Project Title" required error={errors.projectTitle} className="sm:col-span-2">
            <Input value={form.projectTitle} onChange={(e) => setForm({ ...form, projectTitle: e.target.value })} />
          </Field>
          <Field label="Primary Task" required error={errors.primaryTask} className="sm:col-span-2">
            <Input value={form.primaryTask} onChange={(e) => setForm({ ...form, primaryTask: e.target.value })} />
          </Field>
          <Field label="Deadline" required error={errors.deadline}>
            <Input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
          </Field>
          <Field label="Stage">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Deliverable Summary" required error={errors.deliverableSummary} className="sm:col-span-2">
            <Input value={form.deliverableSummary} onChange={(e) => setForm({ ...form, deliverableSummary: e.target.value })} />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
        </form>
      </Modal>

      {/* Checklist & Detail Drawer */}
      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetailId(null)}
        title={detail?.projectTitle ?? ''}
        subtitle={detail ? `${detail.refId} • Due ${formatDate(detail.deadline, settings.dateFormat)}` : ''}
        badge={detail ? <Badge>{detail.status}</Badge> : undefined}
        footer={
          detail && canEdit && (
            <Button variant="outline" size="sm" onClick={() => { openEdit(detail); setDetailId(null); }}>
              <Pencil className="h-3.5 w-3.5" /> Edit Project
            </Button>
          )
        }
      >
        {detail && (
          <div className="space-y-4">
            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-primary)]">Overall Completion</span>
                <span className="font-mono font-semibold text-[var(--accent-brass-ink)]">{detail.progressPercent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div className="h-full rounded-full bg-[var(--accent-brass)] transition-all" style={{ width: `${detail.progressPercent}%` }} />
              </div>
              {canEdit && (
                <div className="mt-3">
                  <label className="text-[11px] font-medium text-[var(--text-muted)]">Update Stage</label>
                  <Select
                    className="mt-1 text-xs"
                    value={detail.status}
                    onChange={(e) => {
                      updateProject(detail.id, { status: e.target.value as ProjectStatus });
                      toast('Stage updated', `${detail.refId} → ${e.target.value}`);
                    }}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </Select>
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Shot List & Editing Checklist
              </h4>
              <ul className="space-y-1.5">
                {detail.shotList.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleShotListItem(detail.id, item.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-md border border-[var(--border-default)] px-3 py-2 text-left text-xs hover:bg-[var(--bg-elevated)] disabled:opacity-75"
                    >
                      <span className="flex items-center gap-2">
                        {item.completed ? (
                          <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                        )}
                        <span className={item.completed ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}>
                          {item.label}
                        </span>
                      </span>
                      <Badge tone="neutral">{item.category}</Badge>
                    </button>
                  </li>
                ))}
              </ul>

              {canEdit && (
                <form onSubmit={handleAddShot} className="mt-3 flex gap-2">
                  <Input
                    value={newShotLabel}
                    onChange={(e) => setNewShotLabel(e.target.value)}
                    placeholder="Add checklist item..."
                    className="flex-1 text-xs"
                  />
                  <Select
                    value={newShotCat}
                    onChange={(e) => setNewShotCat(e.target.value as ShotListItem['category'])}
                    className="w-28 text-xs"
                  >
                    {['Ceremony', 'Portrait', 'Candid', 'Detail', 'Group', 'Post-Edit'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </Select>
                  <Button type="submit" variant="secondary" size="sm">Add</Button>
                </form>
              )}
            </div>

            {detail.notes && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Notes</h4>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{detail.notes}</p>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
