import { Router } from 'express';
import { z } from 'zod';
import { CompanyModel } from '../models/Company.js';
import { UserModel } from '../models/User.js';
import { authenticate, type AuthRequest } from '../middleware/authenticate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
const gstin = z.string().trim().max(15).transform(value => value.toUpperCase()).refine(value => !value || /^[0-9A-Z]{15}$/.test(value), 'Enter a valid 15-character GSTIN.');
const pan = z.string().trim().max(10).transform(value => value.toUpperCase()).refine(value => !value || /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(value), 'Enter a valid 10-character PAN.');
const imageData = z.string().max(420_000).refine(value => /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value), 'Upload a PNG, JPEG, or WebP logo under 300 KB.').nullable();
const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  gstin: z.string().trim().min(1, 'GSTIN is required.').max(15).transform(value => value.toUpperCase()).refine(value => /^[0-9A-Z]{15}$/.test(value), 'Enter a valid 15-character GSTIN.'),
  address: z.string().trim().min(1, 'Business address is required.').max(500),
  mobile: z.string().trim().min(8, 'Mobile number is required.').max(24).refine(value => /^[+\d().\-\s]{8,24}$/.test(value), 'Enter a valid mobile number.'),
  email: z.string().trim().min(1, 'Email address is required.').max(254).refine(value => z.email().safeParse(value).success, 'Enter a valid email address.'),
  website: z.string().trim().max(200).refine(value => !value || z.url().safeParse(value).success, 'Enter a valid website URL, including https://.'),
  pan,
  contactName: z.string().trim().min(1, 'Contact name is required.').max(100),
  logo: imageData,
  bankName: z.string().trim().max(120).optional().default(''),
  bankAccountName: z.string().trim().max(120).optional().default(''),
  bankAccountNumber: z.string().trim().max(40).optional().default(''),
  bankIfsc: z.string().trim().max(11).transform(value => value.toUpperCase()).optional().default(''),
  bankBranch: z.string().trim().max(120).optional().default(''),
  upiId: z.string().trim().max(120).optional().default(''),
  authorizedSignatory: z.string().trim().max(100).optional().default('')
});

function serializeProfile(company: { id?: string; _id?: unknown; name: string; gstin?: string | null; address?: string | null; mobile?: string | null; email?: string | null; website?: string | null; pan?: string | null; contactName?: string | null; logo?: string | null; bankName?: string | null; bankAccountName?: string | null; bankAccountNumber?: string | null; bankIfsc?: string | null; bankBranch?: string | null; upiId?: string | null; authorizedSignatory?: string | null }) {
  return {
    id: company.id ?? String(company._id),
    name: company.name,
    gstin: company.gstin ?? '',
    address: company.address ?? '',
    mobile: company.mobile ?? '',
    email: company.email ?? '',
    website: company.website ?? '',
    pan: company.pan ?? '',
    contactName: company.contactName ?? '',
    logo: company.logo ?? null,
    bankName: company.bankName ?? '',
    bankAccountName: company.bankAccountName ?? '',
    bankAccountNumber: company.bankAccountNumber ?? '',
    bankIfsc: company.bankIfsc ?? '',
    bankBranch: company.bankBranch ?? '',
    upiId: company.upiId ?? '',
    authorizedSignatory: company.authorizedSignatory ?? ''
  };
}

router.use(authenticate);

router.get('/profile', asyncHandler(async (req, res) => {
  const auth = (req as AuthRequest).auth!;
  const [user, company] = await Promise.all([
    UserModel.findById(auth.userId).select('companyId'),
    CompanyModel.findById(auth.companyId).lean()
  ]);
  if (!user || String(user.companyId) !== auth.companyId || !company) { res.status(404).json({ message: 'Workspace not found.' }); return; }
  res.json({ profile: serializeProfile(company) });
}));

router.patch('/profile', asyncHandler(async (req, res) => {
  const auth = (req as AuthRequest).auth!;
  const input = profileSchema.parse(req.body);
  const [user, company] = await Promise.all([
    UserModel.findById(auth.userId).select('companyId role'),
    CompanyModel.findById(auth.companyId)
  ]);
  if (!user || String(user.companyId) !== auth.companyId || !company) { res.status(404).json({ message: 'Workspace not found.' }); return; }
  if (String(company.ownerId) !== auth.userId && !['admin', 'owner', 'superadmin'].includes(user.role)) {
    res.status(403).json({ message: 'Only workspace owners and admins can edit the company profile.' });
    return;
  }
  company.name = input.name;
  company.gstin = input.gstin;
  company.address = input.address;
  company.mobile = input.mobile;
  company.email = input.email;
  company.website = input.website;
  company.pan = input.pan;
  company.contactName = input.contactName;
  company.logo = input.logo;
  company.bankName = input.bankName;
  company.bankAccountName = input.bankAccountName;
  company.bankAccountNumber = input.bankAccountNumber;
  company.bankIfsc = input.bankIfsc;
  company.bankBranch = input.bankBranch;
  company.upiId = input.upiId;
  company.authorizedSignatory = input.authorizedSignatory;
  await company.save();
  res.json({ profile: serializeProfile(company) });
}));

export default router;
