import { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Star,
  CheckCircle2,
  Circle,
  Images,
  Upload,
  Eye,
  Archive,
  RotateCcw,
} from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import type { GalleryPhotoRecord, GalleryStatus } from '@/types/studio';
import { hasPermission } from '@/lib/constants';
import { validateGalleryPhoto, type ValidationErrors } from '@/lib/validation';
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

const STATUS_OPTIONS: GalleryStatus[] = [
  'Uploaded (Local)',
  'Pending Review',
  'Shortlisted',
  'Selected',
  'Retouch Requested',
  'Rejected',
];

const CATEGORIES: GalleryPhotoRecord['category'][] = [
  'Highlight',
  'Couple',
  'Family',
  'Ritual',
  'Candid',
  'Venue',
  'Product',
];

const FALLBACK_PALETTES = [
  'linear-gradient(135deg, #241F1A 0%, #7C6233 55%, #DFC58C 100%)',
  'linear-gradient(135deg, #1E1C1B 0%, #4E493F 50%, #C6A664 100%)',
  'linear-gradient(135deg, #322419 0%, #8E5B32 50%, #E7D2B0 100%)',
  'linear-gradient(135deg, #191B1E 0%, #3E4246 55%, #B8B0A0 100%)',
];

export function GallerySelectionPage() {
  const { toast } = useToast();
  const {
    gallery,
    projects,
    activeRole,
    addGalleryPhoto,
    updateGalleryPhoto,
    togglePhotoSelected,
    archiveGalleryPhoto,
  } = useStudioStore();

  const canCreate = hasPermission(activeRole, 'gallery', 'create');
  const canEdit = hasPermission(activeRole, 'gallery', 'edit');
  const canArchive = hasPermission(activeRole, 'gallery', 'archive');

  const [viewTab, setViewTab] = useState<'grid' | 'table' | 'selected'>('grid');
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const detail = gallery.find((g) => g.id === detailId) ?? null;

  const [form, setForm] = useState({
    projectId: projects.find((p) => !p.archived)?.id ?? '',
    photoId: '',
    title: '',
    thumbnailDataUrl: '' as string | undefined,
    category: 'Highlight' as GalleryPhotoRecord['category'],
    rating: 4 as GalleryPhotoRecord['rating'],
    selected: false,
    clientComments: '',
    albumGroup: 'Highlights',
    status: 'Uploaded (Local)' as GalleryStatus,
  });
  const [errors, setErrors] = useState<ValidationErrors>({});

  const projectTitle = (id: string) => projects.find((p) => p.id === id)?.projectTitle ?? 'Project';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return gallery
      .filter((g) => !g.archived)
      .filter((g) => (viewTab === 'selected' ? g.selected : true))
      .filter((g) => projectFilter === 'all' || g.projectId === projectFilter)
      .filter((g) => statusFilter === 'all' || g.status === statusFilter)
      .filter(
        (g) =>
          !q ||
          g.refId.toLowerCase().includes(q) ||
          g.photoId.toLowerCase().includes(q) ||
          g.title.toLowerCase().includes(q) ||
          g.albumGroup.toLowerCase().includes(q) ||
          g.clientComments.toLowerCase().includes(q)
      );
  }, [gallery, viewTab, projectFilter, statusFilter, search]);

  const handleLocalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      toast('Large file warning', 'For smooth LocalStorage demo persistence, choose an image under 1.5 MB.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        photoId: prev.photoId || file.name,
        title: prev.title || file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' '),
        thumbnailDataUrl: String(reader.result ?? ''),
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateGalleryPhoto(form);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    const paletteHint = FALLBACK_PALETTES[gallery.length % FALLBACK_PALETTES.length];
    const created = addGalleryPhoto({
      ...form,
      title: form.title || form.photoId,
      paletteHint,
      status: form.selected ? 'Selected' : form.status,
    });
    toast('Photo added (local only)', `${created.photoId} stored in browser gallery metadata.`);
    setModalOpen(false);
    setForm((prev) => ({ ...prev, photoId: '', title: '', thumbnailDataUrl: undefined, clientComments: '' }));
  };

  const selectedCount = gallery.filter((g) => !g.archived && g.selected).length;

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <PageHeader
        title="Gallery & Selection"
        description="Simulated local photo proofing workspace with ratings, selections, client comments, and album groups. No cloud photo hosting."
        actions={
          canCreate && (
            <Button
              variant="brass"
              size="sm"
              onClick={() => {
                setErrors({});
                setModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Local Photo
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={viewTab}
          onChange={setViewTab}
          items={[
            { value: 'grid', label: 'Gallery Grid', count: gallery.filter((g) => !g.archived).length },
            { value: 'selected', label: 'Selected Pool', count: selectedCount },
            { value: 'table', label: 'List View' },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search photo ID, group, comment..."
              className="w-56 pl-8 text-xs"
            />
          </div>
          <Select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="w-48 text-xs">
            <option value="all">All Projects</option>
            {projects.filter((p) => !p.archived).map((p) => (
              <option key={p.id} value={p.id}>{p.refId} — {p.projectTitle.slice(0, 22)}</option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-40 text-xs">
            <option value="all">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Images}
          title="No gallery frames found"
          description="Try another filter or add a local demo thumbnail image."
        />
      ) : viewTab === 'table' ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  <th className="px-4 py-3">Ref ID</th>
                  <th className="px-4 py-3">Photo ID</th>
                  <th className="px-4 py-3">Album Group</th>
                  <th className="px-4 py-3">Rating</th>
                  <th className="px-4 py-3">Selected</th>
                  <th className="px-4 py-3">Comment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {filtered.map((g) => (
                  <tr key={g.id} className="hover:bg-[var(--bg-elevated)]/70">
                    <td className="px-4 py-3 font-mono text-[11px] text-[var(--accent-brass-ink)]">{g.refId}</td>
                    <td className="px-4 py-3 font-semibold text-[var(--text-primary)]">{g.photoId}</td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{g.albumGroup}</td>
                    <td className="px-4 py-3 text-amber-500">{'★'.repeat(g.rating)}{'☆'.repeat(5 - g.rating)}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => togglePhotoSelected(g.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium"
                      >
                        {g.selected ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Selected
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                            <Circle className="h-3.5 w-3.5" /> Select
                          </span>
                        )}
                      </button>
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-[var(--text-secondary)]">{g.clientComments || '—'}</td>
                    <td className="px-4 py-3"><Badge>{g.status}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="icon" onClick={() => setDetailId(g.id)}>
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((g) => (
            <Card key={g.id} className="group overflow-hidden transition-all hover:border-[var(--accent-brass)]/60">
              <div
                className="relative aspect-[4/3] w-full cursor-pointer overflow-hidden"
                style={g.thumbnailDataUrl ? undefined : { background: g.paletteHint }}
                onClick={() => setDetailId(g.id)}
              >
                {g.thumbnailDataUrl ? (
                  <img src={g.thumbnailDataUrl} alt={g.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full flex-col justify-between p-3 text-white/90">
                    <div className="flex items-center justify-between">
                      <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] backdrop-blur-xs">
                        {g.photoId}
                      </span>
                      <span className="rounded bg-black/40 px-1.5 py-0.5 text-[10px] backdrop-blur-xs">
                        {g.category}
                      </span>
                    </div>
                    <p className="font-display text-sm font-medium drop-shadow-sm">{g.title}</p>
                  </div>
                )}

                {canEdit && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePhotoSelected(g.id);
                    }}
                    className={`absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm transition-colors ${
                      g.selected
                        ? 'bg-emerald-600 text-white'
                        : 'bg-black/60 text-white hover:bg-black/80'
                    }`}
                  >
                    {g.selected ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
                    {g.selected ? 'Selected' : 'Pick'}
                  </button>
                )}
              </div>

              <div className="space-y-2 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] font-semibold text-[var(--accent-brass-ink)]">
                    {g.albumGroup}
                  </span>
                  <Badge>{g.status}</Badge>
                </div>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => updateGalleryPhoto(g.id, { rating: star as GalleryPhotoRecord['rating'] })}
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star
                        className={`h-3.5 w-3.5 ${
                          star <= g.rating ? 'fill-amber-500 text-amber-500' : 'text-[var(--border-strong)]'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-auto font-mono text-[10px] text-[var(--text-muted)]">{g.refId}</span>
                </div>
                {g.clientComments && (
                  <p className="line-clamp-2 rounded bg-[var(--bg-elevated)] px-2 py-1 text-[11px] text-[var(--text-secondary)]">
                    &ldquo;{g.clientComments}&rdquo;
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add Local Photo Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Local Gallery Metadata"
        subtitle="Optional thumbnail stays strictly inside browser storage (no cloud upload)."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="brass" onClick={handleSubmit}>Save to Local Gallery</Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Field label="Project" required error={errors.projectId} className="sm:col-span-2">
            <Select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })}>
              {projects.filter((p) => !p.archived).map((p) => (
                <option key={p.id} value={p.id}>{p.refId} — {p.projectTitle}</option>
              ))}
            </Select>
          </Field>
          <Field label="Photo ID / Filename" required error={errors.photoId}>
            <Input value={form.photoId} onChange={(e) => setForm({ ...form, photoId: e.target.value })} placeholder="MVW_0920.JPG" />
          </Field>
          <Field label="Album Group" required error={errors.albumGroup}>
            <Input value={form.albumGroup} onChange={(e) => setForm({ ...form, albumGroup: e.target.value })} placeholder="Muhurtham Opening" />
          </Field>
          <Field label="Title / Caption">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Short editorial label" />
          </Field>
          <Field label="Category">
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as GalleryPhotoRecord['category'] })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleLocalFileChange} />
            <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              {form.thumbnailDataUrl ? 'Replace Local Preview Image' : 'Attach Local Preview Image (Optional)'}
            </Button>
            {form.thumbnailDataUrl && (
              <img src={form.thumbnailDataUrl} alt="Local preview" className="mt-2 h-28 rounded-md border border-[var(--border-default)] object-cover" />
            )}
          </div>
          <Field label="Client Comment" className="sm:col-span-2">
            <Textarea value={form.clientComments} onChange={(e) => setForm({ ...form, clientComments: e.target.value })} placeholder="Retouch request, framing note, or favorite pick..." />
          </Field>
        </form>
      </Modal>

      {/* Review Drawer */}
      <Drawer
        open={Boolean(detail)}
        onClose={() => setDetailId(null)}
        title={detail?.photoId ?? ''}
        subtitle={detail ? `${detail.refId} • ${projectTitle(detail.projectId)}` : ''}
        badge={detail ? <Badge>{detail.status}</Badge> : undefined}
      >
        {detail && (
          <div className="space-y-4">
            <div
              className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-[var(--border-default)]"
              style={detail.thumbnailDataUrl ? undefined : { background: detail.paletteHint }}
            >
              {detail.thumbnailDataUrl ? (
                <img src={detail.thumbnailDataUrl} alt={detail.title} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-end p-4 text-white">
                  <div>
                    <p className="font-mono text-xs opacity-80">{detail.photoId}</p>
                    <p className="font-display text-lg">{detail.title}</p>
                  </div>
                </div>
              )}
            </div>

            {canEdit && (
              <div className="space-y-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Selection Status</span>
                  <Button
                    variant={detail.selected ? 'secondary' : 'brass'}
                    size="sm"
                    onClick={() => togglePhotoSelected(detail.id)}
                  >
                    {detail.selected ? 'Remove Selection' : 'Mark Selected'}
                  </Button>
                </div>
                <Field label="Proofing State">
                  <Select
                    value={detail.status}
                    onChange={(e) => updateGalleryPhoto(detail.id, { status: e.target.value as GalleryStatus })}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Client / Editor Comment">
                  <Textarea
                    value={detail.clientComments}
                    onChange={(e) => updateGalleryPhoto(detail.id, { clientComments: e.target.value })}
                  />
                </Field>
                {canArchive && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      archiveGalleryPhoto(detail.id, !detail.archived);
                      setDetailId(null);
                      toast(detail.archived ? 'Photo restored' : 'Photo archived', detail.photoId);
                    }}
                  >
                    {detail.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                    {detail.archived ? 'Restore' : 'Archive Frame'}
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
