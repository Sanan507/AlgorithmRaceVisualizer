import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ARENA_PREFS_DEFAULTS,
  loadArenaPreferences,
  resetArenaPreferences,
  saveArenaPreferences,
} from './arenaPreferences';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('arenaPreferences', () => {
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalLocalStorage,
      configurable: true,
      writable: true,
    });
  });

  it('returns canonical defaults when storage is empty', () => {
    expect(loadArenaPreferences()).toEqual(ARENA_PREFS_DEFAULTS);
  });

  it('persists patches and clamps out-of-range speed and array size', () => {
    const saved = saveArenaPreferences({
      defaultSpeed: 99,
      defaultArraySize: 2,
      autoRecordHistory: false,
    });
    expect(saved).toEqual({
      defaultSpeed: 10,
      defaultArraySize: 10,
      autoRecordHistory: false,
    });
    expect(loadArenaPreferences()).toEqual(saved);
  });

  it('restores defaults on resetArenaPreferences', () => {
    saveArenaPreferences({ defaultSpeed: 9, defaultArraySize: 80, autoRecordHistory: false });
    const reset = resetArenaPreferences();
    expect(reset).toEqual(ARENA_PREFS_DEFAULTS);
    expect(loadArenaPreferences()).toEqual(ARENA_PREFS_DEFAULTS);
  });
});
