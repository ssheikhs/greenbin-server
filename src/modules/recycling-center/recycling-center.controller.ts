import type { Request, Response } from 'express';
import { sendResponse } from '../../lib/send-response.js';
import { getPageOptions } from '../../lib/pagination.js';
import { recyclingCenterService } from './recycling-center.service.js';

const getActiveCenters = async (_req: Request, res: Response) => {
  const data = await recyclingCenterService.getActiveCenters();
  sendResponse(res, { message: 'Recycling centers loaded', data });
};

const getAllCenters = async (req: Request, res: Response) => {
  const options = getPageOptions(req, ['name', 'city', 'createdAt'], 'createdAt');
  const { items, meta } = await recyclingCenterService.getCenters(options, String(req.query.status ?? ''));
  sendResponse(res, { message: 'Recycling centers loaded', data: items, meta });
};

const createCenter = async (req: Request, res: Response) => {
  const data = await recyclingCenterService.createCenter(req.body);
  sendResponse(res, { statusCode: 201, message: 'Recycling center created', data });
};

const updateCenter = async (req: Request, res: Response) => {
  const data = await recyclingCenterService.updateCenter(String(req.params.id), req.body);
  sendResponse(res, { message: 'Recycling center updated', data });
};

const deleteCenter = async (req: Request, res: Response) => {
  await recyclingCenterService.deleteCenter(String(req.params.id));
  sendResponse(res, { message: 'Recycling center deleted' });
};

export const recyclingCenterController = {
  getActiveCenters,
  getAllCenters,
  createCenter,
  updateCenter,
  deleteCenter,
};
