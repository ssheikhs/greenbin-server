import { z } from 'zod';

export const checkoutSchema = z.object({
  requestId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid request'),
});

export const sessionSchema = z.object({
  sessionId: z.string().trim().min(10, 'Invalid payment session').max(255),
});
