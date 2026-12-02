import { RateLimitDurableObject } from '@tupik/middleware';
import type { DurableObjectNamespaceLike, DurableObjectStorageLike } from '@tupik/middleware';

function memoryStorage(): DurableObjectStorageLike {
  const data = new Map<string, unknown>();
  let alarm: number | null = null;
  return {
    get: async <T>(key: string) => data.get(key) as T | undefined,
    put: async (key, value) => {
      data.set(key, value);
    },
    delete: async (key) => data.delete(key),
    list: async <T>(options: { prefix?: string } = {}) =>
      new Map([...data].filter(([key]) => key.startsWith(options.prefix ?? ''))) as Map<string, T>,
    getAlarm: async () => alarm,
    setAlarm: async (time) => {
      alarm = time;
    },
  };
}

/** `RATE_LIMITER` binding that runs the real `RateLimitDurableObject`, one instance per name. */
export function rateLimiterNamespace(): DurableObjectNamespaceLike<string> {
  const objects = new Map<string, RateLimitDurableObject>();
  return {
    idFromName: (name) => name,
    get: (id) => {
      const object = objects.get(id) ?? new RateLimitDurableObject({ storage: memoryStorage() });
      objects.set(id, object);
      return object;
    },
  };
}
