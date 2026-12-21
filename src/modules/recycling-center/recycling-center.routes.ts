import { Router } from 'express';
import { auth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { recyclingCenterController } from './recycling-center.controller.js';
import { createCenterSchema, updateCenterSchema } from './recycling-center.validation.js';

const router = Router();

router.get('/', recyclingCenterController.getActiveCenters);
router.get('/admin/all', auth('ADMIN'), recyclingCenterController.getAllCenters);
router.post('/', auth('ADMIN'), validate(createCenterSchema), recyclingCenterController.createCenter);
router.patch('/:id', auth('ADMIN'), validate(updateCenterSchema), recyclingCenterController.updateCenter);
router.delete('/:id', auth('ADMIN'), recyclingCenterController.deleteCenter);

export const recyclingCenterRoutes = router;
