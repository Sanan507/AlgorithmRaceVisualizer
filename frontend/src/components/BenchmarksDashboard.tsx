import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  History,
  Pin,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import type { CatalogResponse } from '../models/types';
import { ModalDialog } from './ModalDialog';
import {
  AlgorithmDominanceSvg,
  AsymptoticComparisonSvg,
  EmpiricalScalingSvg,
  ModalSessionSvg,
} from './BenchmarkCharts';
import {
  AlgoMeta,
  buildArenaLaunchUrl,
  buildBenchmarkAnalytics,
  buildModalLaneTelemetry,
  buildReplayUrl,
  buildRunComparisonDiff,
  getArenaLabel,
  getArenaWorkMeta,
  isCompetitiveArena,
} from '../utils/benchmarkAnalytics';
import {
  ArenaType,
  clearHistory,
  clearSampleHistory,
  deleteHistoryEntry,
  exportHistoryToCSV,
  exportHistoryToJSON,
  getHistory,
  importHistoryFromJSON,
  loadSampleHistory,
  RaceHistoryEntry,
} from '../utils/historyStorage';
import { formatDurationMs } from '../utils/performanceComparison';

type WorkspaceTab = 'telemetry' | 'reference';
type SortOrder = 'newest' | 'fastest' | 'datasetSize' | 'lanes';

const ARENAS: Array<{ id: ArenaType; label: string }> = [
  { id: 'sorting', label: 'Sorting' },
  { id: 'searching', label: 'Search' },
  { id: 'pathfinding', label: 'Pathfinding' },
  { id: 'dp', label: 'DP' },
  { id: 'trees', label: 'Trees' },
];

const MATRIX_KEYS: Record<ArenaType, string[]> = {
  sorting: [
    'Bubble Sort',
    'Selection Sort',
    'Insertion Sort',
    'Merge Sort',
    'Quick Sort',
    'Heap Sort',
    'Comb Sort',
    'Radix Sort',
    'Shell Sort',
    'Cocktail Sort',
    'Counting Sort',
  ],
  searching: [
    'Linear Search',
    'Binary Search',
    'Jump Search',
    'Exponential Search',
    'Interpolation Search',
    'Ternary Search',
  ],
  pathfinding: [
    'BFS',
    'DFS',
    'Dijkstra',
    'A* Search',
    'Bellman-Ford',
    'Greedy Best-First',
    'Bidirectional BFS',
  ],
  dp: ['0/1 Knapsack', 'Longest Common Subsequence', 'Edit Distance'],
  trees: ['Binary Search Tree', 'AVL Tree', 'Red-Black Tree'],
};

const INITIAL_PINS: Record<ArenaType, string[]> = {
  sorting: ['Quick Sort', 'Merge Sort'],
  searching: ['Binary Search', 'Linear Search'],
  pathfinding: ['A* Search', 'Dijkstra'],
  dp: ['0/1 Knapsack', 'Edit Distance'],
  trees: ['AVL Tree', 'Binary Search Tree'],
};

const SHORT_DATE_FMT = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function pickInitialArena(entries: RaceHistoryEntry[]): ArenaType {
  for (const arena of ARENAS) {
    if (entries.some((e) => e.arenaType === arena.id)) {
      return arena.id;
    }
  }
  return 'sorting';
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : SHORT_DATE_FMT.format(d);
}

function getNormalizedName(name: string): string {
  if (name === 'A*') return 'A* Search';
  return name;
}

function getRankBadgeClass(rating: string): string {
  switch (rating.toLowerCase()) {
    case 'elite':
    case 'stable':
    case 'minimal':
      return 'algo-badge elite';
    case 'fast':
    case 'low':
      return 'algo-badge fast';
    case 'moderate':
    case 'medium':
      return 'algo-badge moderate';
    case 'slow':
    case 'high':
    case 'unstable':
      return 'algo-badge slow';
    default:
      return 'algo-badge';
  }
}

function navigateWithUrl(urlStr: string) {
  const url = new URL(urlStr, window.location.origin);
  window.history.pushState(null, '', url.pathname + url.search + url.hash);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

function getWinnerElapsedMs(entry: RaceHistoryEntry): number {
  const winLane =
    entry.lanes.find((l) => l.name === entry.winner) ??
    entry.lanes.find((l) => l.rank === 1) ??
    entry.lanes[0];
  return winLane ? Math.max(0, winLane.timeMs || 0) : 0;
}

function getEntryPrimarySteps(entry: RaceHistoryEntry): number {
  const winLane =
    entry.lanes.find((l) => l.name === entry.winner) ??
    entry.lanes.find((l) => l.rank === 1) ??
    entry.lanes[0];
  if (!winLane) return 0;
  return winLane.steps !== undefined && winLane.steps > 0
    ? winLane.steps
    : (winLane.comparisons ?? 0);
}

function formatRunnerUpMargin(entry: RaceHistoryEntry): string {
  if (entry.lanes.length <= 1) return 'Single lane';
  const sorted = entry.lanes.toSorted((a, b) => {
    const rankA = a.rank ?? 99;
    const rankB = b.rank ?? 99;
    if (rankA !== rankB) return rankA - rankB;
    return (a.timeMs ?? 0) - (b.timeMs ?? 0);
  });
  const first = sorted[0];
  const second = sorted[1];
  if (!first || !second) return '—';
  const t1 = Math.max(0, first.timeMs ?? 0);
  const t2 = Math.max(0, second.timeMs ?? 0);
  if (t1 <= 0 || t2 <= t1) {
    return `Tied with ${second.name}`;
  }
  const pct = Math.max(1, Math.round(((t2 - t1) / t1) * 100));
  return `${pct}% faster than ${second.name}`;
}

export function BenchmarksDashboard({
  catalog,
  algoDatabase,
}: {
  catalog: CatalogResponse;
  algoDatabase: Record<string, AlgoMeta>;
}) {
  const [historyEntries, setHistoryEntries] = useState<RaceHistoryEntry[]>(() => getHistory());
  const [activeArena, setActiveArena] = useState<ArenaType>(() => pickInitialArena(getHistory()));
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('telemetry');
  const [selectedAlgo, setSelectedAlgo] = useState<string>(() => MATRIX_KEYS[pickInitialArena(getHistory())][0]);
  const [pinnedAlgosByTab, setPinnedAlgosByTab] = useState<Record<ArenaType, string[]>>(INITIAL_PINS);

  const [algoFilter, setAlgoFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const [selectedEntryModal, setSelectedEntryModal] = useState<RaceHistoryEntry | null>(null);
  const [confirmingClearAll, setConfirmingClearAll] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeArena, algoFilter, searchQuery, sortOrder]);

  useEffect(() => {
    const validIds = new Set(
      historyEntries.filter((e) => e.arenaType === activeArena).map((e) => e.id),
    );
    setCompareIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [historyEntries, activeArena]);

  const handleArenaChange = (nextArena: ArenaType) => {
    setActiveArena(nextArena);
    setAlgoFilter(null);
    setCompareIds([]);
    setSearchQuery('');
    const firstKey = MATRIX_KEYS[nextArena][0];
    if (firstKey) {
      setSelectedAlgo(firstKey);
    }
  };

  const hasSampleRuns = useMemo(() => historyEntries.some((e) => e.isSample), [historyEntries]);

  const arenaCounts = useMemo(() => {
    const counts: Record<ArenaType, number> = {
      sorting: 0,
      searching: 0,
      pathfinding: 0,
      dp: 0,
      trees: 0,
    };
    for (const entry of historyEntries) {
      counts[entry.arenaType] = (counts[entry.arenaType] ?? 0) + 1;
    }
    return counts;
  }, [historyEntries]);

  const scopedEntries = useMemo(
    () => historyEntries.filter((entry) => entry.arenaType === activeArena),
    [historyEntries, activeArena],
  );

  const analytics = useMemo(() => buildBenchmarkAnalytics(scopedEntries), [scopedEntries]);

  const arenaAlgoPerfMap = useMemo(() => {
    const map = new Map<string, (typeof analytics.algorithmStats)[number]>();
    for (const stat of analytics.algorithmStats) {
      map.set(stat.name, stat);
    }
    return map;
  }, [analytics.algorithmStats]);

  const processedHistory = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = scopedEntries.filter((entry) => {
      if (algoFilter) {
        const matchLane = entry.lanes.some(
          (l) => getNormalizedName(l.name) === algoFilter || l.name === algoFilter,
        );
        if (!matchLane && getNormalizedName(entry.winner) !== algoFilter) return false;
      }
      if (!query) return true;
      return (
        entry.winner.toLowerCase().includes(query) ||
        (entry.datasetType ?? '').toLowerCase().includes(query) ||
        entry.lanes.some((l) => l.name.toLowerCase().includes(query))
      );
    });

    list.sort((a, b) => {
      if (sortOrder === 'fastest') return getWinnerElapsedMs(a) - getWinnerElapsedMs(b);
      if (sortOrder === 'datasetSize') return b.datasetSize - a.datasetSize;
      if (sortOrder === 'lanes') return b.lanes.length - a.lanes.length;
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

    return list;
  }, [scopedEntries, algoFilter, searchQuery, sortOrder]);

  const comparisonDiff = useMemo(() => {
    if (compareIds.length !== 2) return null;
    const runA = scopedEntries.find((e) => e.id === compareIds[0]);
    const runB = scopedEntries.find((e) => e.id === compareIds[1]);
    if (!runA || !runB) return null;
    return buildRunComparisonDiff(runA, runB);
  }, [compareIds, scopedEntries]);

  const totalPages = Math.max(1, Math.ceil(processedHistory.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedHistory = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return processedHistory.slice(start, start + pageSize);
  }, [processedHistory, safePage, pageSize]);

  const modalLaneData = useMemo(
    () => (selectedEntryModal ? buildModalLaneTelemetry(selectedEntryModal) : []),
    [selectedEntryModal],
  );

  const activeCategoryAlgos = useMemo(() => {
    const catalogMap: Record<ArenaType, string[]> = {
      sorting:
        catalog.sortingAlgorithms.length > 0 ? catalog.sortingAlgorithms : MATRIX_KEYS.sorting,
      searching:
        catalog.searchingAlgorithms.length > 0
          ? catalog.searchingAlgorithms
          : MATRIX_KEYS.searching,
      pathfinding:
        catalog.pathfindingAlgorithms.length > 0
          ? catalog.pathfindingAlgorithms.map((n) => getNormalizedName(n))
          : MATRIX_KEYS.pathfinding,
      dp: MATRIX_KEYS.dp,
      trees: MATRIX_KEYS.trees,
    };

    const keys = Array.from(new Set([...catalogMap[activeArena], ...MATRIX_KEYS[activeArena]]));
    return keys
      .map((raw) => algoDatabase[getNormalizedName(raw)])
      .filter((item): item is AlgoMeta => Boolean(item));
  }, [activeArena, catalog, algoDatabase]);

  const selectedData =
    algoDatabase[getNormalizedName(selectedAlgo)] ??
    activeCategoryAlgos[0] ??
    algoDatabase['Quick Sort'];

  const activeArenaMeta = ARENAS.find((a) => a.id === activeArena) ?? ARENAS[0];
  const competitive = isCompetitiveArena(activeArena);
  const workMeta = getArenaWorkMeta(activeArena);

  const activePinnedNames = pinnedAlgosByTab[activeArena] ?? [];
  const pinnedAlgos = useMemo(
    () =>
      activePinnedNames
        .map((name) => algoDatabase[getNormalizedName(name)])
        .filter((item): item is AlgoMeta => Boolean(item)),
    [activePinnedNames, algoDatabase],
  );

  const togglePinAlgo = (algoName: string) => {
    const normalized = getNormalizedName(algoName);
    setPinnedAlgosByTab((prev) => {
      const current = prev[activeArena] ?? [];
      if (current.includes(normalized)) {
        return {
          ...prev,
          [activeArena]: current.filter((item) => item !== normalized),
        };
      }
      const next = current.length >= 3 ? [...current.slice(1), normalized] : [...current, normalized];
      return {
        ...prev,
        [activeArena]: next,
      };
    });
  };

  const toggleCompareRun = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleClearHistory = () => {
    clearHistory();
    setHistoryEntries([]);
    setAlgoFilter(null);
    setCompareIds([]);
    setConfirmingClearAll(false);
    setImportFeedback(null);
  };

  const handleLoadSamples = () => {
    const updated = loadSampleHistory();
    setHistoryEntries(updated);
    setImportFeedback(null);
  };

  const handleRemoveSamples = () => {
    const remaining = clearSampleHistory();
    setHistoryEntries(remaining);
  };

  const handleDeleteEntry = (id: string) => {
    const updated = deleteHistoryEntry(id);
    setHistoryEntries(updated);
    if (selectedEntryModal?.id === id) {
      setSelectedEntryModal(null);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = ev.target?.result;
      if (typeof content !== 'string') return;
      const imported = importHistoryFromJSON(content);
      if (imported) {
        const nextHistory = getHistory();
        setHistoryEntries(nextHistory);
        setActiveArena(pickInitialArena(nextHistory));
        setWorkspaceTab('telemetry');
        setImportFeedback('Imported saved benchmark runs.');
      } else {
        setImportFeedback('Could not import file. Expected an array of saved runs.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleReplayRace = (entry: RaceHistoryEntry) => {
    setSelectedEntryModal(null);
    navigateWithUrl(buildReplayUrl(entry));
  };

  const selectedAlgoPerf = arenaAlgoPerfMap.get(getNormalizedName(selectedData.name)) ?? null;
  const launchAlgos =
    competitive && pinnedAlgos.length >= 2
      ? pinnedAlgos.map((a) => a.name)
      : [selectedData.name];

  let launchCtaLabel = `Open ${selectedData.name} in ${activeArenaMeta.label}`;
  if (competitive && pinnedAlgos.length === 2) {
    launchCtaLabel = `Race ${pinnedAlgos[0].name} vs ${pinnedAlgos[1].name}`;
  } else if (competitive && pinnedAlgos.length >= 3) {
    launchCtaLabel = `Race ${pinnedAlgos.length} pinned algorithms in ${activeArenaMeta.label}`;
  }

  return (
    <main className="page benchmarks-page-shell">
      <header className="page-header benchmarks-page-top">
        <div>
          <h1>Benchmarks</h1>
        </div>

        <div className="benchmarks-underline-tabs" role="tablist" aria-label="Benchmarks Workspace">
          <button
            type="button"
            role="tab"
            aria-selected={workspaceTab === 'telemetry'}
            className={`benchmarks-utab ${workspaceTab === 'telemetry' ? 'is-active' : ''}`}
            onClick={() => setWorkspaceTab('telemetry')}
          >
            <History size={14} />
            <span>Runs</span>
            <span className="benchmarks-ws-badge">{scopedEntries.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workspaceTab === 'reference'}
            className={`benchmarks-utab ${workspaceTab === 'reference' ? 'is-active' : ''}`}
            onClick={() => setWorkspaceTab('reference')}
          >
            <Activity size={14} />
            <span>Scaling Lab</span>
          </button>
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportFile}
        style={{ display: 'none' }}
      />

      {importFeedback && (
        <div className="benchmarks-status-notice" role="status">
          <span>{importFeedback}</span>
          <button type="button" onClick={() => setImportFeedback(null)}>
            Dismiss
          </button>
        </div>
      )}

      {workspaceTab === 'telemetry' && hasSampleRuns && (
        <div className="benchmarks-sample-bar" role="status">
          <span>Sample runs are loaded for preview.</span>
          <button type="button" className="btn secondary" onClick={handleRemoveSamples}>
            Remove sample runs
          </button>
        </div>
      )}

      <div className="benchmarks-scope-bar">
        <div className="history-pills-group" role="tablist" aria-label="Select arena">
          {ARENAS.map((arena) => (
            <button
              key={arena.id}
              type="button"
              role="tab"
              aria-selected={activeArena === arena.id}
              className={`history-pill-btn ${activeArena === arena.id ? 'active' : ''}`}
              onClick={() => handleArenaChange(arena.id)}
            >
              <span>{arena.label}</span>
              <span className="history-pill-count">{arenaCounts[arena.id]}</span>
            </button>
          ))}
        </div>

        {workspaceTab === 'telemetry' && (
          <div className="history-actions-group">
            <button
              type="button"
              className="btn secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} />
              <span>Import</span>
            </button>
            {historyEntries.length > 0 && (
              <>
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => exportHistoryToCSV()}
                >
                  <Download size={14} />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => exportHistoryToJSON()}
                >
                  <Download size={14} />
                  <span>Export JSON</span>
                </button>
                {confirmingClearAll ? (
                  <div className="benchmarks-inline-confirm">
                    <button
                      type="button"
                      className="btn primary benchmarks-danger-btn"
                      onClick={handleClearHistory}
                    >
                      Confirm clear
                    </button>
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => setConfirmingClearAll(false)}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn secondary benchmarks-clear-btn"
                    onClick={() => setConfirmingClearAll(true)}
                  >
                    <Trash2 size={14} />
                    <span>Clear all</span>
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {workspaceTab === 'telemetry' ? (
        <div className="benchmarks-section-band" role="tabpanel" aria-label="Recorded runs">
          {historyEntries.length === 0 ? (
            <div className="benchmarks-empty-archive benchmarks-empty-archive--action">
              <div className="benchmarks-empty-copy">
                <strong>No races recorded yet</strong>
                <p>
                  Completed races appear here automatically so you can compare win rates, finish
                  times, and scaling inside each arena.
                </p>
              </div>
              <div className="benchmarks-empty-actions">
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    window.location.hash = `#/${activeArena}`;
                  }}
                >
                  <Play size={14} />
                  <span>Start a {activeArenaMeta.label.toLowerCase()} race</span>
                </button>
                <button type="button" className="btn secondary" onClick={handleLoadSamples}>
                  <Sparkles size={14} />
                  <span>Try sample runs</span>
                </button>
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} />
                  <span>Import JSON</span>
                </button>
              </div>
            </div>
          ) : scopedEntries.length === 0 ? (
            <div className="benchmarks-empty-archive benchmarks-empty-archive--action">
              <div className="benchmarks-empty-copy">
                <strong>No {activeArenaMeta.label} runs recorded yet</strong>
                <p>
                  Run a session in the {activeArenaMeta.label} Arena to populate charts and history
                  for this category.
                </p>
              </div>
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  window.location.hash = `#/${activeArena}`;
                }}
              >
                <Play size={14} />
                <span>Open {activeArenaMeta.label} Arena</span>
              </button>
            </div>
          ) : (
            <>
              {competitive ? (
                <div className="benchmarks-ledger" aria-label="Arena benchmark summary">
                  <div className="benchmarks-ledger-cell">
                    <span className="benchmarks-ledger-label">{activeArenaMeta.label} races</span>
                    <strong className="benchmarks-ledger-val">{analytics.totalRuns}</strong>
                    <span className="benchmarks-ledger-sub">Recorded sessions</span>
                  </div>
                  <div className="benchmarks-ledger-cell">
                    <span className="benchmarks-ledger-label">Highest win rate</span>
                    <strong className="benchmarks-ledger-val">
                      {analytics.winRateLeader?.name ?? '—'}
                    </strong>
                    <span className="benchmarks-ledger-sub">
                      {analytics.winRateLeader
                        ? `${analytics.winRateLeader.winRatePct}% (${analytics.winRateLeader.wins} of ${analytics.winRateLeader.appearances})`
                        : 'No races'}
                    </span>
                  </div>
                  <div className="benchmarks-ledger-cell">
                    <span className="benchmarks-ledger-label">Median finish</span>
                    <strong className="benchmarks-ledger-val">
                      {formatDurationMs(analytics.medianWinnerTimeMs)}
                    </strong>
                    <span className="benchmarks-ledger-sub">
                      P95 {formatDurationMs(analytics.p95WinnerTimeMs)}
                    </span>
                  </div>
                  <div className="benchmarks-ledger-cell">
                    <span className="benchmarks-ledger-label">Median {workMeta.plural}</span>
                    <strong className="benchmarks-ledger-val">
                      {analytics.medianWorkUnits.toLocaleString()}
                    </strong>
                    <span className="benchmarks-ledger-sub">
                      {activeArena === 'pathfinding'
                        ? '18 × 28 grid'
                        : `Avg input n = ${analytics.avgDatasetSize}`}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="benchmarks-ledger" aria-label="Arena execution summary">
                  <div className="benchmarks-ledger-cell">
                    <span className="benchmarks-ledger-label">{activeArenaMeta.label} runs</span>
                    <strong className="benchmarks-ledger-val">{analytics.totalRuns}</strong>
                    <span className="benchmarks-ledger-sub">Recorded executions</span>
                  </div>
                  <div className="benchmarks-ledger-cell">
                    <span className="benchmarks-ledger-label">Most tested</span>
                    <strong className="benchmarks-ledger-val">{analytics.topWinner}</strong>
                    <span className="benchmarks-ledger-sub">
                      {analytics.topWinnerWins}{' '}
                      {analytics.topWinnerWins === 1 ? 'run' : 'runs'}
                    </span>
                  </div>
                  <div className="benchmarks-ledger-cell">
                    <span className="benchmarks-ledger-label">Median steps</span>
                    <strong className="benchmarks-ledger-val">
                      {analytics.medianWorkUnits.toLocaleString()}
                    </strong>
                    <span className="benchmarks-ledger-sub">
                      {analytics.meanWorkPerElement} per item
                    </span>
                  </div>
                  <div className="benchmarks-ledger-cell">
                    <span className="benchmarks-ledger-label">Median time</span>
                    <strong className="benchmarks-ledger-val">
                      {formatDurationMs(analytics.medianWinnerTimeMs)}
                    </strong>
                    <span className="benchmarks-ledger-sub">
                      Avg input n = {analytics.avgDatasetSize}
                    </span>
                  </div>
                </div>
              )}

              <div className="benchmarks-telemetry-grid">
                <AlgorithmDominanceSvg
                  arena={activeArena}
                  stats={analytics.algorithmStats}
                  selectedAlgo={algoFilter}
                  onSelectAlgo={setAlgoFilter}
                />
                <EmpiricalScalingSvg
                  arena={activeArena}
                  trajectory={analytics.trajectory}
                  medianWinnerTimeMs={analytics.medianWinnerTimeMs}
                  medianWorkUnits={analytics.medianWorkUnits}
                  onSelectSession={(entryId) => {
                    const match = scopedEntries.find((e) => e.id === entryId);
                    if (match) setSelectedEntryModal(match);
                  }}
                />
              </div>

              {comparisonDiff && (
                <div className="benchmarks-diff-band" aria-label="Side-by-side run comparison">
                  <div className="benchmarks-diff-head">
                    <div>
                      <strong>Run comparison</strong>
                      <span className="benchmarks-diff-summary">
                        {comparisonDiff.winnerDeltaMs < 0
                          ? `Run B finished ${formatDurationMs(Math.abs(comparisonDiff.winnerDeltaMs))} faster than Run A`
                          : comparisonDiff.winnerDeltaMs > 0
                            ? `Run B finished ${formatDurationMs(comparisonDiff.winnerDeltaMs)} slower than Run A`
                            : 'Both runs finished in the same time'}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => setCompareIds([])}
                    >
                      Clear comparison
                    </button>
                  </div>

                  <div className="benchmarks-diff-grid">
                    <div className="benchmarks-diff-col">
                      <span className="benchmarks-diff-tag">Run A</span>
                      <strong>{comparisonDiff.runA.winner}</strong>
                      <span className="benchmarks-diff-meta">
                        n = {comparisonDiff.runA.datasetSize} ({formatDurationMs(comparisonDiff.winnerTimeAMs)})
                      </span>
                    </div>
                    <div className="benchmarks-diff-col">
                      <span className="benchmarks-diff-tag">Run B</span>
                      <strong>{comparisonDiff.runB.winner}</strong>
                      <span className="benchmarks-diff-meta">
                        n = {comparisonDiff.runB.datasetSize} ({formatDurationMs(comparisonDiff.winnerTimeBMs)})
                      </span>
                    </div>
                  </div>

                  {comparisonDiff.sharedLanes.length > 0 && (
                    <div className="benchmarks-diff-lanes">
                      {comparisonDiff.sharedLanes.map((lane) => (
                        <div key={lane.name} className="benchmarks-diff-lane-row">
                          <span className="benchmarks-diff-lane-name">{lane.name}</span>
                          <span className="mono-cell">Run A: {formatDurationMs(lane.timeAMs)}</span>
                          <span className="mono-cell">Run B: {formatDurationMs(lane.timeBMs)}</span>
                          <span
                            className={`mono-cell benchmarks-diff-delta ${
                              lane.deltaMs < 0
                                ? 'is-faster'
                                : lane.deltaMs > 0
                                  ? 'is-slower'
                                  : ''
                            }`}
                          >
                            {lane.deltaMs < 0
                              ? `${formatDurationMs(Math.abs(lane.deltaMs))} faster`
                              : lane.deltaMs > 0
                                ? `${formatDurationMs(lane.deltaMs)} slower`
                                : 'Same time'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="benchmarks-flat-section">
                <div className="history-filters-bar">
                  <div className="benchmarks-archive-title-row">
                    <h2 className="benchmarks-archive-label">{activeArenaMeta.label} history</h2>
                    {algoFilter && (
                      <button
                        type="button"
                        className="benchmarks-active-filter-chip"
                        onClick={() => setAlgoFilter(null)}
                      >
                        <span>Filtered: {algoFilter}</span>
                        <X size={12} />
                      </button>
                    )}
                    {compareIds.length === 1 && (
                      <span className="benchmarks-compare-hint">
                        Select 1 more {activeArenaMeta.label.toLowerCase()} run to compare
                      </span>
                    )}
                  </div>

                  <div className="benchmarks-search-controls">
                    <div className="benchmarks-search-box">
                      <Search size={14} aria-hidden="true" />
                      <input
                        type="text"
                        placeholder="Search algorithm or dataset"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        aria-label="Filter recorded runs"
                      />
                    </div>

                    <select
                      value={sortOrder}
                      onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                      className="benchmarks-sort-select"
                      aria-label="Sort recorded runs"
                    >
                      <option value="newest">Newest first</option>
                      <option value="fastest">Fastest</option>
                      <option value="datasetSize">Largest input</option>
                      {competitive && <option value="lanes">Most lanes</option>}
                    </select>
                  </div>
                </div>

                {paginatedHistory.length === 0 ? (
                  <div className="benchmarks-empty-archive">
                    <p>No recorded runs match the current search or filter.</p>
                  </div>
                ) : (
                  <div className="benchmarks-table-wrap">
                    <table className="benchmarks-table">
                      <thead>
                        <tr>
                          <th className="benchmarks-compare-col">Compare</th>
                          <th>Date</th>
                          <th>{competitive ? 'Winner' : 'Algorithm'}</th>
                          {competitive && <th>Margin</th>}
                          <th>Input</th>
                          {!competitive && <th>Steps</th>}
                          <th>{competitive ? 'Finish time' : 'Time'}</th>
                          <th className="align-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedHistory.map((entry) => {
                          const elapsedMs = getWinnerElapsedMs(entry);
                          const steps = getEntryPrimarySteps(entry);
                          const isCompared = compareIds.includes(entry.id);
                          return (
                            <tr
                              key={entry.id}
                              className={`benchmarks-table-row ${isCompared ? 'is-compared' : ''}`}
                              onClick={() => setSelectedEntryModal(entry)}
                            >
                              <td
                                className="benchmarks-compare-col"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="checkbox"
                                  checked={isCompared}
                                  onChange={() => toggleCompareRun(entry.id)}
                                  aria-label={`Select ${entry.winner} run from ${formatShortDate(entry.date)} for comparison`}
                                />
                              </td>
                              <td className="mono-cell">{formatShortDate(entry.date)}</td>
                              <td className="winner-cell">
                                {competitive && <Trophy size={13} aria-hidden="true" />}
                                <span>{entry.winner}</span>
                              </td>
                              {competitive && (
                                <td className="benchmarks-margin-cell">
                                  {formatRunnerUpMargin(entry)}
                                </td>
                              )}
                              <td className="mono-cell">
                                n = {entry.datasetSize}{' '}
                                {entry.datasetType ? (
                                  <span className="benchmarks-dataset-tag">{entry.datasetType}</span>
                                ) : null}
                              </td>
                              {!competitive && <td className="mono-cell">{steps.toLocaleString()}</td>}
                              <td className="mono-cell">{formatDurationMs(elapsedMs)}</td>
                              <td className="align-right">
                                <div className="benchmarks-row-actions">
                                  <button
                                    type="button"
                                    className="benchmarks-inspect-btn"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedEntryModal(entry);
                                    }}
                                  >
                                    Details
                                  </button>
                                  <button
                                    type="button"
                                    className="benchmarks-icon-btn"
                                    title="Replay this run"
                                    aria-label={`Replay ${entry.winner} run`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleReplayRace(entry);
                                    }}
                                  >
                                    <RotateCcw size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    className="benchmarks-icon-btn is-danger"
                                    title="Delete run"
                                    aria-label={`Delete ${entry.winner} run`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteEntry(entry.id);
                                    }}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {processedHistory.length > 0 && (
                  <div className="history-pagination-bar">
                    <div className="history-pagination-info">
                      Showing <span>{(safePage - 1) * pageSize + 1}</span>–
                      <span>{Math.min(safePage * pageSize, processedHistory.length)}</span> of{' '}
                      <span>{processedHistory.length}</span> runs
                    </div>

                    <div className="history-pagination-controls">
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setCurrentPage(1);
                        }}
                        className="benchmarks-pagesize-select"
                        aria-label="Rows per page"
                      >
                        <option value={5}>5 / page</option>
                        <option value={8}>8 / page</option>
                        <option value={15}>15 / page</option>
                        <option value={30}>30 / page</option>
                      </select>

                      <button
                        type="button"
                        className="btn secondary benchmarks-page-btn"
                        disabled={safePage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft size={14} />
                        <span>Prev</span>
                      </button>
                      <span className="history-page-indicator">
                        {safePage} / {totalPages}
                      </span>
                      <button
                        type="button"
                        className="btn secondary benchmarks-page-btn"
                        disabled={safePage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      >
                        <span>Next</span>
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="benchmarks-section-band" role="tabpanel" aria-label="Scaling Lab">
          <div className="benchmarks-flat-section">
            <div className="benchmarks-reference-split">
              <div className="benchmarks-table-wrap benchmarks-reference-table-wrap">
                <table className="benchmarks-table benchmarks-complexity-table">
                  <thead>
                    <tr>
                      <th>Pin</th>
                      <th>Algorithm</th>
                      <th>Best</th>
                      <th>Average</th>
                      <th>Worst</th>
                      <th>Memory</th>
                      <th>Your record</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeCategoryAlgos.map((algo) => {
                      const normalized = getNormalizedName(algo.name);
                      const isSelected = getNormalizedName(selectedData.name) === normalized;
                      const isPinned = activePinnedNames.includes(normalized);
                      const perf = arenaAlgoPerfMap.get(normalized);

                      return (
                        <tr
                          key={algo.name}
                          className={`benchmarks-table-row ${isSelected ? 'is-selected' : ''}`}
                          onClick={() => setSelectedAlgo(algo.name)}
                        >
                          <td>
                            <button
                              type="button"
                              className={`benchmarks-pin-btn ${isPinned ? 'is-pinned' : ''}`}
                              aria-pressed={isPinned}
                              aria-label={isPinned ? `Unpin ${algo.name}` : `Pin ${algo.name} to compare`}
                              title={isPinned ? 'Pinned for comparison' : 'Pin up to 3 algorithms'}
                              onClick={(e) => {
                                e.stopPropagation();
                                togglePinAlgo(algo.name);
                              }}
                            >
                              <Pin size={12} />
                            </button>
                          </td>
                          <td className="winner-cell">
                            <span
                              className={`benchmarks-tier-dot is-${algo.speedRank.toLowerCase()}`}
                              title={`Speed tier: ${algo.speedRank}`}
                              aria-hidden="true"
                            />
                            <span>{algo.name}</span>
                          </td>
                          <td className="mono-cell">{algo.best}</td>
                          <td className="mono-cell">{algo.average}</td>
                          <td className="mono-cell">{algo.worst}</td>
                          <td className="mono-cell">{algo.space}</td>
                          <td className="mono-cell">
                            {perf ? (
                              <span className="benchmarks-empirical-pill">
                                {competitive
                                  ? `${perf.wins}/${perf.appearances} won`
                                  : `${perf.appearances} ${perf.appearances === 1 ? 'run' : 'runs'}`}
                              </span>
                            ) : (
                              <span className="benchmarks-unraced-label">
                                {competitive ? 'Not raced' : 'Not run'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <aside className="benchmarks-inspector-pane" aria-label="Selected algorithm profile">
                <div className="benchmarks-inspector-head">
                  <div>
                    <h3>{selectedData.name}</h3>
                  </div>
                  <div className="benchmarks-inspector-pills">
                    <span className={getRankBadgeClass(selectedData.speedRank)}>
                      {selectedData.speedRank}
                    </span>
                    <span className={getRankBadgeClass(selectedData.memoryRank)}>
                      Memory: {selectedData.memoryRank}
                    </span>
                  </div>
                </div>

                <AsymptoticComparisonSvg
                  focusedAlgo={selectedData}
                  pinnedAlgos={pinnedAlgos}
                />

                {selectedAlgoPerf && (
                  <div className="benchmarks-empirical-strip" aria-label="Recorded performance">
                    <div>
                      <span>{competitive ? 'Races' : 'Runs'}</span>
                      <strong>{selectedAlgoPerf.appearances}</strong>
                    </div>
                    <div>
                      <span>{competitive ? 'Win rate' : 'Avg steps'}</span>
                      <strong>
                        {competitive
                          ? `${selectedAlgoPerf.winRatePct}%`
                          : selectedAlgoPerf.avgWorkUnits.toLocaleString()}
                      </strong>
                    </div>
                    <div>
                      <span>Avg time</span>
                      <strong>{formatDurationMs(selectedAlgoPerf.avgTimeMs)}</strong>
                    </div>
                  </div>
                )}

                <div className="benchmarks-guidance-block">
                  <h4>When to use</h4>
                  <p>{selectedData.recommendedUse}</p>
                </div>

                <div className="benchmarks-guidance-block">
                  <h4>Used in</h4>
                  <p>
                    <strong>{selectedData.realWorldApp}</strong> — {selectedData.appDescription}
                  </p>
                </div>

                <button
                  type="button"
                  className="btn primary benchmarks-launch-btn"
                  onClick={() => navigateWithUrl(buildArenaLaunchUrl(activeArena, launchAlgos))}
                >
                  <ExternalLink size={14} />
                  <span>{launchCtaLabel}</span>
                </button>
              </aside>
            </div>
          </div>
        </div>
      )}

      <ModalDialog
        isOpen={Boolean(selectedEntryModal)}
        onClose={() => setSelectedEntryModal(null)}
        ariaLabelledBy="session-detail-modal-title"
        className="benchmarks-modal"
      >
        {selectedEntryModal && (
          <>
            <div className="benchmarks-modal-head">
              <div>
                <h3 id="session-detail-modal-title">
                  {isCompetitiveArena(selectedEntryModal.arenaType)
                    ? `${selectedEntryModal.winner} won in ${formatDurationMs(getWinnerElapsedMs(selectedEntryModal))}`
                    : `${selectedEntryModal.winner} ran in ${formatDurationMs(getWinnerElapsedMs(selectedEntryModal))}`}
                </h3>
              </div>
              <button
                type="button"
                className="benchmarks-modal-close"
                onClick={() => setSelectedEntryModal(null)}
              >
                Close
              </button>
            </div>

            <div className="benchmarks-modal-meta-grid">
              <div>
                <span>Arena</span>
                <strong>{getArenaLabel(selectedEntryModal.arenaType)}</strong>
              </div>
              <div>
                <span>Input</span>
                <strong>
                  n = {selectedEntryModal.datasetSize}{' '}
                  {selectedEntryModal.datasetType ? `(${selectedEntryModal.datasetType})` : ''}
                </strong>
              </div>
              <div>
                <span>Lanes</span>
                <strong>{selectedEntryModal.lanes.length}</strong>
              </div>
              <div>
                <span>
                  {selectedEntryModal.pathCost !== undefined
                    ? 'Path cost'
                    : selectedEntryModal.targetValue !== undefined
                      ? 'Target'
                      : 'Recorded'}
                </span>
                <strong>
                  {selectedEntryModal.pathCost !== undefined
                    ? selectedEntryModal.pathCost
                    : selectedEntryModal.targetValue !== undefined
                      ? String(selectedEntryModal.targetValue)
                      : formatShortDate(selectedEntryModal.date)}
                </strong>
              </div>
            </div>

            <ModalSessionSvg lanes={modalLaneData} />

            <div className="benchmarks-modal-actions">
              <button
                type="button"
                className="btn secondary"
                onClick={() => setSelectedEntryModal(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={() => handleReplayRace(selectedEntryModal)}
              >
                <ExternalLink size={14} />
                <span>Replay this run</span>
              </button>
            </div>
          </>
        )}
      </ModalDialog>
    </main>
  );
}
