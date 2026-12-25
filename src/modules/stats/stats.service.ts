import type { PipelineStage } from 'mongoose';
import { toObjectId } from '../../lib/object-id.js';
import { Area } from '../area/area.model.js';
import { Category } from '../category/category.model.js';
import { Payment } from '../payment/payment.model.js';
import { CollectionRequest } from '../request/request.model.js';
import { REQUEST_STATUS } from '../request/request.constants.js';
import { User } from '../user/user.model.js';

const round = (value: number) => Math.round((value ?? 0) * 100) / 100;

// last `count` months as { key: '2026-07', label: 'Jul 26' }, oldest first
const lastMonths = (count: number) => {
  const months: { key: string; label: string }[] = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push({
      key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
      label: d.toLocaleString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
    });
  }
  return months;
};

const monthStart = (monthsBack: number) => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsBack + 1, 1));
};

const fillMonths = <T extends Record<string, number>>(
  rows: ({ _id: string } & Partial<T>)[],
  count: number,
  empty: T
) => {
  const map = new Map(rows.map((row) => [row._id, row]));
  return lastMonths(count).map(({ key, label }) => {
    const { _id, ...values } = map.get(key) ?? { _id: key };
    return { month: label, ...empty, ...values };
  });
};

const statusDistribution = (rows: { _id: string; count: number }[]) => {
  const map = new Map(rows.map((r) => [r._id, r.count]));
  return REQUEST_STATUS.map((status) => ({ status, count: map.get(status) ?? 0 })).filter(
    (row) => row.count > 0
  );
};

// waste collected per category (only requests where waste was actually collected)
const categoryPipeline = (match: Record<string, unknown>): PipelineStage[] => [
  { $match: { ...match, 'collectionInfo.collectedAt': { $ne: null } } },
  { $unwind: '$items' },
  {
    $group: {
      _id: '$items.category',
      name: { $first: '$items.categoryName' },
      weight: { $sum: { $ifNull: ['$items.actualWeight', 0] } },
      recyclable: { $sum: { $ifNull: ['$items.recyclableWeight', 0] } },
      nonRecyclable: { $sum: { $ifNull: ['$items.nonRecyclableWeight', 0] } },
      requests: { $sum: 1 },
    },
  },
  { $sort: { weight: -1 } },
  { $project: { _id: 0, categoryId: '$_id', name: 1, weight: { $round: ['$weight', 2] }, recyclable: { $round: ['$recyclable', 2] }, nonRecyclable: { $round: ['$nonRecyclable', 2] }, requests: 1 } },
];

const weightTotals = (match: Record<string, unknown>): PipelineStage[] => [
  { $match: match },
  { $unwind: '$items' },
  {
    $group: {
      _id: null,
      collected: { $sum: { $ifNull: ['$items.actualWeight', 0] } },
      recyclable: { $sum: { $ifNull: ['$items.recyclableWeight', 0] } },
      nonRecyclable: { $sum: { $ifNull: ['$items.nonRecyclableWeight', 0] } },
    },
  },
];

// ---------- customer ----------

const getCustomerStats = async (userId: string) => {
  const customerId = toObjectId(userId);
  const match = { 'customer.id': customerId };

  const [facet] = await CollectionRequest.aggregate([
    { $match: match },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        weight: [{ $unwind: '$items' }, { $group: { _id: null, collected: { $sum: { $ifNull: ['$items.actualWeight', 0] } }, recycled: { $sum: { $ifNull: ['$items.recyclableWeight', 0] } } } }],
        recent: [
          { $sort: { createdAt: -1 } },
          { $limit: 5 },
          { $project: { requestNumber: 1, status: 1, paymentStatus: 1, estimatedFee: 1, finalFee: 1, createdAt: 1, 'pickup.preferredDate': 1, 'pickup.areaName': 1, categories: '$items.categoryName' } },
        ],
      },
    },
  ]);

  const [paid] = await Payment.aggregate([
    { $match: { customer: customerId, status: 'PAID' } },
    { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);

  const counts = new Map<string, number>(facet.byStatus.map((s: { _id: string; count: number }) => [s._id, s.count]));
  const total = [...counts.values()].reduce((a, b) => a + b, 0);

  return {
    summary: {
      totalRequests: total,
      pendingRequests: counts.get('REQUESTED') ?? 0,
      scheduledPickups: (counts.get('APPROVED') ?? 0) + (counts.get('SCHEDULED') ?? 0),
      completedCollections: counts.get('COMPLETED') ?? 0,
      awaitingPayment: counts.get('AWAITING_PAYMENT') ?? 0,
      totalWasteCollected: round(facet.weight[0]?.collected ?? 0),
      totalRecycled: round(facet.weight[0]?.recycled ?? 0),
      totalAmountPaid: round(paid?.total ?? 0),
    },
    statusDistribution: statusDistribution(facet.byStatus),
    recentRequests: facet.recent,
  };
};

// ---------- operator ----------

const getOperatorStats = async (userId: string) => {
  const operatorId = toObjectId(userId);
  const match = { 'operator.id': operatorId };

  const [facet] = await CollectionRequest.aggregate([
    { $match: match },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        monthly: [
          { $match: { 'collectionInfo.collectedAt': { $gte: monthStart(6) } } },
          { $unwind: '$items' },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m', date: '$collectionInfo.collectedAt' } },
              requests: { $addToSet: '$_id' },
              weight: { $sum: { $ifNull: ['$items.actualWeight', 0] } },
            },
          },
          { $project: { collections: { $size: '$requests' }, weight: { $round: ['$weight', 2] } } },
        ],
        upcoming: [
          { $match: { status: { $in: ['APPROVED', 'SCHEDULED'] } } },
          { $sort: { 'schedule.date': 1, 'pickup.preferredDate': 1 } },
          { $limit: 5 },
          { $project: { requestNumber: 1, status: 1, 'customer.name': 1, 'pickup.areaName': 1, 'pickup.address': 1, 'pickup.preferredDate': 1, schedule: 1 } },
        ],
      },
    },
  ]);

  const [categories, [weights]] = await Promise.all([
    CollectionRequest.aggregate(categoryPipeline(match)),
    CollectionRequest.aggregate(weightTotals(match)),
  ]);

  const counts = new Map<string, number>(facet.byStatus.map((s: { _id: string; count: number }) => [s._id, s.count]));
  const total = [...counts.values()].reduce((a, b) => a + b, 0);

  return {
    summary: {
      totalAssigned: total,
      newAssigned: counts.get('APPROVED') ?? 0,
      scheduledPickups: counts.get('SCHEDULED') ?? 0,
      collectedRequests:
        (counts.get('COLLECTED') ?? 0) + (counts.get('AWAITING_PAYMENT') ?? 0) + (counts.get('PAID') ?? 0),
      completedRequests: counts.get('COMPLETED') ?? 0,
      totalCollectedWeight: round(weights?.collected ?? 0),
      totalRecycledWeight: round(weights?.recyclable ?? 0),
    },
    monthlyCollections: fillMonths(facet.monthly, 6, { collections: 0, weight: 0 }),
    categoryDistribution: categories,
    statusDistribution: statusDistribution(facet.byStatus),
    upcomingPickups: facet.upcoming,
  };
};

// ---------- admin ----------

const getAdminStats = async () => {
  const [
    customers,
    operators,
    requestFacet,
    revenue,
    monthlyRevenue,
    categories,
    weightRows,
    areaStats,
    centerStats,
  ] = await Promise.all([
    User.countDocuments({ role: 'CUSTOMER' }),
    User.countDocuments({ role: 'OPERATOR' }),
    CollectionRequest.aggregate([
      {
        $facet: {
          byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          monthly: [
            { $match: { createdAt: { $gte: monthStart(12) } } },
            { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, requests: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } } } },
          ],
          monthlyWaste: [
            { $match: { 'collectionInfo.collectedAt': { $gte: monthStart(12) } } },
            { $unwind: '$items' },
            { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$collectionInfo.collectedAt' } }, collected: { $sum: { $ifNull: ['$items.actualWeight', 0] } }, recycled: { $sum: { $ifNull: ['$items.recyclableWeight', 0] } } } },
            { $project: { collected: { $round: ['$collected', 2] }, recycled: { $round: ['$recycled', 2] } } },
          ],
        },
      },
    ]),
    Payment.aggregate([{ $match: { status: 'PAID' } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]),
    Payment.aggregate([
      { $match: { status: 'PAID', paidAt: { $gte: monthStart(12) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$paidAt' } }, revenue: { $sum: '$amount' }, payments: { $sum: 1 } } },
      { $project: { revenue: { $round: ['$revenue', 2] }, payments: 1 } },
    ]),
    CollectionRequest.aggregate(categoryPipeline({})),
    CollectionRequest.aggregate(weightTotals({ 'collectionInfo.collectedAt': { $ne: null } })),
    // area-wise: joins the areas collection so inactive/renamed areas still show their current name
    CollectionRequest.aggregate([
      {
        $group: {
          _id: '$pickup.area',
          requests: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
          weight: { $sum: { $sum: { $map: { input: '$items', as: 'i', in: { $ifNull: ['$$i.actualWeight', 0] } } } } },
          revenue: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'PAID'] }, { $ifNull: ['$finalFee', 0] }, 0] } },
        },
      },
      { $lookup: { from: 'areas', localField: '_id', foreignField: '_id', as: 'area' } },
      { $unwind: { path: '$area', preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, areaId: '$_id', name: { $ifNull: ['$area.name', 'Unknown'] }, city: '$area.city', requests: 1, completed: 1, weight: { $round: ['$weight', 2] }, revenue: { $round: ['$revenue', 2] } } },
      { $sort: { requests: -1 } },
      { $limit: 10 },
    ]),
    // recycling center performance
    CollectionRequest.aggregate([
      { $unwind: '$items' },
      { $match: { 'items.processingStatus': 'PROCESSED', 'items.recyclingCenter': { $ne: null } } },
      {
        $group: {
          _id: '$items.recyclingCenter',
          recycled: { $sum: '$items.recyclableWeight' },
          nonRecycled: { $sum: '$items.nonRecyclableWeight' },
          batches: { $sum: 1 },
        },
      },
      { $lookup: { from: 'recyclingcenters', localField: '_id', foreignField: '_id', as: 'center' } },
      { $unwind: '$center' },
      {
        $project: {
          _id: 0,
          centerId: '$_id',
          name: '$center.name',
          city: '$center.city',
          batches: 1,
          recycled: { $round: ['$recycled', 2] },
          nonRecycled: { $round: ['$nonRecycled', 2] },
          recyclingRate: {
            $cond: [
              { $gt: [{ $add: ['$recycled', '$nonRecycled'] }, 0] },
              { $round: [{ $multiply: [{ $divide: ['$recycled', { $add: ['$recycled', '$nonRecycled'] }] }, 100] }, 1] },
              0,
            ],
          },
        },
      },
      { $sort: { recycled: -1 } },
    ]),
  ]);

  const facet = requestFacet[0];
  const counts = new Map<string, number>(facet.byStatus.map((s: { _id: string; count: number }) => [s._id, s.count]));
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const weights = weightRows[0] ?? { collected: 0, recyclable: 0, nonRecyclable: 0 };

  const monthlyRequests = fillMonths(facet.monthly, 12, { requests: 0, completed: 0 });
  const revenueByMonth = fillMonths(monthlyRevenue, 12, { revenue: 0, payments: 0 });
  const wasteByMonth = fillMonths(facet.monthlyWaste, 12, { collected: 0, recycled: 0 });

  return {
    summary: {
      totalCustomers: customers,
      totalOperators: operators,
      totalRequests: total,
      pendingRequests: counts.get('REQUESTED') ?? 0,
      scheduledPickups: counts.get('SCHEDULED') ?? 0,
      completedRequests: counts.get('COMPLETED') ?? 0,
      totalWasteCollected: round(weights.collected),
      totalRecycledWaste: round(weights.recyclable),
      totalNonRecycledWaste: round(weights.nonRecyclable),
      totalRevenue: round(revenue[0]?.total ?? 0),
      paidTransactions: revenue[0]?.count ?? 0,
    },
    monthlyRequests,
    monthlyRevenue: revenueByMonth,
    monthlyWaste: wasteByMonth,
    categoryDistribution: categories,
    recycledVsNonRecycled: [
      { name: 'Recycled', value: round(weights.recyclable) },
      { name: 'Non-recycled', value: round(weights.nonRecyclable) },
    ],
    statusDistribution: statusDistribution(facet.byStatus),
    areaStats,
    recyclingCenterStats: centerStats,
  };
};

// ---------- public (home page impact numbers) ----------

const getPublicStats = async () => {
  const [weights, customers, areas, categories, completed] = await Promise.all([
    CollectionRequest.aggregate(weightTotals({ 'collectionInfo.collectedAt': { $ne: null } })),
    User.countDocuments({ role: 'CUSTOMER' }),
    Area.countDocuments({ isActive: true }),
    Category.countDocuments({ isActive: true }),
    CollectionRequest.countDocuments({ status: 'COMPLETED' }),
  ]);
  return {
    wasteCollected: round(weights[0]?.collected ?? 0),
    wasteRecycled: round(weights[0]?.recyclable ?? 0),
    customers,
    serviceAreas: areas,
    categories,
    completedPickups: completed,
  };
};

export const statsService = { getCustomerStats, getOperatorStats, getAdminStats, getPublicStats };
