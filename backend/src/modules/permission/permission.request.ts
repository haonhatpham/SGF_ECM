import { z } from 'zod';

export const ListPermissionsQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
});

export type ListPermissionsQueryInput = z.infer<typeof ListPermissionsQuerySchema>;
