import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { CacheService } from './cache.service';

const mockClient = {
  connect: jest.fn(),
  quit: jest.fn(),
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  ping: jest.fn(),
  on: jest.fn(),
};

jest.mock('redis', () => ({
  createClient: jest.fn(() => mockClient),
}));

describe('CacheService', () => {
  let service: CacheService;
  let configService: { get: jest.Mock };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockClient.connect.mockResolvedValue(undefined);
    mockClient.quit.mockResolvedValue(undefined);

    configService = { get: jest.fn().mockReturnValue('redis://localhost:6379') };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CacheService,
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get(CacheService);
  });

  describe('when Redis connects successfully', () => {
    beforeEach(async () => {
      await service.onModuleInit();
    });

    it('registers an error listener so a dropped connection never crashes the process', () => {
      expect(mockClient.on).toHaveBeenCalledWith('error', expect.any(Function));
    });

    it('registers a ready listener so caching resumes after a reconnect', () => {
      expect(mockClient.on).toHaveBeenCalledWith('ready', expect.any(Function));
    });

    it('returns null and logs MISS when the key does not exist', async () => {
      mockClient.get.mockResolvedValue(null);

      const result = await service.get('missing-key');

      expect(result).toBeNull();
      expect(mockClient.get).toHaveBeenCalledWith('missing-key');
    });

    it('deserializes a cached JSON value on HIT', async () => {
      mockClient.get.mockResolvedValue(JSON.stringify({ page: 1, results: [] }));

      const result = await service.get<{ page: number }>('some-key');

      expect(result).toEqual({ page: 1, results: [] });
    });

    it('serializes the value and applies the given TTL on set', async () => {
      mockClient.set.mockResolvedValue('OK');

      await service.set('some-key', { page: 1 }, 1800);

      expect(mockClient.set).toHaveBeenCalledWith(
        'some-key',
        JSON.stringify({ page: 1 }),
        { EX: 1800 },
      );
    });

    it('deletes a key', async () => {
      mockClient.del.mockResolvedValue(1);

      await service.del('some-key');

      expect(mockClient.del).toHaveBeenCalledWith('some-key');
    });

    it('getOrSet returns the cached value without calling factory on HIT', async () => {
      mockClient.get.mockResolvedValue(JSON.stringify({ cached: true }));
      const factory = jest.fn();

      const result = await service.getOrSet('key', 60, factory);

      expect(result).toEqual({ cached: true });
      expect(factory).not.toHaveBeenCalled();
      expect(mockClient.set).not.toHaveBeenCalled();
    });

    it('getOrSet calls factory and caches its result on MISS', async () => {
      mockClient.get.mockResolvedValue(null);
      mockClient.set.mockResolvedValue('OK');
      const factory = jest.fn().mockResolvedValue({ fresh: true });

      const result = await service.getOrSet('key', 60, factory);

      expect(result).toEqual({ fresh: true });
      expect(factory).toHaveBeenCalledTimes(1);
      expect(mockClient.set).toHaveBeenCalledWith(
        'key',
        JSON.stringify({ fresh: true }),
        { EX: 60 },
      );
    });

    it('isHealthy returns true when PING succeeds', async () => {
      mockClient.ping.mockResolvedValue('PONG');

      expect(await service.isHealthy()).toBe(true);
    });

    it('isHealthy returns false when PING throws', async () => {
      mockClient.ping.mockRejectedValue(new Error('connection reset'));

      expect(await service.isHealthy()).toBe(false);
    });
  });

  describe('when Redis is unavailable', () => {
    it('does not throw when connect() fails at startup, and get/set/del become safe no-ops', async () => {
      mockClient.connect.mockRejectedValue(new Error('ECONNREFUSED'));

      await expect(service.onModuleInit()).resolves.toBeUndefined();

      expect(await service.get('any-key')).toBeNull();
      await expect(service.set('any-key', { a: 1 }, 60)).resolves.toBeUndefined();
      await expect(service.del('any-key')).resolves.toBeUndefined();
      expect(mockClient.get).not.toHaveBeenCalled();
      expect(mockClient.set).not.toHaveBeenCalled();
      expect(mockClient.del).not.toHaveBeenCalled();
    });

    it('isHealthy returns false without ever calling PING', async () => {
      mockClient.connect.mockRejectedValue(new Error('ECONNREFUSED'));
      await service.onModuleInit();

      expect(await service.isHealthy()).toBe(false);
      expect(mockClient.ping).not.toHaveBeenCalled();
    });

    it('getOrSet still calls factory and returns its result (caching simply turned off)', async () => {
      mockClient.connect.mockRejectedValue(new Error('ECONNREFUSED'));
      await service.onModuleInit();
      const factory = jest.fn().mockResolvedValue({ fromSource: true });

      const result = await service.getOrSet('key', 60, factory);

      expect(result).toEqual({ fromSource: true });
      expect(factory).toHaveBeenCalledTimes(1);
    });

    it('a GET that throws after a successful connect is caught and treated as a miss', async () => {
      await service.onModuleInit();
      mockClient.get.mockRejectedValue(new Error('read ETIMEDOUT'));

      const result = await service.get('key');

      expect(result).toBeNull();
    });

    it('a SET that throws after a successful connect is caught, not propagated', async () => {
      await service.onModuleInit();
      mockClient.set.mockRejectedValue(new Error('write ETIMEDOUT'));

      await expect(service.set('key', { a: 1 }, 60)).resolves.toBeUndefined();
    });
  });

  describe('reconnect recovery', () => {
    function getHandler(event: string): (...args: unknown[]) => void {
      const call = mockClient.on.mock.calls.find(([name]) => name === event);
      if (!call) throw new Error(`no handler registered for "${event}"`);
      return call[1];
    }

    it('re-enables caching once the client fires "ready" after a drop', async () => {
      await service.onModuleInit();

      // Simulate the connection dropping (node-redis emits 'error' on every
      // failed (re)connect attempt while it retries in the background).
      getHandler('error')(new Error('Socket closed unexpectedly'));
      expect(await service.get('any-key')).toBeNull();
      expect(mockClient.get).not.toHaveBeenCalled();

      // The underlying client reconnects on its own and fires 'ready'.
      getHandler('ready')();
      mockClient.get.mockResolvedValue(JSON.stringify({ recovered: true }));

      const result = await service.get('any-key');

      expect(mockClient.get).toHaveBeenCalledWith('any-key');
      expect(result).toEqual({ recovered: true });
    });

    it('isHealthy reflects the recovered state after "ready" fires', async () => {
      await service.onModuleInit();
      getHandler('error')(new Error('Socket closed unexpectedly'));
      expect(await service.isHealthy()).toBe(false);

      getHandler('ready')();
      mockClient.ping.mockResolvedValue('PONG');

      expect(await service.isHealthy()).toBe(true);
    });
  });

  describe('onModuleDestroy', () => {
    it('quits the client when connected', async () => {
      await service.onModuleInit();
      await service.onModuleDestroy();

      expect(mockClient.quit).toHaveBeenCalled();
    });

    it('does nothing when never connected', async () => {
      mockClient.connect.mockRejectedValue(new Error('ECONNREFUSED'));
      await service.onModuleInit();
      await service.onModuleDestroy();

      expect(mockClient.quit).not.toHaveBeenCalled();
    });
  });
});
