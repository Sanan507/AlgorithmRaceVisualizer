import type { ArenaType, LaneMetric, RaceHistoryEntry } from './historyStorage';
import { roundPreciseMs, roundSignedPreciseMs } from './timingPrecision';

export interface AlgoMeta {
  name: string;
  category: 'Sorting' | 'Searching' | 'Pathfinding' | 'Dynamic Programming' | 'Tree Operations';
  best: string;
  average: string;
  worst: string;
  space: string;
  stability: 'Stable' | 'Unstable' | 'N/A';
  speedRank: 'Elite' | 'Fast' | 'Moderate' | 'Slow';
  memoryRank: 'Minimal' | 'Low' | 'Medium' | 'High';
  recommendedUse: string;
  realWorldApp: string;
  appDescription: string;
}

export interface WinnerDominanceDatum {
  name: string;
  wins: number;
  sharePct: number;
  avgTimeMs: number;
  avgDatasetSize: number;
}

export interface AlgorithmPerformanceDatum {
  name: string;
  wins: number;
  appearances: number;
  winRatePct: number;
  avgTimeMs: number;
  avgWorkUnits: number;
  avgDatasetSize: number;
}

export interface MultiAlgoScalingSeries {
  algoName: string;
  avgExpr: string;
  points: Array<{
    n: number;
    nLabel: string;
    ops: number;
    norm: number;
  }>;
}

export interface ArenaBreakdownDatum {
  arena: ArenaType;
  label: string;
  count: number;
  sharePct: number;
}

export interface SessionTrajectoryPoint {
  id: string;
  index: number;
  date: string;
  arenaType: ArenaType;
  winner: string;
  datasetSize: number;
  winnerTimeMs: number;
  winnerWorkUnits: number;
  laneCount: number;
}

export interface ModalLaneDatum {
  name: string;
  timeMs: number;
  workUnits: number;
  workLabel: 'comparisons' | 'steps';
  rank: number;
  isWinner: boolean;
}

export interface AsymptoticSample {
  n: number;
  nLabel: string;
  bestOps: number;
  avgOps: number;
  worstOps: number;
  refNLogNOps: number;
  bestNorm: number;
  avgNorm: number;
  worstNorm: number;
  refNorm: number;
}

export interface BenchmarkAnalyticsSummary {
  totalRuns: number;
  topWinner: string;
  topWinnerWins: number;
  avgDatasetSize: number;
  meanWinnerTimeMs: number;
  medianWinnerTimeMs: number;
  p95WinnerTimeMs: number;
  fastestWinnerTimeMs: number;
  medianWorkUnits: number;
  meanWorkPerElement: number;
  topArenaLabel: string;
  winRateLeader: AlgorithmPerformanceDatum | null;
  winners: WinnerDominanceDatum[];
  algorithmStats: AlgorithmPerformanceDatum[];
  arenas: ArenaBreakdownDatum[];
  trajectory: SessionTrajectoryPoint[];
}

const ARENA_LABELS: Record<ArenaType, string> = {
  sorting: 'Sorting',
  searching: 'Search',
  pathfinding: 'Pathfinding',
  dp: 'Dynamic Prog',
  trees: 'Tree & Graph',
};

export function getArenaLabel(arena: ArenaType): string {
  return ARENA_LABELS[arena] || arena;
}

export function isCompetitiveArena(arena: ArenaType): boolean {
  return arena === 'sorting' || arena === 'searching' || arena === 'pathfinding';
}

export function getArenaWorkMeta(arena: ArenaType): {
  plural: string;
  singular: string;
  inputLabel: string;
} {
  switch (arena) {
    case 'sorting':
      return { plural: 'comparisons', singular: 'comparison', inputLabel: 'Array size' };
    case 'searching':
      return { plural: 'probes', singular: 'probe', inputLabel: 'Array size' };
    case 'pathfinding':
      return { plural: 'cells explored', singular: 'cell', inputLabel: 'Maze grid' };
    case 'dp':
      return { plural: 'steps', singular: 'step', inputLabel: 'DP matrix' };
    case 'trees':
      return { plural: 'steps', singular: 'step', inputLabel: 'Tree nodes' };
  }
}

function getLaneWorkUnits(lane: LaneMetric): { value: number; kind: 'comparisons' | 'steps' } {
  if (lane.steps !== undefined && lane.steps > 0) {
    return { value: lane.steps, kind: 'steps' };
  }
  return { value: lane.comparisons ?? 0, kind: 'comparisons' };
}

function resolveWinnerTime(entry: RaceHistoryEntry): number {
  const winnerLane = entry.lanes.find((l) => l.name === entry.winner);
  if (winnerLane && Number.isFinite(winnerLane.timeMs)) {
    return Math.max(0, winnerLane.timeMs);
  }
  const ranked = entry.lanes.find((l) => l.rank === 1);
  if (ranked && Number.isFinite(ranked.timeMs)) {
    return Math.max(0, ranked.timeMs);
  }
  if (entry.lanes.length > 0) {
    return Math.max(0, Math.min(...entry.lanes.map((l) => Math.max(0, l.timeMs || 0))));
  }
  return 0;
}

function normalizeAlgoKey(name: string): string {
  if (name === 'A*') return 'A* Search';
  return name;
}

function computePercentile(sortedAsc: number[], p: number): number {
  if (sortedAsc.length === 0) return 0;
  if (sortedAsc.length === 1) return roundPreciseMs(sortedAsc[0]);
  if (p === 0.5) {
    const mid = Math.floor(sortedAsc.length / 2);
    const val =
      sortedAsc.length % 2 === 1
        ? sortedAsc[mid]
        : (sortedAsc[mid - 1] + sortedAsc[mid]) / 2;
    return roundPreciseMs(val);
  }
  const idx = Math.min(
    sortedAsc.length - 1,
    Math.max(0, Math.ceil(p * sortedAsc.length) - 1),
  );
  return roundPreciseMs(sortedAsc[idx]);
}

export function buildBenchmarkAnalytics(entries: RaceHistoryEntry[]): BenchmarkAnalyticsSummary {
  if (entries.length === 0) {
    return {
      totalRuns: 0,
      topWinner: 'None',
      topWinnerWins: 0,
      avgDatasetSize: 0,
      meanWinnerTimeMs: 0,
      medianWinnerTimeMs: 0,
      p95WinnerTimeMs: 0,
      fastestWinnerTimeMs: 0,
      medianWorkUnits: 0,
      meanWorkPerElement: 0,
      topArenaLabel: 'None',
      winRateLeader: null,
      winners: [],
      algorithmStats: [],
      arenas: (['sorting', 'searching', 'pathfinding', 'dp', 'trees'] as ArenaType[]).map((a) => ({
        arena: a,
        label: getArenaLabel(a),
        count: 0,
        sharePct: 0,
      })),
      trajectory: [],
    };
  }

  const winnerStats = new Map<
    string,
    { wins: number; timeSum: number; datasetSum: number }
  >();
  const algoPerfStats = new Map<
    string,
    { wins: number; appearances: number; timeSum: number; workSum: number; datasetSum: number }
  >();
  const arenaCounts = new Map<ArenaType, number>();
  let totalDataset = 0;
  let totalWinnerTime = 0;
  let totalWorkPerElement = 0;
  let fastestWinnerTime = Number.POSITIVE_INFINITY;
  const winnerTimes: number[] = [];
  const winnerWorks: number[] = [];

  const chronological = entries
    .toSorted((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(-20);

  const trajectory: SessionTrajectoryPoint[] = chronological.map((entry, idx) => {
    const winLane =
      entry.lanes.find((l) => l.name === entry.winner) ??
      entry.lanes.find((l) => l.rank === 1) ??
      entry.lanes[0];
    const work = winLane ? getLaneWorkUnits(winLane).value : 0;
    return {
      id: entry.id,
      index: idx + 1,
      date: entry.date,
      arenaType: entry.arenaType,
      winner: entry.winner,
      datasetSize: entry.datasetSize,
      winnerTimeMs: resolveWinnerTime(entry),
      winnerWorkUnits: work,
      laneCount: entry.lanes.length,
    };
  });

  for (const entry of entries) {
    const ds = entry.datasetSize || 0;
    totalDataset += ds;
    const winTime = resolveWinnerTime(entry);
    totalWinnerTime += winTime;
    winnerTimes.push(winTime);
    if (winTime < fastestWinnerTime) {
      fastestWinnerTime = winTime;
    }

    const winLane =
      entry.lanes.find((l) => l.name === entry.winner) ??
      entry.lanes.find((l) => l.rank === 1) ??
      entry.lanes[0];
    const winWork = winLane ? getLaneWorkUnits(winLane).value : 0;
    winnerWorks.push(winWork);
    totalWorkPerElement += winWork / Math.max(1, ds);

    const prev = winnerStats.get(entry.winner) ?? { wins: 0, timeSum: 0, datasetSum: 0 };
    prev.wins += 1;
    prev.timeSum += winTime;
    prev.datasetSum += ds;
    winnerStats.set(entry.winner, prev);

    const normalizedWinner = normalizeAlgoKey(entry.winner);
    for (const lane of entry.lanes) {
      const algoKey = normalizeAlgoKey(lane.name);
      const isWinner =
        lane.name === entry.winner ||
        algoKey === normalizedWinner ||
        (entry.lanes.length > 0 && lane.rank === 1 && entry.winner !== 'Tie');
      const perf = algoPerfStats.get(algoKey) ?? {
        wins: 0,
        appearances: 0,
        timeSum: 0,
        workSum: 0,
        datasetSum: 0,
      };
      perf.appearances += 1;
      if (isWinner) perf.wins += 1;
      perf.timeSum += Math.max(0, lane.timeMs || 0);
      perf.workSum += getLaneWorkUnits(lane).value;
      perf.datasetSum += ds;
      algoPerfStats.set(algoKey, perf);
    }

    arenaCounts.set(entry.arenaType, (arenaCounts.get(entry.arenaType) ?? 0) + 1);
  }

  const totalRuns = entries.length;
  const sortedWinnerTimes = winnerTimes.toSorted((a, b) => a - b);
  const sortedWinnerWorks = winnerWorks.toSorted((a, b) => a - b);
  const winners: WinnerDominanceDatum[] = Array.from(winnerStats.entries())
    .map(([name, st]) => ({
      name,
      wins: st.wins,
      sharePct: Math.round((st.wins / totalRuns) * 100),
      avgTimeMs: roundPreciseMs(st.timeSum / st.wins),
      avgDatasetSize: Math.round(st.datasetSum / st.wins),
    }))
    .sort((a, b) => b.wins - a.wins || a.avgTimeMs - b.avgTimeMs);

  const algorithmStats: AlgorithmPerformanceDatum[] = Array.from(algoPerfStats.entries())
    .map(([name, st]) => ({
      name,
      wins: st.wins,
      appearances: st.appearances,
      winRatePct: Math.round((st.wins / Math.max(1, st.appearances)) * 100),
      avgTimeMs: roundPreciseMs(st.timeSum / Math.max(1, st.appearances)),
      avgWorkUnits: Math.round(st.workSum / Math.max(1, st.appearances)),
      avgDatasetSize: Math.round(st.datasetSum / Math.max(1, st.appearances)),
    }))
    .sort((a, b) => b.winRatePct - a.winRatePct || b.wins - a.wins || a.avgTimeMs - b.avgTimeMs);

  const arenas: ArenaBreakdownDatum[] = (
    ['sorting', 'searching', 'pathfinding', 'dp', 'trees'] as ArenaType[]
  )
    .map((arena) => {
      const count = arenaCounts.get(arena) ?? 0;
      return {
        arena,
        label: getArenaLabel(arena),
        count,
        sharePct: Math.round((count / totalRuns) * 100),
      };
    })
    .sort((a, b) => b.count - a.count);

  const topWinnerDatum = winners[0];
  const topArenaDatum = arenas[0];

  return {
    totalRuns,
    topWinner: topWinnerDatum?.name ?? 'None',
    topWinnerWins: topWinnerDatum?.wins ?? 0,
    avgDatasetSize: Math.round(totalDataset / totalRuns),
    meanWinnerTimeMs: roundPreciseMs(totalWinnerTime / totalRuns),
    medianWinnerTimeMs: computePercentile(sortedWinnerTimes, 0.5),
    p95WinnerTimeMs: computePercentile(sortedWinnerTimes, 0.95),
    fastestWinnerTimeMs:
      fastestWinnerTime === Number.POSITIVE_INFINITY ? 0 : roundPreciseMs(fastestWinnerTime),
    medianWorkUnits: Math.round(computePercentile(sortedWinnerWorks, 0.5)),
    meanWorkPerElement: Math.round((totalWorkPerElement / totalRuns) * 10) / 10,
    topArenaLabel: topArenaDatum && topArenaDatum.count > 0 ? topArenaDatum.label : 'None',
    winRateLeader: algorithmStats[0] ?? null,
    winners,
    algorithmStats,
    arenas,
    trajectory,
  };
}

export function buildModalLaneTelemetry(entry: RaceHistoryEntry): ModalLaneDatum[] {
  const sorted = entry.lanes.toSorted((a, b) => {
    const rankA = a.rank ?? 99;
    const rankB = b.rank ?? 99;
    if (rankA !== rankB) return rankA - rankB;
    return (a.timeMs ?? 0) - (b.timeMs ?? 0);
  });

  return sorted.map((lane, idx) => {
    const work = getLaneWorkUnits(lane);
    const rank = lane.rank ?? idx + 1;
    return {
      name: lane.name,
      timeMs: Math.max(0, lane.timeMs ?? 0),
      workUnits: work.value,
      workLabel: work.kind,
      rank,
      isWinner: lane.name === entry.winner || rank === 1,
    };
  });
}

const ASYMPTOTIC_SCALES = [
  { n: 16, nLabel: '16' },
  { n: 64, nLabel: '64' },
  { n: 256, nLabel: '256' },
  { n: 1024, nLabel: '1k' },
  { n: 4096, nLabel: '4k' },
];

// Log10 floor 0 (1 op) to ceiling log10(4096^2) ~= 7.22
const ASYMPTOTIC_MAX_LOG = Math.log10(4096 * 4096);

function normalizeLogOps(ops: number): number {
  const val = Math.log10(Math.max(1, ops)) / ASYMPTOTIC_MAX_LOG;
  return Math.min(1, Math.max(0, val));
}

export function evalAsymptoticOps(expr: string, n: number): number {
  const s = expr.replaceAll(/\s+/g, '').toLowerCase();
  if (s.includes('o(1)')) return 1;
  if (s.includes('loglogn')) return Math.max(1.2, Math.log2(Math.max(2, Math.log2(n))));
  if (s.includes('log3n') || s.includes('log₃n')) return Math.max(1, Math.log(n) / Math.log(3));
  if (s.includes('o(logn)') || s.includes('log(n)')) return Math.max(1, Math.log2(n));
  if (s.includes('√n') || s.includes('sqrtn')) return Math.sqrt(n);
  if (s.includes('log²n')) return n * Math.pow(Math.log2(n), 2);
  if (s.includes('n^1.3')) return Math.pow(n, 1.3);
  if (s.includes('nlogn') || s.includes('vlogv') || s.includes('elogv') || s.includes('(v+e)logv')) {
    return n * Math.log2(n);
  }
  if (s.includes('b^(d/2)')) return Math.pow(n, 1.15);
  if (s.includes('b^d') || s.includes('b^m')) return n * n * 1.4;
  if (s.includes('n²') || s.includes('n^2') || s.includes('v²') || s.includes('v^2')) {
    if (s.includes('/2')) return Math.max(n, (n * n) / 8);
    return n * n;
  }
  if (
    s.includes('v·e') ||
    s.includes('v*e') ||
    s.includes('n·w') ||
    s.includes('n*w') ||
    s.includes('m·n') ||
    s.includes('m*n')
  ) {
    return n * Math.sqrt(n);
  }
  if (s.includes('n·k') || s.includes('nk')) return n * 4;
  if (s.includes('n+k')) return n * 1.25;
  if (s.includes('v+e')) return n * 2;
  return n;
}

export function buildAsymptoticScalingSeries(
  bestExpr: string,
  avgExpr: string,
  worstExpr: string,
): AsymptoticSample[] {
  return ASYMPTOTIC_SCALES.map(({ n, nLabel }) => {
    const bestOps = Math.round(evalAsymptoticOps(bestExpr, n));
    const avgOps = Math.round(evalAsymptoticOps(avgExpr, n));
    const worstOps = Math.round(evalAsymptoticOps(worstExpr, n));
    const refNLogNOps = Math.round(n * Math.log2(n));
    return {
      n,
      nLabel,
      bestOps,
      avgOps,
      worstOps,
      refNLogNOps,
      bestNorm: normalizeLogOps(bestOps),
      avgNorm: normalizeLogOps(avgOps),
      worstNorm: normalizeLogOps(worstOps),
      refNorm: normalizeLogOps(refNLogNOps),
    };
  });
}

export function buildMultiAlgoComparisonSeries(algos: AlgoMeta[]): {
  scales: Array<{ n: number; nLabel: string; refOps: number; refNorm: number }>;
  series: MultiAlgoScalingSeries[];
} {
  const scales = ASYMPTOTIC_SCALES.map(({ n, nLabel }) => {
    const refOps = Math.round(n * Math.log2(n));
    return {
      n,
      nLabel,
      refOps,
      refNorm: normalizeLogOps(refOps),
    };
  });

  const series: MultiAlgoScalingSeries[] = algos.slice(0, 3).map((algo) => ({
    algoName: algo.name,
    avgExpr: algo.average,
    points: ASYMPTOTIC_SCALES.map(({ n, nLabel }) => {
      const ops = Math.round(evalAsymptoticOps(algo.average, n));
      return {
        n,
        nLabel,
        ops,
        norm: normalizeLogOps(ops),
      };
    }),
  }));

  return { scales, series };
}

export function buildReplayUrl(
  entry: RaceHistoryEntry,
  origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost',
  pathname = typeof window !== 'undefined' ? window.location.pathname : '/',
): string {
  const url = new URL(origin + pathname);
  if (entry.replayParams && Object.keys(entry.replayParams).length > 0) {
    for (const [k, v] of Object.entries(entry.replayParams)) {
      if (v !== undefined && v !== '') {
        url.searchParams.set(k, v);
      }
    }
  } else {
    url.searchParams.set('page', entry.arenaType);
    if (entry.lanes.length > 0) {
      url.searchParams.set('algos', entry.lanes.map((l) => l.name).join(','));
    }
  }
  if (!url.searchParams.get('page')) {
    url.searchParams.set('page', entry.arenaType);
  }
  url.hash = `#${entry.arenaType}`;
  return url.href;
}

export function buildArenaLaunchUrl(
  arena: ArenaType,
  algorithms: string[],
  origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost',
  pathname = typeof window !== 'undefined' ? window.location.pathname : '/',
): string {
  const url = new URL(origin + pathname);
  url.searchParams.set('page', arena);
  if (
    algorithms.length > 0 &&
    (arena === 'sorting' || arena === 'searching' || arena === 'pathfinding')
  ) {
    url.searchParams.set('algos', algorithms.join(','));
  }
  url.hash = `#${arena}`;
  return url.href;
}

export interface SharedLaneDiff {
  name: string;
  timeAMs: number;
  timeBMs: number;
  deltaMs: number;
  workA: number;
  workB: number;
}

export interface RunComparisonDiff {
  runA: RaceHistoryEntry;
  runB: RaceHistoryEntry;
  winnerTimeAMs: number;
  winnerTimeBMs: number;
  winnerDeltaMs: number;
  sizeDelta: number;
  sharedLanes: SharedLaneDiff[];
  summaryText: string;
}

export function buildRunComparisonDiff(
  runA: RaceHistoryEntry,
  runB: RaceHistoryEntry,
): RunComparisonDiff {
  const winnerTimeAMs = roundPreciseMs(resolveWinnerTime(runA));
  const winnerTimeBMs = roundPreciseMs(resolveWinnerTime(runB));
  const winnerDeltaMs = roundSignedPreciseMs(winnerTimeBMs - winnerTimeAMs);
  const sizeDelta = (runB.datasetSize || 0) - (runA.datasetSize || 0);

  const lanesBMap = new Map<string, LaneMetric>();
  for (const lane of runB.lanes) {
    lanesBMap.set(normalizeAlgoKey(lane.name), lane);
  }

  const sharedLanes: SharedLaneDiff[] = [];
  for (const laneA of runA.lanes) {
    const key = normalizeAlgoKey(laneA.name);
    const laneB = lanesBMap.get(key);
    if (!laneB) continue;
    const timeAMs = roundPreciseMs(Math.max(0, laneA.timeMs ?? 0));
    const timeBMs = roundPreciseMs(Math.max(0, laneB.timeMs ?? 0));
    sharedLanes.push({
      name: key,
      timeAMs,
      timeBMs,
      deltaMs: roundSignedPreciseMs(timeBMs - timeAMs),
      workA: getLaneWorkUnits(laneA).value,
      workB: getLaneWorkUnits(laneB).value,
    });
  }

  let summaryText = 'Both runs finished in the same time';
  if (winnerDeltaMs < 0) {
    summaryText = `Run B finished ${Math.abs(winnerDeltaMs)} ms faster than Run A`;
  } else if (winnerDeltaMs > 0) {
    summaryText = `Run B finished ${winnerDeltaMs} ms slower than Run A`;
  }

  return {
    runA,
    runB,
    winnerTimeAMs,
    winnerTimeBMs,
    winnerDeltaMs,
    sizeDelta,
    sharedLanes,
    summaryText,
  };
}
