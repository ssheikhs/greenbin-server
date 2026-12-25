import type { Request, Response } from 'express';
import { sendResponse } from '../../lib/send-response.js';
import { getPageOptions } from '../../lib/pagination.js';
import { operatorService } from './operator.service.js';

const getOperators = async (req: Request, res: Response) => {
  const options = getPageOptions(req, ['name', 'email', 'createdAt'], 'createdAt');
  const { items, meta } = await operatorService.getOperators(
    options,
    typeof req.query.status === 'string' ? req.query.status : undefined
  );
  sendResponse(res, { message: 'Operators loaded', data: items, meta });
};

const getOperator = async (req: Request, res: Response) => {
  const data = await operatorService.getOperator(String(req.params.id));
  sendResponse(res, { message: 'Operator loaded', data });
};

const createOperator = async (req: Request, res: Response) => {
  const data = await operatorService.createOperator(req.body);
  sendResponse(res, { statusCode: 201, message: 'Operator account created', data });
};

const updateOperator = async (req: Request, res: Response) => {
  const data = await operatorService.updateOperator(String(req.params.id), req.body);
  sendResponse(res, { message: 'Operator updated', data });
};

const setOperatorStatus = async (req: Request, res: Response) => {
  const data = await operatorService.setOperatorStatus(String(req.params.id), req.body.status);
  sendResponse(res, {
    message: req.body.status === 'ACTIVE' ? 'Operator activated' : 'Operator deactivated',
    data,
  });
};

const deleteOperator = async (req: Request, res: Response) => {
  await operatorService.deleteOperator(String(req.params.id));
  sendResponse(res, { message: 'Operator deleted' });
};

export const operatorController = {
  getOperators,
  getOperator,
  createOperator,
  updateOperator,
  setOperatorStatus,
  deleteOperator,
};
