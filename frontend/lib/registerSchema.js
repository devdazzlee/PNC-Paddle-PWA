import { z } from 'zod';

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name.').max(80, 'Name is too long.'),
    email: z.string().trim().email('Enter a valid email address.').max(120, 'Email is too long.'),
    phone: z.string().trim().refine((value) => {
      const digits = value.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    }, 'Enter a phone number with 10 to 15 digits.'),
    password: z.string().min(8, 'Password must be at least 8 characters.').max(72, 'Password is too long.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.').max(80, 'Name is too long.'),
  email: z.string().trim().email('Enter a valid email address.').max(120, 'Email is too long.'),
  phone: z.string().trim().refine((value) => {
    const digits = value.replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15;
  }, 'Enter a phone number with 10 to 15 digits.'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(120, 'Email is too long.'),
  password: z.string().min(1, 'Enter your password.').max(72, 'Password is too long.'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(120, 'Email is too long.'),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters.').max(72, 'Password is too long.'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export function fieldErrors(error) {
  const fields = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (key && !fields[key]) fields[key] = issue.message;
  }
  return fields;
}
