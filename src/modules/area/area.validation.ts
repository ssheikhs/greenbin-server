import { z } from 'zod';

export const createAreaSchema = z.object({
  name: z.string().trim().min(2, 'Area name is required').max(60),
  city: z.string().trim().min(2, 'City or district is required').max(60),
  description: z.string().trim().max(300).optional(),
  isActive: z.boolean().optional(),
});

export const updateAreaSchema = createAreaSchema.partial();

export type CreateAreaInput = z.infer<typeof createAreaSchema>;
export type UpdateAreaInput = z.infer<typeof updateAreaSchema>;
