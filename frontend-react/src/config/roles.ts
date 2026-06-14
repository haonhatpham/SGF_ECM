// User roles — matches backend seed values (01-share-docs/DATABASE.md).
export const ROLES = {
  ADMIN: 'admin',
  OPERATOR: 'operator',
  CUSTOMER: 'customer',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

// Priority when a user has multiple roles: admin > operator > customer.
export const ROLE_PRIORITY: Role[] = [ROLES.ADMIN, ROLES.OPERATOR, ROLES.CUSTOMER];
