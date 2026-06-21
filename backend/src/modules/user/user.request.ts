import { z } from 'zod';

const RoleNameSchema = z
  .string()
  .trim()
  .regex(/^[a-z][a-z0-9_-]{1,49}$/, 'Invalid role name');

const RolesSchema = z.array(RoleNameSchema).min(1).max(3);

const PhoneSchema = z.string().trim().max(20).nullable().optional();

function parseOptionalBoolean(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === true || value === false) return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}

export const UserIdParamSchema = z.object({
  id: z.string().min(1),
});

export const ListUsersQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  role: RoleNameSchema.optional(),
  isActive: z.preprocess(parseOptionalBoolean, z.boolean().optional()),
});

export const CreateUserSchema = z.object({
  email: z.email().max(255),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().min(1).max(100),
  phone: PhoneSchema,
  roles: RolesSchema,
});

export const UpdateUserSchema = z
  .object({
    email: z.email().max(255).optional(),
    password: z.string().min(8).max(128).optional(),
    fullName: z.string().trim().min(1).max(100).optional(),
    phone: PhoneSchema,
    roles: RolesSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required',
  });

export type ListUsersQueryInput = z.infer<typeof ListUsersQuerySchema>;
export type CreateUserInput = z.infer<typeof CreateUserSchema>;
export type UpdateUserInput = z.infer<typeof UpdateUserSchema>;
