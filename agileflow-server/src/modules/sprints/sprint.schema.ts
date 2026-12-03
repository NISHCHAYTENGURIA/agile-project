import { z } from 'zod';

export const createSprintSchema = z
  .object({
    name: z.string().trim().min(2, 'Sprint name must be at least 2 characters').max(80),
    goal: z.string().trim().max(500).optional().default(''),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'endDate must be strictly later than startDate',
    path: ['endDate'],
  });

export const startSprintSchema = z
  .object({
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
  })
  .optional()
  .default({});

export const completeSprintSchema = z
  .object({
    rolloverTarget: z.enum(['BACKLOG', 'NEXT_SPRINT']),
    targetSprintId: z.string().nullable().optional(),
  })
  .refine(
    (data) => data.rolloverTarget !== 'NEXT_SPRINT' || (typeof data.targetSprintId === 'string' && data.targetSprintId.length > 0),
    {
      message: 'targetSprintId is required when rolloverTarget is NEXT_SPRINT',
      path: ['targetSprintId'],
    }
  );
