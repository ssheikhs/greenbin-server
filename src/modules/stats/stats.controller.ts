import type { Request, Response } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { sendResponse } from '../../lib/send-response.js';
import { statsService } from './stats.service.js';

const getCustomerStats = async (req: Request, res: Response) => {
  const data = await statsService.getCustomerStats(currentUser(req).id);
  sendResponse(res, { message: 'Customer statistics loaded', data });
};

const getOperatorStats = async (req: Request, res: Response) => {
  const data = await statsService.getOperatorStats(currentUser(req).id);
  sendResponse(res, { message: 'Operator statistics loaded', data });
};

const getAdminStats = async (_req: Request, res: Response) => {
  const data = await statsService.getAdminStats();
  sendResponse(res, { message: 'Admin statistics loaded', data });
};

const getPublicStats = async (_req: Request, res: Response) => {
  const data = await statsService.getPublicStats();
  sendResponse(res, { message: 'Impact statistics loaded', data });
};

export const statsController = { getCustomerStats, getOperatorStats, getAdminStats, getPublicStats };
