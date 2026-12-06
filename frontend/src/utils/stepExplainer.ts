import type { SimulationFrame } from '../models/types';
import { fallbackCatalog } from '../data/fallbackCatalog';
import { formatDurationMs } from './performanceComparison';

export type StepBadgeType =
  | 'init'
  | 'swap'
  | 'compare'
  | 'pivot'
  | 'merge'
  | 'heap'
  | 'search'
  | 'path'
  | 'done'
  | 'step'
  | 'dp'
  | 'tree';

export interface StepMetricCell {
  label: string;
  value: string;
}

export interface StepDetails {
  badge: string;
  badgeType: StepBadgeType;
  strategy: string;
  action: string;
  reason: string;
  metrics: StepMetricCell[];
}

function getStrategyTag(algoName: string): string {
  const lower = algoName.toLowerCase();
  if (lower.includes('quick')) return 'O(n log n) · Partition';
  if (lower.includes('merge')) return 'O(n log n) · Divide & Merge';
  if (lower.includes('tim')) return 'O(n log n) · Hybrid Runs';
  if (lower.includes('heap')) return 'O(n log n) · Binary Heap';
  if (lower.includes('shell')) return 'O(n^1.3) · Diminishing Gap';
  if (lower.includes('comb')) return 'O(n²/2^p) · Shrinking Gap';
  if (lower.includes('counting')) return 'O(n + k) · Frequency Bucket';
  if (lower.includes('radix')) return 'O(nk) · Digit Bucket';
  if (lower.includes('cocktail')) return 'O(n²) · Bidirectional Pass';
  if (lower.includes('insertion')) return 'O(n²) · Sorted Prefix';
  if (lower.includes('selection')) return 'O(n²) · Min Selection';
  if (lower.includes('bubble')) return 'O(n²) · Adjacent Swap';
  if (lower.includes('avl')) return 'Self-Balancing Height ±1';
  if (lower.includes('red-black') || lower.includes('red black')) return 'Red-Black Invariants';
  if (lower.includes('binary search tree') || lower.includes('bst')) return 'Left < Root < Right';
  if (lower.includes('binary')) return 'O(log n) · Halving';
  if (lower.includes('ternary')) return 'O(log₃ n) · Three-Way Split';
  if (lower.includes('interpolation')) return 'O(log log n) · Value Probe';
  if (lower.includes('exponential')) return 'O(log n) · Doubling + Binary';
  if (lower.includes('jump')) return 'O(√n) · Block Jump';
  if (lower.includes('linear')) return 'O(n) · Sequential Scan';
  if (lower.includes('a*') || lower.includes('astar')) return 'f(n) = g(n) + h(n)';
  if (lower.includes('dijkstra')) return 'Uniform Cost g(n)';
  if (lower.includes('bellman')) return 'O(V·E) · Edge Relaxation';
  if (lower.includes('bidirectional')) return 'Dual Frontier · b^(d/2)';
  if (lower.includes('greedy')) return 'Heuristic Only h(n)';
  if (lower.includes('jps')) return 'Jump Point Pruning';
  if (lower.includes('bfs')) return 'FIFO Wavefront · Shortest Hops';
  if (lower.includes('dfs')) return 'LIFO Backtracking · Deep Dive';
  if (lower.includes('knapsack')) return '0/1 Table Recurrence';
  if (lower.includes('lcs')) return '2D Prefix Subsequence';
  if (lower.includes('edit')) return 'Levenshtein Transitions';
  const meta = fallbackCatalog.complexity?.[algoName];
  return meta ? `${meta.average} average` : 'Step Execution';
}

function findGridCoord(
  grid: string[][] | null | undefined,
  state: string
): { r: number; c: number } | null {
  if (!grid) return null;
  for (let r = 0; r < grid.length; r++) {
    const row = grid[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c] === state) return { r, c };
    }
  }
  return null;
}

function diffNewlyVisited(
  prevGrid: string[][] | null | undefined,
  currGrid: string[][] | null | undefined
): { r: number; c: number } | null {
  if (!currGrid) return null;
  for (let r = 0; r < currGrid.length; r++) {
    const row = currGrid[r];
    const pRow = prevGrid?.[r];
    for (let c = 0; c < row.length; c++) {
      const s = row[c];
      const ps = pRow?.[c];
      if (
        (s === 'VISITED' || s === 'VISITED_FORWARD' || s === 'VISITED_BACKWARD') &&
        ps !== s
      ) {
        return { r, c };
      }
    }
  }
  return null;
}

function findArrayDiffIndex(
  prevArr: number[] | undefined,
  currArr: number[] | undefined,
  highlight: number[]
): number | null {
  if (!prevArr || !currArr || prevArr.length !== currArr.length) {
    return highlight.length > 0 ? highlight[0] : null;
  }
  for (const idx of highlight) {
    if (prevArr[idx] !== currArr[idx]) return idx;
  }
  for (let i = 0; i < currArr.length; i++) {
    if (prevArr[i] !== currArr[i]) return i;
  }
  return null;
}

export function getStepDetails(
  algoName: string,
  curr: Partial<SimulationFrame> | null,
  prev: Partial<SimulationFrame> | null,
  frameIndex: number,
  totalFrames: number,
  target?: number
): StepDetails {
  const strategy = getStrategyTag(algoName);
  const lowerAlgo = algoName.toLowerCase();
  const isTree = /tree|avl|red[- ]black|bst/i.test(algoName);
  const isPathfinding = !isTree && Boolean(
    /bfs|dfs|dijkstra|a\*|astar|greedy|bellman|jps|path/i.test(algoName) ||
      (curr?.grid !== undefined && curr?.grid !== null) ||
      (curr?.path !== undefined && curr?.path !== null)
  );
  const isSorting = !isTree && Boolean(
    fallbackCatalog.sortingAlgorithms?.includes(algoName) || /sort/i.test(algoName)
  );
  const isSearching = !isTree && Boolean(
    fallbackCatalog.searchingAlgorithms?.includes(algoName) || /search/i.test(algoName)
  );

  // 1. Explicit Domain Explanations (DP and Tree arenas)
  if (curr?.explanation && !isPathfinding && !isSorting && !isSearching) {
    const isDP = /dp/i.test(algoName) || /knapsack|lcs|edit/i.test(algoName);

    let badge = isTree ? 'Tree Step' : isDP ? 'DP Transition' : 'State Step';
    let badgeType: StepBadgeType = isTree ? 'tree' : isDP ? 'dp' : 'step';

    if (curr.done) {
      badge = 'Solved';
      badgeType = 'done';
    } else if (frameIndex === 0 || /initial/i.test(curr.explanation)) {
      badge = 'Ready';
      badgeType = 'init';
    } else if (/rotat/i.test(curr.explanation)) {
      badge = 'Rotation';
      badgeType = 'tree';
    } else if (/not found/i.test(curr.explanation)) {
      badge = 'Not Found';
      badgeType = 'done';
    } else if (/found/i.test(curr.explanation)) {
      badge = 'Match Found';
      badgeType = 'done';
    } else if (/traversal/i.test(curr.explanation)) {
      badge = 'Traversal';
      badgeType = 'tree';
    } else if (/insert/i.test(curr.explanation)) {
      badge = 'Insertion';
      badgeType = 'tree';
    }

    let reason = isTree
      ? 'Updating pointers to preserve BST ordering and structural balance.'
      : 'Evaluating subproblem transition from already-memoized states.';

    if (/rotat/i.test(curr.explanation)) {
      reason = 'Rotating child subtree upward restores O(log N) height invariant in O(1) pointer updates.';
    } else if (isDP && lowerAlgo.includes('knapsack')) {
      reason = 'Choosing max(exclude item: dp[i-1][w], include item: dp[i-1][w-wt] + val).';
    } else if (isDP && lowerAlgo.includes('lcs')) {
      reason = 'Equal characters extend dp[i-1][j-1] + 1; mismatches carry forward max(top, left).';
    } else if (isDP && lowerAlgo.includes('edit')) {
      reason = 'Minimum edit cost across insert (left+1), delete (top+1), and replace (diag+1).';
    }

    return {
      badge,
      badgeType,
      strategy,
      action: curr.explanation,
      reason,
      metrics: [
        { label: 'Algorithm', value: algoName },
        { label: 'Step', value: `${frameIndex + 1} / ${Math.max(1, totalFrames)}` },
        { label: 'State', value: curr.done ? 'Complete' : 'Active' },
      ],
    };
  }

  // 2. Frame 0 — Initial State
  if (frameIndex === 0) {
    if (isSorting) {
      const size = curr?.array?.length ?? 0;
      return {
        badge: 'Initialized',
        badgeType: 'init',
        strategy,
        action: `${size}-element input loaded for ${algoName}.`,
        reason: 'Original unsorted array state before the first comparison or partition.',
        metrics: [
          { label: 'Elements', value: String(size) },
          { label: 'Comparisons', value: '0' },
          { label: 'Writes', value: '0' },
          { label: 'Elapsed', value: '0 ms' },
        ],
      };
    }

    if (isSearching) {
      const size = curr?.array?.length ?? 0;
      return {
        badge: 'Initialized',
        badgeType: 'init',
        strategy,
        action: `Search window [0..${Math.max(0, size - 1)}] primed for target ${target ?? '—'}.`,
        reason: 'All indices await inspection before the first probe.',
        metrics: [
          { label: 'Elements', value: String(size) },
          { label: 'Target', value: String(target ?? '—') },
          { label: 'Probes', value: '0' },
          { label: 'Elapsed', value: '0 ms' },
        ],
      };
    }

    if (isPathfinding) {
      return {
        badge: 'Initialized',
        badgeType: 'init',
        strategy,
        action: `Grid and frontier seeded at Start for ${algoName}.`,
        reason: 'Start coordinate enqueued with distance 0; awaiting first neighbor expansion.',
        metrics: [
          { label: 'Explored', value: '0' },
          { label: 'Frontier', value: '1' },
          { label: 'Path Cost', value: '—' },
          { label: 'Elapsed', value: '0 ms' },
        ],
      };
    }
  }

  // 3. Pathfinding Arena (8 algorithms)
  if (isPathfinding) {
    let visitedCount = 0;
    let frontierCount = 0;
    let totalTraversable = 0;
    if (curr?.grid) {
      for (let r = 0; r < curr.grid.length; r++) {
        for (let c = 0; c < curr.grid[r].length; c++) {
          const cell = curr.grid[r][c];
          if (cell !== 'WALL') totalTraversable++;
          if (cell === 'VISITED' || cell === 'VISITED_FORWARD' || cell === 'VISITED_BACKWARD') {
            visitedCount++;
          } else if (
            cell === 'FRONTIER' ||
            cell === 'FRONTIER_FORWARD' ||
            cell === 'FRONTIER_BACKWARD'
          ) {
            frontierCount++;
          }
        }
      }
    }

    const exploredNum = curr?.steps || visitedCount || frameIndex + 1;
    const elapsedStr = formatDurationMs(curr?.timeMs ?? 0);
    const endCoord = findGridCoord(curr?.grid, 'END');

    if (curr?.pathFound || (curr?.path && curr.path.length > 0)) {
      const pathLen = curr.path?.length ?? 0;
      const effPct =
        exploredNum > 0 ? Math.min(100, Math.round((pathLen / exploredNum) * 100)) : 100;
      return {
        badge: 'Path Found',
        badgeType: 'done',
        strategy,
        action: `Shortest path found with ${pathLen} steps after visiting ${exploredNum} cells.`,
        reason:
          lowerAlgo.includes('dfs')
            ? 'Backtracked parent chain from Target; DFS returns the first valid route found, not necessarily shortest.'
            : 'Parent pointers backtracked from Target to Start once termination criteria settled.',
        metrics: [
          { label: 'Path Steps', value: String(pathLen) },
          { label: 'Explored', value: String(exploredNum) },
          { label: 'Efficiency', value: `${effPct}%` },
          { label: 'Elapsed', value: elapsedStr },
        ],
      };
    }

    if (curr?.done && !curr?.pathFound) {
      return {
        badge: 'No Path',
        badgeType: 'done',
        strategy,
        action: `Destination unreachable after exhausting ${exploredNum} reachable cells.`,
        reason: 'Frontier queue drained completely with walls separating Start and Target.',
        metrics: [
          { label: 'Explored', value: String(exploredNum) },
          { label: 'Frontier', value: '0' },
          { label: 'Result', value: 'Blocked' },
          { label: 'Elapsed', value: elapsedStr },
        ],
      };
    }

    const newlyVisited = diffNewlyVisited(prev?.grid, curr?.grid);
    const hDist =
      newlyVisited && endCoord
        ? Math.abs(newlyVisited.r - endCoord.r) + Math.abs(newlyVisited.c - endCoord.c)
        : null;
    const statusText =
      curr?.status && !curr.status.startsWith('Ready') && curr.status !== 'Running'
        ? curr.status
        : newlyVisited
          ? `Settled cell (${newlyVisited.r}, ${newlyVisited.c}) and relaxed open neighbors.`
          : `Expanded ${exploredNum} of ${totalTraversable || '—'} open cells.`;

    let badge = 'Frontier Step';
    let reason = 'Popping next active node and enqueuing valid orthogonal neighbors.';
    if (lowerAlgo.includes('a*') || lowerAlgo.includes('astar')) {
      badge = 'f = g + h';
      reason =
        hDist !== null
          ? `Selected lowest f(n) = g(n) + h(n) (remaining Manhattan distance h = ${hDist}).`
          : 'Prioritizing lowest total estimated cost f(n) = g(n) + h(n).';
    } else if (lowerAlgo.includes('dijkstra')) {
      badge = 'Min-Cost Settle';
      reason = 'Settled unvisited cell with lowest cumulative path weight g(n).';
    } else if (lowerAlgo.includes('bellman')) {
      badge = 'Edge Relax';
      reason = 'Scanning grid edges in passes to tighten shortest cumulative distances.';
    } else if (lowerAlgo.includes('bidirectional')) {
      badge = 'Dual Frontier';
      reason = 'Expanding Start and Target wavefronts simultaneously until frontiers collide.';
    } else if (lowerAlgo.includes('greedy')) {
      badge = 'Heuristic Min';
      reason =
        hDist !== null
          ? `Chose frontier cell closest to target (h = ${hDist}), ignoring prior path cost g(n).`
          : 'Expanding purely by heuristic h(n) toward Target.';
    } else if (lowerAlgo.includes('jps')) {
      badge = 'Jump Point';
      reason = 'Skipping symmetric grid corridors and expanding only forced-neighbor jump points.';
    } else if (lowerAlgo.includes('bfs')) {
      badge = 'Wavefront';
      reason = 'FIFO queue processes equal-distance layers uniformly for fewest unweighted hops.';
    } else if (lowerAlgo.includes('dfs')) {
      badge = 'Deep Corridor';
      reason = 'LIFO stack commits down one corridor until hitting a wall before backtracking.';
    }

    return {
      badge,
      badgeType: 'path',
      strategy,
      action: statusText,
      reason,
      metrics: [
        { label: 'Explored', value: String(exploredNum) },
        { label: 'Frontier', value: String(frontierCount) },
        { label: hDist !== null ? 'Heuristic h' : 'Coverage', value: hDist !== null ? String(hDist) : totalTraversable > 0 ? `${Math.round((exploredNum / totalTraversable) * 100)}%` : '—' },
        { label: 'Elapsed', value: elapsedStr },
      ],
    };
  }

  // 4. Sorting Arena (12 algorithms)
  if (isSorting) {
    const arr = curr?.array ?? [];
    const n = arr.length;
    const cmps = curr?.comparisons ?? 0;
    const swaps = curr?.swaps ?? 0;
    const elapsedStr = formatDurationMs(curr?.timeMs ?? 0);
    const hl = curr?.highlight ?? [];
    const isCompleted = Boolean(curr?.done || (totalFrames > 0 && frameIndex >= totalFrames - 1));

    const sortingMetrics: StepMetricCell[] = [
      { label: 'Comparisons', value: cmps.toLocaleString() },
      { label: lowerAlgo.includes('counting') || lowerAlgo.includes('radix') || lowerAlgo.includes('merge') ? 'Writes' : 'Swaps', value: swaps.toLocaleString() },
      { label: curr?.pivotIndex !== undefined && curr.pivotIndex >= 0 ? 'Pivot' : curr?.heapBoundary !== undefined && curr.heapBoundary >= 0 ? 'Heap Bound' : 'Elements', value: curr?.pivotIndex !== undefined && curr.pivotIndex >= 0 ? `${arr[curr.pivotIndex] ?? '—'} [${curr.pivotIndex}]` : curr?.heapBoundary !== undefined && curr.heapBoundary >= 0 ? String(curr.heapBoundary) : String(n) },
      { label: 'Elapsed', value: elapsedStr },
    ];

    if (isCompleted) {
      let summaryReason = `Verified non-decreasing order across all ${n} elements.`;
      if (lowerAlgo.includes('merge')) {
        summaryReason = `Divided ${n} elements recursively and merged runs in ${cmps} comparisons & ${swaps} array writes.`;
      } else if (lowerAlgo.includes('quick')) {
        summaryReason = `Recursive pivot partitions settled all subarrays using ${cmps} comparisons & ${swaps} swaps.`;
      } else if (lowerAlgo.includes('counting') || lowerAlgo.includes('radix')) {
        summaryReason = `Non-comparison bucket distribution sorted ${n} elements in ${swaps} array writes (0 element comparisons).`;
      } else if (lowerAlgo.includes('heap')) {
        summaryReason = `Built max-heap and extracted elements top-down using ${cmps} comparisons & ${swaps} sift swaps.`;
      }
      return {
        badge: 'Sorted',
        badgeType: 'done',
        strategy,
        action: `${algoName} sorted all ${n} elements cleanly.`,
        reason: summaryReason,
        metrics: sortingMetrics,
      };
    }

    // 4a. Counting Sort & Radix Sort (non-comparison bucket writes)
    if (lowerAlgo.includes('counting') || lowerAlgo.includes('radix')) {
      const idx = hl[0] ?? findArrayDiffIndex(prev?.array, arr, hl);
      const val = idx !== null ? arr[idx] : undefined;
      const wroteValue = prev?.array && idx !== null && prev.array[idx] !== arr[idx];
      const isCounting = lowerAlgo.includes('counting');

      return {
        badge: wroteValue ? 'Bucket Write' : isCounting ? 'Frequency Tally' : 'Digit Scan',
        badgeType: wroteValue ? 'swap' : 'step',
        strategy,
        action:
          idx !== null && val !== undefined
            ? wroteValue
              ? `Placed ${val} into output index ${idx} from ${isCounting ? 'frequency count' : 'digit bucket'}.`
              : `${isCounting ? 'Counted frequency of' : 'Read radix digit of'} value ${val} at index ${idx}.`
            : `${algoName} processing positional buckets.`,
        reason: isCounting
          ? 'Counting Sort tallies value occurrences first, then writes each value directly into its prefix-sum offset without comparing elements.'
          : 'Radix Sort groups keys by one decimal digit at a time from least-significant to most-significant digit.',
        metrics: sortingMetrics,
      };
    }

    // 4b. Merge Sort & Tim Sort
    if (lowerAlgo.includes('merge') || (curr?.mergeRegionStart !== undefined && curr.mergeRegionStart >= 0)) {
      const hasBounds =
        curr?.mergeRegionStart !== undefined &&
        curr.mergeRegionStart >= 0 &&
        curr?.mergeRegionEnd !== undefined &&
        curr.mergeRegionEnd >= 0;
      const writesIncreased = prev?.swaps !== undefined && swaps > prev.swaps;
      const idx = hl[0];
      const val = idx !== undefined ? arr[idx] : undefined;

      if (hasBounds) {
        return {
          badge: 'Merge Window',
          badgeType: 'merge',
          strategy,
          action: `Merging sorted halves across range [${curr!.mergeRegionStart}..${curr!.mergeRegionEnd}].`,
          reason:
            'Reading the smaller front element from Left and Right sorted halves into the merged subarray.',
          metrics: sortingMetrics,
        };
      }

      if (hl.length >= 2 && arr[hl[0]] !== undefined && arr[hl[1]] !== undefined) {
        const [a, b] = hl;
        return {
          badge: 'Merge Compare',
          badgeType: 'merge',
          strategy,
          action: `Comparing Left (${arr[a]}) and Right (${arr[b]}) branch candidates.`,
          reason: `The smaller value (${Math.min(arr[a], arr[b])}) moves next into the merged output.`,
          metrics: sortingMetrics,
        };
      }

      return {
        badge: writesIncreased ? 'Merge Write' : 'Merge Step',
        badgeType: 'merge',
        strategy,
        action:
          curr?.status && !curr.status.startsWith('Ready')
            ? curr.status
            : idx !== undefined && val !== undefined
              ? `${writesIncreased ? 'Wrote' : 'Selected'} ${val} into index ${idx}.`
              : 'Combining adjacent sorted runs.',
        reason: lowerAlgo.includes('tim')
          ? 'Tim Sort builds short sorted runs with Insertion Sort, then merges runs bottom-up.'
          : 'Stable divide-and-conquer merge places the smaller head of two pre-sorted halves in sequence.',
        metrics: sortingMetrics,
      };
    }

    // 4c. Quick Sort
    if (lowerAlgo.includes('quick')) {
      const pIdx = curr?.pivotIndex ?? -1;
      const pivotVal = pIdx >= 0 ? arr[pIdx] : undefined;
      const swapsIncreased = prev?.swaps !== undefined && swaps > prev.swaps;

      if (swapsIncreased && hl.length >= 2) {
        const [i, j] = hl;
        const oldA = prev?.array?.[i] ?? arr[j];
        const oldB = prev?.array?.[j] ?? arr[i];
        return {
          badge: 'Partition Swap',
          badgeType: 'swap',
          strategy,
          action: `Swapped ${oldA} and ${oldB} at indices [${i}, ${j}]${pivotVal !== undefined ? ` around pivot ${pivotVal}` : ''}.`,
          reason:
            'Elements smaller than pivot move into the lower partition; larger elements stay above the partition boundary.',
          metrics: sortingMetrics,
        };
      }

      if (hl.length === 2 && arr[hl[0]] !== undefined && arr[hl[1]] !== undefined) {
        const [j, hi] = hl;
        return {
          badge: 'Pivot Compare',
          badgeType: 'pivot',
          strategy,
          action: `Testing a[${j}] (${arr[j]}) against pivot ${pivotVal ?? arr[hi]}.`,
          reason:
            arr[j] < (pivotVal ?? arr[hi])
              ? `${arr[j]} < pivot → qualifies for the left smaller-than-pivot region.`
              : `${arr[j]} ≥ pivot → remains on the right partition side.`,
          metrics: sortingMetrics,
        };
      }

      if (pIdx >= 0 && pivotVal !== undefined) {
        return {
          badge: 'Pivot Locked',
          badgeType: 'pivot',
          strategy,
          action: curr?.status && !curr.status.startsWith('Ready') ? curr.status : `Pivot ${pivotVal} positioned at index ${pIdx}.`,
          reason: 'All elements left of pivot are smaller and all to the right are ≥ pivot; subarrays recurse independently.',
          metrics: sortingMetrics,
        };
      }
    }

    // 4d. Heap Sort
    if (lowerAlgo.includes('heap') || (curr?.heapBoundary !== undefined && curr.heapBoundary >= 0)) {
      const swapsIncreased = prev?.swaps !== undefined && swaps > prev.swaps;
      const boundary = curr?.heapBoundary ?? -1;
      return {
        badge: swapsIncreased ? 'Heap Sift' : 'Heapify',
        badgeType: 'heap',
        strategy,
        action:
          curr?.status && !curr.status.startsWith('Ready')
            ? curr.status
            : hl.length >= 2
              ? `Sifting subtree indices [${hl[0]}, ${hl[1]}] within heap size ${boundary >= 0 ? boundary : n}.`
              : `Maintaining max-heap property (boundary ${boundary >= 0 ? boundary : n}).`,
        reason:
          'Parent nodes must dominate their children (2i+1, 2i+2) so extracting index 0 always yields the largest unsorted element.',
        metrics: sortingMetrics,
      };
    }

    // 4e. Shell Sort & Comb Sort (Gapped comparison / shift)
    if (lowerAlgo.includes('shell') || lowerAlgo.includes('comb')) {
      const swapsIncreased = prev?.swaps !== undefined && swaps > prev.swaps;
      if (hl.length >= 2) {
        const [a, b] = hl;
        const gap = Math.abs(b - a);
        const vA = arr[a];
        const vB = arr[b];
        return {
          badge: `Gap = ${gap}`,
          badgeType: swapsIncreased ? 'swap' : 'compare',
          strategy,
          action: swapsIncreased
            ? `Exchanged gap-${gap} pair at [${a}, ${b}] (${vA ?? '—'} ↔ ${vB ?? '—'}).`
            : `Comparing gap-${gap} pair a[${a}] (${vA}) and a[${b}] (${vB}).`,
          reason: lowerAlgo.includes('shell')
            ? `Moving elements by stride ${gap} puts distant keys closer to their final slot before finishing with gap 1 Insertion Sort.`
            : `Eliminating small out-of-place "turtle" values using comb stride ${gap} before tightening toward adjacent swaps.`,
          metrics: sortingMetrics,
        };
      }
    }

    // 4f. Insertion Sort
    if (lowerAlgo.includes('insertion')) {
      const swapsIncreased = prev?.swaps !== undefined && swaps > prev.swaps;
      if (swapsIncreased && hl.length >= 2) {
        const [j, jNext] = hl;
        return {
          badge: 'Shift Right',
          badgeType: 'swap',
          strategy,
          action: `Shifted ${arr[jNext]} from index ${j} → ${jNext} inside sorted prefix.`,
          reason: 'Making room inside the already-sorted left prefix for the current key.',
          metrics: sortingMetrics,
        };
      }
      if (hl.length === 1 && arr[hl[0]] !== undefined) {
        const idx = hl[0];
        const isInsert = /insert/i.test(curr?.status ?? '');
        return {
          badge: isInsert ? 'Key Placed' : 'Key Selected',
          badgeType: 'compare',
          strategy,
          action: isInsert
            ? `Inserted key ${arr[idx]} into sorted position ${idx}.`
            : `Selected unsorted key ${arr[idx]} at index ${idx} to insert into left prefix.`,
          reason: 'Prefix [0..i] stays sorted after each key lands at its ordered slot.',
          metrics: sortingMetrics,
        };
      }
    }

    // 4g. Selection Sort
    if (lowerAlgo.includes('selection')) {
      const swapsIncreased = prev?.swaps !== undefined && swaps > prev.swaps;
      if (swapsIncreased && hl.length >= 2) {
        const [i, minIdx] = hl;
        return {
          badge: 'Min Locked',
          badgeType: 'swap',
          strategy,
          action: `Placed minimum ${arr[i]} into sorted slot ${i} (from index ${minIdx}).`,
          reason: 'Selection Sort performs at most O(n) writes total by swapping only after scanning the full suffix.',
          metrics: sortingMetrics,
        };
      }
      if (hl.length >= 2 && arr[hl[0]] !== undefined && arr[hl[1]] !== undefined) {
        return {
          badge: 'Min Scan',
          badgeType: 'compare',
          strategy,
          action: `Scanning slot ${hl[1]} (${arr[hl[1]]}) against candidate prefix ${hl[0]} (${arr[hl[0]]}).`,
          reason: 'Searching unsorted suffix for the smallest remaining value.',
          metrics: sortingMetrics,
        };
      }
    }

    // 4h. Bubble Sort, Cocktail Sort & Pairwise Fallbacks
    const swapsIncreased = prev?.swaps !== undefined && swaps > prev.swaps;
    const isSwap = swapsIncreased || /swap/i.test(curr?.status ?? '');
    if (hl.length >= 2 && arr[hl[0]] !== undefined && arr[hl[1]] !== undefined) {
      const [i, j] = hl;
      const v1 = arr[i];
      const v2 = arr[j];
      if (isSwap) {
        const oldA = prev?.array?.[i] ?? v2;
        const oldB = prev?.array?.[j] ?? v1;
        return {
          badge: 'In-Place Swap',
          badgeType: 'swap',
          strategy,
          action: `Swapped ${oldA} and ${oldB} at indices [${i}, ${j}].`,
          reason: lowerAlgo.includes('cocktail')
            ? 'Bidirectional sweep pushes both maxima rightward and minima leftward each full pass.'
            : `Because ${oldA} > ${oldB}, swapping advances the larger element one index right.`,
          metrics: sortingMetrics,
        };
      }
      const inverted = i < j ? v1 > v2 : v2 > v1;
      return {
        badge: 'Comparison',
        badgeType: 'compare',
        strategy,
        action: `Comparing index ${i} (${v1}) and index ${j} (${v2}): ${v1 <= v2 ? 'in order' : 'inverted'}.`,
        reason: inverted
          ? `Because ${v1} > ${v2}, adjacent elements violate ascending order and swap next.`
          : `Because ${v1} ≤ ${v2}, relative order holds cleanly without a swap.`,
        metrics: sortingMetrics,
      };
    }

    return {
      badge: 'Sort Pass',
      badgeType: 'step',
      strategy,
      action: curr?.status && !curr.status.startsWith('Ready') ? curr.status : `Executing ${algoName} step ${frameIndex + 1}.`,
      reason: 'Advancing active indices toward verified sorted order.',
      metrics: sortingMetrics,
    };
  }

  // 5. Searching Arena (6 algorithms)
  if (isSearching) {
    const arr = curr?.array ?? [];
    const n = arr.length;
    const cmps = curr?.comparisons ?? 0;
    const elapsedStr = formatDurationMs(curr?.timeMs ?? 0);
    const hl = curr?.highlight ?? [];
    const foundIdx = curr?.foundIndex;
    const found = foundIdx !== null && foundIdx !== undefined && foundIdx >= 0;
    const isDone = Boolean(curr?.done || (totalFrames > 0 && frameIndex >= totalFrames - 1));

    const searchMetrics: StepMetricCell[] = [
      { label: 'Checks', value: String(cmps) },
      { label: 'Target', value: String(target ?? '—') },
      {
        label: found ? 'Found At' : hl.length >= 3 ? 'Window' : 'Index',
        value: found
          ? `Index ${foundIdx}`
          : hl.length >= 3
            ? `[${hl[0]}..${hl[hl.length - 1]}]`
            : hl.length > 0
              ? String(hl[0])
              : '—',
      },
      { label: 'Elapsed', value: elapsedStr },
    ];

    if (found) {
      return {
        badge: 'Target Found',
        badgeType: 'done',
        strategy,
        action: `Matched target ${target ?? arr[foundIdx!]} at index ${foundIdx} in ${cmps} ${cmps === 1 ? 'check' : 'checks'}.`,
        reason: 'Equality verified; search halts immediately without scanning remaining elements.',
        metrics: searchMetrics,
      };
    }

    if (isDone) {
      return {
        badge: 'Not Found',
        badgeType: 'done',
        strategy,
        action: `Target ${target ?? '—'} is absent after ${cmps} comparisons.`,
        reason: 'Search interval collapsed to empty with no matching element.',
        metrics: searchMetrics,
      };
    }

    // Ternary Search (Java sends [low, mid1, mid2, high])
    if (lowerAlgo.includes('ternary') && hl.length === 4) {
      const [lo, m1, m2, hi] = hl;
      return {
        badge: 'Three-Way Split',
        badgeType: 'search',
        strategy,
        action: `Probing trisection midpoints m1=${m1} (${arr[m1]}) and m2=${m2} (${arr[m2]}) over [${lo}..${hi}].`,
        reason:
          target !== undefined && arr[m1] !== undefined && arr[m2] !== undefined
            ? target < arr[m1]
              ? `${target} < ${arr[m1]} → eliminating upper two-thirds, narrowing to [${lo}..${m1 - 1}].`
              : target > arr[m2]
                ? `${target} > ${arr[m2]} → eliminating lower two-thirds, narrowing to [${m2 + 1}..${hi}].`
                : `Target lies between ${arr[m1]} and ${arr[m2]} → narrowing to [${m1 + 1}..${m2 - 1}].`
            : 'Discarding two of the three intervals after comparing both midpoints.',
        metrics: searchMetrics,
      };
    }

    // Binary / Exponential binary phase / Interpolation ([low, probe, high])
    if (hl.length === 3) {
      const [lo, probe, hi] = hl;
      const val = arr[probe];
      const isInterp = lowerAlgo.includes('interpolation');
      if (target !== undefined && val !== undefined) {
        const goRight = target > val;
        return {
          badge: isInterp ? 'Interpolated Probe' : 'Binary Halving',
          badgeType: 'search',
          strategy,
          action: `${isInterp ? 'Estimated' : 'Midpoint'} index ${probe} (${val}) ${goRight ? '<' : '>'} target (${target}) inside [${lo}..${hi}].`,
          reason: isInterp
            ? `Estimated probe by value ratio; discarding [${goRight ? `${lo}..${probe}` : `${probe}..${hi}`}] and retaining ${goRight ? 'upper' : 'lower'} sorted slice.`
            : `Sorted order lets us discard the entire ${goRight ? `left [${lo}..${probe}]` : `right [${probe}..${hi}]`} range in one check.`,
          metrics: searchMetrics,
        };
      }
    }

    // Worker single-highlight Binary Search (bounds encoded in status string)
    if (hl.length >= 1) {
      const idx = hl[hl.length === 3 ? 1 : 0];
      const val = arr[idx];

      if (lowerAlgo.includes('jump')) {
        const prevHl = prev?.highlight?.[0];
        const blockJump = prevHl !== undefined && idx - prevHl > 1;
        return {
          badge: blockJump ? 'Block Jump' : 'Block Scan',
          badgeType: 'search',
          strategy,
          action: blockJump
            ? `Jumped √n block boundary to index ${idx} (value ${val}).`
            : `Scanning linearly inside matched block at index ${idx} (value ${val}).`,
          reason: blockJump
            ? `Checking block ceiling against target ${target ?? ''}; advancing √${n} ≈ ${Math.max(1, Math.floor(Math.sqrt(n)))} elements per hop.`
            : 'Once the upper block bound exceeds target, linear scan locates the exact match within that √n block.',
          metrics: searchMetrics,
        };
      }

      if (lowerAlgo.includes('exponential')) {
        return {
          badge: 'Range Doubling',
          badgeType: 'search',
          strategy,
          action: `Testing exponentially doubled bound index ${idx} (value ${val}).`,
          reason: 'Doubling index 1 → 2 → 4 → 8 isolates a bounded interval [i/2..i] for fast Binary Search.',
          metrics: searchMetrics,
        };
      }

      if (lowerAlgo.includes('binary') && target !== undefined && val !== undefined) {
        const goRight = target > val;
        return {
          badge: 'Binary Halving',
          badgeType: 'search',
          strategy,
          action:
            curr?.status && !curr.status.startsWith('Initiating')
              ? curr.status
              : `Midpoint [${idx}] = ${val} ${goRight ? '<' : '>'} target (${target}).`,
          reason: goRight
            ? `Because ${val} < target in sorted order, every index ≤ ${idx} is eliminated.`
            : `Because ${val} > target in sorted order, every index ≥ ${idx} is eliminated.`,
          metrics: searchMetrics,
        };
      }

      return {
        badge: lowerAlgo.includes('interpolation') ? 'Interpolation' : 'Sequential Probe',
        badgeType: 'search',
        strategy,
        action: `Checked index ${idx} (value ${val}) against target ${target ?? '—'}.`,
        reason:
          lowerAlgo.includes('linear')
            ? `Data is not assumed sorted — Linear Search must inspect indices sequentially (${idx + 1} of ${n} checked).`
            : curr?.status || 'Advancing search probe toward target key.',
        metrics: searchMetrics,
      };
    }
  }

  return {
    badge: 'Step',
    badgeType: 'step',
    strategy,
    action: curr?.status || `Step ${frameIndex + 1} of ${Math.max(1, totalFrames)}.`,
    reason: 'Advancing simulation state.',
    metrics: [
      { label: 'Algorithm', value: algoName },
      { label: 'Step', value: `${frameIndex + 1} / ${Math.max(1, totalFrames)}` },
    ],
  };
}
