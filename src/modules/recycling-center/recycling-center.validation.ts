import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid category');

export const createCenterSchema = z.object({
  name: z.string().trim().min(2, 'Center name is required').max(80),
  address: z.string().trim().min(3, 'Address is required').max(200),
  city: z.string().trim().min(2, 'City is required').max(60),
  phone: z.string().trim().max(20).optional(),
  acceptedCategories: z.array(objectId).optional(),
  isActive: z.boolean().optional(),
});

export const updateCenterSchema = createCenterSchema.partial();

export type CreateCenterInput = z.infer<typeof createCenterSchema>;
export type UpdateCenterInput = z.infer<typeof updateCenterSchema>;
