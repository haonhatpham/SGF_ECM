import { z } from 'zod';
import { DEFAULT_LIMIT, DEFAULT_PAGE, MAX_LIMIT } from './pageable';

const SORT_REGEX = /^(-?[a-zA-Z_][a-zA-Z0-9_]*)?(,-?[a-zA-Z_][a-zA-Z0-9_]*)*$/;

export const PageableSchema = z.object({
  page: z.coerce.number().int().min(1).default(DEFAULT_PAGE),
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
  sort: z
    .string()
    .regex(SORT_REGEX, 'Invalid sort format')
    .max(50, 'Sort max length is 50 characters')
    .optional()
    .default(''),
});
