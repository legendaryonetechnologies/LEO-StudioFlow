import type { EventType, UserRole } from '@/types/studio';

export const BRANDING = {
  company: 'Legendary One',
  product: 'LEO StudioFlow',
  tagline: 'Where Innovation Meets Excellence',
  logoUrl: 'https://www.legendaryone.in/logo.png',
  websiteUrl: 'https://www.legendaryone.in',
  poweredBy: 'Powered by Legendary One',
};

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'leo_studioflow_state_v1';

export const EVENT_TYPES: EventType[] = [
  'Wedding',
  'Engagement',
  'Reception',
  'Pre-Wedding',
  'Corporate Event',
  'Maternity & Baby',
  'Portrait Session',
  'Product Shoot',
];

export const ROLE_META: Record<
  UserRole,
  { label: string; shortLabel: string; description: string; demoActor: string }
> = {
  studio_owner: {
    label: 'Studio Owner',
    shortLabel: 'Owner',
    description: 'Full access to bookings, projects, albums, billing, reports, and settings.',
    demoActor: 'Aravindh Krishnan',
  },
  photographer: {
    label: 'Photographer',
    shortLabel: 'Photographer',
    description: 'Manages bookings, shoots, shot lists, and uploads demo gallery metadata.',
    demoActor: 'Karthik Sundaram',
  },
  editor: {
    label: 'Photo Editor',
    shortLabel: 'Editor',
    description: 'Handles culling, retouch requests, project progress, and gallery states.',
    demoActor: 'Divya Natarajan',
  },
  album_designer: {
    label: 'Album Designer',
    shortLabel: 'Designer',
    description: 'Prepares album layouts, revisions, QC notes, and print-ready packages.',
    demoActor: 'Sathish Murugan',
  },
  client_reviewer: {
    label: 'Client Reviewer',
    shortLabel: 'Client',
    description: 'Reviews gallery selections, adds comments, and approves album versions.',
    demoActor: 'Meenakshi & Vignesh (Demo Reviewer)',
  },
};

export type PermissionAction = 'view' | 'create' | 'edit' | 'approve' | 'archive' | 'export';
export type PermissionModule =
  | 'dashboard'
  | 'clients'
  | 'bookings'
  | 'projects'
  | 'gallery'
  | 'albums'
  | 'delivery'
  | 'reports'
  | 'settings';

export const PERMISSIONS_MATRIX: Record<
  UserRole,
  Record<PermissionModule, PermissionAction[]>
> = {
  studio_owner: {
    dashboard: ['view', 'export'],
    clients: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    bookings: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    projects: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    gallery: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    albums: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    delivery: ['view', 'create', 'edit', 'approve', 'archive', 'export'],
    reports: ['view', 'export'],
    settings: ['view', 'edit', 'export'],
  },
  photographer: {
    dashboard: ['view'],
    clients: ['view'],
    bookings: ['view', 'create', 'edit', 'export'],
    projects: ['view', 'create', 'edit'],
    gallery: ['view', 'create', 'edit'],
    albums: ['view'],
    delivery: ['view'],
    reports: ['view'],
    settings: ['view'],
  },
  editor: {
    dashboard: ['view'],
    clients: ['view'],
    bookings: ['view'],
    projects: ['view', 'edit'],
    gallery: ['view', 'create', 'edit', 'approve'],
    albums: ['view', 'edit'],
    delivery: ['view'],
    reports: ['view'],
    settings: ['view'],
  },
  album_designer: {
    dashboard: ['view'],
    clients: ['view'],
    bookings: ['view'],
    projects: ['view', 'edit'],
    gallery: ['view'],
    albums: ['view', 'create', 'edit', 'approve'],
    delivery: ['view'],
    reports: ['view'],
    settings: ['view'],
  },
  client_reviewer: {
    dashboard: ['view'],
    clients: [],
    bookings: ['view'],
    projects: ['view'],
    gallery: ['view', 'edit', 'approve'],
    albums: ['view', 'approve'],
    delivery: ['view'],
    reports: [],
    settings: [],
  },
};

export function hasPermission(
  role: UserRole,
  module: PermissionModule,
  action: PermissionAction
): boolean {
  return PERMISSIONS_MATRIX[role]?.[module]?.includes(action) ?? false;
}

export const STATUS_TONE: Record<
  string,
  'neutral' | 'brass' | 'success' | 'warning' | 'danger' | 'info'
> = {
  // Clients
  Lead: 'neutral',
  Quoted: 'info',
  Approved: 'brass',
  Booked: 'success',
  Completed: 'success',
  Lost: 'danger',
  // Bookings
  Tentative: 'warning',
  Confirmed: 'brass',
  'In Progress': 'info',
  Rescheduled: 'warning',
  Cancelled: 'danger',
  // Projects
  'Pre-Production': 'neutral',
  Shooting: 'info',
  'Ingest & Backup': 'info',
  Culling: 'warning',
  Editing: 'brass',
  'Ready for Selection': 'brass',
  'Selection Complete': 'success',
  'Album Design': 'info',
  'Ready for Delivery': 'brass',
  Delivered: 'success',
  // Gallery
  'Uploaded (Local)': 'neutral',
  'Pending Review': 'warning',
  Shortlisted: 'info',
  Selected: 'success',
  'Retouch Requested': 'danger',
  Rejected: 'neutral',
  // Albums
  'Draft Layout': 'neutral',
  'Internal QC': 'info',
  'Sent to Client': 'warning',
  'Changes Requested': 'danger',
  'Approved & Locked': 'success',
  'Sent to Print': 'brass',
  'Print Received': 'success',
  // Delivery
  'Pending Balance': 'warning',
  Packing: 'info',
  'Ready for Handover': 'brass',
  'Handed Over': 'success',
  Voided: 'danger',
  // Invoice
  Draft: 'neutral',
  Posted: 'success',
};
