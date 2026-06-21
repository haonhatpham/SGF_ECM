export const PERMISSIONS = {
  USER_READ: 'user:read',
  USER_WRITE: 'user:write',
  USER_DELETE: 'user:delete',

  ROLE_READ: 'role:read',
  ROLE_WRITE: 'role:write',
  ROLE_DELETE: 'role:delete',

  PERMISSION_READ: 'permission:read',

  MENU_READ: 'menu:read',
  MENU_WRITE: 'menu:write',
  MENU_DELETE: 'menu:delete',

  INVENTORY_READ: 'inventory:read',
  INVENTORY_WRITE: 'inventory:write',

  ORDER_READ: 'order:read',
  ORDER_WRITE: 'order:write',
  ORDER_DELETE: 'order:delete',
  ORDER_TRANSITION: 'order:transition',

  QUEUE_READ: 'queue:read',
  QUEUE_CREATE: 'queue:create',
  QUEUE_CALL: 'queue:call',

  REPORT_READ: 'report:read',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
