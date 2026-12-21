import { z } from 'zod';

const examples = z
  .array(z.string().trim().min(1).max(40))
  .max(12, 'Add up to 12 examples')
  .optional();

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(40),
  description: z.string().trim().min(10, 'Description must have at least 10 characters').max(400),
  // an uploaded Cloudinary URL, or one of the built-in illustrations in the client (/images/...)
  image: z
    .string({ error: 'Category image is required' })
    .trim()
    .refine((v) => /^https:\/\/\S+$/.test(v) || /^\/images\/[\w/.-]+$/.test(v), 'Category image is required'),
  pricePerKg: z.coerce.number().min(1, 'Price must be at least 1 BDT per kg').max(10000),
  examples,
  isActive: z.boolean().optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
