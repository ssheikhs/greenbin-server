import { Schema, model, type InferSchemaType } from 'mongoose';
import { ROLES, USER_STATUS } from '../../lib/roles.js';

// Better Auth (running in the Next.js app) owns this collection. The API reads it
// to check roles and lets Admin manage operators. Better Auth uses the `user`
// and `account` collections with plain ObjectId keys.
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    emailVerified: { type: Boolean, default: false },
    image: { type: String, default: '' },
    role: { type: String, enum: ROLES, default: 'CUSTOMER' },
    phone: { type: String, default: '' },
    status: { type: String, enum: USER_STATUS, default: 'ACTIVE' },
    address: { type: String, default: '' },
    city: { type: String, default: '' },
  },
  { collection: 'user', timestamps: true, versionKey: false, strict: false }
);

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);

const accountSchema = new Schema(
  {
    accountId: { type: String, required: true },
    providerId: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    password: { type: String },
  },
  { collection: 'account', timestamps: true, versionKey: false, strict: false }
);

export const Account = model('Account', accountSchema);

const sessionSchema = new Schema(
  { userId: { type: Schema.Types.ObjectId, ref: 'User' } },
  { collection: 'session', strict: false }
);

export const Session = model('Session', sessionSchema);
