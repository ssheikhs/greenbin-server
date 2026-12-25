import { Router } from 'express';
import { auth } from '../../middleware/auth.js';
import { statsController } from './stats.controller.js';

const router = Router();

router.get('/public', statsController.getPublicStats);
router.get('/customer', auth('CUSTOMER'), statsController.getCustomerStats);
router.get('/operator', auth('OPERATOR'), statsController.getOperatorStats);
router.get('/admin', auth('ADMIN'), statsController.getAdminStats);

export const statsRoutes = router;
