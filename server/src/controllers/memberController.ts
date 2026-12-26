import type { Response } from 'express';
import { z } from 'zod';
import { CompanyModel } from '../models/Company.js';
import { UserModel, hashPassword } from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { subscriptionPackages } from '../config/subscription.js';
import type { AuthRequest } from '../middleware/authenticate.js';

const subscriptionSchema = z.object({
  package: z.enum(subscriptionPackages),
  startDate: z.string().nullable(),
  endDate: z.string().nullable()
}).refine(({ startDate, endDate }) => (startDate === null) === (endDate === null), {
  message: 'Provide both subscription dates or leave both empty.'
}).refine(({ startDate, endDate }) => !startDate || !endDate || endDate >= startDate, {
  message: 'The end date must be on or after the start date.'
});

const inviteSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email().max(254),
  phone: z.string().trim().min(8).max(24),
  password: z.string().min(8).max(128),
  role: z.enum(['admin', 'sales', 'member']).default('member')
});

export const listMembers = asyncHandler(async (req: AuthRequest, res: Response) => {
  const authUser = await UserModel.findById(req.auth?.userId);
  if (!authUser) {
    res.status(404).json({ message: 'Account not found.' });
    return;
  }
  const company = await CompanyModel.findById(authUser.companyId);
  const isOwner = company && String(company.ownerId) === String(authUser._id);
  const isAdmin = authUser.role === 'superadmin' || authUser.role === 'admin' || isOwner;

  const query = authUser.role === 'superadmin' ? { role: { $ne: 'superadmin' } } : { companyId: authUser.companyId };
  const members = await UserModel.find(query)
    .select('name email companyId role')
    .sort({ createdAt: -1 })
    .lean();
  const companyIds = members.flatMap(member => member.companyId ? [member.companyId] : []);
  const companies = await CompanyModel.find({ _id: { $in: companyIds } }).lean();
  const companyById = new Map(companies.map(company => [String(company._id), company]));

  res.json({
    members: members.map(member => {
      const comp = member.companyId ? companyById.get(String(member.companyId)) : undefined;
      return {
        id: String(member._id),
        name: member.name,
        email: member.email,
        role: member.role,
        companyId: comp ? String(comp._id) : null,
        companyName: comp?.name ?? company?.name ?? '',
        subscriptionPackage: comp?.subscriptionPackage ?? '',
        subscriptionStartDate: comp?.subscriptionStartDate?.toISOString().slice(0, 10) ?? null,
        subscriptionEndDate: comp?.subscriptionEndDate?.toISOString().slice(0, 10) ?? null
      };
    })
  });
});

export const inviteMember = asyncHandler(async (req: AuthRequest, res: Response) => {
  const authUser = await UserModel.findById(req.auth?.userId);
  if (!authUser) {
    res.status(404).json({ message: 'Account not found.' });
    return;
  }
  const company = await CompanyModel.findById(authUser.companyId);
  const isOwner = company && String(company.ownerId) === String(authUser._id);
  const isAdmin = authUser.role === 'superadmin' || authUser.role === 'admin' || isOwner;

  if (!isAdmin) {
    res.status(403).json({ message: 'Only workspace owners or admins can invite or create users.' });
    return;
  }

  const { name, email, phone, password: rawPassword, role } = inviteSchema.parse(req.body);

  const existing = await UserModel.findOne({ email: email.toLowerCase() });
  if (existing) {
    res.status(400).json({ message: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = await hashPassword(rawPassword);
  const newUser = await UserModel.create({
    name,
    email: email.toLowerCase(),
    phone,
    passwordHash,
    companyId: authUser.companyId,
    role: role === 'admin' ? 'admin' : 'member'
  });

  res.status(201).json({
    message: 'User invited successfully.',
    member: {
      id: String(newUser._id),
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      companyId: String(newUser.companyId)
    }
  });
});

export const updateCompanySubscription = asyncHandler(async (req, res: Response) => {
  const { package: subscriptionPackage, startDate, endDate } = subscriptionSchema.parse(req.body);
  const company = await CompanyModel.findByIdAndUpdate(
    req.params.companyId,
    {
      subscriptionPackage,
      subscriptionStartDate: startDate ? new Date(`${startDate}T00:00:00.000Z`) : null,
      subscriptionEndDate: endDate ? new Date(`${endDate}T00:00:00.000Z`) : null
    },
    { new: true, runValidators: true }
  );
  if (!company) {
    res.status(404).json({ message: 'Company not found.' });
    return;
  }
  res.json({ message: 'Subscription details updated.' });
});
