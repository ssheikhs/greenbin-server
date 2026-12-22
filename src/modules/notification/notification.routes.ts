import { Router } from 'express';
import { auth } from '../../middleware/auth.js';
import { notificationController } from './notification.controller.js';

const router = Router();

router.get('/', auth(), notificationController.getMyNotifications);
router.patch('/read-all', auth(), notificationController.markAllRead);
router.patch('/:id/read', auth(), notificationController.markRead);

export const notificationRoutes = router;
