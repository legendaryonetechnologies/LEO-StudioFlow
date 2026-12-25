import { create } from 'zustand';
import type {
  ActivityEntry,
  AlbumRecord,
  AlbumStatus,
  BookingCrewRecord,
  Branch,
  ClientPackageRecord,
  DeliveryBillingRecord,
  EquipmentItem,
  GalleryPhotoRecord,
  PackageTemplate,
  PaymentEntry,
  ShootProjectRecord,
  StaffMember,
  StudioNotification,
  StudioSettings,
  StudioStateData,
  ThemeMode,
  UserRole,
} from '@/types/studio';
import { createSeedState } from '@/data/seed';
import { ROLE_META, SCHEMA_VERSION, STORAGE_KEY } from '@/lib/constants';
import { generateId, generateRefId, isoToday } from '@/lib/utils';
import { calculateProjectProgressFromShotList } from '@/lib/calculations';

function loadInitialState(): StudioStateData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<StudioStateData>;
    if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION || !Array.isArray(parsed.clients)) {
      return createSeedState();
    }
    return parsed as StudioStateData;
  } catch {
    return createSeedState();
  }
}

function persistState(state: StudioStateData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function makeActivity(
  state: StudioStateData,
  module: ActivityEntry['module'],
  action: string,
  detail: string,
  entityRefId?: string,
  entityId?: string
): ActivityEntry {
  return {
    id: generateId('act'),
    timestamp: new Date().toISOString(),
    actorName: ROLE_META[state.activeRole].demoActor,
    actorRole: state.activeRole,
    module,
    action,
    detail,
    entityRefId,
    entityId,
  };
}

function pickData(state: StudioStore): StudioStateData {
  return {
    schemaVersion: state.schemaVersion,
    activeRole: state.activeRole,
    activeBranchId: state.activeBranchId,
    theme: state.theme,
    sidebarCollapsed: state.sidebarCollapsed,
    settings: state.settings,
    branches: state.branches,
    staff: state.staff,
    equipment: state.equipment,
    packages: state.packages,
    clients: state.clients,
    bookings: state.bookings,
    projects: state.projects,
    gallery: state.gallery,
    albums: state.albums,
    deliveries: state.deliveries,
    activity: state.activity,
    notifications: state.notifications,
  };
}

export interface StudioStore extends StudioStateData {
  // Shell & preferences
  setActiveRole: (role: UserRole) => void;
  setActiveBranchId: (branchId: string) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Settings & master data
  updateSettings: (patch: Partial<StudioSettings>) => void;
  addBranch: (branch: Omit<Branch, 'id'>) => void;
  addStaff: (member: Omit<StaffMember, 'id'>) => void;
  addEquipment: (item: Omit<EquipmentItem, 'id'>) => void;
  addPackageTemplate: (pkg: Omit<PackageTemplate, 'id'>) => void;

  // 01. Clients & Packages
  addClient: (payload: Omit<ClientPackageRecord, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>) => ClientPackageRecord;
  updateClient: (id: string, patch: Partial<ClientPackageRecord>) => void;
  archiveClient: (id: string, archive?: boolean) => void;
  duplicateClient: (id: string) => ClientPackageRecord | null;
  convertClientToBooking: (clientId: string, opts: { venue: string; startDateTime: string; endDateTime: string; photographerId: string; equipmentIds: string[]; depositAmount: number }) => BookingCrewRecord | null;

  // 02. Bookings & Crew
  addBooking: (payload: Omit<BookingCrewRecord, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>) => BookingCrewRecord;
  updateBooking: (id: string, patch: Partial<BookingCrewRecord>) => void;
  archiveBooking: (id: string, archive?: boolean) => void;
  createProjectFromBooking: (bookingId: string) => ShootProjectRecord | null;

  // 03. Shoot Projects
  addProject: (payload: Omit<ShootProjectRecord, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>) => ShootProjectRecord;
  updateProject: (id: string, patch: Partial<ShootProjectRecord>) => void;
  toggleShotListItem: (projectId: string, itemId: string) => void;
  addShotListItem: (projectId: string, label: string, category: ShootProjectRecord['shotList'][number]['category']) => void;
  archiveProject: (id: string, archive?: boolean) => void;

  // 04. Gallery & Selection
  addGalleryPhoto: (payload: Omit<GalleryPhotoRecord, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>) => GalleryPhotoRecord;
  updateGalleryPhoto: (id: string, patch: Partial<GalleryPhotoRecord>) => void;
  togglePhotoSelected: (id: string) => void;
  archiveGalleryPhoto: (id: string, archive?: boolean) => void;

  // 05. Album & Revisions
  addAlbum: (payload: Omit<AlbumRecord, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt' | 'revisionHistory'>) => AlbumRecord;
  updateAlbum: (id: string, patch: Partial<AlbumRecord>) => void;
  addAlbumRevision: (id: string, version: string, note: string, nextStatus: AlbumStatus) => void;
  approveAndLockAlbum: (id: string, approverNote?: string) => void;
  unlockAlbum: (id: string, reason: string) => void;
  archiveAlbum: (id: string, archive?: boolean) => void;

  // 06. Delivery & Billing
  addDelivery: (payload: Omit<DeliveryBillingRecord, 'id' | 'refId' | 'invoiceNumber' | 'archived' | 'createdAt' | 'updatedAt'>) => DeliveryBillingRecord;
  updateDelivery: (id: string, patch: Partial<DeliveryBillingRecord>) => void;
  toggleDeliveryChecklistItem: (deliveryId: string, itemId: string) => void;
  recordPayment: (deliveryId: string, entry: Omit<PaymentEntry, 'id'>) => void;
  postInvoice: (deliveryId: string) => void;
  voidInvoice: (deliveryId: string, reason: string) => void;
  archiveDelivery: (id: string, archive?: boolean) => void;

  // Bulk & Backup/Restore/Reset
  importClientsCsvRows: (rows: Omit<ClientPackageRecord, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>[]) => number;
  restoreBackup: (backupData: StudioStateData) => void;
  resetDemoData: () => void;
}

export const useStudioStore = create<StudioStore>((set, get) => {
  const initial = loadInitialState();

  const commit = (updater: (s: StudioStore) => Partial<StudioStore>) => {
    set((state) => {
      const patch = updater(state);
      const nextState = { ...state, ...patch } as StudioStore;
      persistState(pickData(nextState));
      return patch;
    });
  };

  const pushNotification = (
    notifications: StudioNotification[],
    title: string,
    message: string,
    linkTo: string,
    severity: StudioNotification['severity'] = 'info'
  ): StudioNotification[] => [
    {
      id: generateId('nt'),
      title,
      message,
      severity,
      linkTo,
      read: false,
      createdAt: new Date().toISOString(),
    },
    ...notifications.slice(0, 29),
  ];

  return {
    ...initial,

    setActiveRole: (role) =>
      commit((s) => ({
        activeRole: role,
        activity: [
          makeActivity({ ...pickData(s), activeRole: role }, 'System', 'Role Switched', `Switched demo persona to ${ROLE_META[role].label}.`),
          ...s.activity.slice(0, 149),
        ],
      })),

    setActiveBranchId: (branchId) => commit(() => ({ activeBranchId: branchId })),

    setTheme: (theme) => commit(() => ({ theme })),

    toggleTheme: () => commit((s) => ({ theme: s.theme === 'light' ? 'dark' : 'light' })),

    setSidebarCollapsed: (collapsed) => commit(() => ({ sidebarCollapsed: collapsed })),

    markNotificationRead: (id) =>
      commit((s) => ({
        notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      })),

    markAllNotificationsRead: () =>
      commit((s) => ({
        notifications: s.notifications.map((n) => ({ ...n, read: true })),
      })),

    updateSettings: (patch) =>
      commit((s) => ({
        settings: { ...s.settings, ...patch },
        activity: [
          makeActivity(pickData(s), 'Settings', 'Settings Updated', 'Updated studio configuration preferences.'),
          ...s.activity.slice(0, 149),
        ],
      })),

    addBranch: (branch) =>
      commit((s) => ({
        branches: [...s.branches, { ...branch, id: generateId('br') }],
        activity: [
          makeActivity(pickData(s), 'Settings', 'Branch Added', `Added branch ${branch.name}.`),
          ...s.activity.slice(0, 149),
        ],
      })),

    addStaff: (member) =>
      commit((s) => ({
        staff: [...s.staff, { ...member, id: generateId('st') }],
        activity: [
          makeActivity(pickData(s), 'Settings', 'Staff Added', `Added ${member.name} (${member.title}).`),
          ...s.activity.slice(0, 149),
        ],
      })),

    addEquipment: (item) =>
      commit((s) => ({
        equipment: [...s.equipment, { ...item, id: generateId('eq') }],
        activity: [
          makeActivity(pickData(s), 'Settings', 'Equipment Added', `Added ${item.name} (${item.code}).`),
          ...s.activity.slice(0, 149),
        ],
      })),

    addPackageTemplate: (pkg) =>
      commit((s) => ({
        packages: [...s.packages, { ...pkg, id: generateId('pkg') }],
        activity: [
          makeActivity(pickData(s), 'Settings', 'Package Template Added', `Added package ${pkg.name}.`),
          ...s.activity.slice(0, 149),
        ],
      })),

    // 01. Clients
    addClient: (payload) => {
      const s = get();
      const now = new Date().toISOString();
      const record: ClientPackageRecord = {
        ...payload,
        id: generateId('cl'),
        refId: generateRefId(
          s.settings.refFormats.clientPrefix,
          s.clients.map((c) => c.refId)
        ),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((st) => ({
        clients: [record, ...st.clients],
        activity: [
          makeActivity(pickData(st), 'Clients', 'Client Created', `Created quote/client ${record.clientName} (${record.eventType}).`, record.refId, record.id),
          ...st.activity.slice(0, 149),
        ],
      }));
      return record;
    },

    updateClient: (id, patch) =>
      commit((s) => {
        const target = s.clients.find((c) => c.id === id);
        if (!target) return {};
        const now = new Date().toISOString();
        const updated = { ...target, ...patch, updatedAt: now };
        return {
          clients: s.clients.map((c) => (c.id === id ? updated : c)),
          activity: [
            makeActivity(
              pickData(s),
              'Clients',
              patch.status && patch.status !== target.status ? `Status → ${patch.status}` : 'Client Updated',
              `Updated ${updated.clientName}.`,
              updated.refId,
              updated.id
            ),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    archiveClient: (id, archive = true) =>
      commit((s) => {
        const target = s.clients.find((c) => c.id === id);
        if (!target) return {};
        return {
          clients: s.clients.map((c) => (c.id === id ? { ...c, archived: archive, updatedAt: new Date().toISOString() } : c)),
          activity: [
            makeActivity(pickData(s), 'Clients', archive ? 'Archived' : 'Restored', `${archive ? 'Archived' : 'Restored'} ${target.clientName}.`, target.refId, target.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    duplicateClient: (id) => {
      const s = get();
      const source = s.clients.find((c) => c.id === id);
      if (!source) return null;
      return get().addClient({
        branchId: source.branchId,
        clientName: `${source.clientName} (Copy)`,
        contact: source.contact,
        email: source.email,
        city: source.city,
        eventType: source.eventType,
        eventDate: source.eventDate,
        packageId: source.packageId,
        packageName: source.packageName,
        hours: source.hours,
        deliverables: source.deliverables,
        price: source.price,
        discount: source.discount,
        terms: source.terms,
        status: 'Quoted',
        notes: source.notes,
      });
    },

    convertClientToBooking: (clientId, opts) => {
      const s = get();
      const client = s.clients.find((c) => c.id === clientId);
      if (!client) return null;
      const now = new Date().toISOString();
      const startMs = new Date(opts.startDateTime).getTime();
      const endMs = new Date(opts.endDateTime).getTime();
      const duration = Math.max(1, Math.round(((endMs - startMs) / (1000 * 60 * 60)) * 10) / 10);

      const booking: BookingCrewRecord = {
        id: generateId('bk'),
        refId: generateRefId(
          s.settings.refFormats.bookingPrefix,
          s.bookings.map((b) => b.refId)
        ),
        branchId: client.branchId,
        clientRecordId: client.id,
        shootTitle: `${client.clientName} — ${client.eventType}`,
        venue: opts.venue,
        startDateTime: opts.startDateTime,
        endDateTime: opts.endDateTime,
        photographerId: opts.photographerId,
        equipmentIds: opts.equipmentIds,
        durationHours: duration,
        depositAmount: opts.depositAmount,
        depositPaid: opts.depositAmount > 0,
        quotedTotalSnapshot: Math.max(0, client.price - client.discount),
        specialInstructions: client.notes,
        status: 'Confirmed',
        archived: false,
        createdAt: now,
        updatedAt: now,
      };

      const project: ShootProjectRecord = {
        id: generateId('pr'),
        refId: generateRefId(
          s.settings.refFormats.projectPrefix,
          s.projects.map((p) => p.refId)
        ),
        branchId: client.branchId,
        bookingId: booking.id,
        clientRecordId: client.id,
        projectTitle: `${client.clientName} — ${client.eventType} Project`,
        primaryTask: 'Pre-shoot checklist & gear preparation',
        shotList: [
          { id: generateId('sl'), label: 'Venue & lighting reconnaissance', category: 'Detail', completed: false },
          { id: generateId('sl'), label: 'Key ceremony / event coverage', category: 'Ceremony', completed: false },
          { id: generateId('sl'), label: 'RAW backup & culling', category: 'Post-Edit', completed: false },
        ],
        assignedStaffId: opts.photographerId,
        deadline: opts.endDateTime.slice(0, 10),
        deliverableSummary: client.deliverables,
        progressPercent: 0,
        status: 'Pre-Production',
        notes: 'Auto-created from quote conversion.',
        archived: false,
        createdAt: now,
        updatedAt: now,
      };

      commit((st) => ({
        clients: st.clients.map((c) => (c.id === client.id ? { ...c, status: 'Booked', updatedAt: now } : c)),
        bookings: [booking, ...st.bookings],
        projects: [project, ...st.projects],
        notifications: pushNotification(
          st.notifications,
          'Quote Converted to Booking',
          `${client.clientName} booked as ${booking.refId} with linked project ${project.refId}.`,
          '/bookings',
          'success'
        ),
        activity: [
          makeActivity(
            pickData(st),
            'Bookings',
            'Converted Quote → Booking',
            `Created booking ${booking.refId} and project ${project.refId} from ${client.refId}.`,
            booking.refId,
            booking.id
          ),
          ...st.activity.slice(0, 149),
        ],
      }));
      return booking;
    },

    // 02. Bookings
    addBooking: (payload) => {
      const s = get();
      const now = new Date().toISOString();
      const booking: BookingCrewRecord = {
        ...payload,
        id: generateId('bk'),
        refId: generateRefId(
          s.settings.refFormats.bookingPrefix,
          s.bookings.map((b) => b.refId)
        ),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((st) => ({
        bookings: [booking, ...st.bookings],
        activity: [
          makeActivity(pickData(st), 'Bookings', 'Booking Created', `Scheduled ${booking.shootTitle} at ${booking.venue}.`, booking.refId, booking.id),
          ...st.activity.slice(0, 149),
        ],
      }));
      return booking;
    },

    updateBooking: (id, patch) =>
      commit((s) => {
        const target = s.bookings.find((b) => b.id === id);
        if (!target) return {};
        const updated = { ...target, ...patch, updatedAt: new Date().toISOString() };
        return {
          bookings: s.bookings.map((b) => (b.id === id ? updated : b)),
          activity: [
            makeActivity(
              pickData(s),
              'Bookings',
              patch.status && patch.status !== target.status ? `Status → ${patch.status}` : 'Booking Updated',
              `Updated ${updated.shootTitle}.`,
              updated.refId,
              updated.id
            ),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    archiveBooking: (id, archive = true) =>
      commit((s) => {
        const target = s.bookings.find((b) => b.id === id);
        if (!target) return {};
        return {
          bookings: s.bookings.map((b) => (b.id === id ? { ...b, archived: archive, updatedAt: new Date().toISOString() } : b)),
          activity: [
            makeActivity(pickData(s), 'Bookings', archive ? 'Archived' : 'Restored', `${archive ? 'Archived' : 'Restored'} ${target.shootTitle}.`, target.refId, target.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    createProjectFromBooking: (bookingId) => {
      const s = get();
      const booking = s.bookings.find((b) => b.id === bookingId);
      if (!booking) return null;
      const client = s.clients.find((c) => c.id === booking.clientRecordId);
      const deadlineDate = new Date(booking.endDateTime);
      deadlineDate.setDate(deadlineDate.getDate() + 14);
      const project = get().addProject({
        branchId: booking.branchId,
        bookingId: booking.id,
        clientRecordId: booking.clientRecordId,
        projectTitle: `${booking.shootTitle} — Studio Project`,
        primaryTask: 'Ingest, backup, and initial culling',
        shotList: [
          { id: generateId('sl'), label: 'Verify RAW card backup (2 copies)', category: 'Post-Edit', completed: false },
          { id: generateId('sl'), label: 'Highlight hero portraits', category: 'Portrait', completed: false },
          { id: generateId('sl'), label: 'Publish local selection gallery', category: 'Post-Edit', completed: false },
        ],
        assignedStaffId: booking.photographerId,
        deadline: deadlineDate.toISOString().slice(0, 10),
        deliverableSummary: client?.deliverables || 'Edited gallery & keepsakes',
        progressPercent: 0,
        status: 'Pre-Production',
        notes: `Linked from booking ${booking.refId}.`,
      });
      return project;
    },

    // 03. Projects
    addProject: (payload) => {
      const s = get();
      const now = new Date().toISOString();
      const project: ShootProjectRecord = {
        ...payload,
        id: generateId('pr'),
        refId: generateRefId(
          s.settings.refFormats.projectPrefix,
          s.projects.map((p) => p.refId)
        ),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((st) => ({
        projects: [project, ...st.projects],
        activity: [
          makeActivity(pickData(st), 'Projects', 'Project Created', `Created project ${project.projectTitle}.`, project.refId, project.id),
          ...st.activity.slice(0, 149),
        ],
      }));
      return project;
    },

    updateProject: (id, patch) =>
      commit((s) => {
        const target = s.projects.find((p) => p.id === id);
        if (!target) return {};
        const updated = { ...target, ...patch, updatedAt: new Date().toISOString() };
        return {
          projects: s.projects.map((p) => (p.id === id ? updated : p)),
          activity: [
            makeActivity(
              pickData(s),
              'Projects',
              patch.status && patch.status !== target.status ? `Stage → ${patch.status}` : 'Project Updated',
              `Updated ${updated.projectTitle}.`,
              updated.refId,
              updated.id
            ),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    toggleShotListItem: (projectId, itemId) =>
      commit((s) => {
        const target = s.projects.find((p) => p.id === projectId);
        if (!target) return {};
        const shotList = target.shotList.map((item) =>
          item.id === itemId ? { ...item, completed: !item.completed } : item
        );
        const progressPercent = calculateProjectProgressFromShotList(shotList, target.progressPercent);
        return {
          projects: s.projects.map((p) =>
            p.id === projectId ? { ...p, shotList, progressPercent, updatedAt: new Date().toISOString() } : p
          ),
        };
      }),

    addShotListItem: (projectId, label, category) =>
      commit((s) => {
        const target = s.projects.find((p) => p.id === projectId);
        if (!target) return {};
        const shotList = [
          ...target.shotList,
          { id: generateId('sl'), label: label.trim(), category, completed: false },
        ];
        const progressPercent = calculateProjectProgressFromShotList(shotList, target.progressPercent);
        return {
          projects: s.projects.map((p) =>
            p.id === projectId ? { ...p, shotList, progressPercent, updatedAt: new Date().toISOString() } : p
          ),
          activity: [
            makeActivity(pickData(s), 'Projects', 'Shot List Item Added', `Added "${label.trim()}" to ${target.refId}.`, target.refId, target.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    archiveProject: (id, archive = true) =>
      commit((s) => {
        const target = s.projects.find((p) => p.id === id);
        if (!target) return {};
        return {
          projects: s.projects.map((p) => (p.id === id ? { ...p, archived: archive, updatedAt: new Date().toISOString() } : p)),
          activity: [
            makeActivity(pickData(s), 'Projects', archive ? 'Archived' : 'Restored', `${archive ? 'Archived' : 'Restored'} ${target.projectTitle}.`, target.refId, target.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    // 04. Gallery
    addGalleryPhoto: (payload) => {
      const s = get();
      const now = new Date().toISOString();
      const photo: GalleryPhotoRecord = {
        ...payload,
        id: generateId('gl'),
        refId: generateRefId(
          s.settings.refFormats.galleryPrefix,
          s.gallery.map((g) => g.refId)
        ),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((st) => ({
        gallery: [photo, ...st.gallery],
        activity: [
          makeActivity(pickData(st), 'Gallery', 'Local Photo Added', `Added metadata for ${photo.photoId} (${photo.albumGroup}).`, photo.refId, photo.id),
          ...st.activity.slice(0, 149),
        ],
      }));
      return photo;
    },

    updateGalleryPhoto: (id, patch) =>
      commit((s) => {
        const target = s.gallery.find((g) => g.id === id);
        if (!target) return {};
        const updated = { ...target, ...patch, updatedAt: new Date().toISOString() };
        return {
          gallery: s.gallery.map((g) => (g.id === id ? updated : g)),
          activity: [
            makeActivity(
              pickData(s),
              'Gallery',
              patch.status && patch.status !== target.status ? `Photo → ${patch.status}` : 'Photo Updated',
              `Updated ${updated.photoId}.`,
              updated.refId,
              updated.id
            ),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    togglePhotoSelected: (id) =>
      commit((s) => {
        const target = s.gallery.find((g) => g.id === id);
        if (!target) return {};
        const nextSelected = !target.selected;
        const nextStatus = nextSelected ? 'Selected' : 'Pending Review';
        return {
          gallery: s.gallery.map((g) =>
            g.id === id ? { ...g, selected: nextSelected, status: nextStatus, updatedAt: new Date().toISOString() } : g
          ),
          activity: [
            makeActivity(pickData(s), 'Gallery', nextSelected ? 'Photo Selected' : 'Photo Unselected', `${target.photoId} marked ${nextStatus}.`, target.refId, target.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    archiveGalleryPhoto: (id, archive = true) =>
      commit((s) => {
        const target = s.gallery.find((g) => g.id === id);
        if (!target) return {};
        return {
          gallery: s.gallery.map((g) => (g.id === id ? { ...g, archived: archive, updatedAt: new Date().toISOString() } : g)),
          activity: [
            makeActivity(pickData(s), 'Gallery', archive ? 'Archived' : 'Restored', `${archive ? 'Archived' : 'Restored'} ${target.photoId}.`, target.refId, target.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    // 05. Albums
    addAlbum: (payload) => {
      const s = get();
      const now = new Date().toISOString();
      const album: AlbumRecord = {
        ...payload,
        id: generateId('al'),
        refId: generateRefId(
          s.settings.refFormats.albumPrefix,
          s.albums.map((a) => a.refId)
        ),
        revisionHistory: [
          {
            id: generateId('rv'),
            version: payload.currentRevision,
            note: payload.previewNote || 'Initial layout created.',
            reviewerName: ROLE_META[s.activeRole].demoActor,
            status: payload.status,
            createdAt: now,
          },
        ],
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((st) => ({
        albums: [album, ...st.albums],
        activity: [
          makeActivity(pickData(st), 'Albums', 'Album Created', `Created ${album.albumSize} (${album.pageCount}p) album job.`, album.refId, album.id),
          ...st.activity.slice(0, 149),
        ],
      }));
      return album;
    },

    updateAlbum: (id, patch) =>
      commit((s) => {
        const target = s.albums.find((a) => a.id === id);
        if (!target || target.approvalLocked) return {};
        const updated = { ...target, ...patch, updatedAt: new Date().toISOString() };
        return {
          albums: s.albums.map((a) => (a.id === id ? updated : a)),
          activity: [
            makeActivity(pickData(s), 'Albums', 'Album Updated', `Updated ${updated.refId} (${updated.currentRevision}).`, updated.refId, updated.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    addAlbumRevision: (id, version, note, nextStatus) =>
      commit((s) => {
        const target = s.albums.find((a) => a.id === id);
        if (!target) return {};
        const now = new Date().toISOString();
        const revEntry = {
          id: generateId('rv'),
          version,
          note,
          reviewerName: ROLE_META[s.activeRole].demoActor,
          status: nextStatus,
          createdAt: now,
        };
        return {
          albums: s.albums.map((a) =>
            a.id === id
              ? {
                  ...a,
                  currentRevision: version,
                  previewNote: note,
                  status: nextStatus,
                  approvalState: nextStatus === 'Changes Requested' ? 'Changes Requested' : a.approvalState,
                  revisionHistory: [...a.revisionHistory, revEntry],
                  updatedAt: now,
                }
              : a
          ),
          activity: [
            makeActivity(pickData(s), 'Albums', `Revision ${version}`, `${note} (${nextStatus})`, target.refId, target.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    approveAndLockAlbum: (id, approverNote) =>
      commit((s) => {
        const target = s.albums.find((a) => a.id === id);
        if (!target) return {};
        const now = new Date().toISOString();
        const actor = ROLE_META[s.activeRole].demoActor;
        return {
          albums: s.albums.map((a) =>
            a.id === id
              ? {
                  ...a,
                  approvalLocked: true,
                  approvalState: 'Approved',
                  approvedAt: now,
                  approvedBy: actor,
                  status: 'Approved & Locked',
                  revisionHistory: [
                    ...a.revisionHistory,
                    {
                      id: generateId('rv'),
                      version: a.currentRevision,
                      note: approverNote || 'Client/studio approval locked for print.',
                      reviewerName: actor,
                      status: 'Approved & Locked',
                      createdAt: now,
                    },
                  ],
                  updatedAt: now,
                }
              : a
          ),
          notifications: pushNotification(
            s.notifications,
            'Album Approved & Locked',
            `${target.refId} (${target.currentRevision}) is locked for print production.`,
            '/albums',
            'success'
          ),
          activity: [
            makeActivity(pickData(s), 'Albums', 'Approved & Locked', `${target.refId} approved by ${actor}.`, target.refId, target.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    unlockAlbum: (id, reason) =>
      commit((s) => {
        const target = s.albums.find((a) => a.id === id);
        if (!target) return {};
        const now = new Date().toISOString();
        return {
          albums: s.albums.map((a) =>
            a.id === id
              ? {
                  ...a,
                  approvalLocked: false,
                  approvalState: 'Changes Requested',
                  status: 'Changes Requested',
                  revisionHistory: [
                    ...a.revisionHistory,
                    {
                      id: generateId('rv'),
                      version: a.currentRevision,
                      note: `Unlocked for revision: ${reason}`,
                      reviewerName: ROLE_META[s.activeRole].demoActor,
                      status: 'Changes Requested',
                      createdAt: now,
                    },
                  ],
                  updatedAt: now,
                }
              : a
          ),
          activity: [
            makeActivity(pickData(s), 'Albums', 'Approval Unlocked', `Unlocked ${target.refId}: ${reason}`, target.refId, target.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    archiveAlbum: (id, archive = true) =>
      commit((s) => {
        const target = s.albums.find((a) => a.id === id);
        if (!target) return {};
        return {
          albums: s.albums.map((a) => (a.id === id ? { ...a, archived: archive, updatedAt: new Date().toISOString() } : a)),
          activity: [
            makeActivity(pickData(s), 'Albums', archive ? 'Archived' : 'Restored', `${archive ? 'Archived' : 'Restored'} ${target.refId}.`, target.refId, target.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    // 06. Delivery & Billing
    addDelivery: (payload) => {
      const s = get();
      const now = new Date().toISOString();
      const delivery: DeliveryBillingRecord = {
        ...payload,
        id: generateId('dl'),
        refId: generateRefId(
          s.settings.refFormats.deliveryPrefix,
          s.deliveries.map((d) => d.refId)
        ),
        invoiceNumber: generateRefId(
          s.settings.refFormats.invoicePrefix,
          s.deliveries.map((d) => d.invoiceNumber)
        ),
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((st) => ({
        deliveries: [delivery, ...st.deliveries],
        activity: [
          makeActivity(pickData(st), 'Delivery', 'Delivery & Invoice Created', `Created ${delivery.refId} / ${delivery.invoiceNumber}.`, delivery.refId, delivery.id),
          ...st.activity.slice(0, 149),
        ],
      }));
      return delivery;
    },

    updateDelivery: (id, patch) =>
      commit((s) => {
        const target = s.deliveries.find((d) => d.id === id);
        if (!target) return {};
        const updated = { ...target, ...patch, updatedAt: new Date().toISOString() };
        return {
          deliveries: s.deliveries.map((d) => (d.id === id ? updated : d)),
          activity: [
            makeActivity(
              pickData(s),
              'Delivery',
              patch.status && patch.status !== target.status ? `Status → ${patch.status}` : 'Delivery Updated',
              `Updated ${updated.refId}.`,
              updated.refId,
              updated.id
            ),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    toggleDeliveryChecklistItem: (deliveryId, itemId) =>
      commit((s) => ({
        deliveries: s.deliveries.map((d) =>
          d.id === deliveryId
            ? {
                ...d,
                checklist: d.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)),
                updatedAt: new Date().toISOString(),
              }
            : d
        ),
      })),

    recordPayment: (deliveryId, entry) =>
      commit((s) => {
        const target = s.deliveries.find((d) => d.id === deliveryId);
        if (!target || target.invoiceState === 'Voided') return {};
        const payment: PaymentEntry = {
          ...entry,
          id: generateId('pm'),
          date: entry.date || isoToday(),
        };
        const payments = [...target.payments, payment];
        return {
          deliveries: s.deliveries.map((d) =>
            d.id === deliveryId ? { ...d, payments, updatedAt: new Date().toISOString() } : d
          ),
          activity: [
            makeActivity(
              pickData(s),
              'Delivery',
              `${entry.type} Recorded (Demo)`,
              `₹${Math.abs(entry.amount).toLocaleString('en-IN')} via ${entry.method} on ${target.invoiceNumber}.`,
              target.invoiceNumber,
              target.id
            ),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    postInvoice: (deliveryId) =>
      commit((s) => {
        const target = s.deliveries.find((d) => d.id === deliveryId);
        if (!target || target.invoiceState === 'Voided') return {};
        return {
          deliveries: s.deliveries.map((d) =>
            d.id === deliveryId ? { ...d, invoiceState: 'Posted', updatedAt: new Date().toISOString() } : d
          ),
          activity: [
            makeActivity(pickData(s), 'Delivery', 'Invoice Posted', `Posted ${target.invoiceNumber} to demo ledger.`, target.invoiceNumber, target.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    voidInvoice: (deliveryId, reason) =>
      commit((s) => {
        const target = s.deliveries.find((d) => d.id === deliveryId);
        if (!target) return {};
        return {
          deliveries: s.deliveries.map((d) =>
            d.id === deliveryId
              ? {
                  ...d,
                  invoiceState: 'Voided',
                  status: 'Voided',
                  notes: `${d.notes}\n[VOIDED]: ${reason}`.trim(),
                  updatedAt: new Date().toISOString(),
                }
              : d
          ),
          activity: [
            makeActivity(pickData(s), 'Delivery', 'Invoice Voided', `Voided ${target.invoiceNumber}: ${reason}`, target.invoiceNumber, target.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    archiveDelivery: (id, archive = true) =>
      commit((s) => {
        const target = s.deliveries.find((d) => d.id === id);
        if (!target) return {};
        return {
          deliveries: s.deliveries.map((d) => (d.id === id ? { ...d, archived: archive, updatedAt: new Date().toISOString() } : d)),
          activity: [
            makeActivity(pickData(s), 'Delivery', archive ? 'Archived' : 'Restored', `${archive ? 'Archived' : 'Restored'} ${target.refId}.`, target.refId, target.id),
            ...s.activity.slice(0, 149),
          ],
        };
      }),

    importClientsCsvRows: (rows) => {
      let count = 0;
      for (const r of rows) {
        get().addClient(r);
        count++;
      }
      return count;
    },

    restoreBackup: (backupData) => {
      persistState(backupData);
      set(() => ({
        ...backupData,
        activity: [
          makeActivity(backupData, 'System', 'Backup Restored', 'Restored studio state from JSON backup.'),
          ...(backupData.activity || []).slice(0, 149),
        ],
      }));
    },

    resetDemoData: () => {
      const fresh = createSeedState();
      persistState(fresh);
      set(() => fresh);
    },
  };
});
