import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { badRequest } from '../lib/app-error.js';

// Validates req.body with a zod schema and replaces it with the parsed value,
// so unknown fields (role, status, prices...) are dropped before reaching services.
export const validate =
  (schema: ZodType) => (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      const details: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || 'body';
        details[key] ??= issue.message;
      }
      throw badRequest(Object.values(details)[0] ?? 'Invalid data', details);
    }
    req.body = result.data;
    next();
  };
