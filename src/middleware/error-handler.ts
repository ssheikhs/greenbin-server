import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { AppError } from '../lib/app-error.js';
import { isProduction } from '../config/env.js';

export const notFoundHandler = (req: Request, res: Response) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.originalUrl} not found` });
};

export const errorHandler = (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  let status = 500;
  let message = 'Something went wrong on the server';
  let details: Record<string, string> | undefined;

  if (err instanceof AppError) {
    status = err.statusCode;
    message = err.message;
    details = err.details;
  } else if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 2 MB or smaller' : err.message;
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    details = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    message = Object.values(details)[0] ?? 'Invalid data';
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    message = `Invalid ${err.path}`;
  } else if (typeof err === 'object' && err && 'code' in err && err.code === 11000) {
    status = 409;
    const key = Object.keys((err as { keyValue?: object }).keyValue ?? {})[0];
    message = key ? `This ${key} already exists` : 'Duplicate value';
  }

  if (status >= 500) console.error(err);

  res.status(status).json({
    success: false,
    message,
    details,
    ...(status >= 500 && !isProduction && err instanceof Error ? { stack: err.stack } : {}),
  });
};
