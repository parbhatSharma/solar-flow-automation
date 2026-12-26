import { z } from 'zod';
export const loginSchema = z.object({ email: z.email('Enter a valid work email'), password: z.string().min(8, 'Password must be at least 8 characters') });
export const subscriptionPackages = ['basic', 'intermediate', 'luxury'] as const;
export const accountRoles = ['superadmin', 'member'] as const;
export const signupSchema = z.object({ fullName: z.string().min(2, 'Please enter your full name'), companyName: z.string().min(2, 'Please enter your company name'), email: z.email('Enter a valid work email'), phone: z.string().min(8, 'Enter a valid phone number'), password: z.string().min(8, 'Use at least 8 characters').regex(/[A-Z]/, 'Add at least one uppercase letter').regex(/[0-9]/, 'Add at least one number'), confirmPassword: z.string().min(8, 'Please confirm your password'), subscriptionPackage: z.enum(subscriptionPackages), role: z.enum(accountRoles) }).refine(v => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });
export const forgotSchema = z.object({ email: z.email('Enter a valid work email') });
export const resetSchema = z.object({ password: z.string().min(8, 'Use at least 8 characters').regex(/[A-Z]/, 'Add at least one uppercase letter').regex(/[0-9]/, 'Add at least one number'), confirmPassword: z.string().min(8, 'Please confirm your password') }).refine(v => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' });
export const demoSchema = z.object({
  name: z.string().min(2, 'Please enter your name'),
  companyName: z.string().min(2, 'Please enter your company name'),
  phone: z.string().min(8, 'Enter a valid contact number'),
  city: z.string().min(2, 'Please enter your city')
});
export type LoginValues = z.infer<typeof loginSchema>; export type SignupValues = z.infer<typeof signupSchema>; export type ForgotValues = z.infer<typeof forgotSchema>; export type ResetValues = z.infer<typeof resetSchema>; export type DemoValues = z.infer<typeof demoSchema>;
