import { badRequest, notFound } from '../../lib/app-error.js';
import { buildMeta, escapeRegex, type PageOptions } from '../../lib/pagination.js';
import { toObjectId } from '../../lib/object-id.js';
import { CollectionRequest } from '../request/request.model.js';
import { Area } from './area.model.js';
import type { CreateAreaInput, UpdateAreaInput } from './area.validation.js';

const getActiveAreas = () => Area.find({ isActive: true }).sort({ city: 1, name: 1 }).lean();

const getAreas = async (options: PageOptions, status?: string) => {
  const filter: Record<string, unknown> = {};
  if (options.search) {
    const regex = { $regex: escapeRegex(options.search), $options: 'i' };
    filter.$or = [{ name: regex }, { city: regex }];
  }
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;

  const [items, total] = await Promise.all([
    Area.find(filter).sort(options.sort).skip(options.skip).limit(options.limit).lean(),
    Area.countDocuments(filter),
  ]);
  return { items, meta: buildMeta(options.page, options.limit, total) };
};

const createArea = (input: CreateAreaInput) => Area.create(input);

const updateArea = async (id: string, input: UpdateAreaInput) => {
  const area = await Area.findByIdAndUpdate(toObjectId(id, 'area id'), input, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!area) throw notFound('Area not found');
  return area;
};

const deleteArea = async (id: string) => {
  const _id = toObjectId(id, 'area id');
  if (await CollectionRequest.exists({ 'pickup.area': _id })) {
    throw badRequest('This area has collection requests. Deactivate it instead');
  }
  const deleted = await Area.findByIdAndDelete(_id);
  if (!deleted) throw notFound('Area not found');
};

export const areaService = { getActiveAreas, getAreas, createArea, updateArea, deleteArea };
