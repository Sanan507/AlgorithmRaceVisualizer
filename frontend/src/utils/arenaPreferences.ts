export interface ArenaPreferences {
  defaultSpeed: number;
  defaultArraySize: number;
  autoRecordHistory: boolean;
}

const STORAGE_KEY = 'algorace_arena_prefs_v1';

export const ARENA_PREFS_DEFAULTS: ArenaPreferences = {
  defaultSpeed: 6,
  defaultArraySize: 30,
  autoRecordHistory: true,
};

function clampSpeed(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return ARENA_PREFS_DEFAULTS.defaultSpeed;
  return Math.min(10, Math.max(1, Math.round(num)));
}

function clampArraySize(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return ARENA_PREFS_DEFAULTS.defaultArraySize;
  return Math.min(150, Math.max(10, Math.round(num)));
}

function normalizePrefs(raw: Partial<ArenaPreferences> | null | undefined): ArenaPreferences {
  return {
    defaultSpeed: clampSpeed(raw?.defaultSpeed ?? ARENA_PREFS_DEFAULTS.defaultSpeed),
    defaultArraySize: clampArraySize(raw?.defaultArraySize ?? ARENA_PREFS_DEFAULTS.defaultArraySize),
    autoRecordHistory:
      typeof raw?.autoRecordHistory === 'boolean'
        ? raw.autoRecordHistory
        : ARENA_PREFS_DEFAULTS.autoRecordHistory,
  };
}

export function loadArenaPreferences(): ArenaPreferences {
  try {
    if (typeof localStorage === 'undefined') {
      return { ...ARENA_PREFS_DEFAULTS };
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...ARENA_PREFS_DEFAULTS };
    return normalizePrefs(JSON.parse(raw) as Partial<ArenaPreferences>);
  } catch {
    return { ...ARENA_PREFS_DEFAULTS };
  }
}

export function saveArenaPreferences(patch: Partial<ArenaPreferences>): ArenaPreferences {
  const current = loadArenaPreferences();
  const next = normalizePrefs({ ...current, ...patch });
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage write errors
  }
  return next;
}

export function resetArenaPreferences(): ArenaPreferences {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore storage remove errors
  }
  return { ...ARENA_PREFS_DEFAULTS };
}
