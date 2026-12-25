import type Stripe from 'stripe';
import { env } from '../../config/env.js';
import { badRequest, forbidden, notFound } from '../../lib/app-error.js';
import { buildMeta, escapeRegex, type PageOptions } from '../../lib/pagination.js';
import { toObjectId } from '../../lib/object-id.js';
import { getStripe, toMinorUnit } from '../../lib/stripe.js';
import type { AuthUser } from '../../middleware/auth.js';
import { notificationService } from '../notification/notification.service.js';
import { CollectionRequest } from '../request/request.model.js';
import { Payment } from './payment.model.js';

const isDuplicateKey = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;

// ---------- create checkout session ----------

const createCheckout = async (user: AuthUser, requestId: string) => {
  const request = await CollectionRequest.findById(toObjectId(requestId, 'request id'));
  if (!request) throw notFound('Collection request not found');
  if (String(request.customer.id) !== user.id) throw forbidden('You can only pay for your own requests');
  if (request.paymentStatus === 'PAID') throw badRequest('This request is already paid');
  if (request.status !== 'AWAITING_PAYMENT') {
    throw badRequest('The final fee is not ready for payment yet');
  }
  if (!request.finalFee || request.finalFee <= 0) throw badRequest('Final fee is missing');

  const stripe = getStripe();

  // close older unpaid sessions so only one checkout can be paid
  const openPayments = await Payment.find({ request: request._id, status: 'PENDING' });
  for (const old of openPayments) {
    try {
      await stripe.checkout.sessions.expire(old.sessionId);
    } catch {
      // the session may already be expired or completed - verify handles that case
    }
    old.status = 'CANCELLED';
    old.failureReason = 'Replaced by a new checkout';
    await old.save();
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: user.email,
    client_reference_id: String(request._id),
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: env.stripe.currency,
          unit_amount: toMinorUnit(request.finalFee),
          product_data: {
            name: `Waste collection fee - ${request.requestNumber}`,
            description: request.items
              .map((i) => `${i.categoryName}: ${i.actualWeight} kg`)
              .join(', ')
              .slice(0, 500),
          },
        },
      },
    ],
    metadata: { requestId: String(request._id), requestNumber: request.requestNumber, customerId: user.id },
    success_url: `${env.clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.clientUrl}/payment/cancel?session_id={CHECKOUT_SESSION_ID}`,
    expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
  });

  if (!session.url) throw badRequest('Could not start the payment, please try again');

  await Payment.create({
    request: request._id,
    requestNumber: request.requestNumber,
    customer: request.customer.id,
    customerName: request.customer.name,
    customerEmail: request.customer.email,
    amount: request.finalFee,
    currency: env.stripe.currency.toUpperCase(),
    sessionId: session.id,
    status: 'PENDING',
  });

  request.paymentStatus = 'PENDING';
  await request.save();

  return { url: session.url, sessionId: session.id };
};

// ---------- verify (success page + webhook) ----------

const markFailed = async (sessionId: string, reason: string) => {
  const payment = await Payment.findOneAndUpdate(
    { sessionId, status: 'PENDING' },
    { status: reason === 'cancelled' ? 'CANCELLED' : 'FAILED', failureReason: reason },
    { returnDocument: 'after' }
  );
  if (!payment) return null;

  // only touch the request if no other payment succeeded meanwhile
  await CollectionRequest.updateOne(
    { _id: payment.request, paymentStatus: { $ne: 'PAID' } },
    { paymentStatus: 'FAILED' }
  );
  await notificationService.notify({
    user: payment.customer,
    type: 'PAYMENT_FAILED',
    title: reason === 'cancelled' ? 'Payment cancelled' : 'Payment failed',
    message: `Payment for ${payment.requestNumber} was not completed. You can try again from your dashboard.`,
    link: `/dashboard/requests/${payment.request}`,
  });
  return payment;
};

// Reads the session straight from Stripe and only marks the request PAID when
// Stripe says it is paid and the amount, currency and request all match.
const processSession = async (session: Stripe.Checkout.Session) => {
  const payment = await Payment.findOne({ sessionId: session.id });
  if (!payment) throw notFound('Payment record not found');

  if (payment.status === 'PAID') return { payment, alreadyProcessed: true };

  if (session.status === 'expired') {
    await markFailed(session.id, 'Payment session expired');
    return { payment: await Payment.findById(payment._id), alreadyProcessed: false };
  }
  if (session.payment_status !== 'paid' || session.status !== 'complete') {
    return { payment, alreadyProcessed: false };
  }

  const amountOk = session.amount_total === toMinorUnit(payment.amount);
  const currencyOk = session.currency?.toLowerCase() === payment.currency.toLowerCase();
  const requestOk = session.metadata?.requestId === String(payment.request);
  if (!amountOk || !currencyOk || !requestOk) {
    await Payment.updateOne({ _id: payment._id, status: 'PENDING' }, {
      status: 'FAILED',
      failureReason: 'Payment details did not match the request',
    });
    throw badRequest('Payment details did not match the request. Contact support');
  }

  const intentId =
    typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  const method =
    typeof session.payment_intent === 'object' && session.payment_intent
      ? session.payment_intent.payment_method_types?.[0]
      : session.payment_method_types?.[0];

  // atomic update: if two calls arrive together only one of them wins
  let updated;
  try {
    updated = await Payment.findOneAndUpdate(
      { _id: payment._id, status: { $ne: 'PAID' } },
      {
        status: 'PAID',
        transactionId: intentId ?? session.id,
        method: method ?? 'card',
        paidAt: new Date(),
        failureReason: '',
      },
      { returnDocument: 'after' }
    );
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    // another payment for this request was already successful
    await Payment.updateOne(
      { _id: payment._id },
      { status: 'FAILED', failureReason: 'Duplicate payment for an already paid request - refund needed' }
    );
    return { payment: await Payment.findById(payment._id), alreadyProcessed: true };
  }
  if (!updated) return { payment: await Payment.findById(payment._id), alreadyProcessed: true };

  const request = await CollectionRequest.findOneAndUpdate(
    { _id: payment.request, paymentStatus: { $ne: 'PAID' } },
    {
      $set: {
        status: 'PAID',
        paymentStatus: 'PAID',
        paidAt: updated.paidAt,
        transactionId: updated.transactionId,
      },
      $push: {
        timeline: {
          status: 'PAID',
          by: payment.customerName,
          note: `Paid ${payment.amount} ${payment.currency} (transaction ${updated.transactionId})`,
          at: new Date(),
        },
      },
    },
    { returnDocument: 'after' }
  );

  if (request) {
    const notes = [
      {
        user: request.customer.id,
        type: 'PAYMENT_COMPLETED' as const,
        title: 'Payment completed',
        message: `We received ${payment.amount} ${payment.currency} for ${request.requestNumber}. Thank you!`,
        link: `/dashboard/requests/${request._id}`,
      },
    ];
    if (request.operator) {
      notes.push({
        user: request.operator.id,
        type: 'PAYMENT_COMPLETED' as const,
        title: 'Ready for recycling',
        message: `${request.requestNumber} is paid. Record how the waste was processed.`,
        link: `/operator/requests/${request._id}`,
      });
    }
    await notificationService.notify(notes);
    await notificationService.notifyAdmins({
      type: 'PAYMENT_COMPLETED',
      title: 'Payment received',
      message: `${payment.customerName} paid ${payment.amount} ${payment.currency} for ${request.requestNumber}.`,
      link: `/admin/requests/${request._id}`,
    });
  }

  return { payment: updated, alreadyProcessed: false };
};

const verifySession = async (user: AuthUser, sessionId: string) => {
  const payment = await Payment.findOne({ sessionId }).lean();
  if (!payment) throw notFound('Payment record not found');
  if (String(payment.customer) !== user.id) throw forbidden('This payment does not belong to you');

  const session = await getStripe().checkout.sessions.retrieve(sessionId, {
    expand: ['payment_intent'],
  });
  const result = await processSession(session);
  return result.payment;
};

const cancelSession = async (user: AuthUser, sessionId: string) => {
  const payment = await Payment.findOne({ sessionId });
  if (!payment) throw notFound('Payment record not found');
  if (String(payment.customer) !== user.id) throw forbidden('This payment does not belong to you');
  if (payment.status !== 'PENDING') return payment;

  // the customer may have paid in another tab, so check Stripe first
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.payment_status === 'paid') {
    const result = await processSession(session);
    return result.payment;
  }
  try {
    await stripe.checkout.sessions.expire(sessionId);
  } catch {
    // already expired
  }
  return markFailed(sessionId, 'cancelled');
};

const handleWebhook = async (event: Stripe.Event) => {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      await processSession(event.data.object);
      break;
    case 'checkout.session.expired':
      await markFailed(event.data.object.id, 'Payment session expired');
      break;
    case 'checkout.session.async_payment_failed':
      await markFailed(event.data.object.id, 'Payment failed');
      break;
    default:
      break;
  }
};

// ---------- read ----------

const listPayments = async (scope: Record<string, unknown>, options: PageOptions, status?: string) => {
  const filter: Record<string, unknown> = { ...scope };
  if (options.search) {
    const regex = { $regex: escapeRegex(options.search), $options: 'i' };
    filter.$or = [{ requestNumber: regex }, { transactionId: regex }, { customerName: regex }];
  }
  if (status && ['PENDING', 'PAID', 'FAILED', 'CANCELLED'].includes(status)) filter.status = status;

  const [items, total] = await Promise.all([
    Payment.find(filter).sort(options.sort).skip(options.skip).limit(options.limit).lean(),
    Payment.countDocuments(filter),
  ]);
  return { items, meta: buildMeta(options.page, options.limit, total) };
};

const getMyPayments = (user: AuthUser, options: PageOptions, status?: string) =>
  listPayments({ customer: toObjectId(user.id) }, options, status);

const getAllPayments = (options: PageOptions, status?: string) => listPayments({}, options, status);

const getPayment = async (id: string, user: AuthUser) => {
  const payment = await Payment.findById(toObjectId(id, 'payment id')).lean();
  if (!payment) throw notFound('Payment not found');
  if (user.role !== 'ADMIN' && String(payment.customer) !== user.id) {
    throw forbidden('You can only view your own payments');
  }
  return payment;
};

export const paymentService = {
  createCheckout,
  verifySession,
  cancelSession,
  handleWebhook,
  getMyPayments,
  getAllPayments,
  getPayment,
};
