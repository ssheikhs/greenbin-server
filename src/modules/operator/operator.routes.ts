import { Router } from 'express';
import { auth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { operatorController } from './operator.controller.js';
import { createOperatorSchema, operatorStatusSchema, updateOperatorSchema } from './operator.validation.js';

const router = Router();

// every route here is admin only
router.use(auth('ADMIN'));

router.get('/', operatorController.getOperators);
router.post('/', validate(createOperatorSchema), operatorController.createOperator);
router.get('/:id', operatorController.getOperator);
router.patch('/:id', validate(updateOperatorSchema), operatorController.updateOperator);
router.patch('/:id/status', validate(operatorStatusSchema), operatorController.setOperatorStatus);
router.delete('/:id', operatorController.deleteOperator);

export const operatorRoutes = router;
