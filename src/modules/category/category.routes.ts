import { Router } from 'express';
import { auth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { categoryController } from './category.controller.js';
import { createCategorySchema, updateCategorySchema } from './category.validation.js';

const router = Router();

// public - only active categories
router.get('/', categoryController.getActiveCategories);

// admin
router.get('/admin/all', auth('ADMIN'), categoryController.getAllCategories);
router.get('/admin/:id', auth('ADMIN'), categoryController.getCategory);
router.post('/', auth('ADMIN'), validate(createCategorySchema), categoryController.createCategory);
router.patch('/:id', auth('ADMIN'), validate(updateCategorySchema), categoryController.updateCategory);
router.delete('/:id', auth('ADMIN'), categoryController.deleteCategory);

router.get('/:id', categoryController.getActiveCategory);

export const categoryRoutes = router;
