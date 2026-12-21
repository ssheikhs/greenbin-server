import { badRequest, notFound } from '../../lib/app-error.js';
import { buildMeta, escapeRegex, type PageOptions } from '../../lib/pagination.js';
import { toObjectId } from '../../lib/object-id.js';
import { CollectionRequest } from '../request/request.model.js';
import { RecyclingCenter } from './recycling-center.model.js';
import type { CreateCenterInput, UpdateCenterInput } from './recycling-center.validation.js';

const getActiveCenters = () =>
  RecyclingCenter.find({ isActive: true })
    .populate('acceptedCategories', 'name')
    .sort({ name: 1 })
    .lean();

const getCenters = async (options: PageOptions, status?: string) => {
  const filter: Record<string, unknown> = {};
  if (options.search) {
    const regex = { $regex: escapeRegex(options.search), $options: 'i' };
    filter.$or = [{ name: regex }, { city: regex }];
  }
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;

  const [items, total] = await Promise.all([
    RecyclingCenter.find(filter)
      .populate('acceptedCategories', 'name')
      .sort(options.sort)
      .skip(options.skip)
      .limit(options.limit)
      .lean(),
    RecyclingCenter.countDocuments(filter),
  ]);
  return { items, meta: buildMeta(options.page, options.limit, total) };
};

const createCenter = (input: CreateCenterInput) => RecyclingCenter.create(input);

const updateCenter = async (id: string, input: UpdateCenterInput) => {
  const center = await RecyclingCenter.findByIdAndUpdate(toObjectId(id, 'center id'), input, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!center) throw notFound('Recycling center not found');
  return center;
};

const deleteCenter = async (id: string) => {
  const _id = toObjectId(id, 'center id');
  if (await CollectionRequest.exists({ 'items.recyclingCenter': _id })) {
    throw badRequest('This center has recycling records. Deactivate it instead');
  }
  const deleted = await RecyclingCenter.findByIdAndDelete(_id);
  if (!deleted) throw notFound('Recycling center not found');
};

export const recyclingCenterService = {
  getActiveCenters,
  getCenters,
  createCenter,
  updateCenter,
  deleteCenter,
};
