import { Injectable } from '@nestjs/common';
import { CacheService } from './cache/cache.service';
import { PrismaService } from './prisma/prisma.service';

@Injectable()
export class AppService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  getHello(): string {
    return 'Hello World!';
  }

  async getHealth() {
    // Redis is a non-critical cache — its health is reported but never
    // turns the overall status unhealthy. Postgres is the real dependency.
    const [databaseUp, redisUp] = await Promise.all([
      this.isDatabaseUp(),
      this.cache.isHealthy(),
    ]);

    return {
      status: databaseUp ? 'ok' : 'error',
      database: databaseUp ? 'up' : 'down',
      redis: redisUp ? 'up' : 'down',
    };
  }

  private async isDatabaseUp(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
