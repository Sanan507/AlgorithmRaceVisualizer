import { useState, useEffect, useMemo, useRef, lazy, Suspense, useCallback } from 'react';
import { MotionConfig, motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '../context/ThemeContext';
import { useAudio } from '../context/AudioContext';
import { AlgoRaceLogo } from '../components/AlgoRaceLogo';
import {
  BarChart3,
  Binary,
  ArrowRight,
  Cpu,
  Layers,
  Menu,
  X,
  Sun,
  Moon,
  Trophy,
  Play,
  Pause,
  RotateCcw,
  Check,
  Compass,
  AlertTriangle,
  Star,
  History,
  Settings,
  Search,
  StepForward,
  Code2,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';

const HeroMiniCanvas = lazy(() =>
  import('../components/HeroMiniCanvas').then((m) => ({ default: m.HeroMiniCanvas }))
);
const AlgorithmMatrix = lazy(() =>
  import('../components/AlgorithmMatrix').then((m) => ({ default: m.AlgorithmMatrix }))
);

export type NavigationPage =
  | 'sorting'
  | 'searching'
  | 'pathfinding'
  | 'dp'
  | 'trees'
  | 'quiz'
  | 'history'
  | 'settings';

type WorkbenchTab = 'sorting' | 'pathfinding' | 'dp' | 'quiz';
type PathAlgoMode = 'bfs' | 'dfs';
type CodeAlgoKey = 'quicksort' | 'bfs' | 'knapsack';
type CodeLangKey = 'ts' | 'java' | 'py';
type SpectrumKey = 'amber' | 'cyan' | 'violet' | 'emerald';

const SPECTRUM_OPTIONS: readonly { key: SpectrumKey; label: string; swatch: string }[] = [
  { key: 'amber', label: 'Signal Amber', swatch: '#f97316' },
  { key: 'cyan', label: 'Cyber Cyan', swatch: '#06b6d4' },
  { key: 'violet', label: 'Hyper Violet', swatch: '#8b5cf6' },
  { key: 'emerald', label: 'Matrix Emerald', swatch: '#10b981' },
];

interface Props {
  onNavigate: (page: NavigationPage) => void;
  darkMode?: boolean;
  setDarkMode?: (val: boolean) => void;
}

interface SortBarItem {
  id: number;
  val: number;
}

interface QuizQuestion {
  question: string;
  options: string[];
  correct: number;
  explanation: string;
}

interface CommandItem {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  action: () => void;
}

const SAMPLE_QUIZ_QUESTIONS: readonly QuizQuestion[] = [
  {
    question:
      'What is the worst-case time complexity of Quick Sort when the chosen pivot is always an extreme element?',
    options: ['O(n log n)', 'O(n²)', 'O(n)', 'O(log n)'],
    correct: 1,
    explanation:
      'Unbalanced partitions of size (n - 1) and 0 produce a recursion tree of depth n, yielding O(n²) comparisons.',
  },
  {
    question:
      'Which graph traversal guarantees the shortest path on an unweighted grid with equal edge costs?',
    options: [
      'Depth-First Search (DFS)',
      'Breadth-First Search (BFS)',
      'Greedy Best-First',
      'Randomized Walk',
    ],
    correct: 1,
    explanation:
      'Breadth-First Search expands nodes layer by layer in distance order, guaranteeing the shortest unweighted route in O(V + E).',
  },
  {
    question:
      'In dynamic programming, which property allows reusing solutions stored in a recurrence table?',
    options: [
      'Overlapping Subproblems',
      'Greedy Choice Property',
      'Amortized Doubling',
      'Tail Recursion',
    ],
    correct: 0,
    explanation:
      'Overlapping subproblems ensure identical sub-states recur across branches so memoizing each table cell prevents duplicate work.',
  },
];

const ARENA_JUMP_ITEMS: readonly {
  page: NavigationPage;
  label: string;
  hotkey: string;
  icon: typeof BarChart3;
}[] = [
  { page: 'sorting', label: 'Sorting Arena', hotkey: '1', icon: BarChart3 },
  { page: 'searching', label: 'Search Arena', hotkey: '2', icon: Binary },
  { page: 'pathfinding', label: 'Pathfinding Grid', hotkey: '3', icon: Compass },
  { page: 'dp', label: 'DP Matrix', hotkey: '4', icon: Layers },
  { page: 'trees', label: 'Tree Arena', hotkey: '5', icon: Cpu },
  { page: 'quiz', label: 'AlgoGym', hotkey: 'Q', icon: Trophy },
];

const WORKBENCH_TABS: readonly {
  key: WorkbenchTab;
  label: string;
  icon: typeof BarChart3;
}[] = [
  { key: 'sorting', label: 'Sorting', icon: BarChart3 },
  { key: 'pathfinding', label: 'Pathfinding', icon: Compass },
  { key: 'dp', label: 'DP Matrix', icon: Layers },
  { key: 'quiz', label: 'Drills', icon: Trophy },
];

const CODE_DEMO_DATA: Record<
  CodeAlgoKey,
  {
    label: string;
    states: readonly string[];
    code: Record<CodeLangKey, readonly string[]>;
  }
> = {
  quicksort: {
    label: 'Quick Sort',
    states: [
      'Select pivot = arr[high] (42)',
      'Scan partition pointer j across [low..high - 1]',
      'Swap arr[i] <-> arr[j] when arr[j] <= pivot',
      'Place pivot into final rank index i + 1',
      'Recurse concurrently on left and right sub-arrays',
    ],
    code: {
      ts: [
        'const pivot = arr[high];',
        'for (let j = low; j < high; j++) {',
        '  if (arr[j] <= pivot) swap(arr, ++i, j);',
        '}',
        'swap(arr, i + 1, high); return i + 1;',
      ],
      java: [
        'int pivot = arr[high];',
        'for (int j = low; j < high; j++) {',
        '    if (arr[j] <= pivot) swap(arr, ++i, j);',
        '}',
        'swap(arr, i + 1, high); return i + 1;',
      ],
      py: [
        'pivot = arr[high]',
        'for j in range(low, high):',
        '    if arr[j] <= pivot: i += 1; swap(arr, i, j)',
        '# Partition boundary settled at i',
        'swap(arr, i + 1, high); return i + 1',
      ],
    },
  },
  bfs: {
    label: 'BFS Wavefront',
    states: [
      'Enqueue start node and mark visited',
      'Dequeue earliest coordinate from FIFO wave',
      'Stop immediately when target coordinate matches',
      'Filter unvisited orthogonal neighbors without walls',
      'Record parent pointer and push to wave queue',
    ],
    code: {
      ts: [
        'const queue = [start]; visited.add(start);',
        'while (queue.length > 0) { const u = queue.shift()!;',
        '  if (u === target) return tracePath(parent, u);',
        '  for (const v of neighbors(u)) if (!visited.has(v)) {',
        '    visited.add(v); parent.set(v, u); queue.push(v); }',
      ],
      java: [
        'Queue<Node> q = new ArrayDeque<>(); q.add(start);',
        'while (!q.isEmpty()) { Node u = q.poll();',
        '    if (u.equals(target)) return tracePath(parent, u);',
        '    for (Node v : neighbors(u)) if (seen.add(v)) {',
        '        parent.put(v, u); q.add(v); }',
      ],
      py: [
        'q = deque([start]); visited = {start}',
        'while q: u = q.popleft()',
        '    if u == target: return trace_path(parent, u)',
        '    for v in neighbors(u):',
        '        if v not in visited: visited.add(v); parent[v] = u; q.append(v)',
      ],
    },
  },
  knapsack: {
    label: '0/1 Knapsack',
    states: [
      'Iterate over candidate item index i = 1..n',
      'Sweep residual weight capacity w = 1..W',
      'Carry forward value if item weight exceeds w',
      'Compare skip vs include branch: dp[i-1][w-wt] + val',
      'Memoize optimal substructure state dp[i][w]',
    ],
    code: {
      ts: [
        'for (let i = 1; i <= n; i++) {',
        '  for (let w = 1; w <= W; w++) {',
        '    if (wt[i] > w) dp[i][w] = dp[i - 1][w];',
        '    else dp[i][w] = Math.max(dp[i - 1][w],',
        '      val[i] + dp[i - 1][w - wt[i]]); }',
      ],
      java: [
        'for (int i = 1; i <= n; i++) {',
        '    for (int w = 1; w <= W; w++) {',
        '        if (wt[i] > w) dp[i][w] = dp[i - 1][w];',
        '        else dp[i][w] = Math.max(dp[i - 1][w],',
        '            val[i] + dp[i - 1][w - wt[i]]); }',
      ],
      py: [
        'for i in range(1, n + 1):',
        '    for w in range(1, W + 1):',
        '        if wt[i] > w: dp[i][w] = dp[i - 1][w]',
        '        else: dp[i][w] = max(dp[i - 1][w],',
        '            val[i] + dp[i - 1][w - wt[i]])',
      ],
    },
  },
};

const INITIAL_SORT_BARS: readonly SortBarItem[] = [
  { id: 1, val: 58 },
  { id: 2, val: 24 },
  { id: 3, val: 82 },
  { id: 4, val: 34 },
  { id: 5, val: 94 },
  { id: 6, val: 63 },
  { id: 7, val: 18 },
  { id: 8, val: 76 },
];

const INITIAL_GRID_WALLS = (() => {
  const initial = new Array<boolean>(49).fill(false);
  [8, 9, 10, 17, 24, 25, 26, 31, 38, 39, 40].forEach((idx) => {
    initial[idx] = true;
  });
  return initial;
})();

const DP_WEIGHTS = [0, 2, 3, 4, 5] as const;
const DP_VALUES = [0, 3, 4, 5, 8] as const;
const DP_TABLE: readonly number[][] = (() => {
  const table: number[][] = Array.from({ length: 5 }, () => new Array<number>(6).fill(0));
  for (let i = 1; i <= 4; i++) {
    for (let w = 1; w <= 5; w++) {
      if (DP_WEIGHTS[i] <= w) {
        table[i][w] = Math.max(table[i - 1][w], table[i - 1][w - DP_WEIGHTS[i]] + DP_VALUES[i]);
      } else {
        table[i][w] = table[i - 1][w];
      }
    }
  }
  return table;
})();

function solveGridPath(
  walls: boolean[],
  mode: PathAlgoMode
): { path: number[]; visitedCount: number } {
  const start = 0;
  const target = 48;
  const frontier: number[] = [start];
  const visited = new Set<number>([start]);
  const parent = new Map<number, number>();

  while (frontier.length > 0) {
    const curr = mode === 'bfs' ? frontier.shift()! : frontier.pop()!;
    if (curr === target) {
      const path: number[] = [];
      let trace = target;
      while (trace !== start) {
        path.push(trace);
        trace = parent.get(trace)!;
      }
      path.push(start);
      return { path, visitedCount: visited.size };
    }

    const r = Math.floor(curr / 7);
    const c = curr % 7;
    const candidates: number[] = [];
    if (c < 6) candidates.push(curr + 1);
    if (r < 6) candidates.push(curr + 7);
    if (c > 0) candidates.push(curr - 1);
    if (r > 0) candidates.push(curr - 7);

    for (const next of candidates) {
      if (!walls[next] && !visited.has(next)) {
        visited.add(next);
        parent.set(next, curr);
        frontier.push(next);
      }
    }
  }

  return { path: [], visitedCount: visited.size };
}

export function LandingPage({ onNavigate, darkMode, setDarkMode }: Props) {
  const { themeMode, toggleTheme } = useTheme();
  const { play, playToneForValue, audioSettings, setAudioSettings } = useAudio();
  const isDark = darkMode !== undefined ? darkMode : themeMode === 'dark';
  const handleToggleTheme = setDarkMode ? () => setDarkMode(!isDark) : toggleTheme;

  const shellRef = useRef<HTMLDivElement | null>(null);
  const [spectrum, setSpectrum] = useState<SpectrumKey>(() => {
    try {
      const saved = localStorage.getItem('algorace_landing_spectrum') as SpectrumKey | null;
      return saved && ['amber', 'cyan', 'violet', 'emerald'].includes(saved) ? saved : 'cyan';
    } catch {
      return 'cyan';
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('sorting');
  const [viewMode, setViewMode] = useState<'tabbed' | 'all'>('tabbed');

  // Command Palette (Ctrl/Cmd + K)
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [paletteIndex, setPaletteIndex] = useState(0);
  const paletteInputRef = useRef<HTMLInputElement | null>(null);

  // 1. Physics Sorting Stepper
  const [sortBars, setSortBars] = useState<SortBarItem[]>(() => [...INITIAL_SORT_BARS]);
  const [sortMachine, setSortMachine] = useState<{ i: number; j: number; isSorted: boolean }>({
    i: 0,
    j: 0,
    isSorted: false,
  });
  const [comparingIds, setComparingIds] = useState<number[]>([]);
  const [swappingIds, setSwappingIds] = useState<number[]>([]);
  const [sortedIds, setSortedIds] = useState<number[]>([]);
  const [sortComps, setSortComps] = useState(0);
  const [sortSwaps, setSortSwaps] = useState(0);
  const [isAutoSorting, setIsAutoSorting] = useState(false);
  const clearHighlightTimerRef = useRef<number | null>(null);

  // 2. Interactive Pathfinding Grid (BFS vs DFS + drag painting)
  const [gridWalls, setGridWalls] = useState<boolean[]>(() => [...INITIAL_GRID_WALLS]);
  const [pathMode, setPathMode] = useState<PathAlgoMode>('bfs');
  const paintingModeRef = useRef<boolean | null>(null);

  // 3. Interactive & Auto-Playing DP Knapsack Matrix
  const [activeDpCell, setActiveDpCell] = useState<{ r: number; c: number }>({ r: 2, c: 3 });
  const [isPlayingDp, setIsPlayingDp] = useState(false);

  // 4. Interactive Quiz
  const [currentQuizIdx, setCurrentQuizIdx] = useState(0);
  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);

  // 5. Execution Proof Strip: Code Stepper + Scaling N Slider
  const [codeAlgo, setCodeAlgo] = useState<CodeAlgoKey>('quicksort');
  const [codeLang, setCodeLang] = useState<CodeLangKey>('ts');
  const [codeLine, setCodeLine] = useState(0);
  const [isAutoCode, setIsAutoCode] = useState(true);
  const [scalingN, setScalingN] = useState(320);

  const handleNavClick = useCallback(
    (page: NavigationPage) => {
      setMobileMenuOpen(false);
      setPaletteOpen(false);
      onNavigate(page);
    },
    [onNavigate]
  );

  const scrollToSection = useCallback((id: string) => {
    setMobileMenuOpen(false);
    setPaletteOpen(false);
    if (id === 'lp-hero') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 76;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  }, []);

  const updateSpectrum = useCallback(
    (next: SpectrumKey) => {
      setSpectrum(next);
      play('click');
      try {
        localStorage.setItem('algorace_landing_spectrum', next);
      } catch {
        // Ignore storage errors
      }
    },
    [play]
  );

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !shellRef.current) return;
    shellRef.current.style.setProperty('--mx', `${e.clientX}px`);
    shellRef.current.style.setProperty('--my', `${e.clientY}px`);
  }, []);

  const commandItems = useMemo<CommandItem[]>(
    () => [
      { id: 'sorting', label: 'Sorting Arena', category: 'Arena', shortcut: '1', action: () => handleNavClick('sorting') },
      { id: 'searching', label: 'Search Arena', category: 'Arena', shortcut: '2', action: () => handleNavClick('searching') },
      { id: 'pathfinding', label: 'Pathfinding Grid', category: 'Arena', shortcut: '3', action: () => handleNavClick('pathfinding') },
      { id: 'dp', label: 'DP Matrix Arena', category: 'Arena', shortcut: '4', action: () => handleNavClick('dp') },
      { id: 'trees', label: 'Tree Balancing Arena', category: 'Arena', shortcut: '5', action: () => handleNavClick('trees') },
      { id: 'quiz', label: 'AlgoGym Drills', category: 'Arena', shortcut: 'Q', action: () => handleNavClick('quiz') },
      { id: 'history', label: 'Benchmarks & Scaling Lab', category: 'Workspace', shortcut: 'H', action: () => handleNavClick('history') },
      { id: 'settings', label: 'Settings & Color Vision', category: 'Workspace', shortcut: 'S', action: () => handleNavClick('settings') },
      { id: 'theme', label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode', category: 'Atmosphere', shortcut: 'T', action: () => { handleToggleTheme(); setPaletteOpen(false); } },
      { id: 'spec-cyan', label: 'Spectrum: Cyber Cyan', category: 'Atmosphere', action: () => { updateSpectrum('cyan'); setPaletteOpen(false); } },
      { id: 'spec-amber', label: 'Spectrum: Signal Amber', category: 'Atmosphere', action: () => { updateSpectrum('amber'); setPaletteOpen(false); } },
      { id: 'spec-violet', label: 'Spectrum: Hyper Violet', category: 'Atmosphere', action: () => { updateSpectrum('violet'); setPaletteOpen(false); } },
      { id: 'spec-emerald', label: 'Spectrum: Matrix Emerald', category: 'Atmosphere', action: () => { updateSpectrum('emerald'); setPaletteOpen(false); } },
      { id: 'sec-workbench', label: 'Jump to Live Sandbox', category: 'Overview', action: () => scrollToSection('workbench') },
      { id: 'sec-execution', label: 'Jump to Code & Scaling Engine', category: 'Overview', action: () => scrollToSection('execution') },
      { id: 'sec-directory', label: 'Jump to Algorithm Directory', category: 'Overview', action: () => scrollToSection('directory') },
    ],
    [handleNavClick, handleToggleTheme, isDark, scrollToSection, updateSpectrum]
  );

  const filteredCommands = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    if (!q) return commandItems;
    return commandItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.category.toLowerCase().includes(q)
    );
  }, [commandItems, paletteQuery]);

  // Global Ctrl/Cmd + K Command Palette Binding
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => {
          const next = !prev;
          if (next) {
            setPaletteQuery('');
            setPaletteIndex(0);
          }
          return next;
        });
      } else if (e.key === 'Escape' && paletteOpen) {
        e.preventDefault();
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paletteOpen]);

  useEffect(() => {
    if (paletteOpen) {
      window.setTimeout(() => paletteInputRef.current?.focus(), 40);
    }
  }, [paletteOpen]);

  useEffect(() => {
    const stopPainting = () => {
      paintingModeRef.current = null;
    };
    window.addEventListener('pointerup', stopPainting);
    return () => window.removeEventListener('pointerup', stopPainting);
  }, []);

  useEffect(() => {
    return () => {
      if (clearHighlightTimerRef.current !== null) {
        window.clearTimeout(clearHighlightTimerRef.current);
      }
    };
  }, []);

  // Live Code Line Stepper interval
  useEffect(() => {
    if (!isAutoCode) return;
    const timer = window.setInterval(() => {
      setCodeLine((prev) => (prev + 1) % 5);
    }, 1350);
    return () => window.clearInterval(timer);
  }, [isAutoCode]);

  // DP Auto-Player interval
  useEffect(() => {
    if (!isPlayingDp) return;
    const timer = window.setInterval(() => {
      setActiveDpCell((prev) => {
        if (prev.c < 5) return { r: prev.r, c: prev.c + 1 };
        if (prev.r < 4) return { r: prev.r + 1, c: 0 };
        setIsPlayingDp(false);
        return { r: 4, c: 5 };
      });
    }, 520);
    return () => window.clearInterval(timer);
  }, [isPlayingDp]);

  const handleTabClick = (key: WorkbenchTab, cardId: string) => {
    play('click');
    setActiveTab(key);
    if (viewMode === 'all') {
      document.getElementById(cardId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Physics-keyed Sorting Stepper
  const stepSort = useCallback(() => {
    if (sortMachine.isSorted) {
      setSortedIds(sortBars.map((b) => b.id));
      setIsAutoSorting(false);
      return;
    }

    const arr = [...sortBars];
    const { i, j } = sortMachine;
    const comps = sortComps + 1;
    let swaps = sortSwaps;
    const newSorted = [...sortedIds];

    const leftBar = arr[j];
    const rightBar = arr[j + 1];
    setComparingIds([leftBar.id, rightBar.id]);

    if (leftBar.val > rightBar.val) {
      arr[j] = rightBar;
      arr[j + 1] = leftBar;
      swaps += 1;
      setSwappingIds([leftBar.id, rightBar.id]);
      playToneForValue?.(leftBar.val, 15, 100, 'swap');
    } else {
      setSwappingIds([]);
      playToneForValue?.(leftBar.val, 15, 100, 'compare');
    }

    let nextJ = j + 1;
    let nextI = i;
    let isDone = false;

    if (nextJ >= arr.length - 1 - i) {
      newSorted.push(arr[arr.length - 1 - i].id);
      nextJ = 0;
      nextI = i + 1;
    }

    if (nextI >= arr.length - 1) {
      for (const item of arr) {
        if (!newSorted.includes(item.id)) newSorted.push(item.id);
      }
      isDone = true;
      setIsAutoSorting(false);
    }

    setSortBars(arr);
    setSortComps(comps);
    setSortSwaps(swaps);
    setSortedIds(newSorted);
    setSortMachine({ i: nextI, j: nextJ, isSorted: isDone });

    if (clearHighlightTimerRef.current !== null) {
      window.clearTimeout(clearHighlightTimerRef.current);
    }
    clearHighlightTimerRef.current = window.setTimeout(() => {
      setComparingIds([]);
      setSwappingIds([]);
    }, 260);
  }, [sortBars, sortMachine, sortComps, sortSwaps, sortedIds, playToneForValue]);

  useEffect(() => {
    if (!isAutoSorting) return;
    const timer = window.setInterval(() => {
      stepSort();
    }, 340);
    return () => window.clearInterval(timer);
  }, [isAutoSorting, stepSort]);

  const shuffleSort = () => {
    setIsAutoSorting(false);
    if (clearHighlightTimerRef.current !== null) {
      window.clearTimeout(clearHighlightTimerRef.current);
    }
    const fresh: SortBarItem[] = Array.from({ length: 8 }, (_, idx) => ({
      id: idx + 1,
      val: Math.floor(Math.random() * 78) + 18,
    }));
    setSortBars(fresh);
    setSortMachine({ i: 0, j: 0, isSorted: false });
    setComparingIds([]);
    setSwappingIds([]);
    setSortedIds([]);
    setSortComps(0);
    setSortSwaps(0);
  };

  const setWallState = (idx: number, wall: boolean) => {
    if (idx === 0 || idx === 48) return;
    setGridWalls((prev) => {
      if (prev[idx] === wall) return prev;
      const next = [...prev];
      next[idx] = wall;
      return next;
    });
  };

  const randomizeMaze = () => {
    const next = new Array<boolean>(49).fill(false);
    for (let i = 1; i < 48; i++) {
      if (Math.random() < 0.28) next[i] = true;
    }
    setGridWalls(next);
  };

  const clearMaze = () => {
    setGridWalls(new Array<boolean>(49).fill(false));
  };

  const { path: computedPath, visitedCount } = useMemo(
    () => solveGridPath(gridWalls, pathMode),
    [gridWalls, pathMode]
  );

  const currentQuiz = SAMPLE_QUIZ_QUESTIONS[currentQuizIdx];
  const handleSelectQuizOption = (optIdx: number) => {
    if (selectedQuizOption !== null) return;
    setSelectedQuizOption(optIdx);
    if (optIdx === currentQuiz.correct) {
      setQuizScore((s) => s + 1);
      play('winner');
    } else {
      play('searchMiss');
    }
  };

  const nextQuizQuestion = () => {
    setSelectedQuizOption(null);
    setCurrentQuizIdx((prev) => (prev + 1) % SAMPLE_QUIZ_QUESTIONS.length);
  };

  // Scaling SVG Math Calculations (calibrated exact bounds)
  const scalingMetrics = useMemo(() => {
    const n = scalingN;
    const nLogN = Math.round(n * Math.log2(Math.max(2, n)));
    const nSquared = n * n;
    const speedup = (nSquared / Math.max(1, nLogN)).toFixed(1);
    return { n, nLogN, nSquared, speedup };
  }, [scalingN]);

  const scalingPlotGeometry = useMemo(() => {
    const W = 440;
    const H = 220;
    const padL = 48;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxN = 1000;
    const maxOps = 1000 * 1000;

    const toX = (n: number) => padL + ((n - 10) / (maxN - 10)) * plotW;
    const toY = (ops: number) => padT + plotH - (Math.sqrt(ops) / Math.sqrt(maxOps)) * plotH;

    const buildPath = (fn: (n: number) => number) => {
      const pts: string[] = [];
      for (let n = 10; n <= 1000; n += 30) {
        pts.push(`${n === 10 ? 'M' : 'L'}${toX(n).toFixed(1)},${toY(fn(n)).toFixed(1)}`);
      }
      pts.push(`L${toX(1000).toFixed(1)},${toY(fn(1000)).toFixed(1)}`);
      return pts.join(' ');
    };

    const currentX = toX(scalingN);
    const currentYQuad = toY(scalingN * scalingN);
    const currentYNLogN = toY(scalingN * Math.log2(scalingN));

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      quadPath: buildPath((n) => n * n),
      nLogNPath: buildPath((n) => n * Math.log2(n)),
      linearPath: buildPath((n) => n),
      currentX,
      currentYQuad,
      currentYNLogN,
    };
  }, [scalingN]);

  const activeCodeBlock = CODE_DEMO_DATA[codeAlgo];

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={shellRef}
        data-spectrum={spectrum}
        onPointerMove={handlePointerMove}
        className={`landing-page lp-shell ${!isDark ? 'light-mode' : ''}`}
      >
        <div className="lp-atmo-backdrop" aria-hidden="true">
          <div className="lp-atmo-grid" />
          <div className="lp-atmo-spotlight" />
          <div className="lp-atmo-orb lp-orb-primary" />
          <div className="lp-atmo-orb lp-orb-secondary" />
        </div>

        <a href="#lp-hero" className="lp-skip-link">
          Skip to content
        </a>

        {/* Top Workbench Header */}
        <header className="lp-navbar">
          <div className="lp-navbar-inner">
            <button
              type="button"
              className="lp-brand-btn"
              onClick={() => scrollToSection('lp-hero')}
              aria-label="AlgoRace home"
            >
              <AlgoRaceLogo size={28} showText={true} tagline="Benchmark Engine" />
            </button>

            <nav
              className="lp-nav-links"
              aria-label="Overview navigation"
              onMouseLeave={() => setHoveredNav(null)}
            >
              {[
                { id: 'workbench', label: 'Sandbox', type: 'scroll' as const },
                { id: 'execution', label: 'Engine', type: 'scroll' as const },
                { id: 'arenas', label: 'Arenas', type: 'scroll' as const },
                { id: 'directory', label: 'Directory', type: 'scroll' as const },
                { id: 'history', label: 'Benchmarks', type: 'route' as const },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="lp-nav-link"
                  onMouseEnter={() => setHoveredNav(item.id)}
                  onFocus={() => setHoveredNav(item.id)}
                  onClick={() =>
                    item.type === 'scroll'
                      ? scrollToSection(item.id)
                      : handleNavClick(item.id as NavigationPage)
                  }
                >
                  <span>{item.label}</span>
                  {hoveredNav === item.id && (
                    <motion.span
                      layoutId="lp-nav-glide"
                      className="lp-nav-glide"
                      transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    />
                  )}
                </button>
              ))}
            </nav>

            <div className="lp-nav-actions">
              <div className="lp-spectrum-dock" role="group" aria-label="Interface spectrum accent">
                {SPECTRUM_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    className={`lp-spectrum-orb ${spectrum === opt.key ? 'is-active' : ''}`}
                    style={{ '--orb-color': opt.swatch } as React.CSSProperties}
                    onClick={() => updateSpectrum(opt.key)}
                    title={`Accent: ${opt.label}`}
                    aria-label={`Select ${opt.label} accent`}
                    aria-pressed={spectrum === opt.key}
                  />
                ))}
              </div>

              <button
                type="button"
                className={`lp-icon-btn ${audioSettings.soundEnabled ? 'is-sound-on' : ''}`}
                onClick={() => {
                  const next = !audioSettings.soundEnabled;
                  setAudioSettings({ soundEnabled: next });
                  if (next) play('click');
                }}
                title={audioSettings.soundEnabled ? 'Mute sound effects' : 'Enable Web Audio synth'}
                aria-label={audioSettings.soundEnabled ? 'Mute sound effects' : 'Enable Web Audio synth'}
                aria-pressed={audioSettings.soundEnabled}
              >
                {audioSettings.soundEnabled ? (
                  <Volume2 size={15} aria-hidden="true" />
                ) : (
                  <VolumeX size={15} aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                className="lp-cmd-trigger"
                onClick={() => {
                  play('click');
                  setPaletteOpen(true);
                }}
                aria-label="Open command launcher (Ctrl+K)"
              >
                <Search size={13} aria-hidden="true" />
                <span>Jump</span>
                <kbd className="lp-kbd">Ctrl K</kbd>
              </button>

              <button
                type="button"
                className="lp-icon-btn"
                onClick={handleToggleTheme}
                title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {isDark ? (
                  <Sun size={16} aria-hidden="true" />
                ) : (
                  <Moon size={16} aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                className="lp-btn lp-btn-primary lp-nav-cta"
                onClick={() => handleNavClick('sorting')}
              >
                <span>Launch Arena</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="lp-icon-btn lp-mobile-menu-btn"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileMenuOpen}
                aria-controls="lp-mobile-drawer"
              >
                {mobileMenuOpen ? (
                  <X size={18} aria-hidden="true" />
                ) : (
                  <Menu size={18} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.nav
                id="lp-mobile-drawer"
                className="lp-mobile-drawer"
                aria-label="Mobile navigation"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              >
                <button
                  type="button"
                  onClick={() => scrollToSection('workbench')}
                  className="lp-drawer-link"
                >
                  <span>Live Sandbox</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('execution')}
                  className="lp-drawer-link"
                >
                  <span>Code &amp; Scaling Engine</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('arenas')}
                  className="lp-drawer-link"
                >
                  <span>All Workspaces</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('directory')}
                  className="lp-drawer-link"
                >
                  <span>Algorithm Directory</span>
                </button>
                <div className="lp-drawer-divider" role="separator" />
                <button
                  type="button"
                  onClick={() => handleNavClick('history')}
                  className="lp-drawer-link"
                >
                  <span>Benchmarks</span>
                  <kbd className="lp-kbd">H</kbd>
                </button>
                <button
                  type="button"
                  onClick={() => handleNavClick('settings')}
                  className="lp-drawer-link"
                >
                  <span>Settings</span>
                  <kbd className="lp-kbd">S</kbd>
                </button>
                <button
                  type="button"
                  className="lp-btn lp-btn-primary lp-drawer-cta"
                  onClick={() => handleNavClick('sorting')}
                >
                  <span>Launch Sorting Arena</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </motion.nav>
            )}
          </AnimatePresence>
        </header>

        {/* Command Launcher Overlay (Ctrl+K) */}
        <AnimatePresence>
          {paletteOpen && (
            <motion.div
              className="lp-cmd-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              onClick={() => setPaletteOpen(false)}
            >
              <motion.div
                className="lp-cmd-dialog"
                role="dialog"
                aria-modal="true"
                aria-label="Quick launch command palette"
                initial={{ opacity: 0, scale: 0.97, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: -10 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="lp-cmd-input-row">
                  <Search size={16} aria-hidden="true" />
                  <input
                    ref={paletteInputRef}
                    type="text"
                    placeholder="Jump to Sorting, Pathfinding, Benchmarks, or Settings…"
                    aria-label="Filter arenas and workspaces"
                    spellCheck={false}
                    autoComplete="off"
                    value={paletteQuery}
                    onChange={(e) => {
                      setPaletteQuery(e.target.value);
                      setPaletteIndex(0);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        setPaletteIndex((i) =>
                          filteredCommands.length ? (i + 1) % filteredCommands.length : 0
                        );
                      } else if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setPaletteIndex((i) =>
                          filteredCommands.length
                            ? (i - 1 + filteredCommands.length) % filteredCommands.length
                            : 0
                        );
                      } else if (e.key === 'Enter' && filteredCommands[paletteIndex]) {
                        e.preventDefault();
                        filteredCommands[paletteIndex].action();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="lp-cmd-esc"
                    onClick={() => setPaletteOpen(false)}
                  >
                    Esc
                  </button>
                </div>

                <ul className="lp-cmd-list" role="listbox" aria-label="Command options">
                  {filteredCommands.map((item, idx) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={idx === paletteIndex}
                        className={`lp-cmd-item ${idx === paletteIndex ? 'is-selected' : ''}`}
                        onMouseEnter={() => setPaletteIndex(idx)}
                        onClick={item.action}
                      >
                        <span className="lp-cmd-item-main">
                          <span>{item.label}</span>
                          <span className="lp-cmd-item-cat">{item.category}</span>
                        </span>
                        {item.shortcut && <kbd className="lp-kbd">{item.shortcut}</kbd>}
                      </button>
                    </li>
                  ))}
                  {filteredCommands.length === 0 && (
                    <li className="lp-cmd-empty">No matching workspaces for “{paletteQuery}”</li>
                  )}
                </ul>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="lp-main">
          {/* 1. Asymmetric Split Hero: Kinetic Thesis + 2x3 Command Grid | Live Dual-Lane Canvas */}
          <section id="lp-hero" className="lp-hero">
            <motion.div
              className="lp-hero-copy"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            >
              <h1 className="lp-hero-title">
                Watch algorithms{' '}
                <span className="lp-hero-gradient">fight the same data.</span>
              </h1>

              <p className="lp-hero-lead">
                Put up to six contenders on the same seed, inspect every comparison and invariant live,
                and measure real microsecond speedups across sorting, search, pathfinding, DP, and balanced trees.
              </p>

              <div className="lp-hero-actions">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  className="lp-btn lp-btn-primary lp-btn-lg"
                  onClick={() => handleNavClick('sorting')}
                >
                  <span>Start Racing</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </motion.button>

                <button
                  type="button"
                  className="lp-btn lp-btn-secondary lp-btn-lg"
                  onClick={() => scrollToSection('workbench')}
                >
                  <Play size={14} aria-hidden="true" />
                  <span>Try Interactive Sandbox</span>
                </button>
              </div>

              <div className="lp-jump-grid" aria-label="Direct arena shortcuts">
                {ARENA_JUMP_ITEMS.map(({ page, label, hotkey, icon: Icon }) => (
                  <motion.button
                    key={page}
                    type="button"
                    whileTap={{ scale: 0.985 }}
                    className="lp-jump-cell"
                    onClick={() => handleNavClick(page)}
                  >
                    <span className="lp-jump-left">
                      <Icon size={15} aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                    <kbd className="lp-kbd">{hotkey}</kbd>
                  </motion.button>
                ))}
              </div>
            </motion.div>

            <motion.div
              id="simulator"
              className="lp-hero-stage"
              aria-label="Live dual-lane simulator"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="lp-hud-frame">
                <span className="lp-hud-corner lp-hud-tl" aria-hidden="true" />
                <span className="lp-hud-corner lp-hud-tr" aria-hidden="true" />
                <span className="lp-hud-corner lp-hud-bl" aria-hidden="true" />
                <span className="lp-hud-corner lp-hud-br" aria-hidden="true" />
                <Suspense
                  fallback={
                    <div className="lp-canvas-skeleton" aria-label="Loading live simulator…" />
                  }
                >
                  <HeroMiniCanvas />
                </Suspense>
              </div>
            </motion.div>
          </section>

          {/* 2. Kinetic Multi-Arena Sandbox */}
          <section id="workbench" className="lp-section">
            <div className="lp-section-head">
              <h2 className="lp-section-title">Test drive the engines live</h2>

              <div className="lp-workbench-toolbar">
                <div className="lp-tab-strip lp-futuristic-dock" role="tablist" aria-label="Workspace previews">
                  {WORKBENCH_TABS.map(({ key, label, icon: Icon }, idx) => {
                    const selected = activeTab === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={viewMode === 'tabbed' ? selected : undefined}
                        className={`lp-tab-btn ${selected ? 'is-active' : ''}`}
                        onClick={() => handleTabClick(key, `card-${key}`)}
                      >
                        {selected && (
                          <motion.span
                            layoutId="lp-tab-pill"
                            className="lp-tab-pill-bg"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          >
                            <span className="lp-tab-laser" aria-hidden="true" />
                          </motion.span>
                        )}
                        <span className="lp-tab-label">
                          <span className="lp-tab-index" aria-hidden="true">0{idx + 1}</span>
                          <Icon size={14} aria-hidden="true" />
                          <span>{label}</span>
                          {selected && <span className="lp-tab-beacon" aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="lp-mode-switch" role="group" aria-label="Preview layout">
                  <button
                    type="button"
                    className={`lp-mode-btn ${viewMode === 'tabbed' ? 'is-active' : ''}`}
                    aria-pressed={viewMode === 'tabbed'}
                    onClick={() => setViewMode('tabbed')}
                  >
                    Tabbed
                  </button>
                  <button
                    type="button"
                    className={`lp-mode-btn ${viewMode === 'all' ? 'is-active' : ''}`}
                    aria-pressed={viewMode === 'all'}
                    onClick={() => setViewMode('all')}
                  >
                    View All
                  </button>
                </div>
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.ul
                key={viewMode === 'all' ? 'all' : activeTab}
                className="lp-workbench-list"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              >
                {/* Panel 1: Physics Sorting Stepper */}
                {(viewMode === 'all' || activeTab === 'sorting') && (
                  <li id="card-sorting" className="lp-workbench-card">
                    <div className="lp-workbench-info">
                      <div>
                        <h3 className="lp-card-title">Multi-Lane Sorting Physics</h3>
                        <p className="lp-card-desc">
                          Watch elements physically trade positions step by step. In the full Sorting Arena,
                          race up to six sorts on identical random, reversed, nearly-sorted, or custom inputs.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="lp-btn lp-btn-primary"
                        onClick={() => handleNavClick('sorting')}
                      >
                        <span>Open Sorting Arena</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="lp-workbench-sim">
                      <div className="lp-sim-widget">
                        <div className="lp-widget-header">
                          <span className="lp-widget-title">
                            <BarChart3 size={14} aria-hidden="true" />
                            <span>Bubble Sort Stepper</span>
                          </span>
                          <div className="lp-widget-actions">
                            <button
                              type="button"
                              className={`lp-widget-btn ${isAutoSorting ? 'is-running' : ''}`}
                              onClick={() => setIsAutoSorting((prev) => !prev)}
                            >
                              {isAutoSorting ? (
                                <Pause size={12} aria-hidden="true" />
                              ) : (
                                <Play size={12} aria-hidden="true" />
                              )}
                              <span>{isAutoSorting ? 'Pause' : 'Auto Run'}</span>
                            </button>
                            <button type="button" className="lp-widget-btn" onClick={stepSort}>
                              <StepForward size={12} aria-hidden="true" />
                              <span>Step</span>
                            </button>
                            <button
                              type="button"
                              className="lp-widget-btn"
                              onClick={shuffleSort}
                              aria-label="Shuffle sorting bars"
                            >
                              <RotateCcw size={12} aria-hidden="true" />
                              <span>Shuffle</span>
                            </button>
                          </div>
                        </div>

                        <div className="lp-sort-bars" aria-label="Sorting visualization bars">
                          {sortBars.map((item) => {
                            const isComp = comparingIds.includes(item.id);
                            const isSwap = swappingIds.includes(item.id);
                            const isSorted = sortedIds.includes(item.id);
                            return (
                              <motion.div
                                key={item.id}
                                layout
                                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                className={`lp-sort-bar ${isComp ? 'is-comparing' : ''} ${isSwap ? 'is-swapping' : ''} ${isSorted ? 'is-sorted' : ''}`}
                                style={{ height: `${item.val}%` }}
                              />
                            );
                          })}
                        </div>

                        <div className="lp-widget-footer" aria-live="polite">
                          <span>
                            Comparisons: <strong>{sortComps}</strong>
                          </span>
                          <span>
                            Swaps: <strong>{sortSwaps}</strong>
                          </span>
                          <span className={`lp-status-text ${sortMachine.isSorted ? 'is-ok' : ''}`}>
                            {sortMachine.isSorted ? (
                              <>
                                <Check size={13} aria-hidden="true" /> Sorted
                              </>
                            ) : isAutoSorting ? (
                              'Stepping…'
                            ) : (
                              'Click Auto Run or Step'
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </li>
                )}

                {/* Panel 2: Interactive BFS vs DFS Pathfinding Grid */}
                {(viewMode === 'all' || activeTab === 'pathfinding') && (
                  <li id="card-pathfinding" className="lp-workbench-card">
                    <div className="lp-workbench-info">
                      <div>
                        <h3 className="lp-card-title">BFS vs. DFS Obstacle Grid</h3>
                        <p className="lp-card-desc">
                          Click or drag across grid cells to paint walls and switch between BFS (shortest path)
                          and DFS (first branch) to see search efficiency diverge instantly.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="lp-btn lp-btn-primary"
                        onClick={() => handleNavClick('pathfinding')}
                      >
                        <span>Open Pathfinding Arena</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="lp-workbench-sim">
                      <div className="lp-sim-widget">
                        <div className="lp-widget-header">
                          <div className="lp-pf-switch" role="group" aria-label="Path algorithm">
                            {(['bfs', 'dfs'] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                className={`lp-pf-btn ${pathMode === m ? 'is-active' : ''}`}
                                aria-pressed={pathMode === m}
                                onClick={() => {
                                  play('click');
                                  setPathMode(m);
                                }}
                              >
                                {pathMode === m && (
                                  <motion.span
                                    layoutId="lp-pf-pill"
                                    className="lp-pf-pill-bg"
                                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                                  />
                                )}
                                <span style={{ position: 'relative', zIndex: 1 }}>{m.toUpperCase()}</span>
                              </button>
                            ))}
                          </div>
                          <div className="lp-widget-actions">
                            <button type="button" className="lp-widget-btn" onClick={randomizeMaze}>
                              <span>Maze</span>
                            </button>
                            <button type="button" className="lp-widget-btn" onClick={clearMaze}>
                              <span>Clear</span>
                            </button>
                          </div>
                        </div>

                        <div
                          className="lp-grid-canvas"
                          role="group"
                          aria-label="7 by 7 interactive obstacle grid"
                        >
                          {gridWalls.map((isWall, idx) => {
                            const isStart = idx === 0;
                            const isTarget = idx === 48;
                            const pathOrder = computedPath.indexOf(idx);
                            const isPath = pathOrder >= 0 && !isStart && !isTarget;
                            const row = Math.floor(idx / 7) + 1;
                            const col = (idx % 7) + 1;

                            return (
                              <button
                                key={idx}
                                type="button"
                                disabled={isStart || isTarget}
                                className={`lp-grid-tile ${isStart ? 'is-start' : ''} ${isTarget ? 'is-target' : ''} ${isWall ? 'is-wall' : ''} ${isPath ? 'is-path' : ''}`}
                                style={
                                  isPath
                                    ? {
                                        transitionDelay: `${Math.min(
                                          280,
                                          (computedPath.length - 1 - pathOrder) * 16
                                        )}ms`,
                                      }
                                    : undefined
                                }
                                onPointerDown={(e) => {
                                  if (isStart || isTarget) return;
                                  e.preventDefault();
                                  const nextVal = !isWall;
                                  paintingModeRef.current = nextVal;
                                  setWallState(idx, nextVal);
                                }}
                                onPointerEnter={() => {
                                  if (paintingModeRef.current !== null && !isStart && !isTarget) {
                                    setWallState(idx, paintingModeRef.current);
                                  }
                                }}
                                onClick={(e) => {
                                  if (e.detail === 0 && !isStart && !isTarget) {
                                    setWallState(idx, !isWall);
                                  }
                                }}
                                aria-label={`Row ${row}, Column ${col}: ${isStart ? 'Start' : isTarget ? 'Target' : isWall ? 'Wall' : isPath ? 'Route' : 'Open'}`}
                                aria-pressed={isStart || isTarget ? undefined : isWall}
                              />
                            );
                          })}
                        </div>

                        <div className="lp-widget-footer" aria-live="polite">
                          <span>
                            Explored: <strong>{visitedCount}</strong>
                          </span>
                          <span>
                            Route:{' '}
                            <strong>
                              {computedPath.length ? `${computedPath.length - 1} steps` : 'Blocked'}
                            </strong>
                          </span>
                          <span
                            className={`lp-status-text ${computedPath.length ? 'is-ok' : 'is-err'}`}
                          >
                            {computedPath.length ? (
                              <>
                                <Check size={13} aria-hidden="true" />{' '}
                                {pathMode === 'bfs' ? 'Shortest route' : 'DFS path'}
                              </>
                            ) : (
                              <>
                                <AlertTriangle size={13} aria-hidden="true" /> Blocked
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </li>
                )}

                {/* Panel 3: Auto-Playing DP Knapsack Matrix */}
                {(viewMode === 'all' || activeTab === 'dp') && (
                  <li id="card-dp" className="lp-workbench-card">
                    <div className="lp-workbench-info">
                      <div>
                        <h3 className="lp-card-title">0/1 Knapsack Recurrence Tracer</h3>
                        <p className="lp-card-desc">
                          Press Play or select any cell in the recurrence matrix to trace top and
                          diagonal dependency reads in real time before backtracking optimal items.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="lp-btn lp-btn-primary"
                        onClick={() => handleNavClick('dp')}
                      >
                        <span>Open DP Arena</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="lp-workbench-sim">
                      <div className="lp-sim-widget">
                        <div className="lp-widget-header">
                          <span className="lp-widget-title">
                            <Layers size={14} aria-hidden="true" />
                            <span>Knapsack Matrix (4 Items × W=5)</span>
                          </span>
                          <div className="lp-widget-actions">
                            <button
                              type="button"
                              className={`lp-widget-btn ${isPlayingDp ? 'is-running' : ''}`}
                              onClick={() => {
                                if (!isPlayingDp && activeDpCell.r === 4 && activeDpCell.c === 5) {
                                  setActiveDpCell({ r: 0, c: 0 });
                                }
                                setIsPlayingDp((p) => !p);
                              }}
                            >
                              {isPlayingDp ? (
                                <Pause size={12} aria-hidden="true" />
                              ) : (
                                <Play size={12} aria-hidden="true" />
                              )}
                              <span>{isPlayingDp ? 'Pause' : 'Play'}</span>
                            </button>
                            <button
                              type="button"
                              className="lp-widget-btn"
                              onClick={() => {
                                setIsPlayingDp(false);
                                setActiveDpCell((prev) =>
                                  prev.c < 5
                                    ? { r: prev.r, c: prev.c + 1 }
                                    : prev.r < 4
                                      ? { r: prev.r + 1, c: 0 }
                                      : { r: 0, c: 0 }
                                );
                              }}
                            >
                              <StepForward size={12} aria-hidden="true" />
                              <span>Step</span>
                            </button>
                          </div>
                        </div>

                        <div className="lp-dp-table-wrap">
                          <table className="lp-dp-table">
                            <thead>
                              <tr>
                                <th scope="col">Item / W</th>
                                {[0, 1, 2, 3, 4, 5].map((w) => (
                                  <th key={w} scope="col">
                                    w={w}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {DP_TABLE.map((row, r) => (
                                <tr key={r}>
                                  <th scope="row" className="lp-dp-row-label">
                                    {r === 0 ? 'Ø' : `i=${r} ($${DP_VALUES[r]})`}
                                  </th>
                                  {row.map((val, c) => {
                                    const isCurrent = activeDpCell.r === r && activeDpCell.c === c;
                                    const isParentTop =
                                      activeDpCell.r > 0 &&
                                      r === activeDpCell.r - 1 &&
                                      c === activeDpCell.c;
                                    const wt = DP_WEIGHTS[activeDpCell.r];
                                    const isParentDiag =
                                      activeDpCell.r > 0 &&
                                      activeDpCell.c >= wt &&
                                      r === activeDpCell.r - 1 &&
                                      c === activeDpCell.c - wt;
                                    const isDep = isParentTop || isParentDiag;

                                    return (
                                      <td key={c}>
                                        <button
                                          type="button"
                                          className={`lp-dp-cell-btn ${isCurrent ? 'is-active' : isDep ? 'is-dep' : ''}`}
                                          onClick={() => {
                                            setIsPlayingDp(false);
                                            setActiveDpCell({ r, c });
                                          }}
                                          aria-label={`Item ${r}, capacity ${c}, value ${val}`}
                                          aria-pressed={isCurrent}
                                        >
                                          {val}
                                        </button>
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="lp-dp-formula" aria-live="polite">
                          {activeDpCell.r === 0 ? (
                            <span>dp[0][{activeDpCell.c}] = 0 (Base case: 0 items)</span>
                          ) : activeDpCell.c < DP_WEIGHTS[activeDpCell.r] ? (
                            <span>
                              w={activeDpCell.c} &lt; wt={DP_WEIGHTS[activeDpCell.r]} → inherit top:{' '}
                              <strong>{DP_TABLE[activeDpCell.r][activeDpCell.c]}</strong>
                            </span>
                          ) : (
                            <span>
                              dp[{activeDpCell.r}][{activeDpCell.c}] = max(dp[
                              {activeDpCell.r - 1}][{activeDpCell.c}], dp[{activeDpCell.r - 1}][
                              {activeDpCell.c - DP_WEIGHTS[activeDpCell.r]}] +{' '}
                              {DP_VALUES[activeDpCell.r]}) ={' '}
                              <strong>{DP_TABLE[activeDpCell.r][activeDpCell.c]}</strong>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                )}

                {/* Panel 4: AlgoGym Complexity Drill */}
                {(viewMode === 'all' || activeTab === 'quiz') && (
                  <li id="card-quiz" className="lp-workbench-card">
                    <div className="lp-workbench-info">
                      <div>
                        <h3 className="lp-card-title">Algorithmic Intuition Drills</h3>
                        <p className="lp-card-desc">
                          Predict winners on worst-case distributions, catch off-by-one bugs live in
                          AlgoGym, and climb Elo tiers with daily challenges.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="lp-btn lp-btn-primary"
                        onClick={() => handleNavClick('quiz')}
                      >
                        <span>Enter AlgoGym</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </div>

                    <div className="lp-workbench-sim">
                      <div className="lp-sim-widget">
                        <div className="lp-widget-header">
                          <span className="lp-widget-title">
                            <Trophy size={14} aria-hidden="true" />
                            <span>
                              Prompt {currentQuizIdx + 1} of {SAMPLE_QUIZ_QUESTIONS.length}
                            </span>
                          </span>
                          <span className="lp-score-pill">Score {quizScore}</span>
                        </div>

                        <p className="lp-quiz-question">{currentQuiz.question}</p>

                        <div className="lp-quiz-options">
                          {currentQuiz.options.map((opt, optIdx) => {
                            const isSelected = selectedQuizOption === optIdx;
                            const isCorrect =
                              selectedQuizOption !== null && optIdx === currentQuiz.correct;
                            const isWrong = isSelected && optIdx !== currentQuiz.correct;

                            return (
                              <button
                                key={optIdx}
                                type="button"
                                disabled={selectedQuizOption !== null}
                                className={`lp-quiz-option ${isCorrect ? 'is-correct' : ''} ${isWrong ? 'is-wrong' : ''}`}
                                onClick={() => handleSelectQuizOption(optIdx)}
                              >
                                <span className="lp-quiz-letter">
                                  {String.fromCharCode(65 + optIdx)}.
                                </span>
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>

                        <AnimatePresence>
                          {selectedQuizOption !== null && (
                            <motion.div
                              className="lp-quiz-feedback"
                              aria-live="polite"
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.18 }}
                            >
                              <p>
                                <strong>
                                  {selectedQuizOption === currentQuiz.correct
                                    ? 'Correct. '
                                    : 'Incorrect. '}
                                </strong>
                                {currentQuiz.explanation}
                              </p>
                              <button
                                type="button"
                                className="lp-widget-btn"
                                onClick={nextQuizQuestion}
                              >
                                <span>Next Prompt</span>
                                <ArrowRight size={12} aria-hidden="true" />
                              </button>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </li>
                )}
              </motion.ul>
            </AnimatePresence>
          </section>

          {/* 3. Interactive Execution Proof: Code-to-State Stepper + Calibrated Asymptotic Scaling SVG */}
          <section id="execution" className="lp-section">
            <div className="lp-section-head">
              <h2 className="lp-section-title">Inspect execution, not textbook claims</h2>
            </div>

            <div className="lp-proof-grid">
              {/* Left: Synchronized Multi-Language Code Stepper */}
              <div className="lp-proof-card">
                <div className="lp-proof-header">
                  <div className="lp-proof-tabs lp-futuristic-dock" role="tablist" aria-label="Algorithm implementation">
                    {(['quicksort', 'bfs', 'knapsack'] as const).map((key) => {
                      const active = codeAlgo === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          className={`lp-mini-tab ${active ? 'is-active' : ''}`}
                          onClick={() => {
                            play('click');
                            setCodeAlgo(key);
                            setCodeLine(0);
                          }}
                        >
                          {active && (
                            <motion.span
                              layoutId="lp-proof-pill"
                              className="lp-tab-pill-bg"
                              transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                            >
                              <span className="lp-tab-laser" aria-hidden="true" />
                            </motion.span>
                          )}
                          <span className="lp-tab-label">{CODE_DEMO_DATA[key].label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="lp-proof-actions">
                    <div className="lp-lang-pill" role="group" aria-label="Code language">
                      {(['ts', 'java', 'py'] as const).map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          className={`lp-lang-btn ${codeLang === lang ? 'is-active' : ''}`}
                          aria-pressed={codeLang === lang}
                          onClick={() => setCodeLang(lang)}
                        >
                          {lang.toUpperCase()}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className={`lp-widget-btn ${isAutoCode ? 'is-running' : ''}`}
                      onClick={() => setIsAutoCode((p) => !p)}
                      aria-label={isAutoCode ? 'Pause code tracer' : 'Play code tracer'}
                    >
                      {isAutoCode ? (
                        <Pause size={12} aria-hidden="true" />
                      ) : (
                        <Play size={12} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="lp-code-surface">
                  {activeCodeBlock.code[codeLang].map((lineText, idx) => {
                    const active = idx === codeLine;
                    return (
                      <button
                        key={idx}
                        type="button"
                        className={`lp-code-line ${active ? 'is-active' : ''}`}
                        onClick={() => {
                          setIsAutoCode(false);
                          setCodeLine(idx);
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="lp-code-beam"
                            className="lp-code-beam"
                            transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                          />
                        )}
                        <span className="lp-line-num">{idx + 1}</span>
                        <code>{lineText}</code>
                      </button>
                    );
                  })}
                </div>

                <div className="lp-code-trace" aria-live="polite">
                  <Code2 size={14} aria-hidden="true" />
                  <span>{activeCodeBlock.states[codeLine]}</span>
                </div>
              </div>

              {/* Right: Calibrated Live Asymptotic Scaling Curve SVG */}
              <div className="lp-proof-card">
                <div className="lp-proof-header">
                  <div className="lp-scaling-title">
                    <SlidersHorizontal size={14} aria-hidden="true" />
                    <span>Asymptotic Growth at n = {scalingMetrics.n}</span>
                  </div>
                  <div className="lp-scaling-kpis">
                    <span className="lp-kpi-tag is-fast">
                      O(n log n): {scalingMetrics.nLogN.toLocaleString()}
                    </span>
                    <span className="lp-kpi-tag is-slow">
                      O(n²): {scalingMetrics.nSquared.toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="lp-scaling-svg-wrap">
                  <svg
                    viewBox={`0 0 ${scalingPlotGeometry.W} ${scalingPlotGeometry.H}`}
                    className="lp-scaling-svg"
                    role="img"
                    aria-label={`Complexity scaling chart at input size ${scalingMetrics.n}`}
                  >
                    {/* Calibrated gridlines */}
                    {[0.25, 0.5, 0.75, 1].map((frac) => {
                      const y =
                        scalingPlotGeometry.padT + scalingPlotGeometry.plotH * (1 - frac);
                      return (
                        <line
                          key={frac}
                          x1={scalingPlotGeometry.padL}
                          x2={scalingPlotGeometry.W - scalingPlotGeometry.padR}
                          y1={y}
                          y2={y}
                          className="lp-svg-gridline"
                        />
                      );
                    })}

                    {/* Axes */}
                    <line
                      x1={scalingPlotGeometry.padL}
                      x2={scalingPlotGeometry.padL}
                      y1={scalingPlotGeometry.padT}
                      y2={scalingPlotGeometry.padT + scalingPlotGeometry.plotH}
                      className="lp-svg-axis"
                    />
                    <line
                      x1={scalingPlotGeometry.padL}
                      x2={scalingPlotGeometry.W - scalingPlotGeometry.padR}
                      y1={scalingPlotGeometry.padT + scalingPlotGeometry.plotH}
                      y2={scalingPlotGeometry.padT + scalingPlotGeometry.plotH}
                      className="lp-svg-axis"
                    />

                    {/* Axis labels */}
                    <text
                      x={scalingPlotGeometry.padL - 8}
                      y={scalingPlotGeometry.padT + 4}
                      textAnchor="end"
                      className="lp-svg-label"
                    >
                      1M
                    </text>
                    <text
                      x={scalingPlotGeometry.padL - 8}
                      y={scalingPlotGeometry.padT + scalingPlotGeometry.plotH * 0.5 + 3}
                      textAnchor="end"
                      className="lp-svg-label"
                    >
                      250k
                    </text>
                    <text
                      x={scalingPlotGeometry.padL - 8}
                      y={scalingPlotGeometry.padT + scalingPlotGeometry.plotH + 3}
                      textAnchor="end"
                      className="lp-svg-label"
                    >
                      0
                    </text>
                    <text
                      x={scalingPlotGeometry.padL}
                      y={scalingPlotGeometry.H - 10}
                      textAnchor="start"
                      className="lp-svg-label"
                    >
                      n=10
                    </text>
                    <text
                      x={scalingPlotGeometry.W - scalingPlotGeometry.padR}
                      y={scalingPlotGeometry.H - 10}
                      textAnchor="end"
                      className="lp-svg-label"
                    >
                      n=1000
                    </text>

                    {/* Growth paths */}
                    <path d={scalingPlotGeometry.quadPath} className="lp-curve-quad" />
                    <path d={scalingPlotGeometry.nLogNPath} className="lp-curve-nlogn" />
                    <path d={scalingPlotGeometry.linearPath} className="lp-curve-linear" />

                    {/* Dynamic crosshair anchored to slider */}
                    <line
                      x1={scalingPlotGeometry.currentX}
                      x2={scalingPlotGeometry.currentX}
                      y1={scalingPlotGeometry.padT}
                      y2={scalingPlotGeometry.padT + scalingPlotGeometry.plotH}
                      className="lp-svg-crosshair"
                    />
                    <circle
                      cx={scalingPlotGeometry.currentX}
                      cy={scalingPlotGeometry.currentYQuad}
                      r={4.5}
                      className="lp-dot-quad"
                    />
                    <circle
                      cx={scalingPlotGeometry.currentX}
                      cy={scalingPlotGeometry.currentYNLogN}
                      r={4.5}
                      className="lp-dot-nlogn"
                    />
                  </svg>
                </div>

                <div className="lp-scaling-slider-bar">
                  <label htmlFor="lp-n-slider" className="lp-slider-label">
                    Input N
                  </label>
                  <input
                    id="lp-n-slider"
                    type="range"
                    min={20}
                    max={1000}
                    step={10}
                    value={scalingN}
                    onChange={(e) => setScalingN(Number(e.target.value))}
                    className="lp-range-input"
                  />
                  <span className="lp-speedup-badge">
                    {scalingMetrics.speedup}× fewer ops
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Asymmetric Arena Atlas Grid (Kinetic Micro-SVGs) */}
          <section id="arenas" className="lp-section">
            <div className="lp-section-head">
              <h2 className="lp-section-title">Explore every benchmark workspace</h2>
            </div>

            <div className="lp-atlas-grid">
              {[
                {
                  page: 'sorting' as NavigationPage,
                  title: 'Sorting Arena',
                  desc: 'Race 1–6 comparison and linear bucket sorts side-by-side with live Pareto scatter plots and microsecond timing.',
                  hotkey: '1',
                  featured: true,
                  visual: 'bars' as const,
                },
                {
                  page: 'searching' as NavigationPage,
                  title: 'Search Arena',
                  desc: 'Compare Linear, Binary, Jump, Exponential, Interpolation, and Ternary Search on identical probe bounds.',
                  hotkey: '2',
                  visual: 'search' as const,
                },
                {
                  page: 'pathfinding' as NavigationPage,
                  title: 'Pathfinding Grid',
                  desc: 'Paint walls and terrain weights (Mud, Water, Forest, Mountain) across 7 graph algorithms and 9 maze patterns.',
                  hotkey: '3',
                  visual: 'grid' as const,
                },
                {
                  page: 'trees' as NavigationPage,
                  title: 'Tree Arena',
                  desc: 'Inspect BST insertions, AVL rotation events (LL, RR, LR, RL), Red-Black recoloring, and 4 tree traversals.',
                  hotkey: '5',
                  visual: 'tree' as const,
                },
                {
                  page: 'history' as NavigationPage,
                  title: 'Benchmarks & Scaling Lab',
                  desc: 'Analyze P50/P95 percentiles by arena, inspect side-by-side run diffs, and import/export JSON or CSV.',
                  hotkey: 'H',
                  visual: 'chart' as const,
                },
              ].map((card) => (
                <motion.button
                  key={card.page}
                  type="button"
                  onClick={() => handleNavClick(card.page)}
                  className={`lp-atlas-card ${card.featured ? 'is-featured' : ''}`}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.14 }}
                >
                  <div className="lp-atlas-top">
                    <span className="lp-atlas-title">{card.title}</span>
                    <kbd className="lp-kbd">{card.hotkey}</kbd>
                  </div>
                  <p className="lp-atlas-desc">{card.desc}</p>
                  <div className="lp-atlas-visual" aria-hidden="true">
                    {card.visual === 'bars' && (
                      <div className="lp-micro-bars">
                        {[36, 72, 50, 92, 62, 84, 42, 68].map((h, i) => (
                          <span
                            key={i}
                            className={`lp-micro-bar ${i === 3 ? 'is-accent' : ''}`}
                            style={{ height: `${h}%` }}
                          />
                        ))}
                      </div>
                    )}
                    {card.visual === 'search' && (
                      <div className="lp-micro-search">
                        {[1, 2, 3, 4, 5, 6].map((slot) => (
                          <span
                            key={slot}
                            className={`lp-micro-slot ${slot === 4 ? 'is-hit' : slot >= 3 && slot <= 5 ? 'is-range' : ''}`}
                          />
                        ))}
                      </div>
                    )}
                    {card.visual === 'grid' && (
                      <svg viewBox="0 0 120 38" className="lp-micro-svg">
                        <path
                          d="M6,30 L28,30 L28,12 L68,12 L68,26 L114,26"
                          className="lp-micro-route"
                        />
                        <circle cx="6" cy="30" r="3.5" className="lp-dot-nlogn" />
                        <circle cx="114" cy="26" r="3.5" className="lp-dot-quad" />
                      </svg>
                    )}
                    {card.visual === 'tree' && (
                      <svg viewBox="0 0 120 42" className="lp-micro-svg">
                        <line x1="60" y1="9" x2="36" y2="29" className="lp-micro-edge" />
                        <line x1="60" y1="9" x2="84" y2="29" className="lp-micro-edge" />
                        <circle cx="60" cy="9" r="5" className="lp-dot-nlogn" />
                        <circle cx="36" cy="29" r="5" className="lp-micro-node" />
                        <circle cx="84" cy="29" r="5" className="lp-dot-quad" />
                      </svg>
                    )}
                    {card.visual === 'chart' && (
                      <svg viewBox="0 0 120 40" className="lp-micro-svg">
                        <path
                          d="M4,34 C34,32 66,22 116,6"
                          className="lp-micro-route"
                        />
                        <circle cx="84" cy="17" r="3.5" className="lp-dot-quad" />
                      </svg>
                    )}
                  </div>
                </motion.button>
              ))}
            </div>
          </section>

          {/* 5. Searchable Algorithm Directory */}
          <section id="directory" className="lp-section">
            <div className="lp-section-head">
              <h2 className="lp-section-title">Algorithm Directory</h2>
            </div>

            <Suspense
              fallback={<div className="lp-canvas-skeleton" aria-label="Loading directory…" />}
            >
              <AlgorithmMatrix hideHeader onNavigate={handleNavClick} />
            </Suspense>
          </section>

          {/* 6. Command Close Band */}
          <section className="lp-close-band">
            <div className="lp-close-inner">
              <div className="lp-close-copy">
                <h2 className="lp-close-title">Start a deterministic race</h2>
                <p className="lp-close-sub">
                  Open any arena directly or press <kbd className="lp-kbd">Ctrl K</kbd> anywhere on
                  Overview to jump to a workspace.
                </p>
              </div>
              <div className="lp-close-actions">
                <button
                  type="button"
                  className="lp-btn lp-btn-primary lp-btn-lg"
                  onClick={() => handleNavClick('sorting')}
                >
                  <span>Open Sorting Arena</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="lp-btn lp-btn-secondary lp-btn-lg"
                  onClick={() => handleNavClick('history')}
                >
                  <History size={15} aria-hidden="true" />
                  <span>Benchmarks</span>
                </button>
              </div>
            </div>
          </section>
        </main>

        {/* Footer */}
        <footer className="lp-footer">
          <div className="lp-footer-grid">
            <div className="lp-footer-brand">
              <button
                type="button"
                className="lp-brand-btn"
                onClick={() => scrollToSection('lp-hero')}
                aria-label="Back to top"
              >
                <AlgoRaceLogo size={26} showText={true} />
              </button>
              <p>
                Real-time algorithm visualization and microsecond benchmarking workbench built with
                React 18, TypeScript, Spring Boot 3.4, and HTML5 Canvas.
              </p>
            </div>

            <div>
              <h3 className="lp-footer-heading">Arenas</h3>
              <ul className="lp-footer-list">
                <li>
                  <button type="button" onClick={() => handleNavClick('sorting')}>
                    <span>Sorting Arena</span>
                    <kbd className="lp-kbd">1</kbd>
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNavClick('searching')}>
                    <span>Search Arena</span>
                    <kbd className="lp-kbd">2</kbd>
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNavClick('pathfinding')}>
                    <span>Pathfinding Grid</span>
                    <kbd className="lp-kbd">3</kbd>
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNavClick('dp')}>
                    <span>DP Matrix</span>
                    <kbd className="lp-kbd">4</kbd>
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNavClick('trees')}>
                    <span>Tree Arena</span>
                    <kbd className="lp-kbd">5</kbd>
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="lp-footer-heading">Workspaces</h3>
              <ul className="lp-footer-list">
                <li>
                  <button type="button" onClick={() => handleNavClick('quiz')}>
                    <span>AlgoGym Arena</span>
                    <kbd className="lp-kbd">Q</kbd>
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNavClick('history')}>
                    <span>Benchmarks</span>
                    <kbd className="lp-kbd">H</kbd>
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNavClick('settings')}>
                    <span>Settings</span>
                    <kbd className="lp-kbd">S</kbd>
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => setPaletteOpen(true)}>
                    <span>Command Launcher</span>
                    <kbd className="lp-kbd">Ctrl K</kbd>
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="lp-footer-heading">Project</h3>
              <ul className="lp-footer-list">
                <li>
                  <a
                    href="https://github.com/Sanan507/AlgorithmRaceVisualizer"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <span>GitHub Repository</span>
                    <span className="lp-star-badge">
                      <Star size={12} aria-hidden="true" /> Star
                    </span>
                  </a>
                </li>
                <li>
                  <button type="button" onClick={() => scrollToSection('execution')}>
                    <span>Engine &amp; Scaling</span>
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => scrollToSection('directory')}>
                    <span>Algorithm Directory</span>
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNavClick('settings')}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Settings size={13} aria-hidden="true" /> Color Vision &amp; Audio
                    </span>
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="lp-footer-bottom">
            <span>© 2026 AlgoRace. Built by Muhammad Sanan Sarwar.</span>
            <span className="lp-footer-tech">
              React 18 · TypeScript · Java 21 · Spring Boot 3.4 · Canvas 2D
            </span>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
