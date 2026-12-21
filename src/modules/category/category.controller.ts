import type { Request, Response } from 'express';
import { sendResponse } from '../../lib/send-response.js';
import { getPageOptions } from '../../lib/pagination.js';
import { categoryService } from './category.service.js';

const getActiveCategories = async (_req: Request, res: Response) => {
  const data = await categoryService.getActiveCategories();
  sendResponse(res, { message: 'Categories loaded', data });
};

const getActiveCategory = async (req: Request, res: Response) => {
  const data = await categoryService.getCategory(String(req.params.id), true);
  sendResponse(res, { message: 'Category loaded', data });
};

const getAllCategories = async (req: Request, res: Response) => {
  const options = getPageOptions(req, ['name', 'pricePerKg', 'createdAt'], 'createdAt');
  const { items, meta } = await categoryService.getCategories(options, String(req.query.status ?? ''));
  sendResponse(res, { message: 'Categories loaded', data: items, meta });
};

const getCategory = async (req: Request, res: Response) => {
  const data = await categoryService.getCategory(String(req.params.id));
  sendResponse(res, { message: 'Category loaded', data });
};

const createCategory = async (req: Request, res: Response) => {
  const data = await categoryService.createCategory(req.body);
  sendResponse(res, { statusCode: 201, message: 'Category created', data });
};

const updateCategory = async (req: Request, res: Response) => {
  const data = await categoryService.updateCategory(String(req.params.id), req.body);
  sendResponse(res, { message: 'Category updated', data });
};

const deleteCategory = async (req: Request, res: Response) => {
  await categoryService.deleteCategory(String(req.params.id));
  sendResponse(res, { message: 'Category deleted' });
};

export const categoryController = {
  getActiveCategories,
  getActiveCategory,
  getAllCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
};
