import { Schema, model, type InferSchemaType } from 'mongoose';
import { PAYMENT_STATUS, PROCESSING_STATUS, REQUEST_STATUS } from './request.constants.js';

const personSchema = new Schema(
  {
    id: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, default: '' },
  },
  { _id: false }
);

// Each item keeps its own copy of the category name and price, so later admin
// changes to a category never change an existing request.
const itemSchema = new Schema({
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  categoryName: { type: String, required: true },
  categoryImage: { type: String, default: '' },
  unitPrice: { type: Number, required: true, min: 0 },
  estimatedWeight: { type: Number, required: true, min: 0.1 },
  description: { type: String, default: '' },
  wasteImage: { type: String, default: '' },
  actualWeight: { type: Number, default: null, min: 0 },
  lineTotal: { type: Number, default: null, min: 0 },
  recyclableWeight: { type: Number, default: null, min: 0 },
  nonRecyclableWeight: { type: Number, default: null, min: 0 },
  recyclingCenter: { type: Schema.Types.ObjectId, ref: 'RecyclingCenter', default: null },
  recyclingCenterName: { type: String, default: '' },
  processingNotes: { type: String, default: '' },
  processingStatus: { type: String, enum: PROCESSING_STATUS, default: 'PENDING' },
  processedAt: { type: Date, default: null },
});

const timelineSchema = new Schema(
  {
    status: { type: String, enum: REQUEST_STATUS, required: true },
    note: { type: String, default: '' },
    by: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const collectionRequestSchema = new Schema(
  {
    requestNumber: { type: String, required: true, unique: true },
    customer: { type: personSchema, required: true },
    operator: { type: personSchema, default: null },
    items: { type: [itemSchema], validate: (v: unknown[]) => v.length > 0 },
    pickup: {
      address: { type: String, required: true },
      area: { type: Schema.Types.ObjectId, ref: 'Area', required: true },
      areaName: { type: String, required: true },
      city: { type: String, required: true },
      preferredDate: { type: Date, required: true },
      preferredTimeSlot: { type: String, required: true },
      instructions: { type: String, default: '' },
    },
    schedule: {
      date: { type: Date, default: null },
      timeSlot: { type: String, default: '' },
    },
    collectionInfo: {
      collectedAt: { type: Date, default: null },
      notes: { type: String, default: '' },
      proofImage: { type: String, default: '' },
    },
    estimatedFee: { type: Number, required: true, min: 0 },
    finalFee: { type: Number, default: null, min: 0 },
    status: { type: String, enum: REQUEST_STATUS, default: 'REQUESTED' },
    paymentStatus: { type: String, enum: PAYMENT_STATUS, default: 'UNPAID' },
    paidAt: { type: Date, default: null },
    transactionId: { type: String, default: '' },
    rejectionReason: { type: String, default: '' },
    cancellationReason: { type: String, default: '' },
    approvedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    timeline: { type: [timelineSchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

collectionRequestSchema.index({ 'customer.id': 1, createdAt: -1 });
collectionRequestSchema.index({ 'operator.id': 1, status: 1 });
collectionRequestSchema.index({ status: 1, paymentStatus: 1, createdAt: -1 });

export type CollectionRequestDoc = InferSchemaType<typeof collectionRequestSchema>;
export const CollectionRequest = model('CollectionRequest', collectionRequestSchema);
