import { z } from 'zod';

const emailField = z
  .string({ required_error: 'Email is required' })
  .trim()
  .email('Please provide a valid email address')
  .transform((val) => val.toLowerCase());

export const registerSchema = z
  .object({
    name: z
      .string({ required_error: 'Name is required' })
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name must be under 100 characters'),
    email: emailField,
    password: z
      .string({ required_error: 'Password is required' })
      .min(6, 'Password must be at least 6 characters')
      .max(128, 'Password must be under 128 characters'),
    role: z.enum(['client', 'lawyer', 'user']).optional()
  })
  .passthrough();

export const loginSchema = z.object({
  email: emailField,
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required')
});

export const verifyOtpSchema = z.object({
  email: emailField,
  otp: z
    .string({ required_error: 'OTP is required' })
    .trim()
    .min(4, 'Invalid OTP format')
    .max(10, 'Invalid OTP format')
});

export const emailOnlySchema = z.object({
  email: emailField
});

export const resetPasswordSchema = z.object({
  email: emailField,
  otp: z
    .string({ required_error: 'OTP is required' })
    .trim()
    .min(4, 'Invalid OTP format')
    .max(10, 'Invalid OTP format'),
  newPassword: z
    .string({ required_error: 'New password is required' })
    .min(6, 'New password must be at least 6 characters')
    .max(128, 'New password must be under 128 characters')
});
