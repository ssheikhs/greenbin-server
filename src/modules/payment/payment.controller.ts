import type { Request, Response } from 'express';
import { env } from '../../config/env.js';
import { badRequest } from '../../lib/app-error.js';
import { sendResponse } from '../../lib/send-response.js';
import { getPageOptions } from '../../lib/pagination.js';
import { getStripe } from '../../lib/stripe.js';
import { currentUser } from '../../middleware/auth.js';
import { paymentService } from './payment.service.js';

const SORTABLE = ['createdAt', 'amount', 'paidAt'];

const createCheckout = async (req: Request, res: Response) => {
  const data = await paymentService.createCheckout(currentUser(req), req.body.requestId);
  sendResponse(res, { statusCode: 201, message: 'Payment session created', data });
};

const verifySession = async (req: Request, res: Response) => {
  const data = await paymentService.verifySession(currentUser(req), req.body.sessionId);
  sendResponse(res, { message: 'Payment checked with Stripe', data });
};

const cancelSession = async (req: Request, res: Response) => {
  const data = await paymentService.cancelSession(currentUser(req), req.body.sessionId);
  sendResponse(res, { message: 'Payment cancelled', data });
};

// raw body route - Stripe signs the exact bytes it sends
const webhook = async (req: Request, res: Response) => {
  const signature = req.headers['stripe-signature'];
  if (!signature || !env.stripe.webhookSecret) throw badRequest('Missing Stripe signature');

  let event;
  try {
    event = getStripe().webhooks.constructEvent(req.body, signature, env.stripe.webhookSecret);
  } catch {
    throw badRequest('Invalid Stripe signature');
  }
  await paymentService.handleWebhook(event);
  res.json({ received: true });
};

const getMyPayments = async (req: Request, res: Response) => {
  const { items, meta } = await paymentService.getMyPayments(
    currentUser(req),
    getPageOptions(req, SORTABLE),
    typeof req.query.status === 'string' ? req.query.status : undefined
  );
  sendResponse(res, { message: 'Payments loaded', data: items, meta });
};

const getAllPayments = async (req: Request, res: Response) => {
  const { items, meta } = await paymentService.getAllPayments(
    getPageOptions(req, SORTABLE),
    typeof req.query.status === 'string' ? req.query.status : undefined
  );
  sendResponse(res, { message: 'Payments loaded', data: items, meta });
};

const getPayment = async (req: Request, res: Response) => {
  const data = await paymentService.getPayment(String(req.params.id), currentUser(req));
  sendResponse(res, { message: 'Payment loaded', data });
};

export const paymentController = {
  createCheckout,
  verifySession,
  cancelSession,
  webhook,
  getMyPayments,
  getAllPayments,
  getPayment,
};
