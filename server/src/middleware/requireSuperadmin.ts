import type { Response, NextFunction } from 'express';
import { UserModel } from '../models/User.js';
import type { AuthRequest } from './authenticate.js';

export async function requireSuperadmin(req: AuthRequest, res: Response, next: NextFunction) {
  const user = await UserModel.findById(req.auth?.userId).select('role');
  if (!user || user.role !== 'superadmin') {
    res.status(403).json({ message: 'Superadmin access required.' });
    return;
  }
  next();
}
