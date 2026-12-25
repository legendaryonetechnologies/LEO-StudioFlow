import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Lock,
  Unlock,
  BookOpenCheck,
  History,
  CheckCircle2,
  Eye,
} from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import type { AlbumRecord, AlbumStatus } from '@/types/studio';
import { hasPermission } from '@/lib/constants';
import { validateAlbum, type ValidationErrors } from '@/lib/validation';
import { formatDate } from '@/lib/utils';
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
  Textarea,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';

const STATUS_OPTIONS: AlbumStatus[] = [
  'Draft Layout',
  'Internal QC',
  'Sent to Client',
  'Changes Requested',
  'Approved & Locked',
  'Sent to Print',
  'Print Received',
];

export function AlbumRevisionsPage() {
  const { toast } = useToast();
  const {
    albums,
    projects,
    staff,
    branches,
    activeBranchId,
    activeRole,
    settings,
    addAlbum,
    addAlbumRevision,
    approveAndLockAlbum,
    unlockAlbum,
  } = useStudioStore();

  const canCreate = hasPermission(activeRole, 'albums', 'create');
  const canEdit = hasPermission(activeRole, 'albums', 'edit');
  const canApprove = hasPermission(activeRole, 'albums', 'approve');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [revModal, setRevModal] = useState<AlbumRecord | null>(null);
  const [revForm, setRevForm] = useState({ version: '', note: '', nextStatus: 'Internal QC' as AlbumStatus });
  const [unlockModal, setUnlockModal] = useState<AlbumRecord | null>(null);
  const [unlockReason, setUnlockReason] = useState('');

  const detail = albums.find((a) => a.id === detailId) ?? null;

  const [form, setForm] = useState({
    branchId: activeBranchId === 'all' ? branches[0]?.id ?? 'br_chn' : activeBranchId,
    projectId: projects.find((p) => !p.archived)?.id ?? '',
    albumSize: '12x36 Layflat',
    coverFinish: 'Warm Linen + Brass Foil Emboss',
    pageCount: 40,
    currentRevision: 'v1.0',
    previewNote: '',
    reviewerId: staff[0]?.id ?? '',
    approvalState: 'Pending' as AlbumRecord['approvalState'],
    approvalLocked: false,
    status: 'Draft Layout' as AlbumStatus,
  });
  const [errors, setErrors] = useState<ValidationErrors>({});

  const projectName = (id: string) => projects.find((p) => p.id === id)?.projectTitle ?? 'Project';
  const staffName = (id: string) => staff.find((s) => s.id === id)?.name ?? 'Reviewer';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return albums
      .filter((a) => !a.archived)
      .filter((a) => activeBranchId === 'all' || a.branchId === activeBranchId)
      .filter((a) => statusFilter === 'all' || a.status === statusFilter)
      .filter(
        (a) =>
          !q ||
          a.refId.toLowerCase().includes(q) ||
          a.albumSize.toLowerCase().includes(q) ||
          projectName(a.projectId).toLowerCase().includes(q)
      )
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [albums, activeBranchId, statusFilter, search, projects]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateAlbum(form);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    const created = addAlbum(form);
    toast('Album created', `${created.refId} (${created.albumSize}) queued.`);
    setCreateOpen(false);
  };

  const openRevisionModal = (al: AlbumRecord) => {
    const match = al.currentRevision.match(/^v(\d+)\.(\d+)$/);
    const nextVer = match ? `v${match[1]}.${Number(match[2]) + 1}` : `${al.currentRevision}-rev`;
    setRevForm({ version: nextVer, note: '', nextStatus: 'Sent to Client' });
    setRevModal(al);
  };

  const handleAddRevision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!revModal || !revForm.version.trim() || !revForm.note.trim()) {
      toast('Missing fields', 'Provide a version label and revision note.', 'warning');
      return;
    }
    addAlbumRevision(revModal.id, revForm.version.trim(), revForm.note.trim(), revForm.nextStatus);
    toast('Revision logged', `${revModal.refId} updated to ${revForm.version}.`);
    setRevModal(null);
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <PageHeader
        title="Album & Revisions"
        description="Manage album design queue, version history, client proof notes, and approval locks before print."
        actions={
          canCreate && (
            <Button variant="brass" size="sm" onClick={() => { setErrors({}); setCreateOpen(true); }}>
              <Plus className="h-3.5 w-3.5" />
              New Album Job
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search album ref, project, size..."
            className="w-60 pl-8 text-xs"
          />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44 text-xs">
          <option value="all">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
      </div>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState icon={BookOpenCheck} title="No album jobs found" description="Create an album layout job to begin tracking revisions." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  <th className="px-4 py-3">Ref ID</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Album Size & Cover</th>
                  <th className="px-4 py-3 text-right">Pages</th>
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Reviewer</th>
                  <th className="px-4 py-3">Approval Lock</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-[var(--bg-elevated)]/70">
                    <td className="px-4 py-3 font-mono text-[11px] font-medium text-[var(--accent-brass-ink)]">{a.refId}</td>
                    <td className="max-w-[200px] truncate px-4 py-3 font-semibold text-[var(--text-primary)]">
                      <button type="button" onClick={() => setDetailId(a.id)} className="hover:underline text-left">
                        {projectName(a.projectId)}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-[var(--text-primary)]">{a.albumSize}</span>
                      <p className="text-[11px] text-[var(--text-muted)]">{a.coverFinish}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--text-secondary)]">{a.pageCount}p</td>
                    <td className="px-4 py-3 font-mono text-[11px]">{a.currentRevision}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{staffName(a.reviewerId)}</td>
                    <td className="px-4 py-3">
                      {a.approvalLocked ? (
                        <Badge tone="success">
                          <Lock className="h-3 w-3" /> Locked
                        </Badge>
                      ) : (
                        <Badge tone="warning">
                          <Unlock className="h-3 w-3" /> Unlocked
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3"><Badge>{a.status}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => setDetailId(a.id)} title="View history">
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {!a.approvalLocked && canEdit && (
                          <Button variant="outline" size="sm" onClick={() => openRevisionModal(a)}>
                            + Revision
                          </Button>
                        )}
                        {!a.approvalLocked && canApprove && (
                          <Button
                            variant="brass"
                            size="sm"
                            onClick={() => {
                              approveAndLockAlbum(a.id);
                              toast('Album approved & locked', `${a.refId} locked for print production.`);
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Album Layout Job"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="brass" onClick={handleCreate}>Create Album</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Field label="Project" required error={errors.projectId} className="sm:col-span-2">
            <Select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })}>
              {projects.filter((p) => !p.archived).map((p) => (
                <option key={p.id} value={p.id}>{p.refId} — {p.projectTitle}</option>
              ))}
            </Select>
          </Field>
          <Field label="Album Size" required error={errors.albumSize}>
            <Input value={form.albumSize} onChange={(e) => setForm({ ...form, albumSize: e.target.value })} placeholder="12x36 Layflat" />
          </Field>
          <Field label="Cover Finish">
            <Input value={form.coverFinish} onChange={(e) => setForm({ ...form, coverFinish: e.target.value })} />
          </Field>
          <Field label="Page Count" required error={errors.pageCount}>
            <Input type="number" min={10} step={2} value={form.pageCount} onChange={(e) => setForm({ ...form, pageCount: Number(e.target.value) })} />
          </Field>
          <Field label="Initial Revision" required error={errors.currentRevision}>
            <Input value={form.currentRevision} onChange={(e) => setForm({ ...form, currentRevision: e.target.value })} />
          </Field>
          <Field label="Reviewer" required error={errors.reviewerId}>
            <Select value={form.reviewerId} onChange={(e) => setForm({ ...form, reviewerId: e.target.value })}>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AlbumStatus })}>
              {STATUS_OPTIONS.filter((s) => s !== 'Approved & Locked').map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Preview Note" className="sm:col-span-2">
            <Textarea value={form.previewNote} onChange={(e) => setForm({ ...form, previewNote: e.target.value })} placeholder="Describe initial spread layout or cover foil instructions..." />
          </Field>
        </form>
      </Modal>

      {/* Log Revision Modal */}
      <Modal
        open={Boolean(revModal)}
        onClose={() => setRevModal(null)}
        title={`Log Revision — ${revModal?.refId ?? ''}`}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setRevModal(null)}>Cancel</Button>
            <Button variant="brass" onClick={handleAddRevision}>Save Revision</Button>
          </>
        }
      >
        <form onSubmit={handleAddRevision} className="space-y-3">
          <Field label="Version Tag" required>
            <Input value={revForm.version} onChange={(e) => setRevForm({ ...revForm, version: e.target.value })} />
          </Field>
          <Field label="Next Status">
            <Select value={revForm.nextStatus} onChange={(e) => setRevForm({ ...revForm, nextStatus: e.target.value as AlbumStatus })}>
              {['Draft Layout', 'Internal QC', 'Sent to Client', 'Changes Requested'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Revision Note" required>
            <Textarea value={revForm.note} onChange={(e) => setRevForm({ ...revForm, note: e.target.value })} placeholder="Changes made to spreads, crops, or typography..." />
          </Field>
        </form>
      </Modal>

      {/* Unlock Reason Modal */}
      <Modal
        open={Boolean(unlockModal)}
        onClose={() => setUnlockModal(null)}
        title={`Unlock Album Approval — ${unlockModal?.refId ?? ''}`}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="outline" onClick={() => setUnlockModal(null)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (!unlockModal || !unlockReason.trim()) {
                  toast('Reason required', 'Enter a reason to unlock a signed album.', 'warning');
                  return;
                }
                unlockAlbum(unlockModal.id, unlockReason.trim());
                toast('Approval unlocked', `${unlockModal.refId} reopened for revision.`);
                setUnlockModal(null);
                setUnlockReason('');
              }}
            >
              Unlock for Revision
            </Button>
          </>
        }
      >
        <p className="mb-3 text-xs text-[var(--text-secondary)]">
          Unlocking records an append-only audit entry in the revision timeline.
        </p>
        <Field label="Reason for Unlocking" required>
          <Textarea value={unlockReason} onChange={(e) => setUnlockReason(e.target.value)} placeholder="e.g., Client requested name spelling change on cover." />
        </Field>
      </Modal>

      {/* Revision History Drawer */}
      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetailId(null)}
        title={detail ? `${detail.refId} — ${detail.albumSize}` : ''}
        subtitle={detail ? `${projectName(detail.projectId)} • ${detail.pageCount} pages` : ''}
        badge={detail ? <Badge>{detail.status}</Badge> : undefined}
        footer={
          detail && (
            <>
              {detail.approvalLocked && canApprove && (
                <Button variant="outline" size="sm" onClick={() => setUnlockModal(detail)}>
                  <Unlock className="h-3.5 w-3.5" /> Unlock
                </Button>
              )}
              {!detail.approvalLocked && canApprove && (
                <Button
                  variant="brass"
                  size="sm"
                  onClick={() => {
                    approveAndLockAlbum(detail.id);
                    toast('Approved & locked', `${detail.refId} is now locked for print.`);
                  }}
                >
                  <Lock className="h-3.5 w-3.5" /> Approve & Lock
                </Button>
              )}
            </>
          )
        }
      >
        {detail && (
          <div className="space-y-4">
            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3.5 text-xs space-y-1">
              <p><strong>Cover Finish:</strong> {detail.coverFinish}</p>
              <p><strong>Current Version:</strong> <span className="font-mono">{detail.currentRevision}</span></p>
              <p><strong>Approval State:</strong> {detail.approvalState} {detail.approvedBy ? `by ${detail.approvedBy}` : ''}</p>
              <p><strong>Latest Note:</strong> {detail.previewNote}</p>
            </div>
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <History className="h-3.5 w-3.5" /> Revision Timeline
              </h4>
              <ol className="space-y-2.5 border-l-2 border-[var(--border-default)] pl-4">
                {detail.revisionHistory.slice().reverse().map((rv) => (
                  <li key={rv.id} className="relative rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-xs">
                    <span className="absolute -left-[22px] top-3.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-surface)] bg-[var(--accent-brass)]" />
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[var(--accent-brass-ink)]">{rv.version}</span>
                      <Badge>{rv.status}</Badge>
                    </div>
                    <p className="mt-1 text-[var(--text-primary)]">{rv.note}</p>
                    <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                      {rv.reviewerName} &middot; {formatDate(rv.createdAt, settings.dateFormat)}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
