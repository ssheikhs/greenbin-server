import type { Request, Response } from 'express';
import { sendResponse } from '../../lib/send-response.js';
import { getPageOptions } from '../../lib/pagination.js';
import { areaService } from './area.service.js';

const getActiveAreas = async (_req: Request, res: Response) => {
  const data = await areaService.getActiveAreas();
  sendResponse(res, { message: 'Service areas loaded', data });
};

const getAllAreas = async (req: Request, res: Response) => {
  const options = getPageOptions(req, ['name', 'city', 'createdAt'], 'createdAt');
  const { items, meta } = await areaService.getAreas(options, String(req.query.status ?? ''));
  sendResponse(res, { message: 'Service areas loaded', data: items, meta });
};

const createArea = async (req: Request, res: Response) => {
  const data = await areaService.createArea(req.body);
  sendResponse(res, { statusCode: 201, message: 'Service area created', data });
};

const updateArea = async (req: Request, res: Response) => {
  const data = await areaService.updateArea(String(req.params.id), req.body);
  sendResponse(res, { message: 'Service area updated', data });
};

const deleteArea = async (req: Request, res: Response) => {
  await areaService.deleteArea(String(req.params.id));
  sendResponse(res, { message: 'Service area deleted' });
};

export const areaController = { getActiveAreas, getAllAreas, createArea, updateArea, deleteArea };
