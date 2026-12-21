import { badRequest, notFound } from '../../lib/app-error.js';
import { buildMeta, escapeRegex, type PageOptions } from '../../lib/pagination.js';
import { toObjectId } from '../../lib/object-id.js';
import { CollectionRequest } from '../request/request.model.js';
import { Category } from './category.model.js';
import type { CreateCategoryInput, UpdateCategoryInput } from './category.validation.js';

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const getActiveCategories = () => Category.find({ isActive: true }).sort({ name: 1 }).lean();

const getCategories = async (options: PageOptions, status?: string) => {
  const filter: Record<string, unknown> = {};
  if (options.search) filter.name = { $regex: escapeRegex(options.search), $options: 'i' };
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;

  const [items, total] = await Promise.all([
    Category.find(filter).sort(options.sort).skip(options.skip).limit(options.limit).lean(),
    Category.countDocuments(filter),
  ]);

  // how many requests use each category (used to decide delete vs deactivate)
  const usage = await CollectionRequest.aggregate<{ _id: unknown; count: number }>([
    { $unwind: '$items' },
    { $match: { 'items.category': { $in: items.map((c) => c._id) } } },
    { $group: { _id: '$items.category', count: { $sum: 1 } } },
  ]);
  const usageMap = new Map(usage.map((u) => [String(u._id), u.count]));

  return {
    items: items.map((c) => ({ ...c, usageCount: usageMap.get(String(c._id)) ?? 0 })),
    meta: buildMeta(options.page, options.limit, total),
  };
};

const getCategory = async (id: string, onlyActive = false) => {
  const category = await Category.findOne({
    _id: toObjectId(id, 'category id'),
    ...(onlyActive ? { isActive: true } : {}),
  }).lean();
  if (!category) throw notFound('Category not found');
  return category;
};

const createCategory = (input: CreateCategoryInput) =>
  Category.create({ ...input, slug: slugify(input.name) });

const updateCategory = async (id: string, input: UpdateCategoryInput) => {
  const update: Record<string, unknown> = { ...input };
  if (input.name) update.slug = slugify(input.name);

  // existing requests keep their own copy of name and price, so editing here is safe
  const category = await Category.findByIdAndUpdate(toObjectId(id, 'category id'), update, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!category) throw notFound('Category not found');
  return category;
};

const deleteCategory = async (id: string) => {
  const _id = toObjectId(id, 'category id');
  const used = await CollectionRequest.exists({ 'items.category': _id });
  if (used) {
    throw badRequest('This category is used in collection requests. Deactivate it instead');
  }
  const deleted = await Category.findByIdAndDelete(_id);
  if (!deleted) throw notFound('Category not found');
};

export const categoryService = {
  getActiveCategories,
  getCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
};
