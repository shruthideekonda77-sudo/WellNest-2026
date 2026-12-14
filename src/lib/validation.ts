import { z } from 'zod';

export const signupSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Please enter your full name (at least 2 characters).').max(80),
    email: z.string().trim().email('Please enter a valid email address.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string(),
  })
  .refine((val) => val.password === val.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirmPassword: z.string(),
  })
  .refine((val) => val.password === val.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const folderSchema = z.object({
  name: z.string().trim().min(1, 'Folder name is required.').max(60),
  description: z.string().max(240).optional().default(''),
  icon: z.string().default('Folder'),
  cover_color: z.string().default('#EFEAF8'),
  parent_id: z.string().nullable().optional(),
});

export const fileSchema = z.object({
  title: z.string().trim().min(1, 'File title is required.').max(120),
  file_type: z.string().trim().min(1, 'File type is required.').max(60),
  description: z.string().max(300).optional().default(''),
  icon: z.string().default('FileText'),
  cover_color: z.string().default('#FAF6EE'),
  folder_id: z.string().nullable().optional(),
  tags: z.array(z.string()).default([]),
});

export const fileLockSchema = z
  .object({
    password: z.string().min(4, 'Password or PIN must be at least 4 characters.').max(128),
    confirmPassword: z.string(),
  })
  .refine((val) => val.password === val.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const taskSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required.').max(160),
  notes: z.string().max(1000).optional().default(''),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  due_time: z.string().nullable().optional(),
});

export const reminderSchema = z.object({
  title: z.string().trim().min(1, 'Reminder title is required.').max(140),
  description: z.string().max(500).optional().default(''),
  date: z.string().min(1, 'Date is required.'),
  time: z.string().min(1, 'Time is required.'),
  repeat_frequency: z.enum(['never', 'daily', 'weekly', 'monthly', 'custom']).default('never'),
  custom_repeat_days: z.number().int().min(1).max(365).nullable().optional(),
  advance_minutes: z.number().int().min(0).max(10080).default(15),
  notify_in_app: z.boolean().default(true),
  notify_browser: z.boolean().default(true),
  notify_push: z.boolean().default(false),
  related_file_id: z.string().nullable().optional(),
  related_task_id: z.string().nullable().optional(),
});
