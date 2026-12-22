import { Schema, model, type InferSchemaType } from 'mongoose';

export const NOTIFICATION_TYPES = [
  'REQUEST_CREATED',
  'REQUEST_APPROVED',
  'REQUEST_ASSIGNED',
  'REQUEST_REJECTED',
  'REQUEST_CANCELLED',
  'PICKUP_SCHEDULED',
  'WASTE_COLLECTED',
  'PAYMENT_DUE',
  'PAYMENT_COMPLETED',
  'PAYMENT_FAILED',
  'RECYCLING_COMPLETED',
  'ACCOUNT',
] as const;

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String, default: '' },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false }
);

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export type NotificationDoc = InferSchemaType<typeof notificationSchema>;
export const Notification = model('Notification', notificationSchema);
