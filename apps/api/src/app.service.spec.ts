import { Test, TestingModule } from '@nestjs/testing';
import { AppService } from './app.service';
import { CacheService } from './cache/cache.service';
import { PrismaService } from './prisma/prisma.service';

describe('AppService', () => {
  let service: AppService;
  let prisma: { $queryRaw: jest.Mock };
  let cache: { isHealthy: jest.Mock };

  beforeEach(async () => {
    prisma = { $queryRaw: jest.fn() };
    cache = { isHealthy: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AppService,
        { provide: PrismaService, useValue: prisma },
        { provide: CacheService, useValue: cache },
      ],
    }).compile();

    service = module.get(AppService);
  });

  describe('getHealth', () => {
    it('reports everything up when both Postgres and Redis respond', async () => {
      prisma.$queryRaw.mockResolvedValue([{ 1: 1 }]);
      cache.isHealthy.mockResolvedValue(true);

      const result = await service.getHealth();

      expect(result).toEqual({ status: 'ok', database: 'up', redis: 'up' });
    });

    it('stays "ok" overall when only Redis is down — Redis is non-critical', async () => {
      prisma.$queryRaw.mockResolvedValue([{ 1: 1 }]);
      cache.isHealthy.mockResolvedValue(false);

      const result = await service.getHealth();

      expect(result).toEqual({ status: 'ok', database: 'up', redis: 'down' });
    });

    it('reports an error status when Postgres is unreachable, without throwing', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));
      cache.isHealthy.mockResolvedValue(true);

      const result = await service.getHealth();

      expect(result).toEqual({ status: 'error', database: 'down', redis: 'up' });
    });

    it('reports both down independently when everything is unreachable', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));
      cache.isHealthy.mockResolvedValue(false);

      const result = await service.getHealth();

      expect(result).toEqual({ status: 'error', database: 'down', redis: 'down' });
    });
  });
});
