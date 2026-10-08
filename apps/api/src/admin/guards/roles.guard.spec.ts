import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { RolesGuard } from './roles.guard';

function buildContext(user?: { sub: string }): ExecutionContext {
  return {
    getHandler: () => jest.fn(),
    getClass: () => jest.fn(),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: { getAllAndOverride: jest.Mock };
  let prisma: { user: { findUnique: jest.Mock } };

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    prisma = { user: { findUnique: jest.fn() } };
    guard = new RolesGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
    );
  });

  it('allows access when the handler has no @Roles() metadata', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    const result = await guard.canActivate(buildContext({ sub: 'user-1' }));

    expect(result).toBe(true);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('throws UnauthorizedException when there is no authenticated user', async () => {
    reflector.getAllAndOverride.mockReturnValue([Role.ADMIN]);

    await expect(guard.canActivate(buildContext(undefined))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('throws UnauthorizedException when the user no longer exists in the DB', async () => {
    reflector.getAllAndOverride.mockReturnValue([Role.ADMIN]);
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      guard.canActivate(buildContext({ sub: 'deleted-user' })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('throws ForbiddenException when the current DB role is not allowed', async () => {
    reflector.getAllAndOverride.mockReturnValue([Role.ADMIN]);
    prisma.user.findUnique.mockResolvedValue({ role: Role.USER });

    await expect(
      guard.canActivate(buildContext({ sub: 'user-1' })),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows access when the current DB role matches, even if the token role would not', async () => {
    reflector.getAllAndOverride.mockReturnValue([Role.ADMIN]);
    // Simulates a role promotion that happened after the access token was
    // issued: the guard must trust the DB, not whatever is in the token.
    prisma.user.findUnique.mockResolvedValue({ role: Role.ADMIN });

    const result = await guard.canActivate(buildContext({ sub: 'user-1' }));

    expect(result).toBe(true);
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: { role: true },
    });
  });
});
