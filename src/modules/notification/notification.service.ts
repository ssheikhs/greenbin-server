import type { Types } from 'mongoose';
import { notFound } from '../../lib/app-error.js';
import { buildMeta, type PageOptions } from '../../lib/pagination.js';
import { toObjectId } from '../../lib/object-id.js';
import { User } from '../user/user.model.js';
import { Notification, type NotificationType } from './notification.model.js';

type NewNotification = {
  user: string | Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
};

// Notifications are a side effect, so a failure here should never break the main action.
const notify = async (items: NewNotification | NewNotification[]) => {
  try {
    await Notification.insertMany(Array.isArray(items) ? items : [items]);
  } catch (error) {
    console.error('Failed to save notification', error);
  }
};

const notifyAdmins = async (item: Omit<NewNotification, 'user'>) => {
  const admins = await User.find({ role: 'ADMIN', status: 'ACTIVE' }).select('_id').lean();
  await notify(admins.map((admin) => ({ ...item, user: admin._id })));
};

const getMyNotifications = async (userId: string, options: PageOptions, unreadOnly: boolean) => {
  const filter = { user: toObjectId(userId), ...(unreadOnly ? { isRead: false } : {}) };
  const [items, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(options.skip).limit(options.limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: filter.user, isRead: false }),
  ]);
  return { items, unread, meta: buildMeta(options.page, options.limit, total) };
};

const markRead = async (userId: string, id: string) => {
  const updated = await Notification.findOneAndUpdate(
    { _id: toObjectId(id, 'notification id'), user: toObjectId(userId) },
    { isRead: true },
    { returnDocument: 'after' }
  );
  if (!updated) throw notFound('Notification not found');
  return updated;
};

const markAllRead = (userId: string) =>
  Notification.updateMany({ user: toObjectId(userId), isRead: false }, { isRead: true });

export const notificationService = { notify, notifyAdmins, getMyNotifications, markRead, markAllRead };
