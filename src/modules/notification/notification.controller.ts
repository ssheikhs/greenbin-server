import type { Request, Response } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { sendResponse } from '../../lib/send-response.js';
import { getPageOptions } from '../../lib/pagination.js';
import { notificationService } from './notification.service.js';

const getMyNotifications = async (req: Request, res: Response) => {
  const options = getPageOptions(req);
  const { items, unread, meta } = await notificationService.getMyNotifications(
    currentUser(req).id,
    options,
    req.query.unread === 'true'
  );
  res.json({ success: true, message: 'Notifications loaded', data: items, meta: { ...meta, unread } });
};

const markRead = async (req: Request, res: Response) => {
  const data = await notificationService.markRead(currentUser(req).id, String(req.params.id));
  sendResponse(res, { message: 'Notification marked as read', data });
};

const markAllRead = async (req: Request, res: Response) => {
  await notificationService.markAllRead(currentUser(req).id);
  sendResponse(res, { message: 'All notifications marked as read' });
};

export const notificationController = { getMyNotifications, markRead, markAllRead };
