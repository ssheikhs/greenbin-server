import { z } from 'zod';

export const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        text: z.string().trim().min(1, 'Message cannot be empty').max(8000, 'Message is too long'),
      })
    )
    .refine((messages) => messages.every((m) => m.role !== 'user' || m.text.length <= 2000), {
      message: 'Message is too long',
    })
    .min(1, 'Send a message')
    .max(30, 'Conversation is too long, start a new chat')
    .refine((messages) => messages[messages.length - 1]?.role === 'user', {
      message: 'The last message must come from the user',
    }),
});

export const suggestSchema = z.object({
  description: z.string().trim().min(3, 'Describe your waste in a few words').max(500),
});

export type ChatInput = z.infer<typeof chatSchema>;
