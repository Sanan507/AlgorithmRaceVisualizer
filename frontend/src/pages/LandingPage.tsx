import { useState, useEffect, useMemo, useRef, lazy, Suspense, useCallback } from 'react';
import { useTheme } from '../context/ThemeContext';
import { AlgoRaceLogo } from '../components/AlgoRaceLogo';
import {
  BarChart3,
  Binary,
  AudioWaveform,
  Shuffle,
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
  Activity,
  Check,
  Compass,
  Gauge,
  AlertTriangle,
  Star,
  History,
  Settings,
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

interface Props {
  onNavigate: (page: NavigationPage) => void;
  darkMode?: boolean;
  setDarkMode?: (val: boolean) => void;
}

interface QuizQuestion {
  question: string;
  options: string[];
  correct: number;
  explanation: string;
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
      'Breadth-First Search expands nodes layer by layer in order of distance from the start, guaranteeing the shortest unweighted route in O(V + E).',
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
  { key: 'sorting', label: 'Sorting Stepper', icon: BarChart3 },
  { key: 'pathfinding', label: 'Pathfinding Grid', icon: Compass },
  { key: 'dp', label: 'DP Matrix', icon: Layers },
  { key: 'quiz', label: 'Complexity Drill', icon: Trophy },
];

const ENGINE_SPEC_ITEMS: readonly {
  title: string;
  detail: string;
  icon: typeof Gauge;
}[] = [
  {
    title: 'Hardware 60 FPS Canvas',
    detail:
      'All bars, grid frontiers, and tree rotations paint directly through Canvas 2D bitmaps without DOM layout thrashing.',
    icon: Gauge,
  },
  {
    title: 'Deterministic Seed Parity',
    detail:
      'Up to six contenders execute against identical generated array seeds, maze topologies, and recurrence targets.',
    icon: Shuffle,
  },
  {
    title: 'Adaptive Microsecond Calibration',
    detail:
      'Short simulations run inside calibrated multi-pass timing windows so fast algorithms resolve down to microseconds.',
    icon: Activity,
  },
  {
    title: 'Logarithmic Acoustic Synthesis',
    detail:
      'Web Audio oscillators map element magnitudes across 120 Hz–1200 Hz during active comparisons and swaps.',
    icon: AudioWaveform,
  },
];

const COMPARISON_ROWS: readonly {
  dimension: string;
  isolated: string;
  algorace: string;
}[] = [
  {
    dimension: 'Execution Model',
    isolated: 'Single algorithm in isolation',
    algorace: 'Up to 6 lanes racing simultaneously',
  },
  {
    dimension: 'Dataset Parity',
    isolated: 'Independent unseeded arrays',
    algorace: 'Shared PRNG seed and identical obstacles',
  },
  {
    dimension: 'Timing Resolution',
    isolated: 'Rounded millisecond timers',
    algorace: 'Microsecond calibration and Pareto plots',
  },
  {
    dimension: 'Timeline & Replay',
    isolated: 'Play and pause only',
    algorace: 'Frame-by-frame scrub with step ledger',
  },
  {
    dimension: 'Offline Resilience',
    isolated: 'Fails without backend API',
    algorace: 'Spring Boot 3.4 API + Web Worker fallback',
  },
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

function solveGridPath(walls: boolean[]): { path: number[]; visitedCount: number } {
  const start = 0;
  const target = 48;
  const queue: number[] = [start];
  const visited = new Set<number>([start]);
  const parent = new Map<number, number>();

  while (queue.length > 0) {
    const curr = queue.shift()!;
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
    if (r > 0) candidates.push(curr - 7);
    if (r < 6) candidates.push(curr + 7);
    if (c > 0) candidates.push(curr - 1);
    if (c < 6) candidates.push(curr + 1);

    for (const next of candidates) {
      if (!walls[next] && !visited.has(next)) {
        visited.add(next);
        parent.set(next, curr);
        queue.push(next);
      }
    }
  }

  return { path: [], visitedCount: visited.size };
}

export function LandingPage({ onNavigate, darkMode, setDarkMode }: Props) {
  const { themeMode, toggleTheme } = useTheme();
  const isDark = darkMode !== undefined ? darkMode : themeMode === 'dark';
  const handleToggleTheme = setDarkMode ? () => setDarkMode(!isDark) : toggleTheme;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('sorting');
  const [viewMode, setViewMode] = useState<'tabbed' | 'all'>('tabbed');

  // 1. Bubble Sort Stepper state
  const [sortBars, setSortBars] = useState<number[]>([52, 24, 78, 31, 95, 63, 17, 84]);
  const [sortMachine, setSortMachine] = useState<{ i: number; j: number; isSorted: boolean }>({
    i: 0,
    j: 0,
    isSorted: false,
  });
  const [comparingIdxs, setComparingIdxs] = useState<number[]>([]);
  const [swappingIdxs, setSwappingIdxs] = useState<number[]>([]);
  const [sortedIdxs, setSortedIdxs] = useState<number[]>([]);
  const [sortComps, setSortComps] = useState(0);
  const [sortSwaps, setSortSwaps] = useState(0);
  const [isAutoSorting, setIsAutoSorting] = useState(false);
  const clearHighlightTimerRef = useRef<number | null>(null);

  // 2. Interactive 7x7 Pathfinding Grid
  const [gridWalls, setGridWalls] = useState<boolean[]>(() => [...INITIAL_GRID_WALLS]);

  // 3. Interactive DP Knapsack Cell Inspection
  const [activeDpCell, setActiveDpCell] = useState<{ r: number; c: number }>({ r: 2, c: 3 });

  // 4. Interactive Complexity Drill
  const [currentQuizIdx, setCurrentQuizIdx] = useState(0);
  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);

  useEffect(() => {
    return () => {
      if (clearHighlightTimerRef.current !== null) {
        window.clearTimeout(clearHighlightTimerRef.current);
      }
    };
  }, []);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    if (id === 'lp-hero') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 76;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  const handleNavClick = (page: NavigationPage) => {
    setMobileMenuOpen(false);
    onNavigate(page);
  };

  const handleTabClick = (key: WorkbenchTab, cardId: string) => {
    setActiveTab(key);
    if (viewMode === 'all') {
      document.getElementById(cardId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const stepSort = useCallback(() => {
    if (sortMachine.isSorted) {
      setSortedIdxs(sortBars.map((_, idx) => idx));
      setIsAutoSorting(false);
      return;
    }

    const arr = [...sortBars];
    const { i, j } = sortMachine;
    const comps = sortComps + 1;
    let swaps = sortSwaps;
    const newSorted = [...sortedIdxs];

    setComparingIdxs([j, j + 1]);

    if (arr[j] > arr[j + 1]) {
      const temp = arr[j];
      arr[j] = arr[j + 1];
      arr[j + 1] = temp;
      swaps += 1;
      setSwappingIdxs([j, j + 1]);
    } else {
      setSwappingIdxs([]);
    }

    let nextJ = j + 1;
    let nextI = i;
    let isDone = false;

    if (nextJ >= arr.length - 1 - i) {
      newSorted.push(arr.length - 1 - i);
      nextJ = 0;
      nextI = i + 1;
    }

    if (nextI >= arr.length - 1) {
      for (let k = 0; k < arr.length; k++) {
        if (!newSorted.includes(k)) newSorted.push(k);
      }
      isDone = true;
      setIsAutoSorting(false);
    }

    setSortBars(arr);
    setSortComps(comps);
    setSortSwaps(swaps);
    setSortedIdxs(newSorted);
    setSortMachine({ i: nextI, j: nextJ, isSorted: isDone });

    if (clearHighlightTimerRef.current !== null) {
      window.clearTimeout(clearHighlightTimerRef.current);
    }
    clearHighlightTimerRef.current = window.setTimeout(() => {
      setComparingIdxs([]);
      setSwappingIdxs([]);
    }, 240);
  }, [sortBars, sortMachine, sortComps, sortSwaps, sortedIdxs]);

  useEffect(() => {
    if (!isAutoSorting) return;
    const timer = window.setInterval(() => {
      stepSort();
    }, 320);
    return () => window.clearInterval(timer);
  }, [isAutoSorting, stepSort]);

  const shuffleSort = () => {
    setIsAutoSorting(false);
    if (clearHighlightTimerRef.current !== null) {
      window.clearTimeout(clearHighlightTimerRef.current);
    }
    const fresh = Array.from({ length: 8 }, () => Math.floor(Math.random() * 80) + 15);
    setSortBars(fresh);
    setSortMachine({ i: 0, j: 0, isSorted: false });
    setComparingIdxs([]);
    setSwappingIdxs([]);
    setSortedIdxs([]);
    setSortComps(0);
    setSortSwaps(0);
  };

  const toggleGridWall = (idx: number) => {
    if (idx === 0 || idx === 48) return;
    setGridWalls((prev) => {
      const next = [...prev];
      next[idx] = !next[idx];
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
    () => solveGridPath(gridWalls),
    [gridWalls]
  );

  const currentQuiz = SAMPLE_QUIZ_QUESTIONS[currentQuizIdx];
  const handleSelectQuizOption = (optIdx: number) => {
    if (selectedQuizOption !== null) return;
    setSelectedQuizOption(optIdx);
    if (optIdx === currentQuiz.correct) {
      setQuizScore((s) => s + 1);
    }
  };

  const nextQuizQuestion = () => {
    setSelectedQuizOption(null);
    setCurrentQuizIdx((prev) => (prev + 1) % SAMPLE_QUIZ_QUESTIONS.length);
  };

  return (
    <div className={`landing-page lp-shell ${!isDark ? 'light-mode' : ''}`}>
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

          <nav className="lp-nav-links" aria-label="Overview sections">
            <button
              type="button"
              onClick={() => scrollToSection('workbench')}
              className="lp-nav-link"
            >
              Workspaces
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('engine')}
              className="lp-nav-link"
            >
              Architecture
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('directory')}
              className="lp-nav-link"
            >
              Directory
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('history')}
              className="lp-nav-link"
            >
              Benchmarks
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('settings')}
              className="lp-nav-link"
            >
              Settings
            </button>
          </nav>

          <div className="lp-nav-actions">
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

        {mobileMenuOpen && (
          <nav id="lp-mobile-drawer" className="lp-mobile-drawer" aria-label="Mobile navigation">
            <button
              type="button"
              onClick={() => scrollToSection('workbench')}
              className="lp-drawer-link"
            >
              <span>Interactive Workspaces</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('engine')}
              className="lp-drawer-link"
            >
              <span>Architecture &amp; Specs</span>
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
              <kbd>H</kbd>
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('settings')}
              className="lp-drawer-link"
            >
              <span>Settings</span>
              <kbd>S</kbd>
            </button>
            <button
              type="button"
              className="lp-btn lp-btn-primary lp-drawer-cta"
              onClick={() => handleNavClick('sorting')}
            >
              <span>Launch Sorting Arena</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </nav>
        )}
      </header>

      <main className="lp-main">
        {/* 1. Asymmetric Split Hero: Thesis + Workspace Matrix | Live Dual-Lane Canvas */}
        <section id="lp-hero" className="lp-hero">
          <div className="lp-hero-copy">
            <h1 className="lp-hero-title">
              Race algorithms side by side on identical inputs.
            </h1>

            <p className="lp-hero-lead">
              Deterministic multi-lane execution, per-step invariants, and microsecond timing
              telemetry across sorting, search, pathfinding, dynamic programming, and balanced trees.
            </p>

            <div className="lp-hero-actions">
              <button
                type="button"
                className="lp-btn lp-btn-primary lp-btn-lg"
                onClick={() => handleNavClick('sorting')}
              >
                <span>Launch Sorting Arena</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="lp-btn lp-btn-secondary lp-btn-lg"
                onClick={() => scrollToSection('workbench')}
              >
                <span>Explore Live Sandbox</span>
              </button>
            </div>

            <div className="lp-jump-grid" aria-label="Direct arena shortcuts">
              {ARENA_JUMP_ITEMS.map(({ page, label, hotkey, icon: Icon }) => (
                <button
                  key={page}
                  type="button"
                  className="lp-jump-cell"
                  onClick={() => handleNavClick(page)}
                >
                  <span className="lp-jump-left">
                    <Icon size={15} aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                  <kbd className="lp-kbd">{hotkey}</kbd>
                </button>
              ))}
            </div>
          </div>

          <div id="simulator" className="lp-hero-stage" aria-label="Live dual-lane simulator">
            <Suspense
              fallback={
                <div className="lp-canvas-skeleton" aria-label="Loading live simulator…" />
              }
            >
              <HeroMiniCanvas />
            </Suspense>
          </div>
        </section>

        {/* 2. Interactive Multi-Arena Sandbox */}
        <section id="workbench" className="lp-section">
          <div className="lp-section-head">
            <h2 className="lp-section-title">Test drive the arenas live</h2>

            <div className="lp-workbench-toolbar">
              <div className="lp-tab-strip" role="tablist" aria-label="Workspace previews">
                {WORKBENCH_TABS.map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'tabbed' ? activeTab === key : undefined}
                    className={`lp-tab-btn ${activeTab === key ? 'is-active' : ''}`}
                    onClick={() => handleTabClick(key, `card-${key}`)}
                  >
                    <Icon size={14} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ))}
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

          <ul className="lp-workbench-list">
            {/* Panel 1: Sorting Stepper */}
            {(viewMode === 'all' || activeTab === 'sorting') && (
              <li id="card-sorting" className="lp-workbench-card">
                <div className="lp-workbench-info">
                  <div>
                    <h3 className="lp-card-title">Deterministic Multi-Lane Sorting</h3>
                    <p className="lp-card-desc">
                      Run up to six comparison and bucket sorts on identical array distributions.
                      Inspect active element compares, pivot partitioning, and microsecond timing plots.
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
                          <Play size={12} aria-hidden="true" />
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
                      {sortBars.map((val, idx) => {
                        const isComp = comparingIdxs.includes(idx);
                        const isSwap = swappingIdxs.includes(idx);
                        const isSorted = sortedIdxs.includes(idx);
                        return (
                          <div
                            key={idx}
                            className={`lp-sort-bar ${isComp ? 'is-comparing' : ''} ${isSwap ? 'is-swapping' : ''} ${isSorted ? 'is-sorted' : ''}`}
                            style={{ height: `${val}%` }}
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
                          'Ready to step'
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </li>
            )}

            {/* Panel 2: Pathfinding Grid */}
            {(viewMode === 'all' || activeTab === 'pathfinding') && (
              <li id="card-pathfinding" className="lp-workbench-card">
                <div className="lp-workbench-info">
                  <div>
                    <h3 className="lp-card-title">Heuristic 2D Pathfinding</h3>
                    <p className="lp-card-desc">
                      Toggle obstacle walls directly on the grid below to see BFS recompute the
                      shortest path instantly. Full arenas add Dijkstra, A*, Bellman-Ford, and terrain costs.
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
                      <span className="lp-widget-title">
                        <Compass size={14} aria-hidden="true" />
                        <span>Obstacle Grid (7×7)</span>
                      </span>
                      <div className="lp-widget-actions">
                        <button type="button" className="lp-widget-btn" onClick={randomizeMaze}>
                          <span>Maze</span>
                        </button>
                        <button type="button" className="lp-widget-btn" onClick={clearMaze}>
                          <span>Clear</span>
                        </button>
                      </div>
                    </div>

                    <div className="lp-grid-canvas" role="group" aria-label="7 by 7 pathfinding grid">
                      {gridWalls.map((isWall, idx) => {
                        const isStart = idx === 0;
                        const isTarget = idx === 48;
                        const isPath = computedPath.includes(idx) && !isStart && !isTarget;
                        const row = Math.floor(idx / 7) + 1;
                        const col = (idx % 7) + 1;
                        const stateLabel = isStart
                          ? 'Start cell'
                          : isTarget
                            ? 'Target cell'
                            : isWall
                              ? 'Wall'
                              : isPath
                                ? 'Path'
                                : 'Open';

                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={isStart || isTarget}
                            className={`lp-grid-tile ${isStart ? 'is-start' : ''} ${isTarget ? 'is-target' : ''} ${isWall ? 'is-wall' : ''} ${isPath ? 'is-path' : ''}`}
                            onClick={() => toggleGridWall(idx)}
                            aria-label={`Row ${row}, Column ${col}: ${stateLabel}`}
                            aria-pressed={isStart || isTarget ? undefined : isWall}
                          />
                        );
                      })}
                    </div>

                    <div className="lp-widget-footer" aria-live="polite">
                      <span>
                        Visited: <strong>{visitedCount}</strong>
                      </span>
                      <span>
                        Path:{' '}
                        <strong>
                          {computedPath.length ? `${computedPath.length - 1} steps` : 'Blocked'}
                        </strong>
                      </span>
                      <span
                        className={`lp-status-text ${computedPath.length ? 'is-ok' : 'is-err'}`}
                      >
                        {computedPath.length ? (
                          <>
                            <Check size={13} aria-hidden="true" /> Route solved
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

            {/* Panel 3: DP Matrix */}
            {(viewMode === 'all' || activeTab === 'dp') && (
              <li id="card-dp" className="lp-workbench-card">
                <div className="lp-workbench-info">
                  <div>
                    <h3 className="lp-card-title">Optimal Substructure Recurrence</h3>
                    <p className="lp-card-desc">
                      Select any state cell in the 0/1 Knapsack matrix to inspect its top and
                      diagonal source transitions before reconstructing the optimal item selection.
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
                        <span>0/1 Knapsack Recurrence Table</span>
                      </span>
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
                                      onClick={() => setActiveDpCell({ r, c })}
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

            {/* Panel 4: Complexity Drills */}
            {(viewMode === 'all' || activeTab === 'quiz') && (
              <li id="card-quiz" className="lp-workbench-card">
                <div className="lp-workbench-info">
                  <div>
                    <h3 className="lp-card-title">Algorithmic Intuition Drills</h3>
                    <p className="lp-card-desc">
                      Predict winners on adversarial inputs, diagnose broken implementations in Spot
                      the Bug, and track Elo ratings across daily interview challenges.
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

                    {selectedQuizOption !== null && (
                      <div className="lp-quiz-feedback" aria-live="polite">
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
                      </div>
                    )}
                  </div>
                </div>
              </li>
            )}
          </ul>
        </section>

        {/* 3. Asymmetric Engineering Specification & Comparison */}
        <section id="engine" className="lp-section">
          <div className="lp-section-head">
            <h2 className="lp-section-title">Engineered for computational parity</h2>
          </div>

          <div className="lp-engine-split">
            <ul className="lp-spec-ledger">
              {ENGINE_SPEC_ITEMS.map(({ title, detail, icon: Icon }) => (
                <li key={title} className="lp-spec-ledger-row">
                  <span className="lp-spec-icon" aria-hidden="true">
                    <Icon size={17} />
                  </span>
                  <div className="lp-spec-body">
                    <h3>{title}</h3>
                    <p>{detail}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="lp-compare-wrap">
              <table className="lp-compare-table">
                <thead>
                  <tr>
                    <th scope="col">Dimension</th>
                    <th scope="col">Isolated Toys</th>
                    <th scope="col">AlgoRace Workbench</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.dimension}>
                      <th scope="row">{row.dimension}</th>
                      <td className="lp-compare-muted">{row.isolated}</td>
                      <td className="lp-compare-strong">
                        <Check size={14} aria-hidden="true" />
                        <span>{row.algorace}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 4. Searchable Asymptotic Complexity Directory */}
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

        {/* 5. Anchored Close Strip */}
        <section className="lp-close-band">
          <div className="lp-close-inner">
            <div className="lp-close-copy">
              <h2 className="lp-close-title">Start a deterministic race</h2>
              <p className="lp-close-sub">
                Compare up to six algorithms simultaneously, inspect per-step invariants, and store
                calibrated runs in Benchmarks.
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
                <button type="button" onClick={() => scrollToSection('workbench')}>
                  <span>Live Sandbox</span>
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
                <button type="button" onClick={() => scrollToSection('engine')}>
                  <span>Architecture</span>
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
  );
}
