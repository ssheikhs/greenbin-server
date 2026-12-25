import { Router } from 'express';
import { aiRoutes } from '../modules/ai/ai.routes.js';
import { areaRoutes } from '../modules/area/area.routes.js';
import { categoryRoutes } from '../modules/category/category.routes.js';
import { notificationRoutes } from '../modules/notification/notification.routes.js';
import { operatorRoutes } from '../modules/operator/operator.routes.js';
import { paymentRoutes } from '../modules/payment/payment.routes.js';
import { recyclingCenterRoutes } from '../modules/recycling-center/recycling-center.routes.js';
import { requestRoutes } from '../modules/request/request.routes.js';
import { statsRoutes } from '../modules/stats/stats.routes.js';
import { uploadRoutes } from '../modules/upload/upload.routes.js';
import { userRoutes } from '../modules/user/user.routes.js';

const router = Router();

const moduleRoutes = [
  { path: '/users', route: userRoutes },
  { path: '/categories', route: categoryRoutes },
  { path: '/areas', route: areaRoutes },
  { path: '/recycling-centers', route: recyclingCenterRoutes },
  { path: '/requests', route: requestRoutes },
  { path: '/payments', route: paymentRoutes },
  { path: '/notifications', route: notificationRoutes },
  { path: '/admin/operators', route: operatorRoutes },
  { path: '/stats', route: statsRoutes },
  { path: '/ai', route: aiRoutes },
  { path: '/uploads', route: uploadRoutes },
];

moduleRoutes.forEach(({ path, route }) => router.use(path, route));

export default router;
