import { hashPassword } from 'better-auth/crypto';
import { conflict, notFound } from '../../lib/app-error.js';
import type { Role } from '../../lib/roles.js';
import { Account, User } from './user.model.js';
import type { UpdateProfileInput } from './user.validation.js';

const publicFields = 'name email image role phone status address city createdAt';

const getProfile = async (userId: string) => {
  const user = await User.findById(userId).select(publicFields).lean();
  if (!user) throw notFound('User not found');
  return user;
};

// role, email and status are not part of the schema, so users can't change them here
const updateProfile = async (userId: string, input: UpdateProfileInput) => {
  const user = await User.findByIdAndUpdate(userId, { $set: input }, { returnDocument: 'after', runValidators: true })
    .select(publicFields)
    .lean();
  if (!user) throw notFound('User not found');
  return user;
};

// Creates a user with an email/password account in the same shape Better Auth uses,
// so the person can log in from the website. Used for admin setup and operators.
const createCredentialUser = async (input: {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role: Role;
}) => {
  const email = input.email.toLowerCase().trim();
  if (await User.exists({ email })) throw conflict('An account with this email already exists');

  const user = await User.create({
    name: input.name,
    email,
    phone: input.phone ?? '',
    role: input.role,
    status: 'ACTIVE',
    emailVerified: true,
    image: '',
  });

  await Account.create({
    accountId: String(user._id),
    providerId: 'credential',
    userId: user._id,
    password: await hashPassword(input.password),
  });

  return user;
};

const setPassword = async (userId: string, password: string) => {
  await Account.updateOne(
    { userId, providerId: 'credential' },
    { $set: { password: await hashPassword(password) } }
  );
};

const countByRole = (role: Role) => User.countDocuments({ role });

export const userService = { getProfile, updateProfile, createCredentialUser, setPassword, countByRole };
