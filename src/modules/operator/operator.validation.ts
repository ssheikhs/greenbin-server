import { z } from 'zod';
import { phoneSchema } from '../user/user.validation.js';

export const passwordSchema = z
  .string()
  .min(6, 'Password must have at least 6 characters')
  .max(64)
  .regex(/[A-Z]/, 'Password needs one uppercase letter')
  .regex(/[a-z]/, 'Password needs one lowercase letter')
  .regex(/[0-9]/, 'Password needs one number');

export const createOperatorSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required').max(60),
  email: z.email('Enter a valid email').trim().toLowerCase(),
  phone: phoneSchema,
  password: passwordSchema,
});

export const updateOperatorSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required').max(60).optional(),
  phone: phoneSchema.optional(),
  image: z.url().optional().or(z.literal('')),
});

export const operatorStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE'], { error: 'Status must be ACTIVE or INACTIVE' }),
});

export type CreateOperatorInput = z.infer<typeof createOperatorSchema>;
export type UpdateOperatorInput = z.infer<typeof updateOperatorSchema>;
