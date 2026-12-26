import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_URL: z.string().default('http://localhost:5173').transform(value => value.split(',').map(origin => origin.trim())).pipe(z.array(z.url()).min(1)),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required').default('mongodb://127.0.0.1:27017/solarflow'),
  DB_NAME: z.string().min(1, 'DB_NAME is required').default('solarflow'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  EWAY_BILL_THRESHOLD_INR: z.coerce.number().int().positive().default(50_000),
  EWAY_BILL_LOWER_STATE_THRESHOLDS: z.string().default('').transform(value => value.trim() ? value.split(',').map(entry => {
    const match = /^(\d{2})=(\d+)$/.exec(entry.trim());
    if (!match || Number(match[2]) <= 0) throw new Error('EWAY_BILL_LOWER_STATE_THRESHOLDS must be comma-separated stateCode=amount entries.');
    return [match[1], Number(match[2])] as const;
  }) : []).transform(entries => Object.fromEntries(entries)),
  EWAY_BILL_EXEMPT_HSN_PREFIXES: z.string().default('').transform(value => value.split(',').map(prefix => prefix.trim()).filter(Boolean))
});

export const env = envSchema.parse(process.env);
