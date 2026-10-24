import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, RedisClientType } from 'redis';

/**
 * Thin Redis wrapper used as a non-critical, cache-aside layer — never a
 * session store, never a source of truth. Every method swallows its own
 * Redis errors and logs them instead of throwing, so a down/unreachable
 * Redis degrades the app to "no caching", not "broken". See getOrSet() for
 * the actual cache-aside pattern used by callers.
 */
@Injectable()
export class CacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private readonly client: RedisClientType;
  private connected = false;

  constructor(private readonly configService: ConfigService) {
    const url = this.configService.get<string>('REDIS_URL') ?? 'redis://localhost:6379';
    this.client = createClient({
      url,
      socket: {
        // A down/unreachable Redis (e.g. a stopped container whose port is
        // still "claimed" by docker-proxy) can otherwise hang the initial
        // TCP connect for a long OS-level timeout — Redis is non-critical,
        // so app startup must never wait on it for more than a moment.
        connectTimeout: 2000,
        reconnectStrategy: (retries) => Math.min(retries * 200, 5000),
      },
    });

    // node-redis emits an 'error' event on every failed (re)connect attempt;
    // without a listener, an unhandled 'error' event crashes the process.
    // Caching is optional, so we just note the state change and move on.
    this.client.on('error', (error: Error) => {
      if (this.connected) {
        this.logger.warn(`Redis connection lost: ${error.message}`);
      }
      this.connected = false;
    });

    // The client keeps retrying in the background per reconnectStrategy
    // above and fires 'ready' once it successfully (re)connects — without
    // this listener, `connected` would stay false forever after any drop,
    // permanently disabling caching for the rest of the process's life
    // even though the underlying client has since recovered.
    this.client.on('ready', () => {
      if (!this.connected) {
        this.logger.log('Redis connection restored — caching re-enabled');
      }
      this.connected = true;
    });
  }

  async onModuleInit(): Promise<void> {
    // Belt-and-suspenders on top of the socket's own connectTimeout: no
    // matter what, app startup proceeds after at most ~3s without Redis.
    // The underlying connect() promise is given its own .catch() so that if
    // it rejects *after* we've already timed out and moved on, it doesn't
    // surface as an unhandled rejection.
    const connectPromise = this.client.connect();
    connectPromise.catch(() => undefined); // avoid an unhandled rejection if this loses the race below

    try {
      await this.withTimeout(connectPromise, 3000);
      this.connected = true;
    } catch (error) {
      this.logger.warn(
        `Redis is unavailable at startup — caching disabled, falling back to direct requests: ${(error as Error).message}`,
      );
      this.connected = false;
    }
  }

  private withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    let timer: NodeJS.Timeout;
    const timeout = new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
  }

  async onModuleDestroy(): Promise<void> {
    if (this.connected) {
      await this.client.quit().catch(() => undefined);
    }
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.connected) {
      return null;
    }
    try {
      const raw = await this.client.get(key);
      if (raw === null) {
        this.logDebug(`Cache MISS: ${key}`);
        return null;
      }
      this.logDebug(`Cache HIT: ${key}`);
      return JSON.parse(raw) as T;
    } catch (error) {
      this.logger.warn(`Redis GET failed for "${key}": ${(error as Error).message}`);
      return null;
    }
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    if (!this.connected) {
      return;
    }
    try {
      await this.client.set(key, JSON.stringify(value), { EX: ttlSeconds });
    } catch (error) {
      this.logger.warn(`Redis SET failed for "${key}": ${(error as Error).message}`);
    }
  }

  async del(key: string): Promise<void> {
    if (!this.connected) {
      return;
    }
    try {
      await this.client.del(key);
    } catch (error) {
      this.logger.warn(`Redis DEL failed for "${key}": ${(error as Error).message}`);
    }
  }

  /**
   * The cache-aside pattern every caller actually uses: return the cached
   * value if present, otherwise call `factory()`, cache its result, and
   * return it. `factory` is only ever skipped on an actual cache HIT — a
   * Redis outage transparently falls through to calling `factory()` on
   * every request, exactly as if caching were simply switched off.
   */
  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    factory: () => Promise<T>,
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }
    const value = await factory();
    await this.set(key, value, ttlSeconds);
    return value;
  }

  /** Used by GET /health — a down Redis must never fail the whole check. */
  async isHealthy(): Promise<boolean> {
    if (!this.connected) {
      return false;
    }
    try {
      await this.client.ping();
      return true;
    } catch {
      return false;
    }
  }

  // Cache HIT/MISS logging is a demo/debugging aid only — kept out of
  // production logs so it never becomes noise under real traffic.
  private logDebug(message: string): void {
    if (process.env.NODE_ENV !== 'production') {
      this.logger.debug(message);
    }
  }
}
