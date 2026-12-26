import type { RequestHandler } from 'express';
import { CompanyModel } from '../models/Company.js';
import { UserModel } from '../models/User.js';
import type { AuthRequest } from './authenticate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export interface ProductRequest extends AuthRequest {
  productCanManage?: boolean;
  productUserName?: string;
}

export const loadProductAccess: RequestHandler = asyncHandler(async (req: ProductRequest, res, next) => {
  const user = await UserModel.findById(req.auth?.userId).select('name role companyId');
  if (!user) {
    res.status(401).json({ message: 'Your account could not be found. Please sign in again.' });
    return;
  }
  if (String(user.companyId) !== req.auth?.companyId) {
    res.status(403).json({ message: 'Your account does not have access to this workspace.' });
    return;
  }
  const company = await CompanyModel.findById(user.companyId).select('ownerId');
  if (!company) {
    res.status(403).json({ message: 'Your workspace could not be found.' });
    return;
  }
  req.productCanManage = true;
  req.productUserName = user.name;
  next();
});

export const requireProductManager: RequestHandler = (req: ProductRequest, res, next) => {
  if (!req.productCanManage) {
    res.status(403).json({ message: 'Only workspace owners and admins can manage products and prices.' });
    return;
  }
  next();
};
