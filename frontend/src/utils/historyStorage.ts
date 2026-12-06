import { loadArenaPreferences } from './arenaPreferences';

export type ArenaType = 'sorting' | 'searching' | 'pathfinding' | 'dp' | 'trees';

export type LaneMetric = {
  name: string;
  comparisons: number;
  swaps?: number;
  steps?: number;
  timeMs: number;
  found?: boolean;
  pathLength?: number;
  rank?: number;
};

export type RaceHistoryEntry = {
  id: string;
  date: string;
  arenaType: ArenaType;
  winner: string;
  datasetSize: number;
  datasetType?: string;
  targetValue?: number;
  pathCost?: number;
  lanes: LaneMetric[];
  replayParams?: Record<string, string>;
  isSample?: boolean;
};

const HISTORY_KEY = 'algorace_history';

export function getHistory(): RaceHistoryEntry[] {
  try {
    const data = localStorage.getItem(HISTORY_KEY);
    return data ? JSON.parse(data) : [];
  } catch (err) {
    console.error('Failed to parse history from localStorage', err);
    return [];
  }
}

export function appendHistory(entry: RaceHistoryEntry): void {
  try {
    if (!entry.isSample && !loadArenaPreferences().autoRecordHistory) {
      return;
    }
    const history = getHistory();
    // Pre-sort lanes into ranked order by timeMs, comparisons
    const sortedLanes = entry.lanes.toSorted((a, b) => {
      if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
      return a.comparisons - b.comparisons;
    });

    const rankedLanes = sortedLanes.map((lane, index) => ({
      ...lane,
      rank: index + 1
    }));

    const enrichedEntry: RaceHistoryEntry = {
      ...entry,
      lanes: rankedLanes
    };

    // Prepend new history item so newest is first
    history.unshift(enrichedEntry);
    
    // Keep max 100 entries to prevent localStorage bloat
    if (history.length > 100) {
      history.length = 100;
    }

    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch (err) {
    console.error('Failed to save history to localStorage', err);
  }
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch (err) {
    console.error('Failed to clear history from localStorage', err);
  }
}

export function deleteHistoryEntry(id: string): RaceHistoryEntry[] {
  const current = getHistory();
  const next = current.filter((entry) => entry.id !== id);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch (err) {
    console.error('Failed to delete history entry from localStorage', err);
  }
  return next;
}

export function getHistoryStorageBytes(): number {
  try {
    const raw = localStorage.getItem(HISTORY_KEY) ?? '';
    return raw ? new Blob([raw]).size : 0;
  } catch {
    return 0;
  }
}

function buildSampleRuns(): RaceHistoryEntry[] {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();
  return [
    {
      id: 'sample-sorting-1',
      date: hoursAgo(1),
      arenaType: 'sorting',
      winner: 'Quick Sort',
      datasetSize: 80,
      datasetType: 'Random',
      isSample: true,
      replayParams: {
        page: 'sorting',
        algos: 'Quick Sort,Merge Sort,Insertion Sort',
        mode: 'Random',
        size: '80',
      },
      lanes: [
        { name: 'Quick Sort', comparisons: 520, swaps: 194, timeMs: 380, rank: 1 },
        { name: 'Merge Sort', comparisons: 568, swaps: 270, timeMs: 470, rank: 2 },
        { name: 'Insertion Sort', comparisons: 1620, swaps: 1580, timeMs: 910, rank: 3 },
      ],
    },
    {
      id: 'sample-sorting-2',
      date: hoursAgo(3),
      arenaType: 'sorting',
      winner: 'Radix Sort',
      datasetSize: 120,
      datasetType: 'Random',
      isSample: true,
      replayParams: {
        page: 'sorting',
        algos: 'Radix Sort,Quick Sort,Heap Sort',
        mode: 'Random',
        size: '120',
      },
      lanes: [
        { name: 'Radix Sort', comparisons: 480, swaps: 360, timeMs: 310, rank: 1 },
        { name: 'Quick Sort', comparisons: 860, swaps: 312, timeMs: 430, rank: 2 },
        { name: 'Heap Sort', comparisons: 1120, swaps: 498, timeMs: 560, rank: 3 },
      ],
    },
    {
      id: 'sample-searching-1',
      date: hoursAgo(5),
      arenaType: 'searching',
      winner: 'Binary Search',
      datasetSize: 64,
      datasetType: 'Sorted',
      targetValue: 47,
      isSample: true,
      replayParams: {
        page: 'searching',
        algos: 'Binary Search,Jump Search,Linear Search',
        mode: 'Sorted',
        size: '64',
        target: '47',
      },
      lanes: [
        { name: 'Binary Search', comparisons: 6, timeMs: 145, found: true, rank: 1 },
        { name: 'Jump Search', comparisons: 11, timeMs: 240, found: true, rank: 2 },
        { name: 'Linear Search', comparisons: 48, timeMs: 620, found: true, rank: 3 },
      ],
    },
    {
      id: 'sample-searching-2',
      date: hoursAgo(8),
      arenaType: 'searching',
      winner: 'Interpolation Search',
      datasetSize: 100,
      datasetType: 'Sorted',
      targetValue: 82,
      isSample: true,
      replayParams: {
        page: 'searching',
        algos: 'Interpolation Search,Binary Search',
        mode: 'Sorted',
        size: '100',
        target: '82',
      },
      lanes: [
        { name: 'Interpolation Search', comparisons: 3, timeMs: 110, found: true, rank: 1 },
        { name: 'Binary Search', comparisons: 7, timeMs: 165, found: true, rank: 2 },
      ],
    },
    {
      id: 'sample-pathfinding-1',
      date: hoursAgo(12),
      arenaType: 'pathfinding',
      winner: 'A* Search',
      datasetSize: 504,
      datasetType: 'Recursive Backtracker',
      pathCost: 38,
      isSample: true,
      replayParams: {
        page: 'pathfinding',
        algos: 'A* Search,Dijkstra,BFS',
        maze: 'Recursive Backtracker',
      },
      lanes: [
        { name: 'A* Search', comparisons: 0, steps: 86, pathLength: 38, timeMs: 290, rank: 1 },
        { name: 'Dijkstra', comparisons: 0, steps: 228, pathLength: 38, timeMs: 610, rank: 2 },
        { name: 'BFS', comparisons: 0, steps: 245, pathLength: 38, timeMs: 650, rank: 3 },
      ],
    },
    {
      id: 'sample-pathfinding-2',
      date: hoursAgo(18),
      arenaType: 'pathfinding',
      winner: 'Bidirectional BFS',
      datasetSize: 504,
      datasetType: 'Rooms',
      pathCost: 34,
      isSample: true,
      replayParams: {
        page: 'pathfinding',
        algos: 'Bidirectional BFS,BFS',
        maze: 'Rooms',
      },
      lanes: [
        { name: 'Bidirectional BFS', comparisons: 0, steps: 112, pathLength: 34, timeMs: 325, rank: 1 },
        { name: 'BFS', comparisons: 0, steps: 230, pathLength: 34, timeMs: 590, rank: 2 },
      ],
    },
  ];
}

export function loadSampleHistory(): RaceHistoryEntry[] {
  const existing = getHistory();
  const samples = buildSampleRuns();
  const sampleIds = new Set(samples.map((s) => s.id));
  const merged = [...samples, ...existing.filter((e) => !sampleIds.has(e.id))].slice(0, 100);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(merged));
  } catch (err) {
    console.error('Failed to save sample history to localStorage', err);
  }
  return merged;
}

export function clearSampleHistory(): RaceHistoryEntry[] {
  const remaining = getHistory().filter((e) => !e.isSample);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(remaining));
  } catch (err) {
    console.error('Failed to clear sample history from localStorage', err);
  }
  return remaining;
}

export function exportHistoryToJSON(): void {
  const history = getHistory();
  const jsonStr = JSON.stringify(history, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `algorace_benchmark_history_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function sanitizeCsvValue(val: unknown): string {
  const str = String(val ?? '');
  const escaped = str.replace(/"/g, '""');
  if (/^[=+\-@\t\r]/.test(escaped)) {
    return `"'${escaped}"`;
  }
  return `"${escaped}"`;
}

export function exportHistoryToCSV(): void {
  const history = getHistory();
  if (history.length === 0) return;

  const headers = ['ID', 'Date', 'Arena Type', 'Winner', 'Dataset Size', 'Dataset Type', 'Target Value', 'Path Cost', 'Lane Count'];
  const rows = history.map(e => [
    sanitizeCsvValue(e.id),
    sanitizeCsvValue(new Date(e.date).toLocaleString()),
    sanitizeCsvValue(e.arenaType),
    sanitizeCsvValue(e.winner),
    sanitizeCsvValue(e.datasetSize || 0),
    sanitizeCsvValue(e.datasetType || 'Default'),
    sanitizeCsvValue(e.targetValue ?? 'N/A'),
    sanitizeCsvValue(e.pathCost ?? 'N/A'),
    sanitizeCsvValue(e.lanes.length)
  ]);

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `algorace_benchmark_history_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importHistoryFromJSON(jsonText: string): boolean {
  try {
    const parsed = JSON.parse(jsonText);
    if (!Array.isArray(parsed)) return false;
    // Bound imported history to max 100 entries to prevent localStorage quota exhaustion
    localStorage.setItem(HISTORY_KEY, JSON.stringify(parsed.slice(0, 100)));
    return true;
  } catch (err) {
    console.error('Failed to import history JSON', err);
    return false;
  }
}
