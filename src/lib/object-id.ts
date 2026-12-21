import { Types } from 'mongoose';
import { badRequest } from './app-error.js';

export const isObjectId = (value: unknown): value is string =>
  typeof value === 'string' && Types.ObjectId.isValid(value) && /^[a-f\d]{24}$/i.test(value);

export const toObjectId = (value: unknown, label = 'id') => {
  if (!isObjectId(value)) throw badRequest(`Invalid ${label}`);
  return new Types.ObjectId(value);
};
