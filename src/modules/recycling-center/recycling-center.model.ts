import { Schema, model, type InferSchemaType } from 'mongoose';

const recyclingCenterSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    phone: { type: String, default: '' },
    acceptedCategories: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false }
);

export type RecyclingCenterDoc = InferSchemaType<typeof recyclingCenterSchema>;
export const RecyclingCenter = model('RecyclingCenter', recyclingCenterSchema);
