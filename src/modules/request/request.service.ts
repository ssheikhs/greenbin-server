import { randomInt } from 'node:crypto';
import type { Types } from 'mongoose';
import { badRequest, conflict, forbidden, notFound } from '../../lib/app-error.js';
import { buildMeta, escapeRegex, type PageOptions } from '../../lib/pagination.js';
import { isObjectId, toObjectId } from '../../lib/object-id.js';
import type { AuthUser } from '../../middleware/auth.js';
import { Area } from '../area/area.model.js';
import { Category } from '../category/category.model.js';
import { notificationService } from '../notification/notification.service.js';
import { Payment } from '../payment/payment.model.js';
import { RecyclingCenter } from '../recycling-center/recycling-center.model.js';
import { User } from '../user/user.model.js';
import {
  BEFORE_COLLECTION,
  REQUEST_STATUS,
  type RequestStatus,
  PAYMENT_STATUS,
} from './request.constants.js';
import { CollectionRequest } from './request.model.js';
import type {
  ApproveRequestInput,
  CollectRequestInput,
  CreateRequestInput,
  RecyclingInput,
  ScheduleRequestInput,
} from './request.validation.js';

const money = (value: number) => Math.round(value * 100) / 100;
const toDate = (value: string) => new Date(`${value}T00:00:00.000Z`);

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeRequestNumber = () => {
  const d = new Date();
  const date = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const code = Array.from({ length: 4 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
  return `GB-${date}-${code}`;
};

const timelineEntry = (status: RequestStatus, by: string, note = '') => ({
  status,
  by,
  note,
  at: new Date(),
});

const requestLink = (role: 'CUSTOMER' | 'OPERATOR' | 'ADMIN', id: unknown) =>
  role === 'CUSTOMER'
    ? `/dashboard/requests/${id}`
    : role === 'OPERATOR'
      ? `/operator/requests/${id}`
      : `/admin/requests/${id}`;

// ---------- helpers ----------

const findRequest = async (id: string) => {
  const request = await CollectionRequest.findById(toObjectId(id, 'request id'));
  if (!request) throw notFound('Collection request not found');
  return request;
};

// customers see their own requests, operators see requests assigned to them, admin sees all
const assertCanView = (
  request: { customer: { id: Types.ObjectId }; operator?: { id: Types.ObjectId } | null },
  user: AuthUser
) => {
  if (user.role === 'ADMIN') return;
  if (user.role === 'CUSTOMER' && String(request.customer.id) === user.id) return;
  if (user.role === 'OPERATOR' && request.operator && String(request.operator.id) === user.id) return;
  throw forbidden('You can only view your own collection requests');
};

const assertAssignedOperator = (
  request: { operator?: { id: Types.ObjectId } | null },
  user: AuthUser
) => {
  if (!request.operator || String(request.operator.id) !== user.id) {
    throw forbidden('This request is not assigned to you');
  }
};

const assertStatus = (current: string, allowed: RequestStatus[], action: string) => {
  if (!allowed.includes(current as RequestStatus)) {
    throw badRequest(`You cannot ${action} a request with status ${current}`);
  }
};

// ---------- customer ----------

const createRequest = async (user: AuthUser, input: CreateRequestInput) => {
  const categoryIds = input.items.map((item) => toObjectId(item.category, 'category'));
  const [categories, area, customer] = await Promise.all([
    Category.find({ _id: { $in: categoryIds }, isActive: true }).lean(),
    Area.findOne({ _id: toObjectId(input.pickup.area, 'area'), isActive: true }).lean(),
    User.findById(user.id).lean(),
  ]);

  if (categories.length !== categoryIds.length) {
    throw badRequest('One or more selected categories are not available right now');
  }
  if (!area) throw badRequest('We do not collect from the selected area right now');

  const categoryMap = new Map(categories.map((c) => [String(c._id), c]));

  // prices come from the database, never from the client
  const items = input.items.map((item) => {
    const category = categoryMap.get(item.category)!;
    return {
      category: category._id,
      categoryName: category.name,
      categoryImage: category.image,
      unitPrice: category.pricePerKg,
      estimatedWeight: item.estimatedWeight,
      description: item.description ?? '',
      wasteImage: item.wasteImage ?? '',
    };
  });
  const estimatedFee = money(items.reduce((sum, i) => sum + i.estimatedWeight * i.unitPrice, 0));

  const base = {
    customer: {
      id: toObjectId(user.id),
      name: user.name,
      email: user.email,
      phone: customer?.phone ?? user.phone ?? '',
    },
    items,
    pickup: {
      address: input.pickup.address,
      area: area._id,
      areaName: area.name,
      city: area.city,
      preferredDate: toDate(input.pickup.preferredDate),
      preferredTimeSlot: input.pickup.preferredTimeSlot,
      instructions: input.pickup.instructions ?? '',
    },
    estimatedFee,
    status: 'REQUESTED' as const,
    paymentStatus: 'UNPAID' as const,
    timeline: [timelineEntry('REQUESTED', user.name, 'Collection request submitted')],
  };

  // retry in the rare case the random request number already exists
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const request = await CollectionRequest.create({ ...base, requestNumber: makeRequestNumber() });
      await notificationService.notifyAdmins({
        type: 'REQUEST_CREATED',
        title: 'New collection request',
        message: `${user.name} requested a pickup (${request.requestNumber}) in ${area.name}.`,
        link: requestLink('ADMIN', request._id),
      });
      await notificationService.notify({
        user: user.id,
        type: 'REQUEST_CREATED',
        title: 'Request submitted',
        message: `Your request ${request.requestNumber} was submitted and is waiting for approval.`,
        link: requestLink('CUSTOMER', request._id),
      });
      return request;
    } catch (error) {
      const duplicate =
        typeof error === 'object' && error && 'code' in error && error.code === 11000;
      if (!duplicate) throw error;
    }
  }
  throw conflict('Could not create a request number, please try again');
};

type ListFilters = {
  status?: string;
  paymentStatus?: string;
  area?: string;
  operator?: string;
  stage?: string;
};

const buildFilter = (options: PageOptions, filters: ListFilters, searchCustomer: boolean) => {
  const filter: Record<string, unknown> = {};

  if (options.search) {
    const regex = { $regex: escapeRegex(options.search), $options: 'i' };
    filter.$or = searchCustomer
      ? [{ requestNumber: regex }, { 'customer.name': regex }, { 'customer.email': regex }]
      : [{ requestNumber: regex }];
  }
  if (filters.status && (REQUEST_STATUS as readonly string[]).includes(filters.status)) {
    filter.status = filters.status;
  }
  if (filters.paymentStatus && (PAYMENT_STATUS as readonly string[]).includes(filters.paymentStatus)) {
    filter.paymentStatus = filters.paymentStatus;
  }
  if (isObjectId(filters.area)) filter['pickup.area'] = toObjectId(filters.area);
  if (isObjectId(filters.operator)) filter['operator.id'] = toObjectId(filters.operator);

  // the recycling page only needs paid or completed requests
  if (filters.stage === 'recycling' && !filter.status) filter.status = { $in: ['PAID', 'COMPLETED'] };
  if (filters.stage === 'active' && !filter.status) {
    filter.status = { $in: ['APPROVED', 'SCHEDULED', 'COLLECTED', 'AWAITING_PAYMENT', 'PAID'] };
  }
  return filter;
};

const listRequests = async (
  scope: Record<string, unknown>,
  options: PageOptions,
  filters: ListFilters,
  searchCustomer: boolean
) => {
  const filter = { ...buildFilter(options, filters, searchCustomer), ...scope };
  const [items, total] = await Promise.all([
    CollectionRequest.find(filter)
      .select('-timeline')
      .sort(options.sort)
      .skip(options.skip)
      .limit(options.limit)
      .lean(),
    CollectionRequest.countDocuments(filter),
  ]);
  return { items, meta: buildMeta(options.page, options.limit, total) };
};

const getMyRequests = (user: AuthUser, options: PageOptions, filters: ListFilters) =>
  listRequests({ 'customer.id': toObjectId(user.id) }, options, filters, false);

const getAssignedRequests = (user: AuthUser, options: PageOptions, filters: ListFilters) =>
  listRequests({ 'operator.id': toObjectId(user.id) }, options, filters, true);

const getAllRequests = (options: PageOptions, filters: ListFilters) =>
  listRequests({}, options, filters, true);

const getRequest = async (id: string, user: AuthUser) => {
  const request = await CollectionRequest.findById(toObjectId(id, 'request id')).lean();
  if (!request) throw notFound('Collection request not found');
  assertCanView(request, user);
  return request;
};

const cancelRequest = async (id: string, user: AuthUser, reason = '') => {
  const request = await findRequest(id);
  if (user.role === 'CUSTOMER' && String(request.customer.id) !== user.id) {
    throw forbidden('You can only cancel your own requests');
  }
  if (user.role === 'OPERATOR') throw forbidden('Operators cannot cancel requests');
  assertStatus(request.status, BEFORE_COLLECTION, 'cancel');

  request.status = 'CANCELLED';
  request.cancellationReason = reason || (user.role === 'ADMIN' ? 'Cancelled by admin' : 'Cancelled by customer');
  request.timeline.push(timelineEntry('CANCELLED', user.name, request.cancellationReason));
  await request.save();

  const notes = [];
  if (user.role === 'ADMIN') {
    notes.push({
      user: request.customer.id,
      type: 'REQUEST_CANCELLED' as const,
      title: 'Request cancelled',
      message: `Your request ${request.requestNumber} was cancelled by the admin.`,
      link: requestLink('CUSTOMER', request._id),
    });
  }
  if (request.operator) {
    notes.push({
      user: request.operator.id,
      type: 'REQUEST_CANCELLED' as const,
      title: 'Pickup cancelled',
      message: `Request ${request.requestNumber} was cancelled.`,
      link: requestLink('OPERATOR', request._id),
    });
  }
  if (notes.length) await notificationService.notify(notes);
  if (user.role === 'CUSTOMER') {
    await notificationService.notifyAdmins({
      type: 'REQUEST_CANCELLED',
      title: 'Request cancelled by customer',
      message: `${user.name} cancelled ${request.requestNumber}.`,
      link: requestLink('ADMIN', request._id),
    });
  }
  return request;
};

// ---------- admin ----------

const approveRequest = async (id: string, admin: AuthUser, input: ApproveRequestInput) => {
  const request = await findRequest(id);
  assertStatus(request.status, BEFORE_COLLECTION, 'approve or reassign');

  const operator = await User.findOne({
    _id: toObjectId(input.operatorId, 'operator'),
    role: 'OPERATOR',
    status: 'ACTIVE',
  }).lean();
  if (!operator) throw badRequest('Select an active operator');

  const previousOperator = request.operator ? String(request.operator.id) : null;
  const isReassign = request.status !== 'REQUESTED';
  if (isReassign && previousOperator === String(operator._id)) {
    throw badRequest('This operator is already assigned');
  }

  request.operator = {
    id: operator._id,
    name: operator.name,
    email: operator.email,
    phone: operator.phone ?? '',
  };
  // a new operator has to confirm their own schedule
  request.status = 'APPROVED';
  request.schedule = { date: null, timeSlot: '' };
  request.approvedAt ??= new Date();
  request.timeline.push(
    timelineEntry(
      'APPROVED',
      admin.name,
      isReassign ? `Reassigned to ${operator.name}` : `Approved and assigned to ${operator.name}`
    )
  );
  await request.save();

  const notes = [
    {
      user: operator._id,
      type: 'REQUEST_ASSIGNED' as const,
      title: 'New pickup assigned',
      message: `Request ${request.requestNumber} in ${request.pickup?.areaName} was assigned to you.`,
      link: requestLink('OPERATOR', request._id),
    },
    {
      user: request.customer.id,
      type: 'REQUEST_APPROVED' as const,
      title: isReassign ? 'Operator changed' : 'Request approved',
      message: `${request.requestNumber} is approved. ${operator.name} will handle your pickup.`,
      link: requestLink('CUSTOMER', request._id),
    },
  ];
  if (isReassign && previousOperator) {
    notes.push({
      user: toObjectId(previousOperator),
      type: 'REQUEST_ASSIGNED' as const,
      title: 'Pickup reassigned',
      message: `Request ${request.requestNumber} was reassigned to another operator.`,
      link: '/operator/requests',
    });
  }
  await notificationService.notify(notes);
  return request;
};

const rejectRequest = async (id: string, admin: AuthUser, reason: string) => {
  const request = await findRequest(id);
  assertStatus(request.status, BEFORE_COLLECTION, 'reject');

  request.status = 'REJECTED';
  request.rejectionReason = reason;
  request.timeline.push(timelineEntry('REJECTED', admin.name, reason));
  await request.save();

  const notes = [
    {
      user: request.customer.id,
      type: 'REQUEST_REJECTED' as const,
      title: 'Request rejected',
      message: `${request.requestNumber} was rejected: ${reason}`,
      link: requestLink('CUSTOMER', request._id),
    },
  ];
  if (request.operator) {
    notes.push({
      user: request.operator.id,
      type: 'REQUEST_REJECTED' as const,
      title: 'Pickup removed',
      message: `${request.requestNumber} was rejected by the admin.`,
      link: '/operator/requests',
    });
  }
  await notificationService.notify(notes);
  return request;
};

const deleteRequest = async (id: string) => {
  const request = await findRequest(id);
  const hasPayment = await Payment.exists({ request: request._id });
  const hasCollection = Boolean(request.collectionInfo?.collectedAt);
  if (hasPayment || hasCollection || request.paymentStatus !== 'UNPAID') {
    throw badRequest('Requests with collection or payment records cannot be deleted');
  }
  if (!['REQUESTED', 'REJECTED', 'CANCELLED'].includes(request.status)) {
    throw badRequest('Only requested, rejected or cancelled requests can be deleted');
  }
  await request.deleteOne();
};

// ---------- operator ----------

const scheduleRequest = async (id: string, operator: AuthUser, input: ScheduleRequestInput) => {
  const request = await findRequest(id);
  assertAssignedOperator(request, operator);
  assertStatus(request.status, ['APPROVED', 'SCHEDULED'], 'schedule');

  const isReschedule = request.status === 'SCHEDULED';
  request.schedule = { date: toDate(input.date), timeSlot: input.timeSlot };
  request.status = 'SCHEDULED';
  request.timeline.push(
    timelineEntry(
      'SCHEDULED',
      operator.name,
      `${isReschedule ? 'Rescheduled' : 'Pickup scheduled'} for ${input.date}, ${input.timeSlot}`
    )
  );
  await request.save();

  await notificationService.notify({
    user: request.customer.id,
    type: 'PICKUP_SCHEDULED',
    title: isReschedule ? 'Pickup rescheduled' : 'Pickup scheduled',
    message: `${request.requestNumber} will be collected on ${input.date} (${input.timeSlot}).`,
    link: requestLink('CUSTOMER', request._id),
  });
  return request;
};

const collectRequest = async (id: string, operator: AuthUser, input: CollectRequestInput) => {
  const request = await findRequest(id);
  assertAssignedOperator(request, operator);
  assertStatus(request.status, ['SCHEDULED'], 'record collection for');

  const weights = new Map(input.items.map((i) => [i.itemId, i.actualWeight]));
  if (weights.size !== request.items.length || request.items.some((i) => !weights.has(String(i._id)))) {
    throw badRequest('Record the actual weight for every selected category');
  }
  const total = [...weights.values()].reduce((sum, w) => sum + w, 0);
  if (total <= 0) throw badRequest('Total collected weight must be more than 0 kg');

  // final fee = sum(actual weight x saved unit price), always calculated here
  let finalFee = 0;
  for (const item of request.items) {
    const actual = weights.get(String(item._id))!;
    item.actualWeight = actual;
    item.lineTotal = money(actual * item.unitPrice);
    finalFee += item.lineTotal;
    // nothing to recycle for an empty category
    if (actual === 0) {
      item.recyclableWeight = 0;
      item.nonRecyclableWeight = 0;
      item.processingStatus = 'PROCESSED';
      item.processingNotes = 'No waste collected for this category';
      item.processedAt = new Date();
    }
  }

  request.finalFee = money(finalFee);
  request.collectionInfo = {
    collectedAt: new Date(),
    notes: input.notes ?? '',
    proofImage: input.proofImage ?? '',
  };
  request.status = 'COLLECTED';
  request.timeline.push(
    timelineEntry('COLLECTED', operator.name, `Collected ${money(total)} kg of waste`)
  );
  await request.save();

  await notificationService.notify({
    user: request.customer.id,
    type: 'WASTE_COLLECTED',
    title: 'Waste collected',
    message: `${money(total)} kg was collected for ${request.requestNumber}. Your final fee is being confirmed.`,
    link: requestLink('CUSTOMER', request._id),
  });
  return request;
};

const confirmFinalFee = async (id: string, operator: AuthUser) => {
  const request = await findRequest(id);
  assertAssignedOperator(request, operator);
  assertStatus(request.status, ['COLLECTED'], 'confirm the fee for');
  if (!request.finalFee || request.finalFee <= 0) throw badRequest('Final fee is not calculated yet');

  request.status = 'AWAITING_PAYMENT';
  request.timeline.push(
    timelineEntry('AWAITING_PAYMENT', operator.name, `Final fee confirmed: ${request.finalFee} BDT`)
  );
  await request.save();

  await notificationService.notify({
    user: request.customer.id,
    type: 'PAYMENT_DUE',
    title: 'Payment due',
    message: `The final fee for ${request.requestNumber} is ${request.finalFee} BDT. Please pay to finish the request.`,
    link: requestLink('CUSTOMER', request._id),
  });
  return request;
};

const recordRecycling = async (
  id: string,
  itemId: string,
  operator: AuthUser,
  input: RecyclingInput
) => {
  const request = await findRequest(id);
  assertAssignedOperator(request, operator);
  assertStatus(request.status, ['PAID'], 'record recycling for');

  const item = request.items.id(toObjectId(itemId, 'item id'));
  if (!item) throw notFound('Waste item not found in this request');
  const actual = item.actualWeight ?? 0;

  // recyclable + non-recyclable must equal the collected weight (0.01 kg tolerance)
  const sum = money(input.recyclableWeight + input.nonRecyclableWeight);
  if (Math.abs(sum - actual) > 0.01) {
    throw badRequest(
      `Recyclable + non-recyclable weight (${sum} kg) must equal the collected weight (${actual} kg)`,
      { recyclableWeight: 'Weights do not add up to the collected weight' }
    );
  }

  let centerName = '';
  if (input.recyclingCenter) {
    const center = await RecyclingCenter.findOne({
      _id: toObjectId(input.recyclingCenter, 'recycling center'),
      isActive: true,
    }).lean();
    if (!center) throw badRequest('Select an active recycling center');
    centerName = center.name;
    item.recyclingCenter = center._id;
  } else {
    item.recyclingCenter = null;
  }

  item.recyclableWeight = input.recyclableWeight;
  item.nonRecyclableWeight = input.nonRecyclableWeight;
  item.recyclingCenterName = centerName;
  item.processingNotes = input.processingNotes;
  item.processingStatus = 'PROCESSED';
  item.processedAt = new Date();
  await request.save();
  return request;
};

const completeRequest = async (id: string, operator: AuthUser) => {
  const request = await findRequest(id);
  assertAssignedOperator(request, operator);
  assertStatus(request.status, ['PAID'], 'complete');
  if (request.paymentStatus !== 'PAID') throw badRequest('Payment is not verified yet');
  if (request.items.some((item) => item.processingStatus !== 'PROCESSED')) {
    throw badRequest('Process every waste category before completing the request');
  }

  const recycled = money(request.items.reduce((s, i) => s + (i.recyclableWeight ?? 0), 0));
  request.status = 'COMPLETED';
  request.completedAt = new Date();
  request.timeline.push(
    timelineEntry('COMPLETED', operator.name, `Processing finished, ${recycled} kg recycled`)
  );
  await request.save();

  await notificationService.notify({
    user: request.customer.id,
    type: 'RECYCLING_COMPLETED',
    title: 'Recycling completed',
    message: `${request.requestNumber} is complete. ${recycled} kg of your waste was recycled. Thank you!`,
    link: requestLink('CUSTOMER', request._id),
  });
  await notificationService.notifyAdmins({
    type: 'RECYCLING_COMPLETED',
    title: 'Request completed',
    message: `${operator.name} completed ${request.requestNumber}.`,
    link: requestLink('ADMIN', request._id),
  });
  return request;
};

export const requestService = {
  createRequest,
  getMyRequests,
  getAssignedRequests,
  getAllRequests,
  getRequest,
  cancelRequest,
  approveRequest,
  rejectRequest,
  deleteRequest,
  scheduleRequest,
  collectRequest,
  confirmFinalFee,
  recordRecycling,
  completeRequest,
};
