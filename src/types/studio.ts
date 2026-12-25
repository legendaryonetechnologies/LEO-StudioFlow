export type UserRole =
  | 'studio_owner'
  | 'photographer'
  | 'editor'
  | 'album_designer'
  | 'client_reviewer';

export type ThemeMode = 'light' | 'dark';

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  isDefault: boolean;
}

export interface StaffMember {
  id: string;
  code: string;
  name: string;
  role: UserRole;
  title: string;
  phone: string;
  email: string;
  branchId: string;
  dailyRate: number;
  active: boolean;
}

export interface EquipmentItem {
  id: string;
  code: string;
  name: string;
  category: 'Camera Body' | 'Lens' | 'Lighting' | 'Drone' | 'Audio' | 'Stabilizer';
  branchId: string;
  status: 'Available' | 'In Maintenance' | 'Retired';
}

export interface PackageTemplate {
  id: string;
  code: string;
  name: string;
  eventType: EventType;
  hours: number;
  basePrice: number;
  deliverables: string;
  albumIncluded: boolean;
  albumPages: number;
  turnaroundDays: number;
  active: boolean;
}

export type EventType =
  | 'Wedding'
  | 'Engagement'
  | 'Reception'
  | 'Pre-Wedding'
  | 'Corporate Event'
  | 'Maternity & Baby'
  | 'Portrait Session'
  | 'Product Shoot';

// 01. Clients & Packages
export type ClientStatus =
  | 'Lead'
  | 'Quoted'
  | 'Approved'
  | 'Booked'
  | 'Completed'
  | 'Lost';

export interface ClientPackageRecord {
  id: string;
  refId: string;
  branchId: string;
  clientName: string;
  contact: string; // phone or email formatted
  email: string;
  city: string;
  eventType: EventType;
  eventDate?: string;
  packageId: string;
  packageName: string; // snapshot label
  hours: number;
  deliverables: string;
  price: number; // snapshot quote price
  discount: number;
  terms: string;
  status: ClientStatus;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

// 02. Bookings & Crew
export type BookingStatus =
  | 'Tentative'
  | 'Confirmed'
  | 'In Progress'
  | 'Completed'
  | 'Rescheduled'
  | 'Cancelled';

export interface BookingCrewRecord {
  id: string;
  refId: string;
  branchId: string;
  clientRecordId: string;
  shootTitle: string;
  venue: string;
  startDateTime: string; // ISO
  endDateTime: string; // ISO
  photographerId: string;
  secondShooterId?: string;
  equipmentIds: string[];
  durationHours: number;
  depositAmount: number;
  depositPaid: boolean;
  quotedTotalSnapshot: number;
  specialInstructions: string;
  status: BookingStatus;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

// 03. Shoot Projects
export type ProjectStatus =
  | 'Pre-Production'
  | 'Shooting'
  | 'Ingest & Backup'
  | 'Culling'
  | 'Editing'
  | 'Ready for Selection'
  | 'Selection Complete'
  | 'Album Design'
  | 'Ready for Delivery'
  | 'Delivered';

export interface ShotListItem {
  id: string;
  label: string;
  category: 'Ceremony' | 'Portrait' | 'Candid' | 'Detail' | 'Group' | 'Post-Edit';
  completed: boolean;
}

export interface ShootProjectRecord {
  id: string;
  refId: string;
  branchId: string;
  bookingId: string;
  clientRecordId: string;
  projectTitle: string;
  primaryTask: string;
  shotList: ShotListItem[];
  assignedStaffId: string;
  deadline: string; // YYYY-MM-DD
  deliverableSummary: string;
  progressPercent: number;
  status: ProjectStatus;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

// 04. Gallery & Selection
export type GalleryStatus =
  | 'Uploaded (Local)'
  | 'Pending Review'
  | 'Shortlisted'
  | 'Selected'
  | 'Retouch Requested'
  | 'Rejected';

export interface GalleryPhotoRecord {
  id: string;
  refId: string;
  projectId: string;
  photoId: string; // e.g., IMG_4821.JPG
  title: string;
  thumbnailDataUrl?: string; // local Data URL when uploaded by user
  paletteHint: string; // deterministic visual preview gradient when no local file uploaded
  category: 'Highlight' | 'Couple' | 'Family' | 'Ritual' | 'Candid' | 'Venue' | 'Product';
  rating: 0 | 1 | 2 | 3 | 4 | 5;
  selected: boolean;
  clientComments: string;
  albumGroup: string;
  status: GalleryStatus;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

// 05. Album & Revisions
export type AlbumStatus =
  | 'Draft Layout'
  | 'Internal QC'
  | 'Sent to Client'
  | 'Changes Requested'
  | 'Approved & Locked'
  | 'Sent to Print'
  | 'Print Received';

export interface AlbumRevisionEntry {
  id: string;
  version: string;
  note: string;
  reviewerName: string;
  status: AlbumStatus;
  createdAt: string;
}

export interface AlbumRecord {
  id: string;
  refId: string;
  branchId: string;
  projectId: string;
  albumSize: string; // e.g. 12x36 Layflat, 10x10 Linen
  coverFinish: string;
  pageCount: number;
  currentRevision: string; // e.g. v1.0, v1.1
  previewNote: string;
  previewDataUrl?: string;
  reviewerId: string;
  approvalLocked: boolean;
  approvalState: 'Pending' | 'Changes Requested' | 'Approved';
  approvedAt?: string;
  approvedBy?: string;
  revisionHistory: AlbumRevisionEntry[];
  status: AlbumStatus;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

// 06. Delivery & Billing
export type DeliveryMethod =
  | 'In-Studio Handover'
  | 'Courier (Insured)'
  | 'USB + Physical Box'
  | 'Client Pick-Up'
  | 'Simulated Download Link';

export type DeliveryStatus =
  | 'Pending Balance'
  | 'Packing'
  | 'Ready for Handover'
  | 'Handed Over'
  | 'Voided';

export type InvoiceState = 'Draft' | 'Posted' | 'Voided';

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  rate: number;
}

export interface PaymentEntry {
  id: string;
  date: string;
  amount: number; // positive = payment, negative = refund
  method: 'UPI (Demo)' | 'Bank Transfer (Demo)' | 'Card (Demo)' | 'Cash (Demo)';
  reference: string;
  note: string;
  type: 'Deposit' | 'Payment' | 'Refund';
}

export interface DeliveryChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface DeliveryBillingRecord {
  id: string;
  refId: string;
  branchId: string;
  projectId: string;
  clientRecordId: string;
  deliverablesSummary: string;
  handoverDate: string; // YYYY-MM-DD
  deliveryMethod: DeliveryMethod;
  invoiceNumber: string;
  invoiceState: InvoiceState;
  lineItems: InvoiceLineItem[];
  discountAmount: number;
  taxPercent: number;
  payments: PaymentEntry[];
  checklist: DeliveryChecklistItem[];
  notes: string;
  status: DeliveryStatus;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

// Activity Ledger (append-only)
export interface ActivityEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  module:
    | 'Clients'
    | 'Bookings'
    | 'Projects'
    | 'Gallery'
    | 'Albums'
    | 'Delivery'
    | 'Settings'
    | 'System';
  action: string;
  entityRefId?: string;
  entityId?: string;
  detail: string;
}

export interface StudioNotification {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'success';
  linkTo: string;
  read: boolean;
  createdAt: string;
}

export interface RefFormatSettings {
  clientPrefix: string;
  bookingPrefix: string;
  projectPrefix: string;
  galleryPrefix: string;
  albumPrefix: string;
  invoicePrefix: string;
  deliveryPrefix: string;
}

export interface StudioSettings {
  businessName: string;
  tagline: string;
  gstinDemo: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  currency: 'INR';
  dateFormat: 'DD/MM/YYYY' | 'DD MMM YYYY' | 'YYYY-MM-DD';
  defaultTaxPercent: number;
  defaultTerms: string;
  operatingHours: string;
  holidays: string[]; // YYYY-MM-DD
  notificationsEnabled: boolean;
  soundAlerts: boolean;
  language: 'en-IN' | 'ta-IN (UI Labels)';
  maxBookingOverlapWarning: boolean;
  refFormats: RefFormatSettings;
}

export interface StudioStateData {
  schemaVersion: number;
  activeRole: UserRole;
  activeBranchId: string; // 'all' or branch.id
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  settings: StudioSettings;
  branches: Branch[];
  staff: StaffMember[];
  equipment: EquipmentItem[];
  packages: PackageTemplate[];
  clients: ClientPackageRecord[];
  bookings: BookingCrewRecord[];
  projects: ShootProjectRecord[];
  gallery: GalleryPhotoRecord[];
  albums: AlbumRecord[];
  deliveries: DeliveryBillingRecord[];
  activity: ActivityEntry[];
  notifications: StudioNotification[];
}
