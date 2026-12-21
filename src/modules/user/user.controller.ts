import type { Request, Response } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { sendResponse } from '../../lib/send-response.js';
import { userService } from './user.service.js';

const getMe = async (req: Request, res: Response) => {
  const data = await userService.getProfile(currentUser(req).id);
  sendResponse(res, { message: 'Profile loaded', data });
};

const updateMe = async (req: Request, res: Response) => {
  const data = await userService.updateProfile(currentUser(req).id, req.body);
  sendResponse(res, { message: 'Profile updated', data });
};

export const userController = { getMe, updateMe };
