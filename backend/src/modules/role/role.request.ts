import { z } from 'zod';

const RoleNameSchema = z
  .string()
  .trim()
  .regex(/^[a-z][a-z0-9_-]{1,49}$/, 'Invalid role name');

const PermissionNameSchema = z
  .string()
  .trim()
  .regex(/^[a-z][a-z0-9_-]*:[a-z][a-z0-9_-]*$/, 'Invalid permission name')
  .max(100);

export const RoleIdParamSchema = z.object({
  id: z.string().min(1),
});

export const ListRolesQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
});

export const CreateRoleSchema = z.object({
  name: RoleNameSchema,
  permissions: z.array(PermissionNameSchema).max(100).default([]),
});

export const UpdateRoleSchema = z
  .object({
    name: RoleNameSchema.optional(),
    permissions: z.array(PermissionNameSchema).max(100).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required',
  });

export type ListRolesQueryInput = z.infer<typeof ListRolesQuerySchema>;
export type CreateRoleInput = z.infer<typeof CreateRoleSchema>;
export type UpdateRoleInput = z.infer<typeof UpdateRoleSchema>;
