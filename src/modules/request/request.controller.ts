import type { Request, Response } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { sendResponse } from '../../lib/send-response.js';
import { getPageOptions } from '../../lib/pagination.js';
import { requestService } from './request.service.js';

const SORTABLE = ['createdAt', 'pickup.preferredDate', 'estimatedFee', 'finalFee', 'requestNumber'];

const readFilters = (req: Request) => ({
  status: typeof req.query.status === 'string' ? req.query.status : undefined,
  paymentStatus: typeof req.query.paymentStatus === 'string' ? req.query.paymentStatus : undefined,
  area: typeof req.query.area === 'string' ? req.query.area : undefined,
  operator: typeof req.query.operator === 'string' ? req.query.operator : undefined,
  stage: typeof req.query.stage === 'string' ? req.query.stage : undefined,
});

const createRequest = async (req: Request, res: Response) => {
  const data = await requestService.createRequest(currentUser(req), req.body);
  sendResponse(res, { statusCode: 201, message: 'Collection request submitted', data });
};

const getMyRequests = async (req: Request, res: Response) => {
  const { items, meta } = await requestService.getMyRequests(
    currentUser(req),
    getPageOptions(req, SORTABLE),
    readFilters(req)
  );
  sendResponse(res, { message: 'Requests loaded', data: items, meta });
};

const getAssignedRequests = async (req: Request, res: Response) => {
  const { items, meta } = await requestService.getAssignedRequests(
    currentUser(req),
    getPageOptions(req, SORTABLE),
    readFilters(req)
  );
  sendResponse(res, { message: 'Assigned requests loaded', data: items, meta });
};

const getAllRequests = async (req: Request, res: Response) => {
  const { items, meta } = await requestService.getAllRequests(
    getPageOptions(req, SORTABLE),
    readFilters(req)
  );
  sendResponse(res, { message: 'Requests loaded', data: items, meta });
};

const getRequest = async (req: Request, res: Response) => {
  const data = await requestService.getRequest(String(req.params.id), currentUser(req));
  sendResponse(res, { message: 'Request loaded', data });
};

const cancelRequest = async (req: Request, res: Response) => {
  const data = await requestService.cancelRequest(String(req.params.id), currentUser(req), req.body.reason);
  sendResponse(res, { message: 'Request cancelled', data });
};

const approveRequest = async (req: Request, res: Response) => {
  const data = await requestService.approveRequest(String(req.params.id), currentUser(req), req.body);
  sendResponse(res, { message: 'Request approved and operator assigned', data });
};

const rejectRequest = async (req: Request, res: Response) => {
  const data = await requestService.rejectRequest(String(req.params.id), currentUser(req), req.body.reason);
  sendResponse(res, { message: 'Request rejected', data });
};

const deleteRequest = async (req: Request, res: Response) => {
  await requestService.deleteRequest(String(req.params.id));
  sendResponse(res, { message: 'Request deleted' });
};

const scheduleRequest = async (req: Request, res: Response) => {
  const data = await requestService.scheduleRequest(String(req.params.id), currentUser(req), req.body);
  sendResponse(res, { message: 'Pickup scheduled', data });
};

const collectRequest = async (req: Request, res: Response) => {
  const data = await requestService.collectRequest(String(req.params.id), currentUser(req), req.body);
  sendResponse(res, { message: 'Collection recorded and final fee calculated', data });
};

const confirmFinalFee = async (req: Request, res: Response) => {
  const data = await requestService.confirmFinalFee(String(req.params.id), currentUser(req));
  sendResponse(res, { message: 'Final fee confirmed, waiting for payment', data });
};

const recordRecycling = async (req: Request, res: Response) => {
  const data = await requestService.recordRecycling(
    String(req.params.id),
    String(req.params.itemId),
    currentUser(req),
    req.body
  );
  sendResponse(res, { message: 'Recycling information saved', data });
};

const completeRequest = async (req: Request, res: Response) => {
  const data = await requestService.completeRequest(String(req.params.id), currentUser(req));
  sendResponse(res, { message: 'Request completed', data });
};

export const requestController = {
  createRequest,
  getMyRequests,
  getAssignedRequests,
  getAllRequests,
  getRequest,
  cancelRequest,
  approveRequest,
  rejectRequest,
  deleteRequest,
  scheduleRequest,
  collectRequest,
  confirmFinalFee,
  recordRecycling,
  completeRequest,
};
