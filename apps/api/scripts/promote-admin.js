#!/usr/bin/env node
/**
 * Development-only CLI to promote a user to ADMIN by email.
 *
 * This is intentionally NOT exposed as an HTTP endpoint — there is no
 * POST /make-me-admin anywhere in the API. Promoting an admin requires
 * direct database access (this script, or `prisma studio`), which is the
 * simplest safe way to bootstrap the very first admin account.
 *
 * Usage:
 *   pnpm admin:promote user@example.com
 */
const { PrismaClient } = require('@prisma/client');

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error('Usage: pnpm admin:promote <email>');
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      console.error(`No user found with email "${email}".`);
      process.exitCode = 1;
      return;
    }

    if (user.role === 'ADMIN') {
      console.log(`${email} is already an ADMIN.`);
      return;
    }

    await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } });
    console.log(`${email} promoted to ADMIN.`);
  } finally {
    await prisma.$disconnect();
  }
}

main();
