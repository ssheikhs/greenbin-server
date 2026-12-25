import Stripe from 'stripe';
import { env } from '../config/env.js';
import { AppError } from './app-error.js';

let client: Stripe | null = null;

export const getStripe = () => {
  if (!env.stripe.secretKey) throw new AppError(503, 'Payments are not configured on the server');
  client ??= new Stripe(env.stripe.secretKey);
  return client;
};

// Stripe expects the smallest currency unit (poisha for BDT)
export const toMinorUnit = (amount: number) => Math.round(amount * 100);
