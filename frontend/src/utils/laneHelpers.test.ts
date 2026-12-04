import { describe, expect, it } from 'vitest';
import {
  lanesMatchAlgorithms,
  MAX_PARALLEL_LANES,
  parseUrlAlgorithms,
  resizeAlgorithmLanes,
} from './laneHelpers';
import type { RaceResponse } from '../models/types';

const SORT_CATALOG = [
  'Bubble Sort',
  'Selection Sort',
  'Insertion Sort',
  'Merge Sort',
  'Quick Sort',
  'Heap Sort',
  'Comb Sort',
];

describe('laneHelpers', () => {
  it('grows lanes by preserving existing selections and picking unused catalog algorithms', () => {
    const next = resizeAlgorithmLanes(['Bubble Sort', 'Quick Sort'], 4, SORT_CATALOG);
    expect(next).toEqual(['Bubble Sort', 'Quick Sort', 'Selection Sort', 'Insertion Sort']);
  });

  it('shrinks lanes cleanly down to 1 and clamps above MAX_PARALLEL_LANES', () => {
    expect(resizeAlgorithmLanes(['Bubble Sort', 'Quick Sort', 'Merge Sort'], 1, SORT_CATALOG)).toEqual([
      'Bubble Sort',
    ]);
    expect(resizeAlgorithmLanes(['Bubble Sort'], 0, SORT_CATALOG)).toEqual(['Bubble Sort']);
    expect(resizeAlgorithmLanes(['Bubble Sort'], 99, SORT_CATALOG)).toHaveLength(MAX_PARALLEL_LANES);
  });

  it('cycles catalog entries if catalog has fewer items than requested', () => {
    const smallCatalog = ['BFS', 'DFS'];
    expect(resizeAlgorithmLanes(['BFS'], 2, smallCatalog)).toEqual(['BFS', 'DFS']);
  });

  it('matches response lanes against selected algorithms in order', () => {
    const mockResponse: RaceResponse = {
      type: 'sorting',
      dataset: [3, 1, 2],
      target: null,
      walls: null,
      weights: null,
      winner: null,
      lanes: [
        {
          name: 'Bubble Sort',
          complexity: 'O(n^2)',
          complexityInfo: { best: 'O(n)', average: 'O(n^2)', worst: 'O(n^2)', space: 'O(1)', theory: '', pseudocode: '' },
          frames: [],
          stats: { comparisons: 0, swaps: 0, steps: 0, timeMs: 0, found: false, foundIndex: null },
        },
        {
          name: 'Quick Sort',
          complexity: 'O(n log n)',
          complexityInfo: { best: 'O(n log n)', average: 'O(n log n)', worst: 'O(n^2)', space: 'O(log n)', theory: '', pseudocode: '' },
          frames: [],
          stats: { comparisons: 0, swaps: 0, steps: 0, timeMs: 0, found: false, foundIndex: null },
        },
      ],
    };

    expect(lanesMatchAlgorithms(mockResponse, ['Bubble Sort', 'Quick Sort'])).toBe(true);
    expect(lanesMatchAlgorithms(mockResponse, ['Bubble Sort', 'Quick Sort', 'Merge Sort'])).toBe(false);
    expect(lanesMatchAlgorithms(mockResponse, ['Quick Sort', 'Bubble Sort'])).toBe(false);
  });

  it('parses dynamic URL algorithms while filtering invalid entries and capping at MAX_PARALLEL_LANES', () => {
    const parsed = parseUrlAlgorithms(
      ['Quick Sort', 'Unknown Sort', 'Merge Sort', 'Heap Sort', 'Comb Sort', 'Selection Sort', 'Bubble Sort', 'Insertion Sort'],
      ['Bubble Sort', 'Quick Sort'],
      SORT_CATALOG
    );
    expect(parsed).toEqual([
      'Quick Sort',
      'Merge Sort',
      'Heap Sort',
      'Comb Sort',
      'Selection Sort',
      'Bubble Sort',
    ]);
    expect(parseUrlAlgorithms(['Invalid'], ['Bubble Sort', 'Quick Sort'], SORT_CATALOG)).toEqual([
      'Bubble Sort',
      'Quick Sort',
    ]);
  });
});
