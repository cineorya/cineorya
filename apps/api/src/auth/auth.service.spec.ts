import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash } from 'crypto';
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
      create: jest.Mock;
      update: jest.Mock;
    };
  };
  let jwtService: { signAsync: jest.Mock; verifyAsync: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-token'),
      verifyAsync: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
        {
          provide: ConfigService,
          useValue: { get: (key: string) => `config-${key}` },
        },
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
});
