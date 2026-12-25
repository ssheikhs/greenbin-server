import { Router } from 'express';
import { auth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { paymentController } from './payment.controller.js';
import { checkoutSchema, sessionSchema } from './payment.validation.js';

const router = Router();

// the webhook route is mounted in app.ts with express.raw()
router.post('/checkout', auth('CUSTOMER'), validate(checkoutSchema), paymentController.createCheckout);
router.post('/verify', auth('CUSTOMER'), validate(sessionSchema), paymentController.verifySession);
router.post('/cancel', auth('CUSTOMER'), validate(sessionSchema), paymentController.cancelSession);
router.get('/my', auth('CUSTOMER'), paymentController.getMyPayments);
router.get('/', auth('ADMIN'), paymentController.getAllPayments);
router.get('/:id', auth('CUSTOMER', 'ADMIN'), paymentController.getPayment);

export const paymentRoutes = router;
export const paymentWebhook = paymentController.webhook;
