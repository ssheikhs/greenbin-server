import { badRequest, notFound } from '../../lib/app-error.js';
import { buildMeta, escapeRegex, type PageOptions } from '../../lib/pagination.js';
import { toObjectId } from '../../lib/object-id.js';
import type { UserStatus } from '../../lib/roles.js';
import { notificationService } from '../notification/notification.service.js';
import { CollectionRequest } from '../request/request.model.js';
import { Account, Session, User } from '../user/user.model.js';
import { userService } from '../user/user.service.js';
import type { CreateOperatorInput, UpdateOperatorInput } from './operator.validation.js';

const operatorFields = { name: 1, email: 1, phone: 1, image: 1, status: 1, createdAt: 1 };

// per-operator workload, joined from the requests collection
const statsLookup = {
  $lookup: {
    from: 'collectionrequests',
    localField: '_id',
    foreignField: 'operator.id',
    as: 'requests',
    pipeline: [{ $project: { status: 1, items: { actualWeight: 1 } } }],
  },
};

const statsFields = {
  totalAssigned: { $size: '$requests' },
  activeRequests: {
    $size: {
      $filter: {
        input: '$requests',
        cond: { $in: ['$$this.status', ['APPROVED', 'SCHEDULED', 'COLLECTED', 'AWAITING_PAYMENT', 'PAID']] },
      },
    },
  },
  completedRequests: {
    $size: { $filter: { input: '$requests', cond: { $eq: ['$$this.status', 'COMPLETED'] } } },
  },
};

const getOperators = async (options: PageOptions, status?: string) => {
  const match: Record<string, unknown> = { role: 'OPERATOR' };
  if (status === 'ACTIVE' || status === 'INACTIVE') match.status = status;
  if (options.search) {
    const regex = { $regex: escapeRegex(options.search), $options: 'i' };
    match.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const [items, total] = await Promise.all([
    User.aggregate([
      { $match: match },
      { $sort: options.sort },
      { $skip: options.skip },
      { $limit: options.limit },
      statsLookup,
      { $project: { ...operatorFields, ...statsFields } },
    ]),
    User.countDocuments(match),
  ]);
  return { items, meta: buildMeta(options.page, options.limit, total) };
};

const getOperator = async (id: string) => {
  const _id = toObjectId(id, 'operator id');
  const [operator] = await User.aggregate([
    { $match: { _id, role: 'OPERATOR' } },
    statsLookup,
    {
      $project: {
        ...operatorFields,
        ...statsFields,
        totalCollectedKg: {
          $sum: {
            $map: { input: '$requests', as: 'r', in: { $sum: '$$r.items.actualWeight' } },
          },
        },
      },
    },
  ]);
  if (!operator) throw notFound('Operator not found');

  const recentRequests = await CollectionRequest.find({ 'operator.id': _id })
    .select('requestNumber customer.name pickup.areaName status paymentStatus finalFee estimatedFee createdAt')
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  return { ...operator, recentRequests };
};

const createOperator = async (input: CreateOperatorInput) => {
  const user = await userService.createCredentialUser({ ...input, role: 'OPERATOR' });
  await notificationService.notify({
    user: user._id,
    type: 'ACCOUNT',
    title: 'Welcome to GreenBin',
    message: 'Your operator account is ready. Please update your profile and change your temporary password.',
    link: '/operator/profile',
  });
  return User.findById(user._id).select(operatorFields).lean();
};

const updateOperator = async (id: string, input: UpdateOperatorInput) => {
  const operator = await User.findOneAndUpdate(
    { _id: toObjectId(id, 'operator id'), role: 'OPERATOR' },
    { $set: input },
    { returnDocument: 'after', runValidators: true }
  )
    .select(operatorFields)
    .lean();
  if (!operator) throw notFound('Operator not found');
  return operator;
};

const setOperatorStatus = async (id: string, status: UserStatus) => {
  const _id = toObjectId(id, 'operator id');
  const operator = await User.findOneAndUpdate({ _id, role: 'OPERATOR' }, { status }, { returnDocument: 'after' })
    .select(operatorFields)
    .lean();
  if (!operator) throw notFound('Operator not found');

  // sign a deactivated operator out everywhere
  if (status === 'INACTIVE') await Session.deleteMany({ userId: _id });
  return operator;
};

const deleteOperator = async (id: string) => {
  const _id = toObjectId(id, 'operator id');
  const operator = await User.findOne({ _id, role: 'OPERATOR' });
  if (!operator) throw notFound('Operator not found');

  if (await CollectionRequest.exists({ 'operator.id': _id })) {
    throw badRequest('This operator has collection records. Deactivate the account instead');
  }
  await Promise.all([
    Account.deleteMany({ userId: _id }),
    Session.deleteMany({ userId: _id }),
    operator.deleteOne(),
  ]);
};

export const operatorService = {
  getOperators,
  getOperator,
  createOperator,
  updateOperator,
  setOperatorStatus,
  deleteOperator,
};
