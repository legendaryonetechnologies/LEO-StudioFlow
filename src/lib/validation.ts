export type ValidationErrors = Record<string, string>;

export function isValidPhoneOrEmail(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phoneRegex = /^[+]?[\d\s\-()]{8,16}$/;
  return emailRegex.test(trimmed) || phoneRegex.test(trimmed);
}

export function isValidEmail(value: string): boolean {
  if (!value.trim()) return true; // optional when contact phone is given
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function validateClientPackage(input: {
  clientName: string;
  contact: string;
  email: string;
  eventType: string;
  packageId: string;
  hours: number;
  price: number;
  discount: number;
  deliverables: string;
}): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.clientName.trim()) errors.clientName = 'Client name is required.';
  if (!isValidPhoneOrEmail(input.contact)) errors.contact = 'Enter a valid phone number or email.';
  if (input.email && !isValidEmail(input.email)) errors.email = 'Enter a valid email address.';
  if (!input.eventType.trim()) errors.eventType = 'Select an event type.';
  if (!input.packageId.trim()) errors.packageId = 'Select a package.';
  if (!Number.isFinite(input.hours) || input.hours <= 0) errors.hours = 'Hours must be greater than 0.';
  if (!Number.isFinite(input.price) || input.price < 0) errors.price = 'Price cannot be negative.';
  if (!Number.isFinite(input.discount) || input.discount < 0) errors.discount = 'Discount cannot be negative.';
  if (input.discount > input.price) errors.discount = 'Discount cannot exceed package price.';
  if (!input.deliverables.trim()) errors.deliverables = 'Specify deliverables summary.';
  return errors;
}

export function validateBooking(input: {
  clientRecordId: string;
  shootTitle: string;
  venue: string;
  startDateTime: string;
  endDateTime: string;
  photographerId: string;
  durationHours: number;
  depositAmount: number;
}): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.clientRecordId.trim()) errors.clientRecordId = 'Link an existing client record.';
  if (!input.shootTitle.trim()) errors.shootTitle = 'Shoot title is required.';
  if (!input.venue.trim()) errors.venue = 'Venue is required.';
  if (!input.startDateTime) errors.startDateTime = 'Start date/time is required.';
  if (!input.endDateTime) errors.endDateTime = 'End date/time is required.';
  if (input.startDateTime && input.endDateTime) {
    const start = new Date(input.startDateTime).getTime();
    const end = new Date(input.endDateTime).getTime();
    if (end <= start) {
      errors.endDateTime = 'End time must be after start time.';
    }
  }
  if (!input.photographerId.trim()) errors.photographerId = 'Assign a lead photographer.';
  if (!Number.isFinite(input.durationHours) || input.durationHours <= 0) {
    errors.durationHours = 'Duration must be greater than 0 hours.';
  }
  if (!Number.isFinite(input.depositAmount) || input.depositAmount < 0) {
    errors.depositAmount = 'Deposit cannot be negative.';
  }
  return errors;
}

export function validateProject(input: {
  bookingId: string;
  projectTitle: string;
  primaryTask: string;
  assignedStaffId: string;
  deadline: string;
  deliverableSummary: string;
}): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.bookingId.trim()) errors.bookingId = 'Select a linked booking.';
  if (!input.projectTitle.trim()) errors.projectTitle = 'Project title is required.';
  if (!input.primaryTask.trim()) errors.primaryTask = 'Primary task is required.';
  if (!input.assignedStaffId.trim()) errors.assignedStaffId = 'Assign a staff member.';
  if (!input.deadline) errors.deadline = 'Deadline date is required.';
  if (!input.deliverableSummary.trim()) errors.deliverableSummary = 'Deliverable summary is required.';
  return errors;
}

export function validateGalleryPhoto(input: {
  projectId: string;
  photoId: string;
  albumGroup: string;
}): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.projectId.trim()) errors.projectId = 'Select a project.';
  if (!input.photoId.trim()) errors.photoId = 'Photo ID / filename is required.';
  if (!input.albumGroup.trim()) errors.albumGroup = 'Specify an album group.';
  return errors;
}

export function validateAlbum(input: {
  projectId: string;
  albumSize: string;
  pageCount: number;
  currentRevision: string;
  reviewerId: string;
}): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.projectId.trim()) errors.projectId = 'Select a project.';
  if (!input.albumSize.trim()) errors.albumSize = 'Album size is required.';
  if (!Number.isFinite(input.pageCount) || input.pageCount < 10) {
    errors.pageCount = 'Page count must be at least 10.';
  }
  if (!input.currentRevision.trim()) errors.currentRevision = 'Revision label is required.';
  if (!input.reviewerId.trim()) errors.reviewerId = 'Select a reviewer.';
  return errors;
}

export function validateDelivery(input: {
  projectId: string;
  deliverablesSummary: string;
  handoverDate: string;
  deliveryMethod: string;
  taxPercent: number;
}): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!input.projectId.trim()) errors.projectId = 'Select a project.';
  if (!input.deliverablesSummary.trim()) errors.deliverablesSummary = 'Deliverables summary is required.';
  if (!input.handoverDate) errors.handoverDate = 'Handover date is required.';
  if (!input.deliveryMethod.trim()) errors.deliveryMethod = 'Select a delivery method.';
  if (!Number.isFinite(input.taxPercent) || input.taxPercent < 0 || input.taxPercent > 50) {
    errors.taxPercent = 'Tax % must be between 0 and 50.';
  }
  return errors;
}
