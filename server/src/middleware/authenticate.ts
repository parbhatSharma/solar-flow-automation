import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
export interface AuthRequest extends Request { auth?: { userId: string; companyId: string } }
export function authenticate(req: AuthRequest, res: Response, next: NextFunction) { const header = req.get('authorization'); const token = header?.startsWith('Bearer ') ? header.slice(7) : null; if (!token) { res.status(401).json({ message: 'Authentication required.' }); return; } try { const payload = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload; if (!payload.sub || !payload.companyId) { res.status(401).json({ message: 'Invalid access token.' }); return; } req.auth = { userId: payload.sub, companyId: payload.companyId }; next(); } catch { res.status(401).json({ message: 'Your session has expired. Please sign in again.' }); } }
