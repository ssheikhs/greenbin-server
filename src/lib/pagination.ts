import type { Request } from 'express';

export type PageOptions = {
  page: number;
  limit: number;
  skip: number;
  sort: Record<string, 1 | -1>;
  search: string;
};

const toNumber = (value: unknown, fallback: number) => {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : fallback;
};

// Reads ?page, ?limit, ?sortBy, ?sortOrder and ?search from the query string.
// Only fields listed in `sortable` can be used for sorting.
export const getPageOptions = (
  req: Request,
  sortable: string[] = ['createdAt'],
  defaultSort = 'createdAt'
): PageOptions => {
  const page = toNumber(req.query.page, 1);
  const limit = Math.min(toNumber(req.query.limit, 10), 50);
  const sortBy = sortable.includes(String(req.query.sortBy)) ? String(req.query.sortBy) : defaultSort;
  const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  return { page, limit, skip: (page - 1) * limit, sort: { [sortBy]: sortOrder }, search };
};

export const buildMeta = (page: number, limit: number, total: number) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

// escape user input before using it inside a RegExp
export const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
