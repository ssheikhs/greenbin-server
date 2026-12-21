import { Schema, model, type InferSchemaType } from 'mongoose';

const areaSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false }
);

areaSchema.index({ name: 1, city: 1 }, { unique: true });

export type AreaDoc = InferSchemaType<typeof areaSchema>;
export const Area = model('Area', areaSchema);
