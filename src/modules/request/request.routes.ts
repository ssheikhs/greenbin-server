import { Router } from 'express';
import { auth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { requestController } from './request.controller.js';
import {
  approveRequestSchema,
  cancelRequestSchema,
  collectRequestSchema,
  createRequestSchema,
  recyclingSchema,
  rejectRequestSchema,
  scheduleRequestSchema,
} from './request.validation.js';

const router = Router();

// customer
router.post('/', auth('CUSTOMER'), validate(createRequestSchema), requestController.createRequest);
router.get('/my', auth('CUSTOMER'), requestController.getMyRequests);

// operator
router.get('/assigned', auth('OPERATOR'), requestController.getAssignedRequests);
router.patch('/:id/schedule', auth('OPERATOR'), validate(scheduleRequestSchema), requestController.scheduleRequest);
router.patch('/:id/collect', auth('OPERATOR'), validate(collectRequestSchema), requestController.collectRequest);
router.patch('/:id/confirm-fee', auth('OPERATOR'), requestController.confirmFinalFee);
router.patch(
  '/:id/items/:itemId/recycling',
  auth('OPERATOR'),
  validate(recyclingSchema),
  requestController.recordRecycling
);
router.patch('/:id/complete', auth('OPERATOR'), requestController.completeRequest);

// admin
router.get('/', auth('ADMIN'), requestController.getAllRequests);
router.patch('/:id/approve', auth('ADMIN'), validate(approveRequestSchema), requestController.approveRequest);
router.patch('/:id/reject', auth('ADMIN'), validate(rejectRequestSchema), requestController.rejectRequest);
router.delete('/:id', auth('ADMIN'), requestController.deleteRequest);

// shared - access is checked inside the service (owner, assigned operator or admin)
router.get('/:id', auth(), requestController.getRequest);
router.patch('/:id/cancel', auth('CUSTOMER', 'ADMIN'), validate(cancelRequestSchema), requestController.cancelRequest);

export const requestRoutes = router;
