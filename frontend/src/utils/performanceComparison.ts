import type { CatalogResponse, ComplexityInfo, RaceResponse, SimulationFrame } from '../models/types';

export type ArenaType = 'sorting' | 'searching' | 'pathfinding';

export const LANE_SERIES_COLORS = [
  '#e04f16', // Signal Vermilion
  '#0284c7', // Precision Cobalt
  '#10b981', // Calibrated Emerald
  '#d97706', // Amber Ochre
  '#7c3aed', // Technical Violet
  '#db2777', // Telemetry Magenta
] as const;

export function getLaneColor(laneNumber: number): string {
  return LANE_SERIES_COLORS[(laneNumber - 1) % LANE_SERIES_COLORS.length];
}

export interface LaneComparisonMetrics {
  laneNumber: number;
  color: string;
  name: string;
  timeMs: number;
  done: boolean;
  progressPct: number;
  currentStep: number;
  totalSteps: number;
  comparisons: number;
  swaps: number;
  totalOps: number;
  workScore: number;
  steps: number;
  foundIndex: number | null;
  found: boolean;
  scanPct: number;
  nodesVisited: number;
  frontierSize: number;
  pathLength: number;
  pathCost: number;
  pathFound: boolean;
  isWinner: boolean;
  complexityInfo?: ComplexityInfo;
  opDeltaPct: number | null;
  selectivityPct: number;
  optimalityPct: number | null;
  costOverOptimal: number | null;
  complexityRatio: number | null;
  opLabel: string;
  opValue: number;
  secLabel: string;
  secValue: number;
}

export interface TrajectoryPoint {
  step: number;
  progressPct: number;
  primaryY: number;   // Sorting: totalOps | Searching: probeIndex | Pathfinding: frontierSize
  secondaryY: number; // Sorting: sortednessPct | Searching: comparisons | Pathfinding: targetDist
  tertiaryY: number;  // Sorting: swaps | Searching: scanPct | Pathfinding: visited
  timeMs: number;
}

export interface LaneTrajectorySeries {
  laneNumber: number;
  name: string;
  color: string;
  isWinner: boolean;
  finishStep: number;
  done: boolean;
  points: TrajectoryPoint[];
}

export interface GridDimensions {
  rows: number;
  cols: number;
  totalCells: number;
}

export interface CalibratedDomain {
  min: number;
  max: number;
  isZoomed: boolean;
}

export function niceChartMax(rawMax: number, isFloat = false, floorMin = 4): number {
  if (!Number.isFinite(rawMax) || rawMax <= 0) return floorMin;
  const exp = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const fraction = rawMax / exp;
  const steps = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const niceFrac = steps.find((s) => fraction <= s) ?? 10;
  const val = niceFrac * exp;
  if (isFloat) {
    return Math.max(floorMin, Number(val.toPrecision(3)));
  }
  return Math.max(floorMin, Math.ceil(val));
}

export function niceChartMin(rawMin: number, isFloat = false): number {
  if (!Number.isFinite(rawMin) || rawMin <= 0) return 0;
  const exp = Math.pow(10, Math.floor(Math.log10(rawMin)));
  const fraction = rawMin / exp;
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  let chosen = 0;
  for (const s of steps) {
    if (s <= fraction) chosen = s * exp;
  }
  return isFloat ? Math.max(0, Number(chosen.toPrecision(3))) : Math.max(0, Math.floor(chosen));
}

export function computeCalibratedDomain(
  values: number[],
  autoScale: boolean,
  isFloat = false,
  fixedMax?: number
): CalibratedDomain {
  if (fixedMax !== undefined) {
    return { min: 0, max: fixedMax, isZoomed: false };
  }
  const clean = values.filter((v) => Number.isFinite(v) && v >= 0);
  const floorVal = isFloat ? 0.005 : 4;
  if (clean.length === 0) {
    return { min: 0, max: isFloat ? 0.1 : 4, isZoomed: false };
  }
  const vMin = Math.min(...clean);
  const vMax = Math.max(...clean);

  if (vMax <= 0) {
    return { min: 0, max: isFloat ? 0.1 : 4, isZoomed: false };
  }

  if (!autoScale) {
    return {
      min: 0,
      max: niceChartMax(vMax, isFloat, floorVal),
      isZoomed: false,
    };
  }

  const minSpan = isFloat ? Math.max(0.002, vMax * 0.15) : Math.max(2, Math.ceil(vMax * 0.12));
  const rawSpan = Math.max(minSpan, vMax - vMin);
  const pad = isFloat ? Math.max(0.001, rawSpan * 0.18) : Math.max(1, Math.ceil(rawSpan * 0.18));

  let domainMin = 0;
  if (vMin > 0) {
    const candidateMin = Math.max(0, vMin - pad);
    domainMin = niceChartMin(candidateMin, isFloat);
    if (domainMin >= vMin) {
      domainMin = isFloat
        ? Math.max(0, Number((vMin * 0.85).toPrecision(3)))
        : Math.max(0, Math.floor(vMin * 0.85));
    }
  }

  const domainMax = niceChartMax(
    vMax + pad,
    isFloat,
    domainMin + (isFloat ? 0.002 : 2)
  );

  return {
    min: domainMin,
    max: Math.max(domainMax, vMax + (isFloat ? 0.001 : 1)),
    isZoomed: domainMin > 0,
  };
}

export interface ComparisonInsights {
  badge: 'WINNER' | 'SOLO RUN' | 'NO PATH' | 'NOT FOUND' | 'LEADING' | 'READY';
  leaderName: string;
  leaderLaneNumber: number | null;
  primaryEdge: string;
  workSummary: string;
  efficiencySentence: string;
  explanation: string;
}

export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0 ms';
  if (ms < 0.01) return `${(ms * 1000).toFixed(2)} µs`;
  if (ms < 1) return `${(ms * 1000).toFixed(1)} µs`;
  if (ms < 10) return `${ms.toFixed(3)} ms`;
  if (ms < 100) return `${ms.toFixed(2)} ms`;
  if (ms < 1000) return `${ms.toFixed(1)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function computeBarPercent(value: number, maxValue: number): number {
  if (value <= 0 || maxValue <= 0) return 0;
  return Math.max(4, Math.min(100, (value / maxValue) * 100));
}

export function sanitizeCsvField(field: string | number | undefined | null): string {
  if (field === undefined || field === null) return '""';
  let str = String(field);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function getGridDimensions(
  response: RaceResponse | null,
  activeFrames?: (SimulationFrame | undefined)[],
  weights?: number[][] | null
): GridDimensions {
  const sampleGrid = activeFrames?.find((f) => f?.grid && f.grid.length > 0)?.grid;
  const rows = sampleGrid?.length || response?.walls?.length || weights?.length || 18;
  const cols =
    sampleGrid?.[0]?.length ||
    response?.walls?.[0]?.length ||
    weights?.[0]?.length ||
    28;
  return { rows, cols, totalCells: rows * cols };
}

function findGridTarget(grid: string[][] | null | undefined): { r: number; c: number } | null {
  if (!grid) return null;
  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c] === 'END') return { r, c };
    }
  }
  return null;
}

function analyzePathfindingGrid(
  grid: string[][] | null | undefined,
  endCoord: { r: number; c: number } | null
): { visited: number; frontier: number; minTargetDist: number } {
  if (!grid) return { visited: 0, frontier: 0, minTargetDist: 0 };
  let visited = 0;
  let frontier = 0;
  let minTargetDist = Infinity;

  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      const isVis =
        cell === 'VISITED' ||
        cell === 'VISITED_FORWARD' ||
        cell === 'VISITED_BACKWARD' ||
        cell === 'PATH';
      const isFront =
        cell === 'FRONTIER' ||
        cell === 'FRONTIER_FORWARD' ||
        cell === 'FRONTIER_BACKWARD';

      if (isVis) visited++;
      else if (isFront) frontier++;

      if (endCoord && (isFront || isVis)) {
        const d = Math.abs(r - endCoord.r) + Math.abs(c - endCoord.c);
        if (d < minTargetDist) minTargetDist = d;
      }
    }
  }

  return {
    visited,
    frontier,
    minTargetDist: Number.isFinite(minTargetDist) ? minTargetDist : 0,
  };
}

export function computeSortednessPct(arr: number[] | undefined | null): number {
  if (!arr || arr.length <= 1) return 100;
  let orderedPairs = 0;
  for (let i = 0; i < arr.length - 1; i++) {
    if (arr[i] <= arr[i + 1]) orderedPairs++;
  }
  return Math.round((orderedPairs / (arr.length - 1)) * 100);
}

/**
 * Computes Pareto-optimal points (non-dominated on minimize X and minimize Y),
 * ordered left-to-right by X so they trace the lower-left Pareto frontier.
 */
export function computeParetoFrontier<T extends { x: number; y: number }>(items: T[]): T[] {
  if (items.length <= 1) return items;
  const nonDominated = items.filter((a) => {
    return !items.some(
      (b) => b !== a && b.x <= a.x && b.y <= a.y && (b.x < a.x || b.y < a.y)
    );
  });
  return nonDominated.toSorted((a, b) => a.x - b.x || a.y - b.y);
}

export function computeLaneMetrics(
  response: RaceResponse,
  activeFrames: (SimulationFrame | undefined)[] | undefined,
  type: ArenaType,
  catalog: CatalogResponse,
  isCompleted: boolean,
  weights?: number[][] | null
): LaneComparisonMetrics[] {
  const effectiveWeights = response.weights ?? weights ?? null;
  const datasetSize = response.dataset?.length ?? 0;

  const base = response.lanes.map((lane, index) => {
    const laneNumber = index + 1;
    const totalFrames = Math.max(1, lane.frames.length);
    const frame = activeFrames?.[index] ?? lane.frames[0];
    const complexityInfo = catalog?.complexity?.[lane.name] ?? lane.complexityInfo;

    const rawTimeMs = frame?.timeMs ?? (isCompleted ? lane.stats?.timeMs : 0) ?? 0;
    const done = Boolean(frame?.done || (isCompleted && lane.frames.length > 0));
    const currentStep = Math.min(totalFrames, (frame?.frame ?? 0) + 1);
    const progressPct = done
      ? 100
      : totalFrames > 1
        ? Math.min(99, Math.round(((frame?.frame ?? 0) / (totalFrames - 1)) * 100))
        : 0;

    const comparisons = frame?.comparisons ?? 0;
    const swaps = frame?.swaps ?? 0;
    const steps = frame?.steps ?? 0;
    const foundIndex = frame?.foundIndex ?? null;
    const found = foundIndex !== null && foundIndex !== undefined && foundIndex >= 0;

    const { visited: nodesVisited, frontier: frontierSize } =
      type === 'pathfinding'
        ? analyzePathfindingGrid(frame?.grid, null)
        : { visited: 0, frontier: 0 };

    const pathLength = type === 'pathfinding' && frame?.path ? frame.path.length : 0;
    const pathCost =
      type === 'pathfinding' && frame?.path
        ? frame.path.reduce((sum, pt) => {
            const r = pt.row ?? pt.r ?? 0;
            const c = pt.col ?? pt.c ?? 0;
            return sum + (effectiveWeights?.[r]?.[c] ?? 1);
          }, 0)
        : pathLength;
    const pathFound = Boolean(frame?.pathFound);

    const effectiveSize = Math.max(1, datasetSize || frame?.array?.length || 1);
    const scanPct =
      type === 'searching' ? Math.min(100, Math.round((comparisons / effectiveSize) * 100)) : 0;

    const totalOps =
      type === 'sorting'
        ? comparisons + swaps
        : type === 'searching'
          ? comparisons
          : nodesVisited;

    const workScore =
      type === 'sorting'
        ? comparisons + swaps * 1.5
        : type === 'searching'
          ? comparisons
          : nodesVisited;

    const selectivityPct =
      type === 'pathfinding' && pathFound && nodesVisited > 0
        ? Math.min(100, Math.round((pathLength / nodesVisited) * 100))
        : 0;

    let complexityRatio: number | null = null;
    if (type === 'searching' && effectiveSize >= 2 && comparisons > 0) {
      const log2N = Math.max(1, Math.log2(effectiveSize));
      complexityRatio = Math.round((comparisons / log2N) * 10) / 10;
    } else if (type === 'sorting' && effectiveSize >= 2 && totalOps > 0) {
      const nLogN = Math.max(1, effectiveSize * Math.log2(effectiveSize));
      complexityRatio = Math.round((totalOps / nLogN) * 10) / 10;
    }

    let opLabel = 'Operations';
    let opValue = comparisons;
    let secLabel = 'Swaps';
    let secValue = swaps;

    if (type === 'searching') {
      opLabel = 'Comparisons';
      opValue = comparisons;
      secLabel = 'Found';
      secValue = found ? 1 : 0;
    } else if (type === 'pathfinding') {
      opLabel = 'Visited';
      opValue = nodesVisited;
      secLabel = 'Path Cost';
      secValue = pathCost;
    }

    return {
      laneNumber,
      color: getLaneColor(laneNumber),
      name: lane.name,
      timeMs: rawTimeMs,
      done,
      progressPct,
      currentStep,
      totalSteps: totalFrames,
      comparisons,
      swaps,
      totalOps,
      workScore,
      steps,
      foundIndex,
      found,
      scanPct,
      nodesVisited,
      frontierSize,
      pathLength,
      pathCost,
      pathFound,
      isWinner: Boolean(isCompleted && response.winner && response.winner === lane.name),
      complexityInfo,
      opDeltaPct: null as number | null,
      selectivityPct,
      optimalityPct: null as number | null,
      costOverOptimal: null as number | null,
      complexityRatio,
      opLabel,
      opValue,
      secLabel,
      secValue,
    };
  });

  const positiveOps = base
    .map((l) => (type === 'pathfinding' ? l.nodesVisited : l.totalOps))
    .filter((v) => v > 0);
  const minPositiveOps = positiveOps.length > 0 ? Math.min(...positiveOps) : 0;

  const solvedCosts =
    type === 'pathfinding'
      ? base.filter((l) => l.pathFound && l.pathCost > 0).map((l) => l.pathCost)
      : [];
  const minSolvedCost = solvedCosts.length > 0 ? Math.min(...solvedCosts) : 0;

  return base.map((lane) => {
    const metricVal = type === 'pathfinding' ? lane.nodesVisited : lane.totalOps;
    const opDeltaPct =
      minPositiveOps > 0 && metricVal > 0
        ? Math.round(((metricVal - minPositiveOps) / minPositiveOps) * 100)
        : null;

    let optimalityPct: number | null = null;
    let costOverOptimal: number | null = null;
    if (type === 'pathfinding' && minSolvedCost > 0 && lane.pathFound && lane.pathCost > 0) {
      optimalityPct = Math.min(100, Math.round((minSolvedCost / lane.pathCost) * 100));
      costOverOptimal = lane.pathCost - minSolvedCost;
    }

    return {
      ...lane,
      opDeltaPct,
      optimalityPct,
      costOverOptimal,
    };
  });
}

export function computeTrajectorySeries(
  response: RaceResponse,
  activeFrames: (SimulationFrame | undefined)[] | undefined,
  type: ArenaType,
  rankedLanes: LaneComparisonMetrics[],
  isCompleted: boolean
): LaneTrajectorySeries[] {
  const winnerLane = rankedLanes.find((l) => l.isWinner)?.laneNumber;
  const maxTotalSteps = Math.max(1, ...response.lanes.map((l) => l.frames.length - 1));
  const targetSamples = 28;
  const datasetSize = Math.max(1, response.dataset?.length ?? 1);
  const endCoord =
    type === 'pathfinding' ? findGridTarget(response.lanes[0]?.frames[0]?.grid) : null;

  return response.lanes.map((lane, index) => {
    const laneNumber = index + 1;
    const lastIdx = Math.max(0, lane.frames.length - 1);
    const activeFrameIdx = isCompleted
      ? lastIdx
      : Math.min(lastIdx, Math.max(0, activeFrames?.[index]?.frame ?? 0));

    const indices: number[] = [];
    if (activeFrameIdx === 0) {
      indices.push(0);
    } else if (activeFrameIdx <= targetSamples) {
      for (let k = 0; k <= activeFrameIdx; k++) indices.push(k);
    } else {
      for (let s = 0; s < targetSamples; s++) {
        indices.push(Math.round((s / (targetSamples - 1)) * activeFrameIdx));
      }
      if (indices[indices.length - 1] !== activeFrameIdx) {
        indices[indices.length - 1] = activeFrameIdx;
      }
    }

    const points: TrajectoryPoint[] = indices.map((fIdx) => {
      const f = lane.frames[fIdx];
      const progressPct = Math.min(100, Math.round((fIdx / maxTotalSteps) * 100));

      if (!f) {
        return { step: fIdx, progressPct, primaryY: 0, secondaryY: 0, tertiaryY: 0, timeMs: 0 };
      }

      if (type === 'pathfinding') {
        const stats = analyzePathfindingGrid(f.grid, endCoord);
        return {
          step: fIdx,
          progressPct,
          primaryY: f.done && f.pathFound ? 0 : stats.frontier,
          secondaryY: f.done && f.pathFound ? 0 : stats.minTargetDist,
          tertiaryY: stats.visited,
          timeMs: f.timeMs ?? 0,
        };
      }

      if (type === 'searching') {
        const lastProbe =
          f.searchPath && f.searchPath.length > 0
            ? f.searchPath[f.searchPath.length - 1]
            : f.highlight && f.highlight.length > 0
              ? f.highlight[0]
              : 0;
        const cmp = f.comparisons ?? 0;
        const scanPct = Math.min(100, Math.round((cmp / datasetSize) * 100));
        return {
          step: fIdx,
          progressPct,
          primaryY: lastProbe,
          secondaryY: cmp,
          tertiaryY: scanPct,
          timeMs: f.timeMs ?? 0,
        };
      }

      // Sorting
      const cmp = f.comparisons ?? 0;
      const swp = f.swaps ?? 0;
      return {
        step: fIdx,
        progressPct,
        primaryY: cmp + swp,
        secondaryY: computeSortednessPct(f.array),
        tertiaryY: swp,
        timeMs: f.timeMs ?? 0,
      };
    });

    const terminalFrame = lane.frames[activeFrameIdx];
    return {
      laneNumber,
      name: lane.name,
      color: getLaneColor(laneNumber),
      isWinner: winnerLane === laneNumber,
      finishStep: activeFrameIdx,
      done: Boolean(terminalFrame?.done || (isCompleted && lane.frames.length > 0)),
      points,
    };
  });
}

function compareLanesByArena(a: LaneComparisonMetrics, b: LaneComparisonMetrics, type: ArenaType): number {
  if (type === 'searching') {
    if (a.found !== b.found) return a.found ? -1 : 1;
    if (a.done !== b.done) return a.done ? -1 : 1;
    if (a.comparisons !== b.comparisons) return a.comparisons - b.comparisons;
    if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
    return a.laneNumber - b.laneNumber;
  }

  if (type === 'pathfinding') {
    if (a.pathFound !== b.pathFound) return a.pathFound ? -1 : 1;
    if (a.done !== b.done) return a.done ? -1 : 1;
    if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
    if (a.pathCost !== b.pathCost) return a.pathCost - b.pathCost;
    if (a.nodesVisited !== b.nodesVisited) return a.nodesVisited - b.nodesVisited;
    return a.laneNumber - b.laneNumber;
  }

  if (a.done !== b.done) return a.done ? -1 : 1;
  if (a.workScore !== b.workScore) return a.workScore - b.workScore;
  if (a.timeMs !== b.timeMs) return a.timeMs - b.timeMs;
  return a.laneNumber - b.laneNumber;
}

export function rankLanes(
  lanes: LaneComparisonMetrics[],
  type: ArenaType,
  responseWinner: string | null | undefined,
  isCompleted: boolean,
  playing: boolean
): LaneComparisonMetrics[] {
  const isAnyActive =
    isCompleted ||
    playing ||
    lanes.some((l) => l.done || l.comparisons > 0 || l.nodesVisited > 0 || l.timeMs > 0 || l.currentStep > 1);

  if (!isAnyActive) {
    return [...lanes];
  }

  const sorted = lanes.toSorted((a, b) => {
    if (isCompleted && responseWinner) {
      const aWin = a.name === responseWinner;
      const bWin = b.name === responseWinner;
      if (aWin !== bWin) return aWin ? -1 : 1;
    }
    return compareLanesByArena(a, b, type);
  });

  if (isCompleted && responseWinner) {
    let winnerAssigned = false;
    return sorted.map((l) => {
      if (!winnerAssigned && l.name === responseWinner) {
        winnerAssigned = true;
        return { ...l, isWinner: true };
      }
      return { ...l, isWinner: false };
    });
  }

  return sorted;
}

export function getWinnerExplanation(algorithmName: string, type: ArenaType): string {
  const name = algorithmName.toLowerCase();

  if (type === 'searching') {
    if (name.includes('binary')) {
      return 'Halves the sorted search interval each step in O(log N) comparisons.';
    }
    if (name.includes('interpolation')) {
      return 'Estimates probe position from value distribution in O(log log N) average probes.';
    }
    if (name.includes('exponential')) {
      return 'Brackets the target by powers of two before running bounded binary search.';
    }
    if (name.includes('jump')) {
      return 'Steps forward by √N block offsets before executing a bounded local scan.';
    }
    if (name.includes('ternary')) {
      return 'Partitions the sorted range into thirds per pass to narrow bounds cleanly.';
    }
    if (name.includes('linear')) {
      return 'Sequential scan finished rapidly when the target sat close to index 0.';
    }
  } else if (type === 'pathfinding') {
    if (name.includes('a*')) {
      return 'Guides expansion with an admissible f = g + h heuristic, balancing explored area and optimality.';
    }
    if (name.includes('bidirectional')) {
      return 'Meets midway by searching simultaneously from Start and Target.';
    }
    if (name.includes('dijkstra')) {
      return 'Expands minimum cumulative edge cost first, guaranteeing shortest weighted cost.';
    }
    if (name.includes('greedy')) {
      return 'Follows pure heuristic proximity toward Target without weighting accumulated path cost.';
    }
    if (name.includes('bellman')) {
      return 'Relaxes graph edges across global passes to guarantee minimum weighted distance.';
    }
    if (name.includes('bfs') || name.includes('breadth')) {
      return 'Expands uniform hop frontiers outward in concentric waves.';
    }
    if (name.includes('dfs') || name.includes('depth')) {
      return 'Traces deep branches directly without backtracking overhead until hitting dead ends or Target.';
    }
  } else if (type === 'sorting') {
    if (name.includes('radix')) {
      return 'Distributes integer keys digit-by-digit in O(d·(N+k)) without pairwise comparisons.';
    }
    if (name.includes('counting')) {
      return 'Computes prefix frequency histograms in O(N+k) with zero comparison swaps.';
    }
    if (name.includes('quick')) {
      return 'In-place partitioning minimizes auxiliary writes and maintains tight spatial locality.';
    }
    if (name.includes('merge')) {
      return 'Balanced divide-and-conquer merging guarantees O(N log N) operations.';
    }
    if (name.includes('heap')) {
      return 'Extracts extrema from an implicit binary heap in O(N log N) worst-case with O(1) extra space.';
    }
    if (name.includes('shell')) {
      return 'Decreasing-gap insertion moves out-of-position keys across long spans early.';
    }
    if (name.includes('comb')) {
      return 'Shrinks comparison gaps by 1.3x per pass to clear trailing inversions quickly.';
    }
    if (name.includes('cocktail')) {
      return 'Alternating forward/backward passes settle boundary extrema simultaneously.';
    }
    if (name.includes('tim')) {
      return 'Exploits existing monotonic runs before performing balanced galloping merges.';
    }
    if (name.includes('insertion') || name.includes('selection') || name.includes('bubble')) {
      return `${algorithmName} led via low inner-loop constant cost on this input structure.`;
    }
  }

  return 'Achieved the strongest operational efficiency on this benchmark configuration.';
}

export function computeComparisonInsights(
  rankedLanes: LaneComparisonMetrics[],
  type: ArenaType,
  responseWinner: string | null | undefined,
  isCompleted: boolean,
  playing: boolean,
  datasetSize: number
): ComparisonInsights {
  if (rankedLanes.length === 0) {
    return {
      badge: 'READY',
      leaderName: 'No Lanes',
      leaderLaneNumber: null,
      primaryEdge: '0 lanes',
      workSummary: '',
      efficiencySentence: '',
      explanation: '',
    };
  }

  const leader = rankedLanes[0];
  const trailing = rankedLanes[rankedLanes.length - 1];
  const isSingle = rankedLanes.length === 1;
  const hasActivity =
    isCompleted ||
    playing ||
    rankedLanes.some((l) => l.done || l.comparisons > 0 || l.nodesVisited > 0 || l.timeMs > 0);

  if (!hasActivity) {
    return {
      badge: 'READY',
      leaderName: leader.name,
      leaderLaneNumber: leader.laneNumber,
      primaryEdge: '0',
      workSummary: '',
      efficiencySentence: '',
      explanation: getWinnerExplanation(leader.name, type),
    };
  }

  if (isSingle) {
    if (type === 'searching') {
      const targetNote = leader.found
        ? `Matched index ${leader.foundIndex} in ${leader.comparisons} checks (${leader.scanPct}% space scanned)`
        : leader.done
          ? `Absent after ${leader.comparisons} checks (${leader.scanPct}% scanned)`
          : `${leader.comparisons} checks (${leader.scanPct}% scanned)`;
      return {
        badge: isCompleted ? (leader.found ? 'SOLO RUN' : 'NOT FOUND') : 'LEADING',
        leaderName: leader.name,
        leaderLaneNumber: leader.laneNumber,
        primaryEdge: `${leader.comparisons} checks`,
        workSummary: targetNote,
        efficiencySentence: targetNote,
        explanation: getWinnerExplanation(leader.name, type),
      };
    }

    if (type === 'pathfinding') {
      const pathNote = leader.pathFound
        ? `${leader.pathLength} steps · Cost ${leader.pathCost} · ${leader.nodesVisited} visited (${leader.selectivityPct}% path selectivity)`
        : leader.done
          ? `No path found after ${leader.nodesVisited} cells visited`
          : `${leader.nodesVisited} visited · Frontier ${leader.frontierSize}`;
      return {
        badge: isCompleted ? (leader.pathFound ? 'SOLO RUN' : 'NO PATH') : 'LEADING',
        leaderName: leader.name,
        leaderLaneNumber: leader.laneNumber,
        primaryEdge: leader.pathFound ? `Cost ${leader.pathCost}` : `${leader.nodesVisited} visited`,
        workSummary: pathNote,
        efficiencySentence: pathNote,
        explanation: getWinnerExplanation(leader.name, type),
      };
    }

    const sortNote = `${leader.comparisons.toLocaleString()} cmp · ${leader.swaps.toLocaleString()} swaps · ${formatDurationMs(leader.timeMs)}`;
    return {
      badge: isCompleted ? 'SOLO RUN' : 'LEADING',
      leaderName: leader.name,
      leaderLaneNumber: leader.laneNumber,
      primaryEdge: `${leader.totalOps.toLocaleString()} ops`,
      workSummary: sortNote,
      efficiencySentence: sortNote,
      explanation: getWinnerExplanation(leader.name, type),
    };
  }

  const completedFailure =
    isCompleted &&
    ((type === 'searching' && !rankedLanes.some((l) => l.found)) ||
      (type === 'pathfinding' && !rankedLanes.some((l) => l.pathFound)));

  const badge: ComparisonInsights['badge'] = completedFailure
    ? type === 'pathfinding'
      ? 'NO PATH'
      : 'NOT FOUND'
    : isCompleted && responseWinner
      ? 'WINNER'
      : 'LEADING';

  let primaryEdge = formatDurationMs(leader.timeMs);
  let efficiencySentence = '';

  if (type === 'pathfinding') {
    const solvedLanes = rankedLanes.filter((l) => l.pathFound);
    const comparator = solvedLanes.length >= 2 ? solvedLanes[solvedLanes.length - 1] : trailing;
    const minSolvedCost =
      solvedLanes.length > 0 ? Math.min(...solvedLanes.map((l) => l.pathCost)) : 0;

    if (leader.pathFound) {
      const optNote =
        leader.costOverOptimal && leader.costOverOptimal > 0
          ? `cost ${leader.pathCost} (+${leader.costOverOptimal} over opt ${minSolvedCost})`
          : `optimal cost ${leader.pathCost}`;
      const speedRatio =
        comparator !== leader && comparator.timeMs > leader.timeMs && leader.timeMs > 0
          ? `${(comparator.timeMs / leader.timeMs).toFixed(1)}x faster than ${comparator.name}`
          : `${formatDurationMs(leader.timeMs)}`;
      primaryEdge = speedRatio;
      efficiencySentence = `${speedRatio} · ${leader.nodesVisited} visited (${leader.selectivityPct}% selectivity) · ${optNote}`;
    } else {
      efficiencySentence = `No traversable path found (${leader.nodesVisited} visited)`;
    }
  } else if (type === 'searching') {
    const ratio =
      leader.found && leader.comparisons > 0 && trailing.comparisons > leader.comparisons
        ? `${(trailing.comparisons / leader.comparisons).toFixed(1)}x fewer checks than ${trailing.name}`
        : `${leader.comparisons} checks`;
    primaryEdge = ratio;
    efficiencySentence = leader.found
      ? `Index ${leader.foundIndex} in ${leader.comparisons} checks (${leader.scanPct}% scanned${trailing.comparisons > leader.comparisons ? ` · ${ratio}` : ''})`
      : `Target absent across ${datasetSize} items`;
  } else {
    const opsRatio =
      trailing.totalOps > leader.totalOps && leader.totalOps > 0
        ? `${(trailing.totalOps / leader.totalOps).toFixed(1)}x fewer ops than ${trailing.name}`
        : `${leader.totalOps.toLocaleString()} ops`;
    primaryEdge = opsRatio;
    efficiencySentence = `${leader.comparisons.toLocaleString()} cmp · ${leader.swaps.toLocaleString()} swaps (${opsRatio}) · ${formatDurationMs(leader.timeMs)}`;
  }

  return {
    badge,
    leaderName: leader.name,
    leaderLaneNumber: leader.laneNumber,
    primaryEdge,
    workSummary: efficiencySentence,
    efficiencySentence,
    explanation: getWinnerExplanation(responseWinner || leader.name, type),
  };
}

export function buildComparisonCsv(options: {
  type: ArenaType;
  laneData: LaneComparisonMetrics[];
  datasetType?: string;
  datasetSize: number;
  gridDims: GridDimensions;
  winner: string | null;
  isCompleted: boolean;
}): string {
  const { type, laneData, datasetType, datasetSize, gridDims, winner, isCompleted } = options;
  const formattedArena = type.charAt(0).toUpperCase() + type.slice(1);
  const dateStr = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
  const isSolo = laneData.length === 1;

  const metaHeader = [
    '# ==========================================================',
    '# AlgoRace Benchmark Performance Report',
    `# Exported: ${dateStr}`,
    `# Arena: ${formattedArena} | Mode: ${datasetType || 'Standard'} | Lanes: ${laneData.length} | Size: ${type === 'pathfinding' ? `${gridDims.rows}x${gridDims.cols} (${gridDims.totalCells} cells)` : datasetSize}`,
    '# ==========================================================',
    '',
  ].join('\r\n');

  let headers: string[] = [];
  let rows: string[][] = [];

  const getOutcome = (lane: LaneComparisonMetrics) => {
    if (!isCompleted) return 'IN PROGRESS';
    if (isSolo) return 'SOLO RUN';
    if (winner && lane.isWinner) return 'WINNER';
    return winner ? 'RUNNER UP' : 'FINISHED';
  };

  if (type === 'pathfinding') {
    headers = [
      'Lane',
      'Arena',
      'Algorithm',
      'Maze / Layout Mode',
      'Grid Size',
      'Execution Time (ms)',
      'Nodes Visited',
      'Frontier Size',
      'Path Steps',
      'Path Cost',
      'Selectivity (%)',
      'Optimality (%)',
      'Path Found',
      'Outcome',
    ];
    rows = laneData.map((lane) => [
      `L${lane.laneNumber}`,
      formattedArena,
      lane.name,
      datasetType || 'Standard',
      `${gridDims.rows}x${gridDims.cols} (${gridDims.totalCells} cells)`,
      String(lane.timeMs),
      String(lane.nodesVisited),
      String(lane.frontierSize),
      String(lane.pathLength),
      String(lane.pathCost),
      `${lane.selectivityPct}%`,
      lane.optimalityPct !== null ? `${lane.optimalityPct}%` : 'N/A',
      lane.pathFound ? 'YES' : lane.done ? 'NO PATH' : 'IN PROGRESS',
      getOutcome(lane),
    ]);
  } else if (type === 'searching') {
    headers = [
      'Lane',
      'Arena',
      'Algorithm',
      'Dataset Mode',
      'Dataset Size',
      'Execution Time (ms)',
      'Comparisons',
      'Space Scanned (%)',
      'Checks / log2(N)',
      'Target Found',
      'Found Index',
      'Outcome',
    ];
    rows = laneData.map((lane) => [
      `L${lane.laneNumber}`,
      formattedArena,
      lane.name,
      datasetType || 'Standard',
      String(datasetSize),
      String(lane.timeMs),
      String(lane.comparisons),
      `${lane.scanPct}%`,
      lane.complexityRatio !== null ? `${lane.complexityRatio}x` : 'N/A',
      lane.found ? 'YES' : lane.done ? 'NO' : 'SEARCHING',
      lane.found && lane.foundIndex !== null ? String(lane.foundIndex) : 'N/A',
      getOutcome(lane),
    ]);
  } else {
    headers = [
      'Lane',
      'Arena',
      'Algorithm',
      'Dataset Mode',
      'Dataset Size',
      'Execution Time (ms)',
      'Comparisons',
      'Swaps',
      'Total Operations',
      'Ops Delta (%)',
      'Outcome',
    ];
    rows = laneData.map((lane) => [
      `L${lane.laneNumber}`,
      formattedArena,
      lane.name,
      datasetType || 'Standard',
      String(datasetSize),
      String(lane.timeMs),
      String(lane.comparisons),
      String(lane.swaps),
      String(lane.totalOps),
      lane.opDeltaPct !== null ? `+${lane.opDeltaPct}%` : '0%',
      getOutcome(lane),
    ]);
  }

  const formattedTable = [headers, ...rows]
    .map((row) => row.map(sanitizeCsvField).join(','))
    .join('\r\n');

  return metaHeader + formattedTable;
}
