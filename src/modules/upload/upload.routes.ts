import { Router } from 'express';
import { auth } from '../../middleware/auth.js';
import { imageUpload } from '../../middleware/upload.js';
import { uploadController } from './upload.controller.js';

const router = Router();

// any logged in user can upload (profile, waste and proof images); category images are admin pages
router.post('/image', auth(), imageUpload.single('image'), uploadController.uploadImage);

export const uploadRoutes = router;
