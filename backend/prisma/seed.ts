import 'dotenv/config';
import { faker } from '@faker-js/faker';
import bcrypt from 'bcrypt';
import prisma from '../src/config/database';
import { ROLES } from '../src/shared/constants/roles';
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

const PERMISSIONS = [
  { name: 'menu:read', description: 'View menu items' },
  { name: 'menu:write', description: 'Create / update menu items' },
  { name: 'menu:delete', description: 'Delete menu items' },
  { name: 'inventory:read', description: 'View inventory stock' },
  { name: 'inventory:write', description: 'Create / update inventory stock' },
  { name: 'order:read', description: 'View orders' },
  { name: 'order:write', description: 'Create / update orders' },
  { name: 'order:delete', description: 'Cancel / delete orders' },
  { name: 'order:transition', description: 'Transition order status' },
  { name: 'user:read', description: 'View user list' },
  { name: 'user:write', description: 'Create / update users' },
  { name: 'user:delete', description: 'Deactivate / delete users' },
  { name: 'role:read', description: 'View roles' },
  { name: 'role:write', description: 'Create / update roles' },
  { name: 'role:delete', description: 'Delete roles' },
  { name: 'permission:read', description: 'View permissions' },
  { name: 'queue:read', description: 'View queue display' },
  { name: 'queue:create', description: 'Issue queue tickets' },
  { name: 'queue:call', description: 'Call the next waiting ticket' },
  { name: 'report:read', description: 'View reports and statistics' },
];

// Per-role permission bundles. Protected routes use `requirePermission`, which
// resolves the user's effective permission set through these mappings.
const ROLE_PERMISSIONS: Record<string, string[]> = {
  [ROLES.ADMIN]: PERMISSIONS.map(p => p.name),
  [ROLES.OPERATOR]: [
    'menu:read',
    'inventory:read',
    'order:read',
    'order:write',
    'order:transition',
    'queue:read',
    'queue:call',
  ],
  [ROLES.CUSTOMER]: ['menu:read', 'order:write', 'queue:read', 'queue:create'],
};

async function seedPermissions() {
  await prisma.permission.createMany({
    data: PERMISSIONS.map(permission => ({ id: generateId(), ...permission })),
    skipDuplicates: true,
  });
  console.log(`✓ Permissions seeded (${PERMISSIONS.length})`);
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
