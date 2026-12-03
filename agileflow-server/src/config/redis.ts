import Redis from 'ioredis';
import { env } from './env';

interface MemoryEntry {
  value: string;
  expiresAt: number | null;
}

/**
 * Lightweight store interface used for refresh token families and RBAC caching.
 * Uses real Redis when connected and transparently falls back to an in-memory
 * TTL map during tests or local dev without a running Redis instance.
 */
export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  del(...keys: string[]): Promise<void>;
  sadd(key: string, ...members: string[]): Promise<void>;
  smembers(key: string): Promise<string[]>;
}

class InMemoryStore implements KeyValueStore {
  private kv = new Map<string, MemoryEntry>();
  private sets = new Map<string, { members: Set<string>; expiresAt: number | null }>();

  private isExpired(expiresAt: number | null): boolean {
    return expiresAt !== null && Date.now() > expiresAt;
  }

  async get(key: string): Promise<string | null> {
    const entry = this.kv.get(key);
    if (!entry) return null;
    if (this.isExpired(entry.expiresAt)) {
      this.kv.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
    this.kv.set(key, { value, expiresAt });
  }

  async del(...keys: string[]): Promise<void> {
    for (const k of keys) {
      this.kv.delete(k);
      this.sets.delete(k);
    }
  }

  async sadd(key: string, ...members: string[]): Promise<void> {
    let entry = this.sets.get(key);
    if (!entry) {
      entry = { members: new Set<string>(), expiresAt: null };
      this.sets.set(key, entry);
    }
    for (const m of members) {
      entry.members.add(m);
    }
  }

  async smembers(key: string): Promise<string[]> {
    const entry = this.sets.get(key);
    if (!entry) return [];
    if (this.isExpired(entry.expiresAt)) {
      this.sets.delete(key);
      return [];
    }
    return Array.from(entry.members);
  }

  clear() {
    this.kv.clear();
    this.sets.clear();
  }
}

class RedisBackedStore implements KeyValueStore {
  constructor(private client: Redis) {}

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds && ttlSeconds > 0) {
      await this.client.set(key, value, 'EX', ttlSeconds);
    } else {
      await this.client.set(key, value);
    }
  }

  async del(...keys: string[]): Promise<void> {
    if (keys.length > 0) {
      await this.client.del(...keys);
    }
  }

  async sadd(key: string, ...members: string[]): Promise<void> {
    if (members.length > 0) {
      await this.client.sadd(key, ...members);
    }
  }

  async smembers(key: string): Promise<string[]> {
    return this.client.smembers(key);
  }
}

export const memoryStore = new InMemoryStore();
let pubClient: Redis | null = null;
let subClient: Redis | null = null;
let activeStore: KeyValueStore = memoryStore;
let redisConnected = false;

export async function initRedis(): Promise<{
  store: KeyValueStore;
  pubClient: Redis | null;
  subClient: Redis | null;
  isRedisConnected: boolean;
}> {
  if (env.NODE_ENV === 'test') {
    activeStore = memoryStore;
    return { store: activeStore, pubClient: null, subClient: null, isRedisConnected: false };
  }

  try {
    const pub = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      retryStrategy: () => null,
    });
    pub.on('error', () => {
      // Handled during connect attempt
    });
    await pub.connect();
    await pub.ping();

    const sub = pub.duplicate({
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      retryStrategy: () => null,
    });
    sub.on('error', () => {
      // Handled gracefully
    });
    await sub.connect();

    pubClient = pub;
    subClient = sub;
    activeStore = new RedisBackedStore(pub);
    redisConnected = true;
    return { store: activeStore, pubClient, subClient, isRedisConnected: true };
  } catch (err) {
    if (!env.USE_MEMORY_REDIS_FALLBACK && env.NODE_ENV === 'production') {
      throw err;
    }
    console.warn('Redis unavailable, using in-memory store fallback for cache & Socket.io adapter');
    activeStore = memoryStore;
    redisConnected = false;
    return { store: activeStore, pubClient: null, subClient: null, isRedisConnected: false };
  }
}

export function getStore(): KeyValueStore {
  return activeStore;
}

export function isRedisLive(): boolean {
  return redisConnected;
}

export async function closeRedis(): Promise<void> {
  if (pubClient) {
    await pubClient.quit().catch(() => undefined);
    pubClient = null;
  }
  if (subClient) {
    await subClient.quit().catch(() => undefined);
    subClient = null;
  }
  redisConnected = false;
}
