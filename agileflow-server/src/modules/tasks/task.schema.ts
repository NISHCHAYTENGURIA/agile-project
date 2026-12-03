import { z } from 'zod';

export const createTaskSchema = z.object({
  sprintId: z.string().nullable().optional().default(null),
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().max(5000).optional().default(''),
  type: z.enum(['story', 'bug', 'task']).optional().default('task'),
  status: z.enum(['backlog', 'todo', 'in-progress', 'review', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional().default('medium'),
  storyPoints: z.number().int().min(0).max(100).optional().default(0),
  assigneeId: z.string().nullable().optional().default(null),
  dueDate: z.coerce.date().nullable().optional().default(null),
});

export const moveTaskSchema = z.object({
  status: z.enum(['backlog', 'todo', 'in-progress', 'review', 'done']),
  orderIndex: z.number().finite().positive('orderIndex must be a positive number'),
  sprintId: z.string().nullable().optional(),
  version: z.number().int().min(0),
  mutationId: z.string().min(1).optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().max(5000).optional(),
  type: z.enum(['story', 'bug', 'task']).optional(),
  status: z.enum(['backlog', 'todo', 'in-progress', 'review', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  storyPoints: z.number().int().min(0).max(100).optional(),
  assigneeId: z.string().nullable().optional(),
  sprintId: z.string().nullable().optional(),
  dueDate: z.coerce.date().nullable().optional(),
  orderIndex: z.number().finite().positive().optional(),
  version: z.number().int().min(0),
});
