import { z } from 'zod';

export const createProjectSchema = z.object({
  title: z.string().trim().min(3, 'Project title must be at least 3 characters').max(100),
  key: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,10}$/, 'Project key must be 2-10 uppercase letters (e.g., AGF)'),
  description: z.string().trim().max(1000).optional().default(''),
});

export const addMemberSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  role: z.enum(['PRODUCT_OWNER', 'SCRUM_MASTER', 'DEVELOPER']),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(['PRODUCT_OWNER', 'SCRUM_MASTER', 'DEVELOPER']),
});
