import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash } from 'crypto';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

// Mirrors AuthService's private refresh-token hashing (SHA-256 digest).
const sha256 = (value: string) =>
  createHash('sha256').update(value).digest('hex');

const buildUser = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 'user-1',
  email: 'jane@example.com',
  username: 'jane',
  passwordHash: 'hashed-password',
  refreshTokenHash: null as string | null,
  avatarUrl: null,
  role: Role.USER,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
  };
  let jwtService: { signAsync: jest.Mock; verifyAsync: jest.Mock };
  let mailService: { sendPasswordResetEmail: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-token'),
      verifyAsync: jest.fn(),
    };
    mailService = { sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: { get: (key: string) => `config-${key}` },
        },
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  describe('register', () => {
    it('hashes the password and never returns it', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      const createdUser = buildUser();
      prisma.user.create.mockResolvedValue(createdUser);
      prisma.user.update.mockResolvedValue(createdUser);

      const result = await service.register({
        email: 'jane@example.com',
        username: 'jane',
        password: 'password123',
      });

      expect(prisma.user.create).toHaveBeenCalledTimes(1);
      const createArgs = prisma.user.create.mock.calls[0][0];
      expect(createArgs.data.passwordHash).not.toBe('password123');
      expect(
        await bcrypt.compare('password123', createArgs.data.passwordHash),
      ).toBe(true);

      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user).not.toHaveProperty('refreshTokenHash');
      expect(result).toHaveProperty('accessToken', 'signed-token');
      expect(result).toHaveProperty('refreshToken', 'signed-token');
    });

    it('throws ConflictException when email is already taken', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(buildUser());

      await expect(
        service.register({
          email: 'jane@example.com',
          username: 'jane',
          password: 'password123',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('throws ConflictException when username is already taken', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(buildUser());

      await expect(
        service.register({
          email: 'jane@example.com',
          username: 'jane',
          password: 'password123',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('throws UnauthorizedException when user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@example.com', password: 'whatever' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when password does not match', async () => {
      const passwordHash = await bcrypt.hash('correct-password', 4);
      prisma.user.findUnique.mockResolvedValue(buildUser({ passwordHash }));

      await expect(
        service.login({ email: 'jane@example.com', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('returns a sanitized user and tokens on success', async () => {
      const passwordHash = await bcrypt.hash('correct-password', 4);
      const user = buildUser({ passwordHash });
      prisma.user.findUnique.mockResolvedValue(user);
      prisma.user.update.mockResolvedValue(user);

      const result = await service.login({
        email: 'jane@example.com',
        password: 'correct-password',
      });

      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });
  });

  describe('refresh', () => {
    it('throws UnauthorizedException when the refresh token is invalid', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('invalid'));

      await expect(service.refresh('bad-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('throws UnauthorizedException when stored hash does not match', async () => {
      jwtService.verifyAsync.mockResolvedValue({ sub: 'user-1' });
      const storedHash = sha256('some-other-token');
      prisma.user.findUnique.mockResolvedValue(
        buildUser({ refreshTokenHash: storedHash }),
      );

      await expect(service.refresh('provided-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('issues new tokens when the refresh token is valid', async () => {
      jwtService.verifyAsync.mockResolvedValue({ sub: 'user-1' });
      const storedHash = sha256('valid-refresh-token');
      const user = buildUser({ refreshTokenHash: storedHash });
      prisma.user.findUnique.mockResolvedValue(user);
      prisma.user.update.mockResolvedValue(user);

      const result = await service.refresh('valid-refresh-token');

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user).not.toHaveProperty('refreshTokenHash');
    });
  });

  describe('logout', () => {
    it('clears the stored refresh token hash', async () => {
      prisma.user.update.mockResolvedValue(buildUser());

      await service.logout('user-1');

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { refreshTokenHash: null },
      });
    });
  });

  describe('requestPasswordReset', () => {
    it('stores a hashed, expiring token and "sends" the reset email when the account exists', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser());
      prisma.user.update.mockResolvedValue(buildUser());

      const result = await service.requestPasswordReset('jane@example.com');

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: expect.objectContaining({
          passwordResetTokenHash: expect.any(String),
          passwordResetTokenExpiresAt: expect.any(Date),
        }),
      });
      // The stored value must be a hash, never the raw token.
      const updateData = prisma.user.update.mock.calls[0][0].data;
      expect(updateData.passwordResetTokenHash).toHaveLength(64); // sha256 hex
      expect(mailService.sendPasswordResetEmail).toHaveBeenCalledWith(
        'jane@example.com',
        expect.stringContaining('/reset-password?token='),
      );
      expect(result.message).toMatch(/if an account/i);
    });

    it('returns the same generic message for an unknown email, without sending anything', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const result = await service.requestPasswordReset('ghost@example.com');

      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(mailService.sendPasswordResetEmail).not.toHaveBeenCalled();
      expect(result.message).toMatch(/if an account/i);
    });
  });

  describe('resetPassword', () => {
    it('sets a new password hash and invalidates the token and existing session', async () => {
      const tokenHash = sha256('a-valid-token');
      prisma.user.findFirst.mockResolvedValue(
        buildUser({
          passwordResetTokenHash: tokenHash,
          passwordResetTokenExpiresAt: new Date(Date.now() + 60_000),
          refreshTokenHash: 'some-old-session',
        }),
      );
      prisma.user.update.mockResolvedValue(buildUser());

      await service.resetPassword('a-valid-token', 'new-password-123');

      expect(prisma.user.findFirst).toHaveBeenCalledWith({
        where: { passwordResetTokenHash: tokenHash },
      });
      const updateArgs = prisma.user.update.mock.calls[0][0];
      expect(updateArgs.where).toEqual({ id: 'user-1' });
      expect(updateArgs.data.passwordHash).not.toBe('new-password-123');
      expect(
        await bcrypt.compare('new-password-123', updateArgs.data.passwordHash),
      ).toBe(true);
      expect(updateArgs.data.passwordResetTokenHash).toBeNull();
      expect(updateArgs.data.passwordResetTokenExpiresAt).toBeNull();
      expect(updateArgs.data.refreshTokenHash).toBeNull();
    });

    it('throws BadRequestException for an unknown token', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await expect(
        service.resetPassword('bogus-token', 'new-password-123'),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('throws BadRequestException for an expired token', async () => {
      prisma.user.findFirst.mockResolvedValue(
        buildUser({
          passwordResetTokenHash: sha256('expired-token'),
          passwordResetTokenExpiresAt: new Date(Date.now() - 1000),
        }),
      );

      await expect(
        service.resetPassword('expired-token', 'new-password-123'),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });
});
