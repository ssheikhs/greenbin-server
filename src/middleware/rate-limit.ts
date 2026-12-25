import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/app-error.js';

// Small in-memory limiter for the AI routes. Good enough for one server
// instance; it resets when the function restarts.
export const rateLimit = (max: number, windowMs: number) => {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, _res: Response, next: NextFunction) => {
    const key = req.user?.id ?? req.ip ?? 'unknown';
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || entry.resetAt < now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      if (hits.size > 5000) hits.clear();
      return next();
    }
    if (entry.count >= max) {
      throw new AppError(429, 'Too many messages. Please wait a minute and try again');
    }
    entry.count++;
    next();
  };
};
