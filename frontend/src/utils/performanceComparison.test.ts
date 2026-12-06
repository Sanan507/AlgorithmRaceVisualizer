import { describe, expect, it } from 'vitest';
import type { CatalogResponse, RaceResponse } from '../models/types';
import {
  buildComparisonCsv,
  computeCalibratedDomain,
  computeComparisonInsights,
  computeLaneMetrics,
  computeParetoFrontier,
  computeSortednessPct,
  computeTrajectorySeries,
  formatDurationMs,
  getWinnerExplanation,
  rankLanes,
} from './performanceComparison';

const mockCatalog: CatalogResponse = {
  sortingAlgorithms: ['Quick Sort', 'Bubble Sort'],
  searchingAlgorithms: ['Binary Search', 'Linear Search'],
  pathfindingAlgorithms: ['A* Search', 'BFS'],
  datasetTypes: ['Random'],
  mazeTypes: ['Recursive Backtracker'],
  complexity: {
    'Quick Sort': { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n²)', space: 'O(log n)', theory: '', pseudocode: '' },
    'Bubble Sort': { best: 'O(n)', average: 'O(n²)', worst: 'O(n²)', space: 'O(1)', theory: '', pseudocode: '' },
    'Binary Search': { best: 'O(1)', average: 'O(log n)', worst: 'O(log n)', space: 'O(1)', theory: '', pseudocode: '' },
    'Linear Search': { best: 'O(1)', average: 'O(n)', worst: 'O(n)', space: 'O(1)', theory: '', pseudocode: '' },
    'A* Search': { best: 'O(E)', average: 'O(E)', worst: 'O(V+E)', space: 'O(V)', theory: '', pseudocode: '' },
    BFS: { best: 'O(V+E)', average: 'O(V+E)', worst: 'O(V+E)', space: 'O(V)', theory: '', pseudocode: '' },
  },
};

function makeFrame(overrides: Record<string, unknown>) {
  return {
    frame: 0,
    array: [1, 2, 3, 4],
    highlight: [],
    sortedBoundary: 0,
    pivotIndex: -1,
    mergeRegionStart: -1,
    mergeRegionEnd: -1,
    heapBoundary: -1,
    comparisons: 0,
    swaps: 0,
    timeMs: 0,
    done: false,
    status: 'READY',
    foundIndex: null,
    searchPath: [],
    grid: null,
    path: [],
    steps: 0,
    pathFound: false,
    ...overrides,
  };
}

describe('performanceComparison utilities', () => {
  it('formats durations cleanly across microsecond, sub-millisecond, millisecond, and second ranges', () => {
    expect(formatDurationMs(0)).toBe('0 ms');
    expect(formatDurationMs(0.00425)).toBe('4.25 µs');
    expect(formatDurationMs(0.456)).toBe('456.0 µs');
    expect(formatDurationMs(4.2)).toBe('4.200 ms');
    expect(formatDurationMs(18)).toBe('18.00 ms');
    expect(formatDurationMs(420.5)).toBe('420.5 ms');
    expect(formatDurationMs(1420)).toBe('1.42 s');
  });

  it('ranks searching lanes with found targets ahead of failed lanes even with lower timeMs', () => {
    const response: RaceResponse = {
      type: 'searching',
      dataset: [1, 2, 3, 4, 5, 6, 7, 8],
      target: 7,
      walls: null,
      winner: 'Binary Search',
      lanes: [
        {
          name: 'Linear Search',
          complexity: 'O(n)',
          complexityInfo: mockCatalog.complexity['Linear Search'],
          frames: [makeFrame({ comparisons: 2, foundIndex: -1, timeMs: 0, done: true })],
          stats: { comparisons: 2, swaps: 0, steps: 2, timeMs: 0, found: false, foundIndex: null },
        },
        {
          name: 'Binary Search',
          complexity: 'O(log n)',
          complexityInfo: mockCatalog.complexity['Binary Search'],
          frames: [makeFrame({ comparisons: 3, foundIndex: 6, timeMs: 1, done: true })],
          stats: { comparisons: 3, swaps: 0, steps: 3, timeMs: 1, found: true, foundIndex: 6 },
        },
      ],
    };

    const metrics = computeLaneMetrics(response, undefined, 'searching', mockCatalog, true);
    const ranked = rankLanes(metrics, 'searching', response.winner, true, false);
    expect(ranked[0].name).toBe('Binary Search');
    expect(ranked[0].isWinner).toBe(true);
    expect(ranked[1].isWinner).toBe(false);
    expect(ranked[0].complexityRatio).toBe(1);
  });

  it('computes optimality, selectivity, bidirectional frontier counts, and pathfinding trajectories', () => {
    const response: RaceResponse = {
      type: 'pathfinding',
      dataset: null,
      target: null,
      walls: [
        [false, false],
        [false, false],
      ],
      weights: [
        [1, 5],
        [3, 1],
      ],
      winner: 'A* Search',
      lanes: [
        {
          name: 'A* Search',
          complexity: 'O(E)',
          complexityInfo: mockCatalog.complexity['A* Search'],
          frames: [
            makeFrame({
              frame: 0,
              grid: [
                ['VISITED_FORWARD', 'FRONTIER_FORWARD'],
                ['EMPTY', 'EMPTY'],
              ],
            }),
            makeFrame({
              frame: 1,
              grid: [
                ['VISITED_FORWARD', 'FRONTIER_FORWARD'],
                ['FRONTIER_BACKWARD', 'PATH'],
              ],
              path: [
                { row: 0, col: 0 },
                { row: 1, col: 0 },
                { row: 1, col: 1 },
              ],
              pathFound: true,
              done: true,
              timeMs: 2,
            }),
          ],
          stats: { comparisons: 0, swaps: 0, steps: 3, timeMs: 2, found: false, foundIndex: null, pathFound: true },
        },
      ],
    };

    const metrics = computeLaneMetrics(response, [response.lanes[0].frames[1]], 'pathfinding', mockCatalog, true);
    expect(metrics[0].nodesVisited).toBe(2);
    expect(metrics[0].frontierSize).toBe(2);
    expect(metrics[0].pathCost).toBe(5);
    expect(metrics[0].pathLength).toBe(3);
    expect(metrics[0].optimalityPct).toBe(100);
    expect(metrics[0].selectivityPct).toBe(100);

    const ranked = rankLanes(metrics, 'pathfinding', response.winner, true, false);
    const series = computeTrajectorySeries(response, [response.lanes[0].frames[1]], 'pathfinding', ranked, true);
    expect(series[0].points.length).toBe(2);
    expect(series[0].points[0].tertiaryY).toBe(1); // visited
    expect(series[0].points[0].primaryY).toBe(1);  // frontier at step 0

    const insights = computeComparisonInsights(ranked, 'pathfinding', 'A* Search', true, false, 4);
    expect(insights.badge).toBe('SOLO RUN');
    expect(insights.primaryEdge).toContain('Cost 5');
  });

  it('computes array sortedness percentage and non-dominated Pareto frontier accurately', () => {
    expect(computeSortednessPct([1, 2, 3, 4])).toBe(100);
    expect(computeSortednessPct([4, 3, 2, 1])).toBe(0);
    expect(computeSortednessPct([1, 3, 2, 4])).toBe(67);

    const pts = [
      { id: 'A', x: 10, y: 20 },
      { id: 'B', x: 20, y: 25 }, // dominated by A
      { id: 'C', x: 18, y: 10 }, // Pareto-optimal (better Y)
    ];
    const frontier = computeParetoFrontier(pts);
    expect(frontier.map((p) => p.id)).toEqual(['A', 'C']);
  });

  it('builds formula-safe CSV without emojis and with dynamic grid size', () => {
    const response: RaceResponse = {
      type: 'pathfinding',
      dataset: null,
      target: null,
      walls: Array.from({ length: 10 }, () => Array(12).fill(false)),
      winner: '=BFS',
      lanes: [
        {
          name: '=BFS',
          complexity: 'O(V+E)',
          complexityInfo: mockCatalog.complexity.BFS,
          frames: [makeFrame({ pathFound: true, done: true, path: [{ r: 0, c: 0 }], timeMs: 3 })],
          stats: { comparisons: 0, swaps: 0, steps: 1, timeMs: 3, found: false, foundIndex: null, pathFound: true },
        },
        {
          name: 'A* Search',
          complexity: 'O(E)',
          complexityInfo: mockCatalog.complexity['A* Search'],
          frames: [makeFrame({ pathFound: true, done: true, path: [{ r: 0, c: 0 }], timeMs: 4 })],
          stats: { comparisons: 0, swaps: 0, steps: 1, timeMs: 4, found: false, foundIndex: null, pathFound: true },
        },
      ],
    };

    const metrics = computeLaneMetrics(response, undefined, 'pathfinding', mockCatalog, true);
    const csv = buildComparisonCsv({
      type: 'pathfinding',
      laneData: metrics,
      datasetType: 'Rooms',
      datasetSize: 120,
      gridDims: { rows: 10, cols: 12, totalCells: 120 },
      winner: '=BFS',
      isCompleted: true,
    });

    expect(csv).toContain('"10x12 (120 cells)"');
    expect(csv).toContain('"\'=BFS"');
    expect(csv).not.toContain('🏆');
    expect(getWinnerExplanation('Bidirectional BFS', 'pathfinding')).toContain('simultaneously');
    expect(getWinnerExplanation('Radix Sort', 'sorting')).toContain('digit-by-digit');
    expect(getWinnerExplanation('Interpolation Search', 'searching')).toContain('O(log log N)');
  });

  it('calibrates Auto vs 0-Origin domains across wide, clustered, and sub-ms search ranges', () => {
    const wideAuto = computeCalibratedDomain([45, 220], true, false);
    const wideZero = computeCalibratedDomain([45, 220], false, false);
    expect(wideZero.min).toBe(0);
    expect(wideZero.isZoomed).toBe(false);
    expect(wideAuto.min).toBeGreaterThan(0);
    expect(wideAuto.isZoomed).toBe(true);

    const subMsAuto = computeCalibratedDomain([0.018, 0.045], true, true);
    const subMsZero = computeCalibratedDomain([0.018, 0.045], false, true);
    expect(subMsZero.min).toBe(0);
    expect(subMsZero.max).toBeLessThan(0.1);
    expect(subMsAuto.min).toBeGreaterThan(0);
    expect(subMsAuto.max).toBeLessThan(0.1);
    expect(subMsAuto.isZoomed).toBe(true);
  });
});
