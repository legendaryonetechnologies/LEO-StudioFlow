import { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  Upload,
  Eye,
  Pencil,
  Copy,
  Archive,
  RotateCcw,
  CalendarPlus,
  Users,
  FileSpreadsheet,
} from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import type { ClientPackageRecord, ClientStatus, EventType } from '@/types/studio';
import { EVENT_TYPES, hasPermission } from '@/lib/constants';
import { formatDate, formatINR } from '@/lib/utils';
import { validateClientPackage, type ValidationErrors } from '@/lib/validation';
import { exportToCsv, exportToExcelXls, parseCsvText } from '@/lib/exports';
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
  Pagination,
  Select,
  Tabs,
  Textarea,
} from '@/components/ui/Primitives';
import { useToast } from '@/components/ui/ToastProvider';

const STATUS_OPTIONS: ClientStatus[] = ['Lead', 'Quoted', 'Approved', 'Booked', 'Completed', 'Lost'];
const PAGE_SIZE = 8;

interface FormState {
  branchId: string;
  clientName: string;
  contact: string;
  email: string;
  city: string;
  eventType: EventType;
  eventDate: string;
  packageId: string;
  hours: number;
  deliverables: string;
  price: number;
  discount: number;
  terms: string;
  status: ClientStatus;
  notes: string;
}

export function ClientsPackagesPage() {
  const { toast } = useToast();
  const {
    clients,
    packages,
    branches,
    staff,
    equipment,
    bookings,
    activeBranchId,
    activeRole,
    settings,
    addClient,
    updateClient,
    archiveClient,
    duplicateClient,
    convertClientToBooking,
    importClientsCsvRows,
  } = useStudioStore();

  const canCreate = hasPermission(activeRole, 'clients', 'create');
  const canEdit = hasPermission(activeRole, 'clients', 'edit');
  const canArchive = hasPermission(activeRole, 'clients', 'archive');
  const canExport = hasPermission(activeRole, 'clients', 'export');

  const [viewTab, setViewTab] = useState<'list' | 'packages' | 'archived'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'updatedAt' | 'price' | 'clientName'>('updatedAt');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClientPackageRecord | null>(null);
  const [detailRecord, setDetailRecord] = useState<ClientPackageRecord | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ClientPackageRecord | null>(null);

  const [convertTarget, setConvertTarget] = useState<ClientPackageRecord | null>(null);
  const [convertForm, setConvertForm] = useState({
    venue: '',
    startDateTime: '',
    endDateTime: '',
    photographerId: staff.find((s) => s.role === 'photographer')?.id ?? staff[0]?.id ?? '',
    equipmentIds: [] as string[],
    depositAmount: 0,
  });

  const csvInputRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<{ headers: string[]; rows: string[][] } | null>(null);

  const defaultPkg = packages[0];
  const emptyForm: FormState = {
    branchId: activeBranchId === 'all' ? branches[0]?.id ?? '' : activeBranchId,
    clientName: '',
    contact: '',
    email: '',
    city: 'Chennai',
    eventType: defaultPkg?.eventType ?? 'Wedding',
    eventDate: '',
    packageId: defaultPkg?.id ?? '',
    hours: defaultPkg?.hours ?? 8,
    deliverables: defaultPkg?.deliverables ?? '',
    price: defaultPkg?.basePrice ?? 50000,
    discount: 0,
    terms: settings.defaultTerms,
    status: 'Lead',
    notes: '',
  };

  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<ValidationErrors>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients
      .filter((c) => (viewTab === 'archived' ? c.archived : !c.archived))
      .filter((c) => activeBranchId === 'all' || c.branchId === activeBranchId)
      .filter((c) => statusFilter === 'all' || c.status === statusFilter)
      .filter((c) => eventFilter === 'all' || c.eventType === eventFilter)
      .filter(
        (c) =>
          !q ||
          c.refId.toLowerCase().includes(q) ||
          c.clientName.toLowerCase().includes(q) ||
          c.contact.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.packageName.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (sortBy === 'price') return b.price - a.price;
        if (sortBy === 'clientName') return a.clientName.localeCompare(b.clientName);
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [clients, viewTab, activeBranchId, statusFilter, eventFilter, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (rec: ClientPackageRecord) => {
    setEditing(rec);
    setForm({
      branchId: rec.branchId,
      clientName: rec.clientName,
      contact: rec.contact,
      email: rec.email,
      city: rec.city,
      eventType: rec.eventType,
      eventDate: rec.eventDate ?? '',
      packageId: rec.packageId,
      hours: rec.hours,
      deliverables: rec.deliverables,
      price: rec.price,
      discount: rec.discount,
      terms: rec.terms,
      status: rec.status,
      notes: rec.notes,
    });
    setErrors({});
    setModalOpen(true);
  };

  const applyPackageTemplate = (pkgId: string) => {
    const pkg = packages.find((p) => p.id === pkgId);
    if (!pkg) return;
    setForm((prev) => ({
      ...prev,
      packageId: pkg.id,
      eventType: pkg.eventType,
      hours: pkg.hours,
      deliverables: pkg.deliverables,
      price: pkg.basePrice,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateClientPackage(form);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    const pkg = packages.find((p) => p.id === form.packageId);
    const payload = {
      ...form,
      packageName: pkg?.name ?? 'Custom Package',
      eventDate: form.eventDate || undefined,
    };

    if (editing) {
      updateClient(editing.id, payload);
      toast('Client updated', `${payload.clientName} saved locally.`);
    } else {
      const created = addClient(payload);
      toast('Client quote created', `${created.refId} added for ${created.clientName}.`);
    }
    setModalOpen(false);
  };

  const handleExport = (kind: 'csv' | 'excel') => {
    const headers = ['Ref ID', 'Client', 'Contact', 'City', 'Event Type', 'Package', 'Hours', 'Price (INR)', 'Discount', 'Net Quote', 'Status', 'Updated'];
    const rows = filtered.map((c) => [
      c.refId,
      c.clientName,
      c.contact,
      c.city,
      c.eventType,
      c.packageName,
      c.hours,
      c.price,
      c.discount,
      Math.max(0, c.price - c.discount),
      c.status,
      formatDate(c.updatedAt, settings.dateFormat),
    ]);
    if (kind === 'csv') {
      exportToCsv('clients-packages.csv', headers, rows);
      toast('CSV exported', `${rows.length} filtered client records downloaded.`);
    } else {
      exportToExcelXls('clients-packages.xls', 'LEO StudioFlow — Clients & Packages', headers, rows);
      toast('Excel exported', `${rows.length} filtered client records downloaded.`);
    }
  };

  const handleCsvFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const parsed = parseCsvText(text);
      if (parsed.rows.length === 0) {
        toast('Empty CSV', 'No rows found in uploaded file.', 'warning');
        return;
      }
      setImportPreview(parsed);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const confirmCsvImport = () => {
    if (!importPreview) return;
    const validRows = importPreview.rows
      .filter((r) => r[0] && r[1])
      .map((r) => {
        const pkg = packages[0];
        return {
          branchId: activeBranchId === 'all' ? branches[0]?.id ?? 'br_chn' : activeBranchId,
          clientName: r[0],
          contact: r[1],
          email: r[2] || '',
          city: r[3] || 'Chennai',
          eventType: (EVENT_TYPES.includes(r[4] as EventType) ? r[4] : 'Wedding') as EventType,
          packageId: pkg?.id ?? 'pkg_classic',
          packageName: pkg?.name ?? 'Classic Tamil Wedding',
          hours: Number(r[5]) > 0 ? Number(r[5]) : pkg?.hours ?? 8,
          deliverables: pkg?.deliverables ?? 'Edited digital gallery',
          price: Number(r[6]) >= 0 ? Number(r[6]) : pkg?.basePrice ?? 50000,
          discount: 0,
          terms: settings.defaultTerms,
          status: 'Lead' as ClientStatus,
          notes: 'Imported via CSV preview (local demo).',
        };
      });
    const added = importClientsCsvRows(validRows);
    toast('Import complete', `Added ${added} client record(s) from CSV.`);
    setImportPreview(null);
  };

  const openConvertModal = (rec: ClientPackageRecord) => {
    const baseDate = rec.eventDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    setConvertTarget(rec);
    setConvertForm({
      venue: `${rec.city} — Primary Venue`,
      startDateTime: `${baseDate}T09:00`,
      endDateTime: `${baseDate}T17:00`,
      photographerId: staff.find((s) => s.role === 'photographer')?.id ?? staff[0]?.id ?? '',
      equipmentIds: equipment.filter((e) => e.status === 'Available').slice(0, 2).map((e) => e.id),
      depositAmount: Math.round(Math.max(0, rec.price - rec.discount) * 0.3),
    });
  };

  const handleConvertSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertTarget) return;
    if (!convertForm.venue.trim() || !convertForm.startDateTime || !convertForm.endDateTime) {
      toast('Missing fields', 'Please provide venue and start/end date/time.', 'warning');
      return;
    }
    if (new Date(convertForm.endDateTime) <= new Date(convertForm.startDateTime)) {
      toast('Invalid time range', 'End time must be after start time.', 'warning');
      return;
    }
    const created = convertClientToBooking(convertTarget.id, convertForm);
    if (created) {
      toast('Quote converted!', `Booking ${created.refId} and linked project created.`);
      setConvertTarget(null);
      setDetailRecord(null);
    }
  };

  const activeCount = clients.filter((c) => !c.archived && (activeBranchId === 'all' || c.branchId === activeBranchId)).length;
  const archivedCount = clients.filter((c) => c.archived && (activeBranchId === 'all' || c.branchId === activeBranchId)).length;

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <PageHeader
        title="Clients & Packages"
        description="Manage inquiries, custom quotes, package templates, and direct quote-to-booking conversion."
        actions={
          <>
            {canExport && (
              <>
                <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('excel')}>
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Excel
                </Button>
              </>
            )}
            {canCreate && (
              <>
                <input
                  ref={csvInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={handleCsvFileSelected}
                />
                <Button variant="outline" size="sm" onClick={() => csvInputRef.current?.click()}>
                  <Upload className="h-3.5 w-3.5" />
                  Import CSV
                </Button>
                <Button variant="brass" size="sm" onClick={openCreate}>
                  <Plus className="h-3.5 w-3.5" />
                  New Client Quote
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={viewTab}
          onChange={(val) => {
            setViewTab(val);
            setPage(1);
          }}
          items={[
            { value: 'list', label: 'Client Quotes', count: activeCount },
            { value: 'packages', label: 'Package Matrix', count: packages.length },
            { value: 'archived', label: 'Archived', count: archivedCount },
          ]}
        />

        {viewTab !== 'packages' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search client, ref ID, city..."
                className="w-56 pl-8 text-xs"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-36 text-xs"
              aria-label="Filter by status"
            >
              <option value="all">All Statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
            <Select
              value={eventFilter}
              onChange={(e) => {
                setEventFilter(e.target.value);
                setPage(1);
              }}
              className="w-40 text-xs"
              aria-label="Filter by event type"
            >
              <option value="all">All Event Types</option>
              {EVENT_TYPES.map((ev) => (
                <option key={ev} value={ev}>{ev}</option>
              ))}
            </Select>
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'updatedAt' | 'price' | 'clientName')}
              className="w-36 text-xs"
              aria-label="Sort clients"
            >
              <option value="updatedAt">Recently Updated</option>
              <option value="price">Highest Value</option>
              <option value="clientName">Name A–Z</option>
            </Select>
          </div>
        )}
      </div>

      {viewTab === 'packages' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {packages.map((pkg) => (
            <Card key={pkg.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-[11px] font-medium text-[var(--accent-brass-ink)]">
                    {pkg.code}
                  </span>
                  <Badge tone="brass">{pkg.eventType}</Badge>
                </div>
                <h3 className="mt-2 font-display text-lg font-semibold text-[var(--text-primary)]">
                  {pkg.name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {pkg.deliverables}
                </p>
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] p-2.5 text-center">
                  <div>
                    <p className="text-[10px] uppercase text-[var(--text-muted)]">Hours</p>
                    <p className="text-xs font-semibold tabular-nums">{pkg.hours}h</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-[var(--text-muted)]">Album</p>
                    <p className="text-xs font-semibold">{pkg.albumIncluded ? `${pkg.albumPages}p` : 'Optional'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-[var(--text-muted)]">Turnaround</p>
                    <p className="text-xs font-semibold tabular-nums">{pkg.turnaroundDays}d</p>
                  </div>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[var(--border-default)] pt-3">
                <span className="text-lg font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatINR(pkg.basePrice)}
                </span>
                {canCreate && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditing(null);
                      setForm({
                        ...emptyForm,
                        packageId: pkg.id,
                        eventType: pkg.eventType,
                        hours: pkg.hours,
                        deliverables: pkg.deliverables,
                        price: pkg.basePrice,
                      });
                      setErrors({});
                      setModalOpen(true);
                    }}
                  >
                    Use Package
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Users}
                title="No matching client records"
                description="Try adjusting your search or filters, or create a new client quote."
                action={
                  canCreate ? (
                    <Button variant="brass" size="sm" onClick={openCreate}>
                      <Plus className="h-3.5 w-3.5" />
                      New Client Quote
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                      <th className="px-4 py-3">Ref ID</th>
                      <th className="px-4 py-3">Client</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Event Type</th>
                      <th className="px-4 py-3">Package</th>
                      <th className="px-4 py-3 text-right">Hours</th>
                      <th className="px-4 py-3 text-right">Quote (Net)</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Updated</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-default)]">
                    {pageItems.map((rec) => {
                      const net = Math.max(0, rec.price - rec.discount);
                      return (
                        <tr key={rec.id} className="hover:bg-[var(--bg-elevated)]/70">
                          <td className="px-4 py-3 font-mono text-[11px] font-medium text-[var(--accent-brass-ink)]">
                            {rec.refId}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => setDetailRecord(rec)}
                              className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent-brass-ink)] hover:underline"
                            >
                              {rec.clientName}
                            </button>
                            <p className="text-[11px] text-[var(--text-muted)]">{rec.city}</p>
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)]">{rec.contact}</td>
                          <td className="px-4 py-3 text-[var(--text-secondary)]">{rec.eventType}</td>
                          <td className="max-w-[180px] truncate px-4 py-3 text-[var(--text-primary)]" title={rec.packageName}>
                            {rec.packageName}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-[var(--text-secondary)]">{rec.hours}h</td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-[var(--text-primary)]">
                            {formatINR(net)}
                          </td>
                          <td className="px-4 py-3">
                            <Badge>{rec.status}</Badge>
                          </td>
                          <td className="px-4 py-3 text-[var(--text-muted)]">
                            {formatDate(rec.updatedAt, settings.dateFormat)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                              <Button variant="ghost" size="icon" onClick={() => setDetailRecord(rec)} title="View details">
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                              {canEdit && !rec.archived && (
                                <Button variant="ghost" size="icon" onClick={() => openEdit(rec)} title="Edit quote">
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {canCreate && !rec.archived && rec.status !== 'Booked' && rec.status !== 'Completed' && (
                                <Button variant="ghost" size="icon" onClick={() => openConvertModal(rec)} title="Convert quote to booking">
                                  <CalendarPlus className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
                                </Button>
                              )}
                              {canCreate && !rec.archived && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => {
                                    const copy = duplicateClient(rec.id);
                                    if (copy) toast('Quote duplicated', `${copy.refId} created.`);
                                  }}
                                  title="Duplicate quote"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </Button>
                              )}
                              {canArchive && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => {
                                    if (rec.archived) {
                                      archiveClient(rec.id, false);
                                      toast('Client restored', `${rec.clientName} moved back to active.`);
                                    } else {
                                      setArchiveTarget(rec);
                                    }
                                  }}
                                  title={rec.archived ? 'Restore record' : 'Archive record'}
                                >
                                  {rec.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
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
              <Pagination page={page} totalPages={totalPages} totalItems={filtered.length} onPageChange={setPage} />
            </>
          )}
        </Card>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Quote — ${editing.refId}` : 'New Client & Package Quote'}
        subtitle="Select a package template to auto-fill hours, deliverables, and base rate."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="brass" onClick={handleSubmit}>
              {editing ? 'Save Changes' : 'Create Client Quote'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Field label="Client Name" required error={errors.clientName}>
            <Input value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} placeholder="e.g., Meenakshi & Vignesh" />
          </Field>
          <Field label="Primary Contact (Phone/Email)" required error={errors.contact}>
            <Input value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} placeholder="+91 98400 XXXXX" />
          </Field>
          <Field label="Email" error={errors.email}>
            <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="client@demo-mail.in" />
          </Field>
          <Field label="City / Location">
            <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Chennai" />
          </Field>
          <Field label="Branch">
            <Select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>
              {branches.map((br) => (
                <option key={br.id} value={br.id}>{br.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Package Template" required error={errors.packageId}>
            <Select value={form.packageId} onChange={(e) => applyPackageTemplate(e.target.value)}>
              {packages.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({formatINR(p.basePrice)})</option>
              ))}
            </Select>
          </Field>
          <Field label="Event Type" required error={errors.eventType}>
            <Select value={form.eventType} onChange={(e) => setForm({ ...form, eventType: e.target.value as EventType })}>
              {EVENT_TYPES.map((ev) => (
                <option key={ev} value={ev}>{ev}</option>
              ))}
            </Select>
          </Field>
          <Field label="Preferred Event Date">
            <Input type="date" value={form.eventDate} onChange={(e) => setForm({ ...form, eventDate: e.target.value })} />
          </Field>
          <Field label="Coverage Hours" required error={errors.hours}>
            <Input type="number" min={1} step={1} value={form.hours} onChange={(e) => setForm({ ...form, hours: Number(e.target.value) })} />
          </Field>
          <Field label="Quote Price (INR)" required error={errors.price}>
            <Input type="number" min={0} step={500} value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
          </Field>
          <Field label="Discount (INR)" error={errors.discount}>
            <Input type="number" min={0} step={500} value={form.discount} onChange={(e) => setForm({ ...form, discount: Number(e.target.value) })} />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ClientStatus })}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Deliverables" required error={errors.deliverables} className="sm:col-span-2">
            <Input value={form.deliverables} onChange={(e) => setForm({ ...form, deliverables: e.target.value })} />
          </Field>
          <Field label="Terms & Conditions" className="sm:col-span-2">
            <Textarea value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} />
          </Field>
          <Field label="Internal Studio Notes" className="sm:col-span-2">
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Lighting preferences, ceremony details, special requests..." />
          </Field>
        </form>
      </Modal>

      {/* Convert Quote -> Booking Modal */}
      <Modal
        open={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title="Convert Quote to Confirmed Booking"
        subtitle={convertTarget ? `${convertTarget.refId} • ${convertTarget.clientName}` : ''}
        footer={
          <>
            <Button variant="outline" onClick={() => setConvertTarget(null)}>Cancel</Button>
            <Button variant="brass" onClick={handleConvertSubmit}>
              <CalendarPlus className="h-3.5 w-3.5" />
              Confirm Booking & Create Project
            </Button>
          </>
        }
      >
        <form onSubmit={handleConvertSubmit} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <Field label="Shoot Venue" required className="sm:col-span-2">
            <Input value={convertForm.venue} onChange={(e) => setConvertForm({ ...convertForm, venue: e.target.value })} />
          </Field>
          <Field label="Start Date & Time" required>
            <Input type="datetime-local" value={convertForm.startDateTime} onChange={(e) => setConvertForm({ ...convertForm, startDateTime: e.target.value })} />
          </Field>
          <Field label="End Date & Time" required>
            <Input type="datetime-local" value={convertForm.endDateTime} onChange={(e) => setConvertForm({ ...convertForm, endDateTime: e.target.value })} />
          </Field>
          <Field label="Lead Photographer" required>
            <Select value={convertForm.photographerId} onChange={(e) => setConvertForm({ ...convertForm, photographerId: e.target.value })}>
              {staff.filter((s) => s.active).map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.title})</option>
              ))}
            </Select>
          </Field>
          <Field label="Booking Deposit (INR)" hint="Demo advance recorded with booking.">
            <Input type="number" min={0} value={convertForm.depositAmount} onChange={(e) => setConvertForm({ ...convertForm, depositAmount: Number(e.target.value) })} />
          </Field>
          <div className="sm:col-span-2 rounded-md border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
            Converting this quote atomically updates the client status to <strong>Booked</strong>, creates a linked <strong>Booking & Crew</strong> entry, and initializes a <strong>Shoot Project</strong> checklist.
          </div>
        </form>
      </Modal>

      {/* CSV Import Preview Modal */}
      <Modal
        open={Boolean(importPreview)}
        onClose={() => setImportPreview(null)}
        title="Preview CSV Client Import"
        subtitle="Expected columns: Client Name, Contact, Email, City, Event Type, Hours, Price"
        footer={
          <>
            <Button variant="outline" onClick={() => setImportPreview(null)}>Cancel</Button>
            <Button variant="brass" onClick={confirmCsvImport}>
              Import {importPreview?.rows.length ?? 0} Row(s)
            </Button>
          </>
        }
      >
        {importPreview && (
          <div className="overflow-x-auto rounded-md border border-[var(--border-default)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--bg-elevated)]">
                <tr>
                  {importPreview.headers.map((h, i) => (
                    <th key={i} className="px-3 py-2 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {importPreview.rows.slice(0, 8).map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-2">{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(detailRecord)}
        onClose={() => setDetailRecord(null)}
        title={detailRecord?.clientName ?? ''}
        subtitle={detailRecord ? `${detailRecord.refId} • ${detailRecord.eventType} • ${detailRecord.city}` : ''}
        badge={detailRecord ? <Badge>{detailRecord.status}</Badge> : undefined}
        footer={
          detailRecord && (
            <>
              {canEdit && !detailRecord.archived && (
                <Button variant="outline" size="sm" onClick={() => { openEdit(detailRecord); setDetailRecord(null); }}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
              )}
              {canCreate && !detailRecord.archived && detailRecord.status !== 'Booked' && detailRecord.status !== 'Completed' && (
                <Button variant="brass" size="sm" onClick={() => openConvertModal(detailRecord)}>
                  <CalendarPlus className="h-3.5 w-3.5" /> Convert to Booking
                </Button>
              )}
            </>
          )
        }
      >
        {detailRecord && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-elevated)] p-3.5 text-xs">
              <div>
                <p className="text-[var(--text-muted)]">Contact</p>
                <p className="font-medium text-[var(--text-primary)]">{detailRecord.contact}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Email</p>
                <p className="font-medium text-[var(--text-primary)]">{detailRecord.email || '—'}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Package</p>
                <p className="font-medium text-[var(--text-primary)]">{detailRecord.packageName}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Coverage</p>
                <p className="font-medium text-[var(--text-primary)]">{detailRecord.hours} hours</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Base Quote</p>
                <p className="font-medium tabular-nums">{formatINR(detailRecord.price)}</p>
              </div>
              <div>
                <p className="text-[var(--text-muted)]">Net After Discount</p>
                <p className="font-semibold tabular-nums text-[var(--accent-brass-ink)]">
                  {formatINR(Math.max(0, detailRecord.price - detailRecord.discount))}
                </p>
              </div>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Deliverables</h4>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-primary)]">{detailRecord.deliverables}</p>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Terms</h4>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{detailRecord.terms}</p>
            </div>
            {detailRecord.notes && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Notes</h4>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{detailRecord.notes}</p>
              </div>
            )}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Linked Bookings</h4>
              {bookings.filter((b) => b.clientRecordId === detailRecord.id).length === 0 ? (
                <p className="mt-1 text-xs text-[var(--text-muted)]">No bookings linked yet.</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {bookings
                    .filter((b) => b.clientRecordId === detailRecord.id)
                    .map((b) => (
                      <li key={b.id} className="flex items-center justify-between rounded-md border border-[var(--border-default)] px-3 py-2 text-xs">
                        <span>
                          <span className="font-mono text-[10px] text-[var(--accent-brass-ink)]">{b.refId}</span>{' '}
                          {b.shootTitle}
                        </span>
                        <Badge>{b.status}</Badge>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) {
            archiveClient(archiveTarget.id, true);
            toast('Client archived', `${archiveTarget.clientName} can be restored anytime.`);
          }
        }}
        title="Archive Client Record?"
        description={`Archive "${archiveTarget?.clientName ?? ''}"? Linked bookings and history remain safely preserved.`}
        confirmLabel="Archive"
      />
    </div>
  );
}
