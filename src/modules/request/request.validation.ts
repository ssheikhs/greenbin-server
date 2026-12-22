import { z } from 'zod';
import { MAX_WEIGHT_KG, REQUEST_STATUS, TIME_SLOTS } from './request.constants.js';

const objectId = (label: string) => z.string().regex(/^[a-f\d]{24}$/i, `Select a valid ${label}`);
const weight = z.coerce
  .number({ error: 'Weight must be a number' })
  .min(0, 'Weight cannot be negative')
  .max(MAX_WEIGHT_KG, `Weight cannot be more than ${MAX_WEIGHT_KG} kg`);
const optionalUrl = z.url('Invalid image URL').optional().or(z.literal(''));

// dates arrive as "YYYY-MM-DD"
const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Select a valid date')
  .refine((value) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(`${value}T00:00:00`) >= today;
  }, 'Date cannot be in the past');

export const createRequestSchema = z.object({
  items: z
    .array(
      z.object({
        category: objectId('category'),
        estimatedWeight: weight.refine((v) => v >= 0.1, 'Estimated weight must be at least 0.1 kg'),
        description: z.string().trim().max(300).optional(),
        wasteImage: optionalUrl,
      })
    )
    .min(1, 'Select at least one waste category')
    .max(10)
    .refine((items) => new Set(items.map((i) => i.category)).size === items.length, {
      message: 'Each category can be selected only once',
    }),
  pickup: z.object({
    address: z.string().trim().min(5, 'Pickup address is required').max(200),
    area: objectId('service area'),
    preferredDate: dateString,
    preferredTimeSlot: z.enum(TIME_SLOTS, { error: 'Select a time slot' }),
    instructions: z.string().trim().max(300).optional(),
  }),
});

export const cancelRequestSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export const approveRequestSchema = z.object({
  operatorId: objectId('operator'),
  note: z.string().trim().max(300).optional(),
});

export const rejectRequestSchema = z.object({
  reason: z.string().trim().min(5, 'Write a rejection reason (at least 5 characters)').max(300),
});

export const scheduleRequestSchema = z.object({
  date: dateString,
  timeSlot: z.enum(TIME_SLOTS, { error: 'Select a time slot' }),
});

export const collectRequestSchema = z.object({
  items: z
    .array(z.object({ itemId: objectId('item'), actualWeight: weight }))
    .min(1, 'Record the weight for each category'),
  notes: z.string().trim().max(500).optional(),
  proofImage: optionalUrl,
});

export const recyclingSchema = z.object({
  recyclableWeight: weight,
  nonRecyclableWeight: weight,
  recyclingCenter: objectId('recycling center').optional().or(z.literal('')),
  processingNotes: z.string().trim().min(3, 'Add a short processing note').max(500),
});

export const statusFilterSchema = z.enum(REQUEST_STATUS).optional();

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type ApproveRequestInput = z.infer<typeof approveRequestSchema>;
export type ScheduleRequestInput = z.infer<typeof scheduleRequestSchema>;
export type CollectRequestInput = z.infer<typeof collectRequestSchema>;
export type RecyclingInput = z.infer<typeof recyclingSchema>;
