import 'dotenv/config';
import { faker } from '@faker-js/faker';
import bcrypt from 'bcrypt';
import prisma from '../src/config/database';
import { ROLES } from '../src/shared/constants/roles';
import { PERMISSIONS } from '../src/shared/constants/permissions';
import { generateId } from '../src/shared/utils/id.util';

const SALT_ROUNDS = 10;
const DEFAULT_PASSWORD = 'Admin123456!';

async function seedRoles() {
  await prisma.role.createMany({
    data: [
      { id: generateId(), name: ROLES.ADMIN },
      { id: generateId(), name: ROLES.OPERATOR },
      { id: generateId(), name: ROLES.CUSTOMER },
    ],
    skipDuplicates: true,
  });
  console.log('✓ Roles seeded: admin, operator, customer');
  return prisma.role.findMany();
}

// Permission names come from the shared PERMISSIONS constant so the seed can
// never drift from what `requirePermission` actually enforces. Descriptions are
// seed-only metadata.
const PERMISSION_DEFINITIONS = [
  { name: PERMISSIONS.MENU_READ, description: 'View menu items' },
  { name: PERMISSIONS.MENU_WRITE, description: 'Create / update menu items' },
  { name: PERMISSIONS.MENU_DELETE, description: 'Delete menu items' },
  { name: PERMISSIONS.INVENTORY_READ, description: 'View inventory stock' },
  {
    name: PERMISSIONS.INVENTORY_WRITE,
    description: 'Create / update inventory stock',
  },
  { name: PERMISSIONS.ORDER_READ, description: 'View orders' },
  { name: PERMISSIONS.ORDER_WRITE, description: 'Create / update orders' },
  { name: PERMISSIONS.ORDER_DELETE, description: 'Cancel / delete orders' },
  { name: PERMISSIONS.ORDER_TRANSITION, description: 'Transition order status' },
  { name: PERMISSIONS.USER_READ, description: 'View user list' },
  { name: PERMISSIONS.USER_WRITE, description: 'Create / update users' },
  { name: PERMISSIONS.USER_DELETE, description: 'Deactivate / delete users' },
  { name: PERMISSIONS.ROLE_READ, description: 'View roles' },
  { name: PERMISSIONS.ROLE_WRITE, description: 'Create / update roles' },
  { name: PERMISSIONS.ROLE_DELETE, description: 'Delete roles' },
  { name: PERMISSIONS.PERMISSION_READ, description: 'View permissions' },
  { name: PERMISSIONS.QUEUE_READ, description: 'View queue display' },
  { name: PERMISSIONS.QUEUE_CREATE, description: 'Issue queue tickets' },
  { name: PERMISSIONS.QUEUE_CALL, description: 'Call the next waiting ticket' },
  { name: PERMISSIONS.REPORT_READ, description: 'View reports and statistics' },
];

// Per-role permission bundles. Protected routes use `requirePermission`, which
// resolves the user's effective permission set through these mappings.
const ROLE_PERMISSIONS: Record<string, string[]> = {
  [ROLES.ADMIN]: PERMISSION_DEFINITIONS.map(p => p.name),
  [ROLES.OPERATOR]: [
    PERMISSIONS.MENU_READ,
    PERMISSIONS.INVENTORY_READ,
    PERMISSIONS.ORDER_READ,
    PERMISSIONS.ORDER_WRITE,
    PERMISSIONS.ORDER_TRANSITION,
    PERMISSIONS.QUEUE_READ,
    PERMISSIONS.QUEUE_CALL,
  ],
  [ROLES.CUSTOMER]: [
    PERMISSIONS.MENU_READ,
    PERMISSIONS.ORDER_WRITE,
    PERMISSIONS.QUEUE_READ,
    PERMISSIONS.QUEUE_CREATE,
  ],
};

async function seedPermissions() {
  await prisma.permission.createMany({
    data: PERMISSION_DEFINITIONS.map(permission => ({
      id: generateId(),
      ...permission,
    })),
    skipDuplicates: true,
  });
  console.log(`✓ Permissions seeded (${PERMISSION_DEFINITIONS.length})`);
  return prisma.permission.findMany();
}

async function seedRolePermissions(
  roles: { id: string; name: string }[],
  permissions: { id: string; name: string }[],
) {
  const permMap = new Map(permissions.map(p => [p.name, p.id]));
  const data = roles.flatMap(role =>
    (ROLE_PERMISSIONS[role.name] ?? []).map(permName => ({
      roleId: role.id,
      permissionId: permMap.get(permName)!,
    })),
  );
  await prisma.rolePermission.createMany({ data, skipDuplicates: true });
  console.log(`✓ Role-permission mappings seeded (${data.length})`);
}

async function seedUsers(roles: { id: string; name: string }[]) {
  const roleMap = new Map(roles.map(r => [r.name, r.id]));
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, SALT_ROUNDS);

  // Fixed accounts — upsert để idempotent
  const fixedAccounts = [
    { email: 'admin@example.com',    fullName: 'Admin User',    role: ROLES.ADMIN },
    { email: 'operator@example.com', fullName: 'Operator User', role: ROLES.OPERATOR },
    { email: 'customer@example.com', fullName: 'Customer User', role: ROLES.CUSTOMER },
  ];

  for (const account of fixedAccounts) {
    const user = await prisma.user.upsert({
      where: { email: account.email },
      update: {},
      create: {
        id: generateId(),
        email: account.email,
        fullName: account.fullName,
        passwordHash,
        phone: faker.string.numeric(10),
      },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: roleMap.get(account.role)! } },
      update: {},
      create: { userId: user.id, roleId: roleMap.get(account.role)! },
    });
  }

  console.log('✓ Fixed accounts seeded (admin / operator / customer)');

  // Faker users — 1 user mỗi role
  const roleList = [ROLES.ADMIN, ROLES.OPERATOR, ROLES.CUSTOMER];
  for (const roleName of roleList) {
    const user = await prisma.user.create({
      data: {
        id: generateId(),
        email: `${faker.string.alphanumeric(8).toLowerCase()}@example.com`,
        fullName: faker.person.fullName(),
        passwordHash,
        phone: faker.string.numeric(10),
      },
    });
    await prisma.userRole.create({
      data: { userId: user.id, roleId: roleMap.get(roleName)! },
    });
  }

  console.log('✓ Faker users seeded (3 users, one per role)');
}

async function main() {
  console.log('🌱 Seeding auth feature...');
  const roles = await seedRoles();
  const permissions = await seedPermissions();
  await seedRolePermissions(roles, permissions);
  await seedUsers(roles);
  console.log('');
  console.log('✅ Seed complete!');
  console.log('');
  console.log('Fixed accounts (password: Admin123456!):');
  console.log('  admin@example.com    → role: admin');
  console.log('  operator@example.com → role: operator');
  console.log('  customer@example.com → role: customer');
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
