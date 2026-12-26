import { describe, expect, it, vi } from 'vitest';
import { createSecureTokenStore } from '../expo.js';
import { createMemoryTokenStore } from '../index.js';

/** The calls `expo-secure-store` takes, over a Map. */
function secureStore() {
  const values = new Map<string, string>();
  return {
    values,
    getItemAsync: vi.fn(async (key: string, _options?: { keychainAccessible?: number }) => values.get(key) ?? null),
    setItemAsync: vi.fn(async (key: string, value: string, _options?: { keychainAccessible?: number }) => void values.set(key, value)),
    deleteItemAsync: vi.fn(async (key: string, _options?: { keychainAccessible?: number }) => void values.delete(key)),
  };
}

describe.each([
  ['memory', () => createMemoryTokenStore()],
  ['secure store', () => createSecureTokenStore(secureStore())],
])('%s', (_name, create) => {
  it('reads back what it wrote and forgets what it deleted', async () => {
    const store = create();
    expect(await store.get('k')).toBeNull();
    await store.set('k', 'v');
    expect(await store.get('k')).toBe('v');
    await store.delete('k');
    await store.delete('k');
    expect(await store.get('k')).toBeNull();
  });
});

describe('createSecureTokenStore', () => {
  it('passes the options to every call', async () => {
    const module = secureStore();
    const options = { keychainAccessible: 1 };
    const store = createSecureTokenStore(module, options);
    await store.set('k', 'v');
    await store.get('k');
    await store.delete('k');
    expect(module.setItemAsync).toHaveBeenCalledWith('k', 'v', options);
    expect(module.getItemAsync).toHaveBeenCalledWith('k', options);
    expect(module.deleteItemAsync).toHaveBeenCalledWith('k', options);
  });

  it.each(['', 'a b', 'a/b', 'á'])('refuses the key %j', async (key) => {
    const store = createSecureTokenStore(secureStore());
    await expect(store.get(key)).rejects.toThrow(TypeError);
    await expect(store.set(key, 'v')).rejects.toThrow(TypeError);
    await expect(store.delete(key)).rejects.toThrow(TypeError);
  });
});
