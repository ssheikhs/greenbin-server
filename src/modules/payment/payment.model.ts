import { Schema, model, type InferSchemaType } from 'mongoose';

export const PAYMENT_RECORD_STATUS = ['PENDING', 'PAID', 'FAILED', 'CANCELLED'] as const;

const paymentSchema = new Schema(
  {
    request: { type: Schema.Types.ObjectId, ref: 'CollectionRequest', required: true },
    requestNumber: { type: String, required: true },
    customer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true },
    provider: { type: String, default: 'STRIPE' },
    method: { type: String, default: 'card' },
    sessionId: { type: String, required: true, unique: true },
    transactionId: { type: String, default: null },
    status: { type: String, enum: PAYMENT_RECORD_STATUS, default: 'PENDING' },
    paidAt: { type: Date, default: null },
    failureReason: { type: String, default: '' },
  },
  { timestamps: true, versionKey: false }
);

// one Stripe payment intent can only be saved once
paymentSchema.index({ transactionId: 1 }, { unique: true, partialFilterExpression: { transactionId: { $type: 'string' } } });
// a request can never have two successful payments
paymentSchema.index({ request: 1 }, { unique: true, partialFilterExpression: { status: 'PAID' } });
paymentSchema.index({ customer: 1, createdAt: -1 });

export type PaymentDoc = InferSchemaType<typeof paymentSchema>;
export const Payment = model('Payment', paymentSchema);
