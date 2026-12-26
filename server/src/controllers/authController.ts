import type { Response } from 'express';
import { z } from 'zod';
import { UserModel, hashPassword } from '../models/User.js';
import { CompanyModel } from '../models/Company.js';
import { DemoRequestModel } from '../models/DemoRequest.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { hashResetToken, issueResetToken, signAccessToken } from '../utils/tokens.js';
import { env } from '../config/env.js';
import type { AuthRequest } from '../middleware/authenticate.js';
import { loginUser, registerUser } from '../services/authService.js';
import { subscriptionPackages } from '../config/subscription.js';

const password = z.string().min(8).max(128).regex(/[A-Z]/, 'Password needs one uppercase letter.').regex(/[0-9]/, 'Password needs one number.');
const registerSchema = z.object({ name: z.string().trim().min(2).max(100), companyName: z.string().trim().min(2).max(120), email: z.email().max(254), phone: z.string().trim().min(8).max(24), password, subscriptionPackage: z.enum(subscriptionPackages).default('basic'), role: z.enum(['superadmin', 'member']).default('member') });
const loginSchema = z.object({ email: z.email(), password: z.string().min(1) });
const demoSchema = z.object({ name: z.string().trim().min(2).max(100), companyName: z.string().trim().min(2).max(150), phone: z.string().trim().min(8).max(24), city: z.string().trim().min(2).max(100) });

export const register = asyncHandler(async (req, res) => { const input = registerSchema.parse(req.body); res.status(201).json(await registerUser(input)); });
export const login = asyncHandler(async (req, res) => { const input = loginSchema.parse(req.body); res.json(await loginUser(input.email, input.password)); });
export const scheduleDemo = asyncHandler(async (req, res) => { const input = demoSchema.parse(req.body); await DemoRequestModel.create(input); res.status(201).json({ message: 'Demo request saved successfully.' }); });
export const forgotPassword = asyncHandler(async (req, res) => { const { email } = z.object({ email: z.email() }).parse(req.body); const user = await UserModel.findOne({ email: email.toLowerCase() }); const body: { message: string; resetToken?: string } = { message: 'If an account exists for that email, a reset link will be sent shortly.' }; if (user) { const { rawToken, tokenHash } = issueResetToken(); user.resetTokenHash = tokenHash; user.resetTokenExpiresAt = new Date(Date.now() + 30 * 60 * 1000); await user.save(); if (env.NODE_ENV !== 'production') body.resetToken = rawToken; } res.json(body); });
export const resetPassword = asyncHandler(async (req, res) => { const { token, password: newPassword } = z.object({ token: z.string().min(32), password }).parse(req.body); const tokenHash = hashResetToken(token); const user = await UserModel.findOne({ resetTokenHash: tokenHash, resetTokenExpiresAt: { $gt: new Date() } }).select('+resetTokenHash +resetTokenExpiresAt +passwordHash'); if (!user) { res.status(400).json({ message: 'This password reset link is invalid or has expired.' }); return; } user.passwordHash = await hashPassword(newPassword); user.resetTokenHash = undefined; user.resetTokenExpiresAt = undefined; await user.save(); res.json({ message: 'Password updated successfully.' }); });
export const currentUser = asyncHandler(async (req: AuthRequest, res: Response) => { const user = await UserModel.findById(req.auth?.userId); if (!user) { res.status(404).json({ message: 'Account not found.' }); return; } const company = await CompanyModel.findById(user.companyId); const role = user.role === 'superadmin' ? 'superadmin' : company && String(company.ownerId) === String(user._id) ? 'owner' : user.role === 'admin' ? 'admin' : user.role === 'sales' ? 'sales' : 'member'; res.json({ user: { id: user.id, name: user.name, email: user.email, companyName: company?.name ?? '', role } }); });
