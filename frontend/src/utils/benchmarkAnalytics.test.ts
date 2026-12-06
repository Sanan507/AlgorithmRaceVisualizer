import { describe, expect, it } from 'vitest';
import {
  buildArenaLaunchUrl,
  buildAsymptoticScalingSeries,
  buildBenchmarkAnalytics,
  buildModalLaneTelemetry,
  buildMultiAlgoComparisonSeries,
  buildReplayUrl,
  buildRunComparisonDiff,
  evalAsymptoticOps,
  getArenaLabel,
  getArenaWorkMeta,
  isCompetitiveArena,
} from './benchmarkAnalytics';
import type { RaceHistoryEntry } from './historyStorage';
import { algoDatabase } from '../data/algoDatabase';

const SAMPLE_ENTRIES: RaceHistoryEntry[] = [
  {
    id: 'run-1',
    date: '2026-12-01T10:00:00Z',
    arenaType: 'sorting',
    winner: 'Quick Sort',
    datasetSize: 100,
    datasetType: 'random',
    lanes: [
      { name: 'Quick Sort', comparisons: 640, swaps: 210, timeMs: 420, rank: 1 },
      { name: 'Merge Sort', comparisons: 710, swaps: 320, timeMs: 510, rank: 2 },
    ],
  },
  {
    id: 'run-2',
    date: '2026-12-02T10:00:00Z',
    arenaType: 'pathfinding',
    winner: 'A* Search',
    datasetSize: 504,
    datasetType: 'maze',
    lanes: [
      { name: 'A* Search', comparisons: 0, steps: 78, timeMs: 310, rank: 1 },
      { name: 'BFS', comparisons: 0, steps: 215, timeMs: 680, rank: 2 },
    ],
  },
  {
    id: 'run-3',
    date: '2026-12-03T10:00:00Z',
    arenaType: 'sorting',
    winner: 'Quick Sort',
    datasetSize: 200,
    datasetType: 'nearly-sorted',
    lanes: [
      { name: 'Quick Sort', comparisons: 1120, swaps: 310, timeMs: 580, rank: 1 },
      { name: 'Heap Sort', comparisons: 1490, swaps: 590, timeMs: 790, rank: 2 },
    ],
  },
];

describe('benchmarkAnalytics', () => {
  it('returns clean zeroed summary when history is empty', () => {
    const summary = buildBenchmarkAnalytics([]);
    expect(summary.totalRuns).toBe(0);
    expect(summary.topWinner).toBe('None');
    expect(summary.topArenaLabel).toBe('None');
    expect(summary.winners).toEqual([]);
    expect(summary.trajectory).toEqual([]);
    expect(summary.arenas.every((a) => a.count === 0)).toBe(true);
  });

  it('aggregates winner dominance, mean execution time, and chronological trajectory', () => {
    const summary = buildBenchmarkAnalytics(SAMPLE_ENTRIES);
    expect(summary.totalRuns).toBe(3);
    expect(summary.topWinner).toBe('Quick Sort');
    expect(summary.topWinnerWins).toBe(2);
    expect(summary.avgDatasetSize).toBe(268);
    expect(summary.meanWinnerTimeMs).toBe(436.7);
    expect(summary.fastestWinnerTimeMs).toBe(310);
    expect(summary.topArenaLabel).toBe('Sorting');

    expect(summary.winners[0]).toEqual({
      name: 'Quick Sort',
      wins: 2,
      sharePct: 67,
      avgTimeMs: 500,
      avgDatasetSize: 150,
    });
    expect(summary.trajectory.map((p) => p.id)).toEqual(['run-1', 'run-2', 'run-3']);
    expect(summary.trajectory[1].winnerWorkUnits).toBe(78);
  });

  it('maps lane metrics in sorted podium order with proper work label', () => {
    const modalData = buildModalLaneTelemetry(SAMPLE_ENTRIES[1]);
    expect(modalData).toHaveLength(2);
    expect(modalData[0]).toEqual({
      name: 'A* Search',
      timeMs: 310,
      workUnits: 78,
      workLabel: 'steps',
      rank: 1,
      isWinner: true,
    });
    expect(getArenaLabel('dp')).toBe('Dynamic Prog');
  });

  it('builds normalized log-scale asymptotic growth series for Quick Sort bounds', () => {
    const series = buildAsymptoticScalingSeries('O(N log N)', 'O(N log N)', 'O(N²)');
    expect(series).toHaveLength(5);
    expect(series[0].n).toBe(16);
    expect(series[4].n).toBe(4096);
    expect(series[4].worstNorm).toBeCloseTo(1, 3);
    expect(series[4].avgNorm).toBeLessThan(series[4].worstNorm);
    expect(series[4].avgOps).toBe(4096 * 12);
  });

  it('computes P50, P95, win-rate leader, and per-lane algorithmStats', () => {
    const summary = buildBenchmarkAnalytics(SAMPLE_ENTRIES);
    // Winner times sorted: [310, 420, 580] -> P50 = 420, P95 = 580
    expect(summary.medianWinnerTimeMs).toBe(420);
    expect(summary.p95WinnerTimeMs).toBe(580);
    expect(summary.meanWorkPerElement).toBeGreaterThan(0);

    const quickStat = summary.algorithmStats.find((s) => s.name === 'Quick Sort');
    expect(quickStat).toEqual({
      name: 'Quick Sort',
      wins: 2,
      appearances: 2,
      winRatePct: 100,
      avgTimeMs: 500,
      avgWorkUnits: 880,
      avgDatasetSize: 150,
    });
    expect(summary.winRateLeader?.name).toBe('Quick Sort');
  });

  it('evaluates distinct asymptotic growth rates across algorithm expressions', () => {
    const n = 1024;
    const shell = evalAsymptoticOps('O(N^1.3)', n);
    const ternary = evalAsymptoticOps('O(log3 N)', n);
    const bellman = evalAsymptoticOps('O(V·E)', n);
    const radix = evalAsymptoticOps('O(N·K)', n);

    expect(ternary).toBeLessThan(radix);
    expect(radix).toBeLessThan(shell);
    expect(shell).toBeLessThan(bellman);
    expect(Math.round(shell)).toBe(Math.round(Math.pow(1024, 1.3)));
  });

  it('builds multi-algorithm head-to-head comparison series', () => {
    const res = buildMultiAlgoComparisonSeries([
      algoDatabase['Quick Sort'],
      algoDatabase['Bubble Sort'],
      algoDatabase['Radix Sort'],
    ]);
    expect(res.scales).toHaveLength(5);
    expect(res.series).toHaveLength(3);
    expect(res.series[1].points[4].ops).toBe(4096 * 4096);
    expect(res.series[0].points[4].norm).toBeLessThan(res.series[1].points[4].norm);
  });

  it('builds replay and arena launch URLs preserving search params and hash', () => {
    const replayWithParams = buildReplayUrl(
      {
        ...SAMPLE_ENTRIES[0],
        replayParams: {
          page: 'sorting',
          algos: 'Quick Sort,Merge Sort',
          size: '100',
        },
      },
      'https://algorace.test',
      '/',
    );
    expect(replayWithParams).toBe(
      'https://algorace.test/?page=sorting&algos=Quick+Sort%2CMerge+Sort&size=100#sorting',
    );

    const replayFallback = buildReplayUrl(SAMPLE_ENTRIES[1], 'https://algorace.test', '/');
    expect(replayFallback).toContain('page=pathfinding');
    expect(replayFallback).toContain('algos=A*+Search%2CBFS');
    expect(replayFallback.endsWith('#pathfinding')).toBe(true);

    const launchUrl = buildArenaLaunchUrl(
      'sorting',
      ['Quick Sort', 'Heap Sort'],
      'https://algorace.test',
      '/',
    );
    expect(launchUrl).toBe(
      'https://algorace.test/?page=sorting&algos=Quick+Sort%2CHeap+Sort#sorting',
    );
  });

  it('builds side-by-side run comparison diff with shared lanes and delta summary', () => {
    const diff = buildRunComparisonDiff(SAMPLE_ENTRIES[0], SAMPLE_ENTRIES[2]);
    expect(diff.winnerTimeAMs).toBe(420);
    expect(diff.winnerTimeBMs).toBe(580);
    expect(diff.winnerDeltaMs).toBe(160);
    expect(diff.sizeDelta).toBe(100);
    expect(diff.summaryText).toBe('Run B finished 160 ms slower than Run A');
    expect(diff.sharedLanes).toEqual([
      {
        name: 'Quick Sort',
        timeAMs: 420,
        timeBMs: 580,
        deltaMs: 160,
        workA: 640,
        workB: 1120,
      },
    ]);
  });

  it('computes medianWorkUnits and exposes arena competition & work metadata', () => {
    const empty = buildBenchmarkAnalytics([]);
    expect(empty.medianWorkUnits).toBe(0);

    // SAMPLE_ENTRIES winner works: [640, 78, 1120] -> sorted [78, 640, 1120] -> median 640
    const summary = buildBenchmarkAnalytics(SAMPLE_ENTRIES);
    expect(summary.medianWorkUnits).toBe(640);

    expect(isCompetitiveArena('sorting')).toBe(true);
    expect(isCompetitiveArena('searching')).toBe(true);
    expect(isCompetitiveArena('pathfinding')).toBe(true);
    expect(isCompetitiveArena('dp')).toBe(false);
    expect(isCompetitiveArena('trees')).toBe(false);

    expect(getArenaWorkMeta('sorting').plural).toBe('comparisons');
    expect(getArenaWorkMeta('searching').plural).toBe('probes');
    expect(getArenaWorkMeta('pathfinding').plural).toBe('cells explored');
    expect(getArenaWorkMeta('dp').plural).toBe('steps');
    expect(getArenaWorkMeta('trees').plural).toBe('steps');
  });

  it('preserves sub-millisecond 4-decimal precision across percentiles, averages, and run diffs', () => {
    const subMsEntries: RaceHistoryEntry[] = [
      {
        id: 'sub-1',
        date: '2026-12-04T10:00:00Z',
        arenaType: 'sorting',
        winner: 'Quick Sort',
        datasetSize: 30,
        datasetType: 'random',
        lanes: [
          { name: 'Quick Sort', comparisons: 120, swaps: 40, timeMs: 0.0245, rank: 1 },
          { name: 'Bubble Sort', comparisons: 435, swaps: 210, timeMs: 0.142, rank: 2 },
        ],
      },
      {
        id: 'sub-2',
        date: '2026-12-05T10:00:00Z',
        arenaType: 'sorting',
        winner: 'Quick Sort',
        datasetSize: 50,
        datasetType: 'random',
        lanes: [
          { name: 'Quick Sort', comparisons: 240, swaps: 80, timeMs: 0.0893, rank: 1 },
          { name: 'Bubble Sort', comparisons: 1225, swaps: 600, timeMs: 0.415, rank: 2 },
        ],
      },
    ];

    const summary = buildBenchmarkAnalytics(subMsEntries);
    expect(summary.medianWinnerTimeMs).toBe(0.0569);
    expect(summary.p95WinnerTimeMs).toBe(0.0893);
    expect(summary.fastestWinnerTimeMs).toBe(0.0245);
    expect(summary.algorithmStats.find((s) => s.name === 'Quick Sort')?.avgTimeMs).toBe(0.0569);

    const diff = buildRunComparisonDiff(subMsEntries[0], subMsEntries[1]);
    expect(diff.winnerDeltaMs).toBe(0.0648);
    expect(diff.sharedLanes[0].deltaMs).toBe(0.0648);
  });
});
