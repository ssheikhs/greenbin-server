import type { Request, Response } from 'express';
import { sendResponse } from '../../lib/send-response.js';
import { aiService } from './ai.service.js';

// Streams plain text chunks so the UI can show the answer while it is written.
const chat = async (req: Request, res: Response) => {
  const stream = await aiService.streamChat(req.body);

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  try {
    for await (const text of stream) {
      res.write(text);
    }
  } catch (error) {
    console.error('AI stream stopped', error);
    res.write('\n\n_Sorry, the answer was interrupted. Please try again._');
  }
  res.end();
};

const suggestCategories = async (req: Request, res: Response) => {
  const data = await aiService.suggestCategories(req.body.description);
  sendResponse(res, { message: 'Suggestions ready', data });
};

export const aiController = { chat, suggestCategories };
