export const REQUEST_STATUS = [
  'REQUESTED',
  'APPROVED',
  'REJECTED',
  'SCHEDULED',
  'COLLECTED',
  'AWAITING_PAYMENT',
  'PAID',
  'COMPLETED',
  'CANCELLED',
] as const;
export type RequestStatus = (typeof REQUEST_STATUS)[number];

export const PAYMENT_STATUS = ['UNPAID', 'PENDING', 'PAID', 'FAILED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUS)[number];

export const PROCESSING_STATUS = ['PENDING', 'PROCESSED'] as const;

export const TIME_SLOTS = [
  '08:00 AM - 10:00 AM',
  '10:00 AM - 12:00 PM',
  '12:00 PM - 02:00 PM',
  '02:00 PM - 04:00 PM',
  '04:00 PM - 06:00 PM',
] as const;

// statuses where the customer (or admin) can still cancel and admin can reject/reassign
export const BEFORE_COLLECTION: RequestStatus[] = ['REQUESTED', 'APPROVED', 'SCHEDULED'];

// the largest weight we accept for one category in one pickup
export const MAX_WEIGHT_KG = 5000;
