export type PaletteThemeMode = 'dark' | 'light';
export type PaletteAccessibilityMode = 'default' | 'deuteranopia' | 'protanopia' | 'high-contrast';

export interface CanvasPalette {
  isLight: boolean;
  bg: string;
  grid: string;
  labelDefault: string;
  labelSpecial: string;
  // Bar / array visualizers (Sorting & Searching)
  barTop: string;
  barBot: string;
  barRim: string;
  compareTop: string;
  compareBot: string;
  sortedTop: string;
  sortedBot: string;
  pivotTop: string;
  pivotBot: string;
  heapTop: string;
  heapBot: string;
  mergeTop: string;
  mergeBot: string;
  searchVisitTop: string;
  searchVisitBot: string;
  specialCap: string;
  // Tree visualizer
  treeGrid: string;
  treeEdge: string;
  treeEmptyText: string;
  treeNode: string;
  treeNodeStroke: string;
  treeNodeText: string;
  treeActive: string;
  treeActiveStroke: string;
  treeHighlight: string;
  treeHighlightStroke: string;
  treeRed: string;
  treeRedStroke: string;
  treeBlack: string;
  treeBlackStroke: string;
  treeBalanceOk: string;
  treeBalanceWarn: string;
  // Pathfinding grid visualizer
  pathBg: string;
  pathGridLine: string;
  pathStates: Record<string, string>;
  pathHalos: {
    START: string;
    END: string;
    PATH: string;
    FRONTIER: string;
    FRONTIER_BACKWARD: string;
  };
  terrain: Record<number, string>;
  weightText: string;
}

const PALETTE_CACHE = new Map<string, CanvasPalette>();

export function resolveActivePaletteKeys(): {
  theme: PaletteThemeMode;
  accessibility: PaletteAccessibilityMode;
} {
  if (typeof document === 'undefined') {
    return { theme: 'dark', accessibility: 'default' };
  }
  const rawTheme = document.documentElement.dataset.theme;
  const rawA11y = document.documentElement.getAttribute('data-accessibility');
  const accessibility: PaletteAccessibilityMode =
    rawA11y === 'deuteranopia' || rawA11y === 'protanopia' || rawA11y === 'high-contrast'
      ? rawA11y
      : 'default';
  const theme: PaletteThemeMode = rawTheme === 'light' ? 'light' : 'dark';
  return { theme, accessibility };
}

export function getCanvasPalette(
  themeOverride?: PaletteThemeMode,
  accessibilityOverride?: PaletteAccessibilityMode
): CanvasPalette {
  const detected = resolveActivePaletteKeys();
  const theme = themeOverride ?? detected.theme;
  const accessibility = accessibilityOverride ?? detected.accessibility;
  const cacheKey = `${theme}:${accessibility}`;

  const cached = PALETTE_CACHE.get(cacheKey);
  if (cached) return cached;

  const isLight = theme === 'light' && accessibility !== 'high-contrast';

  const baseDark = {
    bg: '#0e1015',
    grid: 'rgba(255, 255, 255, 0.03)',
    labelDefault: 'rgba(243, 244, 246, 0.88)',
    labelSpecial: '#ffffff',
    barRim: 'rgba(255, 255, 255, 0.2)',
    specialCap: 'rgba(255, 255, 255, 0.9)',
    treeGrid: 'rgba(148, 163, 184, 0.06)',
    treeEdge: 'rgba(148, 163, 184, 0.45)',
    treeEmptyText: 'rgba(148, 163, 184, 0.7)',
    treeNode: '#1e293b',
    treeNodeStroke: '#64748b',
    treeNodeText: '#ffffff',
    pathBg: '#0b0b1e',
    pathGridLine: 'rgba(255, 255, 255, 0.035)',
    weightText: '#ffffff',
  };

  const baseLight = {
    bg: '#faf9f6',
    grid: 'rgba(20, 21, 24, 0.06)',
    labelDefault: '#141518',
    labelSpecial: '#141518',
    barRim: 'rgba(255, 255, 255, 0.45)',
    specialCap: 'rgba(255, 255, 255, 0.92)',
    treeGrid: 'rgba(20, 21, 24, 0.05)',
    treeEdge: 'rgba(100, 116, 139, 0.45)',
    treeEmptyText: 'rgba(91, 96, 105, 0.85)',
    treeNode: '#334155',
    treeNodeStroke: '#64748b',
    treeNodeText: '#ffffff',
    pathBg: '#f2f7ff',
    pathGridLine: 'rgba(0, 101, 145, 0.08)',
    weightText: '#ffffff',
  };

  const surface = isLight ? baseLight : baseDark;

  let palette: CanvasPalette;

  if (accessibility === 'deuteranopia') {
    // Okabe-Ito Red-Green Safe: Deep Blue idle, Orange compare, Bluish-Teal sorted, Purple pivot
    palette = {
      isLight,
      ...surface,
      barTop: '#0284c7',
      barBot: isLight ? '#0369a1' : '#0c4a6e',
      compareTop: '#f59e0b',
      compareBot: '#b45309',
      sortedTop: '#2dd4bf',
      sortedBot: '#009e73',
      pivotTop: '#e879f9',
      pivotBot: '#a21caf',
      heapTop: '#fde047',
      heapBot: '#ca8a04',
      mergeTop: '#7dd3fc',
      mergeBot: '#0284c7',
      searchVisitTop: '#56b4e9',
      searchVisitBot: '#0072b2',
      treeActive: '#e69f00',
      treeActiveStroke: '#fde047',
      treeHighlight: '#56b4e9',
      treeHighlightStroke: '#7dd3fc',
      treeRed: '#d55e00',
      treeRedStroke: '#fb923c',
      treeBlack: '#1e293b',
      treeBlackStroke: '#94a3b8',
      treeBalanceOk: '#009e73',
      treeBalanceWarn: '#e69f00',
      pathStates: {
        EMPTY: surface.pathBg,
        WALL: isLight ? '#cbd5e1' : '#1e1e31',
        START: '#009e73',
        END: '#d55e00',
        VISITED: isLight ? '#bae6fd' : '#0c4a6e',
        VISITED_FORWARD: isLight ? '#bae6fd' : '#0c4a6e',
        VISITED_BACKWARD: isLight ? '#f3e8ff' : '#701a75',
        FRONTIER: '#56b4e9',
        FRONTIER_FORWARD: '#56b4e9',
        FRONTIER_BACKWARD: '#cc79a7',
        PATH: '#f0e442',
      },
      pathHalos: {
        START: 'rgba(0, 158, 115, 0.35)',
        END: 'rgba(213, 94, 0, 0.38)',
        PATH: 'rgba(240, 228, 66, 0.42)',
        FRONTIER: 'rgba(86, 180, 233, 0.32)',
        FRONTIER_BACKWARD: 'rgba(204, 121, 167, 0.32)',
      },
      terrain: {
        3: '#e69f00',
        5: '#0072b2',
        8: '#009e73',
        15: '#64748b',
      },
    };
  } else if (accessibility === 'protanopia') {
    // Red-Blind Safe: Royal Blue idle, Bright Yellow compare, Cyan sorted, Amber Gold pivot
    palette = {
      isLight,
      ...surface,
      barTop: '#3b82f6',
      barBot: isLight ? '#1d4ed8' : '#1e3a8a',
      compareTop: '#fef08a',
      compareBot: '#eab308',
      sortedTop: '#22d3ee',
      sortedBot: '#0891b2',
      pivotTop: '#fbbf24',
      pivotBot: '#d97706',
      heapTop: '#a78bfa',
      heapBot: '#6d28d9',
      mergeTop: '#60a5fa',
      mergeBot: '#0072b2',
      searchVisitTop: '#38bdf8',
      searchVisitBot: '#0369a1',
      treeActive: '#eab308',
      treeActiveStroke: '#fef08a',
      treeHighlight: '#3b82f6',
      treeHighlightStroke: '#93c5fd',
      treeRed: '#d97706',
      treeRedStroke: '#fbbf24',
      treeBlack: '#1e293b',
      treeBlackStroke: '#94a3b8',
      treeBalanceOk: '#06b6d4',
      treeBalanceWarn: '#eab308',
      pathStates: {
        EMPTY: surface.pathBg,
        WALL: isLight ? '#cbd5e1' : '#1e1e31',
        START: '#06b6d4',
        END: '#eab308',
        VISITED: isLight ? '#dbeafe' : '#172554',
        VISITED_FORWARD: isLight ? '#dbeafe' : '#172554',
        VISITED_BACKWARD: isLight ? '#ede9fe' : '#312e81',
        FRONTIER: '#3b82f6',
        FRONTIER_FORWARD: '#3b82f6',
        FRONTIER_BACKWARD: '#8b5cf6',
        PATH: '#fef08a',
      },
      pathHalos: {
        START: 'rgba(6, 182, 212, 0.36)',
        END: 'rgba(234, 179, 8, 0.4)',
        PATH: 'rgba(254, 240, 138, 0.45)',
        FRONTIER: 'rgba(59, 130, 246, 0.34)',
        FRONTIER_BACKWARD: 'rgba(139, 92, 246, 0.34)',
      },
      terrain: {
        3: '#ca8a04',
        5: '#0284c7',
        8: '#0891b2',
        15: '#64748b',
      },
    };
  } else if (accessibility === 'high-contrast') {
    // WCAG AAA Maximum Contrast: Pure black field, Slate-White idle, Yellow compare, Magenta swap/pivot, Cyan sorted
    palette = {
      isLight: false,
      bg: '#000000',
      grid: 'rgba(255, 255, 255, 0.14)',
      labelDefault: '#ffffff',
      labelSpecial: '#ffffff',
      barTop: '#e2e8f0',
      barBot: '#94a3b8',
      barRim: '#ffffff',
      compareTop: '#ffff00',
      compareBot: '#eab308',
      sortedTop: '#00ffff',
      sortedBot: '#06b6d4',
      pivotTop: '#ff00ff',
      pivotBot: '#c026d3',
      heapTop: '#ff9e00',
      heapBot: '#ea580c',
      mergeTop: '#38bdf8',
      mergeBot: '#0284c7',
      searchVisitTop: '#ff00ff',
      searchVisitBot: '#a21caf',
      specialCap: '#ffffff',
      treeGrid: 'rgba(255, 255, 255, 0.14)',
      treeEdge: 'rgba(255, 255, 255, 0.78)',
      treeEmptyText: '#e2e8f0',
      treeNode: '#111827',
      treeNodeStroke: '#ffffff',
      treeNodeText: '#ffffff',
      treeActive: '#ffff00',
      treeActiveStroke: '#ffffff',
      treeHighlight: '#00ffff',
      treeHighlightStroke: '#ffffff',
      treeRed: '#ff00ff',
      treeRedStroke: '#ffffff',
      treeBlack: '#000000',
      treeBlackStroke: '#ffffff',
      treeBalanceOk: '#00ffff',
      treeBalanceWarn: '#ffff00',
      pathBg: '#000000',
      pathGridLine: 'rgba(255, 255, 255, 0.18)',
      pathStates: {
        EMPTY: '#000000',
        WALL: '#ffffff',
        START: '#00ffff',
        END: '#ff00ff',
        VISITED: '#1e3a8a',
        VISITED_FORWARD: '#1e3a8a',
        VISITED_BACKWARD: '#581c87',
        FRONTIER: '#38bdf8',
        FRONTIER_FORWARD: '#38bdf8',
        FRONTIER_BACKWARD: '#e879f9',
        PATH: '#ffff00',
      },
      pathHalos: {
        START: 'rgba(0, 255, 255, 0.45)',
        END: 'rgba(255, 0, 255, 0.45)',
        PATH: 'rgba(255, 255, 0, 0.5)',
        FRONTIER: 'rgba(56, 189, 248, 0.4)',
        FRONTIER_BACKWARD: 'rgba(232, 121, 249, 0.4)',
      },
      terrain: {
        3: '#ff9e00',
        5: '#38bdf8',
        8: '#00ff88',
        15: '#94a3b8',
      },
      weightText: '#000000',
    };
  } else {
    // Standard AlgoRace Palette
    palette = {
      isLight,
      ...surface,
      barTop: '#6366f1',
      barBot: isLight ? '#4338ca' : '#312e81',
      compareTop: '#fbbf24',
      compareBot: '#d97706',
      sortedTop: '#34d399',
      sortedBot: '#059669',
      pivotTop: '#f472b6',
      pivotBot: '#be185d',
      heapTop: '#fb923c',
      heapBot: '#ea580c',
      mergeTop: '#38bdf8',
      mergeBot: '#0284c7',
      searchVisitTop: '#a855f7',
      searchVisitBot: '#7e22ce',
      treeActive: '#f59e0b',
      treeActiveStroke: '#fbbf24',
      treeHighlight: '#2563eb',
      treeHighlightStroke: '#60a5fa',
      treeRed: '#ef4444',
      treeRedStroke: '#f87171',
      treeBlack: '#1e293b',
      treeBlackStroke: '#64748b',
      treeBalanceOk: '#10b981',
      treeBalanceWarn: '#ef4444',
      pathStates: {
        EMPTY: surface.pathBg,
        WALL: isLight ? '#dae2fd' : '#1e1e31',
        START: '#10b981',
        END: '#ff0055',
        VISITED: isLight ? '#c0e8ff' : '#1e1b4b',
        VISITED_FORWARD: isLight ? '#c0e8ff' : '#1e1b4b',
        VISITED_BACKWARD: isLight ? '#e9d5ff' : '#4c1d95',
        FRONTIER: '#0ea5e9',
        FRONTIER_FORWARD: '#0ea5e9',
        FRONTIER_BACKWARD: '#a855f7',
        PATH: '#ffd166',
      },
      pathHalos: {
        START: 'rgba(16, 185, 129, 0.35)',
        END: 'rgba(255, 0, 85, 0.35)',
        PATH: 'rgba(255, 209, 102, 0.4)',
        FRONTIER: 'rgba(14, 165, 233, 0.3)',
        FRONTIER_BACKWARD: 'rgba(168, 85, 247, 0.3)',
      },
      terrain: {
        3: '#d97706',
        5: '#0284c7',
        8: '#16a34a',
        15: '#64748b',
      },
    };
  }

  PALETTE_CACHE.set(cacheKey, palette);
  return palette;
}
