import type { Request, Response } from 'express';
import { badRequest } from '../../lib/app-error.js';
import { uploadImageBuffer } from '../../lib/cloudinary.js';
import { sendResponse } from '../../lib/send-response.js';

const FOLDERS = ['categories', 'profiles', 'waste', 'proofs'];

const uploadImage = async (req: Request, res: Response) => {
  if (!req.file) throw badRequest('Choose an image to upload');
  const folder = FOLDERS.includes(String(req.query.folder)) ? String(req.query.folder) : 'misc';

  const result = await uploadImageBuffer(req.file.buffer, folder);
  sendResponse(res, {
    statusCode: 201,
    message: 'Image uploaded',
    data: { url: result.secure_url, width: result.width, height: result.height },
  });
};

export const uploadController = { uploadImage };
