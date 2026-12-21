import { Router } from 'express';
import { auth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { userController } from './user.controller.js';
import { updateProfileSchema } from './user.validation.js';

const router = Router();

router.get('/me', auth(), userController.getMe);
router.patch('/me', auth(), validate(updateProfileSchema), userController.updateMe);

export const userRoutes = router;
