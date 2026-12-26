import jwt from 'jsonwebtoken';
import { createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
export function signAccessToken(userId: string, companyId: string) { return jwt.sign({ sub: userId, companyId }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }); }
export function issueResetToken() { const rawToken = randomBytes(32).toString('hex'); const tokenHash = createHash('sha256').update(rawToken).digest('hex'); return { rawToken, tokenHash }; }
export function hashResetToken(token: string) { return createHash('sha256').update(token).digest('hex'); }
