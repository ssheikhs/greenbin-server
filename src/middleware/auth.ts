import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { env } from '../config/env.js';
import { forbidden, unauthorized } from '../lib/app-error.js';
import { isRole, type Role } from '../lib/roles.js';
import { User } from '../modules/user/user.model.js';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  image?: string;
  role: Role;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Public keys published by Better Auth on the Next.js app (jwt plugin).
const JWKS = createRemoteJWKSet(new URL(`${env.clientUrl}/api/auth/jwks`));

const readBearer = (req: Request) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
};

const loadUser = async (token: string): Promise<AuthUser> => {
  let userId: string | undefined;
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: env.clientUrl,
      audience: env.clientUrl,
    });
    userId = payload.sub;
  } catch {
    throw unauthorized('Your session has expired. Please log in again');
  }
  if (!userId) throw unauthorized();

  // role and status always come from the database, never from the token or the request body
  const user = await User.findById(userId).lean();
  if (!user) throw unauthorized('Account not found');
  if (user.status === 'INACTIVE') throw forbidden('Your account is deactivated. Contact support');
  if (!isRole(user.role)) throw forbidden('Your account has no valid role');

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone,
    image: user.image,
    role: user.role,
  };
};

// Requires a valid Bearer token. Pass roles to also restrict by role.
export const auth =
  (...roles: Role[]) =>
  async (req: Request, _res: Response, next: NextFunction) => {
    const token = readBearer(req);
    if (!token) throw unauthorized();

    req.user = await loadUser(token);
    if (roles.length && !roles.includes(req.user.role)) {
      throw forbidden('You do not have access to this resource');
    }
    next();
  };

// Attaches the user when a valid token is sent, but never blocks the request.
export const optionalAuth = async (req: Request, _res: Response, next: NextFunction) => {
  const token = readBearer(req);
  if (token) {
    try {
      req.user = await loadUser(token);
    } catch {
      req.user = undefined;
    }
  }
  next();
};

// helper for controllers that already passed `auth()`
export const currentUser = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user;
};
