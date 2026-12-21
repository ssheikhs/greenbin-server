import { Router } from 'express';
import { auth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { areaController } from './area.controller.js';
import { createAreaSchema, updateAreaSchema } from './area.validation.js';

const router = Router();

router.get('/', areaController.getActiveAreas);
router.get('/admin/all', auth('ADMIN'), areaController.getAllAreas);
router.post('/', auth('ADMIN'), validate(createAreaSchema), areaController.createArea);
router.patch('/:id', auth('ADMIN'), validate(updateAreaSchema), areaController.updateArea);
router.delete('/:id', auth('ADMIN'), areaController.deleteArea);

export const areaRoutes = router;
