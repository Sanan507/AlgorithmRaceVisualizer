import { describe, expect, it } from 'vitest';
import { getStepDetails } from './stepExplainer';

describe('stepExplainer', () => {
  it('explains Shell Sort gapped comparisons with exact gap distance', () => {
    const details = getStepDetails(
      'Shell Sort',
      {
        array: [50, 12, 80, 34, 19, 44],
        highlight: [1, 5],
        comparisons: 4,
        swaps: 1,
        timeMs: 0.042,
      },
      {
        array: [50, 12, 80, 34, 19, 44],
        comparisons: 3,
        swaps: 1,
      },
      4,
      20
    );

    expect(details.badge).toBe('Gap = 4');
    expect(details.action).toContain('gap-4');
    expect(details.reason).toContain('stride 4');
    expect(details.metrics.find((m) => m.label === 'Elapsed')?.value).toBe('42.0 µs');
  });

  it('explains Counting Sort bucket tally vs positional write', () => {
    const tally = getStepDetails(
      'Counting Sort',
      { array: [4, 2, 7, 1], highlight: [2], comparisons: 0, swaps: 3, timeMs: 0.015 },
      { array: [4, 2, 7, 1], comparisons: 0, swaps: 2 },
      3,
      12
    );
    expect(tally.badge).toBe('Frequency Tally');
    expect(tally.action).toContain('7');

    const write = getStepDetails(
      'Counting Sort',
      { array: [1, 2, 7, 1], highlight: [0], comparisons: 0, swaps: 6, timeMs: 0.025 },
      { array: [4, 2, 7, 1], comparisons: 0, swaps: 5 },
      6,
      12
    );
    expect(write.badge).toBe('Bucket Write');
    expect(write.action).toContain('Placed 1');
  });

  it('explains Ternary Search three-way bounds cleanly', () => {
    const details = getStepDetails(
      'Ternary Search',
      {
        array: [10, 20, 30, 40, 50, 60, 70, 80, 90],
        highlight: [0, 2, 5, 8],
        comparisons: 2,
        timeMs: 0.012,
      },
      null,
      2,
      5,
      70
    );

    expect(details.badge).toBe('Three-Way Split');
    expect(details.action).toContain('m1=2 (30)');
    expect(details.action).toContain('m2=5 (60)');
    expect(details.reason).toContain('[6..8]');
  });

  it('computes A* Manhattan heuristic distance from grid END cell', () => {
    const details = getStepDetails(
      'A* Search',
      {
        grid: [
          ['START', 'VISITED', 'EMPTY', 'EMPTY'],
          ['EMPTY', 'VISITED', 'FRONTIER', 'END'],
        ],
        steps: 2,
        timeMs: 0.12,
        status: 'Running',
      },
      {
        grid: [
          ['START', 'VISITED', 'EMPTY', 'EMPTY'],
          ['EMPTY', 'EMPTY', 'FRONTIER', 'END'],
        ],
      },
      2,
      10
    );

    expect(details.badge).toBe('f = g + h');
    expect(details.action).toContain('(1, 1)');
    expect(details.reason).toContain('h = 2');
    expect(details.metrics.find((m) => m.label === 'Heuristic h')?.value).toBe('2');
  });
});
