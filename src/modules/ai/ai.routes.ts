import { Router } from 'express';
import { optionalAuth } from '../../middleware/auth.js';
import { rateLimit } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { aiController } from './ai.controller.js';
import { chatSchema, suggestSchema } from './ai.validation.js';

const router = Router();

// the assistant is public (visitors can ask questions too), but rate limited
router.post('/chat', optionalAuth, rateLimit(20, 60_000), validate(chatSchema), aiController.chat);
router.post('/suggest-category', optionalAuth, rateLimit(10, 60_000), validate(suggestSchema), aiController.suggestCategories);

export const aiRoutes = router;
