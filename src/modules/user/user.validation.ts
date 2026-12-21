import { z } from 'zod';

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s-]{10,16}$/, 'Enter a valid phone number');

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must have at least 2 characters').max(60).optional(),
  phone: phoneSchema.optional().or(z.literal('')),
  image: z.url('Image must be a valid URL').optional().or(z.literal('')),
  address: z.string().trim().max(200).optional(),
  city: z.string().trim().max(60).optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
