import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LaneState } from '../components/LaneCard';
import { Controls } from '../components/Controls';
import { AlgorithmComparisonCenter } from '../components/AlgorithmComparisonCenter';
import { LaneCard } from '../components/LaneCard';
import { PathCanvas } from '../components/PathCanvas';
import { SelectField } from '../components/SelectField';
import { ParallelLanesConfig } from '../components/ParallelLanesConfig';
import { ArenaCodeInspector } from '../components/ArenaCodeInspector';
import { PerformanceComparison } from '../components/PerformanceComparison';
import { formatDurationMs } from '../utils/performanceComparison';
import { VisualizationLegend } from '../components/VisualizationLegend';
import { useAudio } from '../context/AudioContext';
import { usePlayback } from '../hooks/usePlayback';
import { useArenaLoadState } from '../hooks/useArenaLoadState';
import { useDebouncedCallback } from '../hooks/useDebouncedCallback';
import { ArenaLoadingOverlay } from '../components/ArenaLoadingOverlay';
import type { CatalogResponse, RaceLaneResponse, RaceResponse, SimulationFrame } from '../models/types';
import { api, ApiTimeoutError } from '../services/api';
import { StepExplanationCard } from '../components/StepExplanationCard';
import { Share2, RefreshCw, Cpu } from 'lucide-react';
import { getUrlParams } from '../utils/urlParams';
import { generateClientMaze } from '../utils/clientMazeGenerator';
import { appendHistory } from '../utils/historyStorage';
import { loadArenaPreferences } from '../utils/arenaPreferences';
import { simulateClientPathfinding } from '../utils/clientPathfindingSimulator';
import { lanesMatchAlgorithms, parseUrlAlgorithms, resizeAlgorithmLanes } from '../utils/laneHelpers';

const defaultMazeTypes = [
  'Recursive Backtracker',
  'Random Walls',
  'Spiral',
  'Rooms',
  'Binary Tree',
  "Prim's Algorithm",
  'Recursive Division',
  'Cellular Automata',
  'Weighted Terrain Map'
];

export function PathfindingPage({ catalog }: { catalog: CatalogResponse }) {
  const [algorithms, setAlgorithms] = useState(['BFS', 'Dijkstra', 'A* Search', 'DFS']);
  const [mazeType, setMazeType] = useState('Recursive Backtracker');
  const [walls, setWalls] = useState<boolean[][] | null>(null);
  const [weights, setWeights] = useState<number[][] | null>(null);
  const [drawMode, setDrawMode] = useState<'WALL' | 'START' | 'TARGET' | 'WEIGHT'>('WALL');
  const [selectedWeight, setSelectedWeight] = useState<number>(3); // Default Mud (3x)
  const [startNode, setStartNode] = useState<[number, number]>([2, 2]);
  const [endNode, setEndNode] = useState<[number, number]>([15, 25]);
  const [hasFreshDataset, setHasFreshDataset] = useState(true);
  const [response, setResponse] = useState<RaceResponse | null>(null);
  const [speed, setSpeed] = useState(() => loadArenaPreferences().defaultSpeed);
  /**
   * True between a grid edit and the simulation that reflects it. While set, the
   * lanes render the user's own walls/weights/endpoints instead of the previous
   * response, so a drawn wall shows up instantly rather than after a round trip.
   */
  const [hasUnsimulatedEdits, setHasUnsimulatedEdits] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [isCodeInspectorOpen, setIsCodeInspectorOpen] = useState(false);
  const [inspectorSelectedAlgo, setInspectorSelectedAlgo] = useState<string | null>(null);

  const handleToggleCode = useCallback((algoName: string) => {
    setIsCodeInspectorOpen((prev) => {
      if (prev && inspectorSelectedAlgo === algoName) {
        return false;
      }
      setInspectorSelectedAlgo(algoName);
      return true;
    });
  }, [inspectorSelectedAlgo]);

  const load = useArenaLoadState();

  const { play } = useAudio();
  const winnerAnnouncedRef = useRef(false);
  const hasStartedPlaybackRef = useRef(false);
  const initialized = useRef(false);
  const latestFetchIdRef = useRef(0);
  const currentWallsRef = useRef<boolean[][] | null>(null);
  const currentWeightsRef = useRef<number[][] | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const availableMazeTypes = useMemo(() => {
    if (catalog?.mazeTypes && catalog.mazeTypes.length >= 8) {
      return catalog.mazeTypes;
    }
    return defaultMazeTypes;
  }, [catalog]);

  const activeView: { response: RaceResponse; isPlaceholder: boolean } = useMemo(() => {
    if (response && !hasUnsimulatedEdits && lanesMatchAlgorithms(response, algorithms)) {
      return { response, isPlaceholder: false };
    }

    const useWalls = walls ?? currentWallsRef.current ?? Array.from({ length: 18 }, () => Array(28).fill(false));
    const useWeights = weights ?? currentWeightsRef.current ?? Array.from({ length: 18 }, () => Array(28).fill(1));

    const gridState = useWalls.map((row, r) =>
      row.map((isWall, c) => {
        if (r === startNode[0] && c === startNode[1]) return 'START';
        if (r === endNode[0] && c === endNode[1]) return 'END';
        return isWall ? 'WALL' : 'EMPTY';
      })
    );

    const fallbackLanes: RaceLaneResponse[] = algorithms.map((name) => ({
      name,
      complexity: catalog?.complexity?.[name]?.worst || 'O(V + E)',
      complexityInfo: catalog?.complexity?.[name] || {
        best: 'O(V + E)',
        average: 'O(V + E)',
        worst: 'O(V + E)',
        space: 'O(V)',
        theory: '',
        pseudocode: '',
      },
      frames: [
        {
          frame: 0,
          array: [],
          highlight: [],
          sortedBoundary: -1,
          pivotIndex: -1,
          mergeRegionStart: -1,
          mergeRegionEnd: -1,
          heapBoundary: -1,
          comparisons: 0,
          swaps: 0,
          timeMs: 0,
          done: false,
          status: 'Ready',
          foundIndex: null,
          searchPath: [],
          grid: gridState,
          path: [],
          steps: 0,
          pathFound: false,
        },
      ],
      stats: {
        comparisons: 0,
        swaps: 0,
        steps: 0,
        timeMs: 0,
        found: false,
        foundIndex: null,
      },
    }));

    return {
      response: {
        type: 'pathfinding',
        dataset: null,
        target: null,
        walls: useWalls,
        weights: useWeights,
        lanes: fallbackLanes,
        winner: null,
      },
      // After an edit this grid is the user's real input, not filler — only the
      // very first load (before any response at all) deserves a skeleton.
      isPlaceholder: !response,
    };
  }, [response, hasUnsimulatedEdits, algorithms, catalog, walls, weights, startNode, endNode]);

  const activeResponse = activeView.response;
  const isPlaceholder = activeView.isPlaceholder;

  const onFrame = useCallback((event: 'compare' | 'swap' | 'hit' | 'miss' | 'step') => {
    // Audio is now handled centrally in usePlayback hook
  }, []);

  const playback = usePlayback(activeResponse, speed, onFrame);

  const fetchSimulation = useCallback(
    async (
      newMaze: boolean,
      autoplay = false,
      customParams?: {
        algos?: string[];
        mType?: string;
        walls?: boolean[][];
        weights?: number[][];
        start?: [number, number];
        end?: [number, number];
      },
      /**
       * `quiet` keeps the blocking overlay off. Used for grid edits: the user's
       * own walls are already on screen and they must stay free to keep drawing.
       */
      options?: { quiet?: boolean }
    ) => {
      const fetchId = ++latestFetchIdRef.current;
      const isCurrent = () => fetchId === latestFetchIdRef.current;
      if (options?.quiet) {
        load.markStreaming('Re-running with your edits…');
      } else {
        load.markWaiting('Exploring the grid…', 'Running every lane on the server.');
      }
      winnerAnnouncedRef.current = false;
      if (autoplay) {
        hasStartedPlaybackRef.current = true;
      } else {
        hasStartedPlaybackRef.current = false;
      }
      const useAlgos = customParams?.algos ?? algorithms;
      const useMazeType = customParams?.mType ?? mazeType;
      const useStart = customParams?.start ?? startNode;
      const useEnd = customParams?.end ?? endNode;

      let sendWalls = customParams?.walls ?? (!newMaze ? (walls ?? currentWallsRef.current) : null);
      let sendWeights = customParams?.weights ?? (!newMaze ? (weights ?? currentWeightsRef.current) : null);

      if (newMaze && !customParams?.walls && !customParams?.weights) {
        const generated = generateClientMaze(useMazeType, 18, 28, useStart, useEnd);
        sendWalls = generated.walls;
        sendWeights = generated.weights;
      }

      currentWallsRef.current = sendWalls;
      currentWeightsRef.current = sendWeights;
      if (sendWalls) setWalls(sendWalls);
      if (sendWeights) setWeights(sendWeights);



      try {
        const params = {
          algorithms: useAlgos,
          rows: 18,
          cols: 28,
          mazeType: useMazeType,
          walls: sendWalls,
          weights: sendWeights,
          startRow: useStart[0],
          startCol: useStart[1],
          endRow: useEnd[0],
          endCol: useEnd[1]
        };

        const data = await api.pathfinding(params);
        if (!isCurrent()) return;

        setFallbackNotice(null);
        setResponse(data);
        const resolvedWalls = data.walls ?? sendWalls ?? Array.from({ length: 18 }, () => Array(28).fill(false));
        const resolvedWeights = data.weights ?? sendWeights ?? Array.from({ length: 18 }, () => Array(28).fill(1));
        setWalls(resolvedWalls);
        setWeights(resolvedWeights);
        currentWallsRef.current = resolvedWalls;
        currentWeightsRef.current = resolvedWeights;

        setHasFreshDataset(true);
        setHasUnsimulatedEdits(false);
        playback.reset();
        load.markReady();
        if (autoplay) {
          play('start');
          playback.setPlaying(true);
          setHasFreshDataset(false);
        }
      } catch (err) {
        console.warn('Backend pathfinding unreachable, executing browser simulation fallback:', err);
        if (!isCurrent()) return;
        try {
          const fallbackParams = {
            algorithms: useAlgos,
            rows: 18,
            cols: 28,
            mazeType: useMazeType,
            walls: sendWalls,
            weights: sendWeights,
            startRow: useStart[0],
            startCol: useStart[1],
            endRow: useEnd[0],
            endCol: useEnd[1],
          };

          const fallbackData = simulateClientPathfinding(fallbackParams);
          if (!isCurrent()) return;

          setResponse(fallbackData);
          const resolvedWalls = fallbackData.walls ?? sendWalls ?? Array.from({ length: 18 }, () => Array(28).fill(false));
          const resolvedWeights = fallbackData.weights ?? sendWeights ?? Array.from({ length: 18 }, () => Array(28).fill(1));
          setWalls(resolvedWalls);
          setWeights(resolvedWeights);
          currentWallsRef.current = resolvedWalls;
          currentWeightsRef.current = resolvedWeights;

          setHasFreshDataset(true);
          setHasUnsimulatedEdits(false);
          playback.reset();
          load.markReady();
          setFallbackNotice('Offline Mode: Simulated locally in your browser (backend unreachable).');
          if (autoplay) {
            play('start');
            playback.setPlaying(true);
            setHasFreshDataset(false);
          }
        } catch (fallbackErr) {
          console.error('Local fallback simulation error:', fallbackErr);
          load.markError(
            err instanceof ApiTimeoutError ? 'The backend did not respond in time' : 'Could not reach the backend',
            'Could not execute pathfinding simulation. Check that the backend is running, then retry.'
          );
        }
      }
    },
    [algorithms, mazeType, walls, weights, startNode, endNode, play, playback, load]
  );

  // Drag-drawing a wall used to fire one full simulation per cell touched — a
  // single stroke could launch dozens of competing requests. The local grid
  // updates immediately (see `hasUnsimulatedEdits`); only the request waits.
  const debouncedFetch = useDebouncedCallback(
    (
      newMaze: boolean,
      autoplay: boolean,
      customParams?: {
        algos?: string[];
        mType?: string;
        walls?: boolean[][];
        weights?: number[][];
        start?: [number, number];
        end?: [number, number];
      },
      options?: { quiet?: boolean }
    ) => {
      void fetchSimulation(newMaze, autoplay, customParams, options);
    },
    350
  );

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      const params = getUrlParams();
      if (params && params.page === 'pathfinding') {
        const urlAlgos = params.algos;
        const urlMaze = params.maze;
        const urlWallsStr = params.walls;
        const urlWeightsStr = params.weights;

        let newAlgos = [...algorithms];
        let newMaze = mazeType;
        let parsedWallsGrid: boolean[][] | undefined = undefined;
        let parsedWeightsGrid: number[][] | undefined = undefined;

        if (urlAlgos) {
          newAlgos = parseUrlAlgorithms(urlAlgos, algorithms, catalog.pathfindingAlgorithms);
          setAlgorithms(newAlgos);
        }
        if (urlMaze) {
          newMaze = urlMaze;
          setMazeType(urlMaze);
        }
        if (urlWallsStr) {
          const grid = Array.from({ length: 18 }, () => Array(28).fill(false));
          urlWallsStr.split(',').forEach((coord) => {
            const [rStr, cStr] = coord.split(':');
            const r = parseInt(rStr, 10);
            const c = parseInt(cStr, 10);
            if (!isNaN(r) && !isNaN(c) && r >= 0 && r < 18 && c >= 0 && c < 28) {
              grid[r][c] = true;
            }
          });
          parsedWallsGrid = grid;
          setWalls(grid);
        }
        if (urlWeightsStr) {
          const wGrid = Array.from({ length: 18 }, () => Array(28).fill(1));
          urlWeightsStr.split(',').forEach((token) => {
            const [rStr, cStr, wStr] = token.split(':');
            const r = parseInt(rStr, 10);
            const c = parseInt(cStr, 10);
            const w = parseInt(wStr, 10);
            if (!isNaN(r) && !isNaN(c) && !isNaN(w) && r >= 0 && r < 18 && c >= 0 && c < 28) {
              wGrid[r][c] = w;
            }
          });
          parsedWeightsGrid = wGrid;
          setWeights(wGrid);
        }

        const url = new URL(window.location.href);
        url.search = '';
        window.history.replaceState(null, '', url.href);

        fetchSimulation(true, false, { algos: newAlgos, mType: newMaze, walls: parsedWallsGrid, weights: parsedWeightsGrid });
      } else {
        fetchSimulation(true, false);
      }
    }
  }, []);

  function handleShareRun() {
    const url = new URL(window.location.href);
    url.searchParams.set('page', 'pathfinding');
    url.searchParams.set('algos', algorithms.join(','));
    url.searchParams.set('maze', mazeType);

    if (walls) {
      const wallCoords: string[] = [];
      walls.forEach((rowArr, r) => {
        rowArr.forEach((isWall, c) => {
          if (isWall) wallCoords.push(`${r}:${c}`);
        });
      });
      if (wallCoords.length > 0) {
        url.searchParams.set('walls', wallCoords.join(','));
      }
    }

    if (weights) {
      const weightTokens: string[] = [];
      weights.forEach((rowArr, r) => {
        rowArr.forEach((w, c) => {
          if (w > 1) weightTokens.push(`${r}:${c}:${w}`);
        });
      });
      if (weightTokens.length > 0) {
        url.searchParams.set('weights', weightTokens.join(','));
      }
    }

    navigator.clipboard.writeText(url.href)
      .then(() => {
        setToastMessage('Link copied to clipboard!');
        setTimeout(() => setToastMessage(null), 3000);
      })
      .catch((err) => console.error('Failed to copy link', err));
  }

  async function startRace() {
    // A queued edit means the grid on screen has not been simulated yet.
    if (debouncedFetch.isPending() || hasUnsimulatedEdits) {
      debouncedFetch.cancel();
      hasStartedPlaybackRef.current = true;
      await fetchSimulation(false, true);
      setHasFreshDataset(false);
      return;
    }

    if (response && response.lanes.length > 0) {
      winnerAnnouncedRef.current = false;
      hasStartedPlaybackRef.current = true;
      play('start');
      if (playback.frameIndex >= playback.maxFrames - 1) {
        playback.seek(0);
      }
      playback.setPlaying(true);
      setHasFreshDataset(false);
    } else {
      hasStartedPlaybackRef.current = true;
      await fetchSimulation(false, true);
      setHasFreshDataset(false);
    }
  }

  async function handleReset() {
    debouncedFetch.cancel();
    await fetchSimulation(true, false);
    setHasFreshDataset(true);
  }

  function handleAlgorithmChange(index: number, nextAlgo: string) {
    const nextAlgos = algorithms.map((item, i) => (i === index ? nextAlgo : item));
    setAlgorithms(nextAlgos);
    // Discrete choice — no reason to make the user wait out a debounce.
    debouncedFetch.cancel();
    fetchSimulation(false, false, { algos: nextAlgos });
  }

  function handleLaneCountChange(nextCount: number) {
    const nextAlgos = resizeAlgorithmLanes(algorithms, nextCount, catalog.pathfindingAlgorithms);
    setAlgorithms(nextAlgos);
    debouncedFetch.cancel();
    fetchSimulation(false, false, { algos: nextAlgos });
  }

  function handleMazeTypeChange(nextMazeType: string) {
    setMazeType(nextMazeType);
    debouncedFetch.cancel();
    fetchSimulation(true, false, { mType: nextMazeType });
  }

  /** Show the edit at once, then queue a single simulation for the whole stroke. */
  function queueGridSimulation(customParams: {
    walls?: boolean[][];
    weights?: number[][];
    start?: [number, number];
    end?: [number, number];
  }) {
    if (!hasUnsimulatedEdits) {
      setHasUnsimulatedEdits(true);
      // The previous exploration no longer describes this grid.
      playback.reset();
    }
    load.markQueued('Grid changed — re-running shortly…');
    debouncedFetch.run(false, false, customParams, { quiet: true });
  }

  function handleGridClick(r: number, c: number) {
    if (playback.playing) return;
    if (drawMode === 'WALL') {
      const currentGrid = walls ?? currentWallsRef.current ?? Array.from({ length: 18 }, () => Array(28).fill(false));
      const nextGrid = currentGrid.map((rowArr, rowIdx) =>
        rowArr.map((cell, colIdx) => (rowIdx === r && colIdx === c ? !cell : cell))
      );
      currentWallsRef.current = nextGrid;
      setWalls(nextGrid);
      queueGridSimulation({ walls: nextGrid });
    } else if (drawMode === 'START') {
      setStartNode([r, c]);
      queueGridSimulation({ start: [r, c] });
    } else if (drawMode === 'TARGET') {
      setEndNode([r, c]);
      queueGridSimulation({ end: [r, c] });
    } else if (drawMode === 'WEIGHT') {
      const currentWeights = weights ?? currentWeightsRef.current ?? Array.from({ length: 18 }, () => Array(28).fill(1));
      const nextWeights = currentWeights.map((rowArr, rowIdx) =>
        rowArr.map((val, colIdx) => {
          if (rowIdx === r && colIdx === c) {
            return val === selectedWeight ? 1 : selectedWeight;
          }
          return val;
        })
      );
      currentWeightsRef.current = nextWeights;
      setWeights(nextWeights);
      queueGridSimulation({ weights: nextWeights });
    }
  }

  const activeFrames = useMemo(
    () =>
      activeResponse.lanes.map((lane) => {
        if (!lane.frames || lane.frames.length === 0) return undefined;
        const safeIdx = Math.max(0, Math.min(playback.frameIndex, lane.frames.length - 1));
        return lane.frames[safeIdx];
      }),
    [activeResponse, playback.frameIndex]
  );

  const activeFramesMap = useMemo(() => {
    if (!activeResponse?.lanes || !activeFrames) return {};
    const map: Record<string, SimulationFrame | null> = {};
    activeResponse.lanes.forEach((lane, i) => {
      map[lane.name] = activeFrames[i] ?? null;
    });
    return map;
  }, [activeResponse, activeFrames]);

  const prevFramesMap = useMemo(() => {
    if (!activeResponse?.lanes || playback.frameIndex <= 0) return {};
    const map: Record<string, SimulationFrame | null> = {};
    activeResponse.lanes.forEach((lane) => {
      map[lane.name] = lane.frames[playback.frameIndex - 1] ?? null;
    });
    return map;
  }, [activeResponse, playback.frameIndex]);

  // A pending grid edit resets playback to a single-frame preview, which would
  // otherwise read as "finished" and resurrect the previous winner banner.
  const isCompleted = !!(
    response &&
    !hasUnsimulatedEdits &&
    playback.frameIndex === playback.maxFrames - 1 &&
    playback.maxFrames > 0
  );
  const winnerLane = response?.lanes.find((l) => l.name === response.winner);

  const winnerPathCost = useMemo(() => {
    if (!winnerLane?.frames) return 0;
    const finalFrame = winnerLane.frames[winnerLane.frames.length - 1];
    if (!finalFrame?.path || finalFrame.path.length === 0) return 0;
    const gridWeights = response?.weights ?? weights ?? currentWeightsRef.current;
    if (!gridWeights) return finalFrame.path.length;
    return finalFrame.path.reduce((sum, pt) => {
      const r = pt.row ?? pt.r ?? 0;
      const c = pt.col ?? pt.c ?? 0;
      return sum + (gridWeights[r]?.[c] ?? 1);
    }, 0);
  }, [winnerLane, response, weights]);

  useEffect(() => {
    if (isCompleted && response && hasStartedPlaybackRef.current && !winnerAnnouncedRef.current) {
      winnerAnnouncedRef.current = true;
      hasStartedPlaybackRef.current = false;

      let wallCoordsStr = '';
      if (response.walls) {
        const wallCoords: string[] = [];
        response.walls.forEach((rowArr, r) => {
          rowArr.forEach((isWall, c) => {
            if (isWall) wallCoords.push(`${r}:${c}`);
          });
        });
        wallCoordsStr = wallCoords.join(',');
      }

      let weightTokensStr = '';
      if (response.weights) {
        const weightTokens: string[] = [];
        response.weights.forEach((rowArr, r) => {
          rowArr.forEach((w, c) => {
            if (w > 1) weightTokens.push(`${r}:${c}:${w}`);
          });
        });
        weightTokensStr = weightTokens.join(',');
      }

      appendHistory({
        id: Date.now().toString(),
        date: new Date().toISOString(),
        arenaType: 'pathfinding',
        winner: response.winner || 'Tie',
        datasetSize: 18 * 28,
        datasetType: mazeType,
        pathCost: winnerPathCost,
        replayParams: {
          page: 'pathfinding',
          algos: algorithms.join(','),
          maze: mazeType,
          start: `${startNode[0]},${startNode[1]}`,
          end: `${endNode[0]},${endNode[1]}`,
          walls: wallCoordsStr,
          weights: weightTokensStr
        },
        lanes: response.lanes.map(l => ({
          name: l.name,
          comparisons: l.stats.comparisons,
          steps: l.stats.steps,
          timeMs: l.stats.timeMs
        }))
      });

      if (response.winner) {
        setTimeout(() => play('winner'), 120);
      } else {
        setTimeout(() => play('raceComplete'), 120);
      }
    }
  }, [isCompleted, response, play, mazeType, winnerPathCost, algorithms, startNode, endNode]);

  return (
    <main className="page">
      <header className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1>Pathfinding Arena</h1>
          <p>Real-time benchmarking of pathfinding algorithms (Click/drag grid to edit walls & terrain weights)</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {load.showPill && (
            <div className="arena-status-pill" role="status" aria-live="polite">
              <span className="worker-pulse-dot" />
              <span>
                {load.state.label}
                {typeof load.state.progress === 'number' ? ` ${Math.round(load.state.progress)}%` : ''}
              </span>
            </div>
          )}
          <button className="btn btn-secondary" onClick={handleShareRun} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Share2 size={16} /> Share Run
          </button>
        </div>
      </header>

      {/* Backend unreachable and no local fallback available */}
      {load.hasError && (
        <div className="validation-alert-banner">
          <span className="alert-icon">⚠️</span>
          <span>
            <strong>{load.state.label}.</strong> {load.state.detail}
          </span>
          <button type="button" className="btn btn-secondary arena-retry-btn" onClick={handleReset}>
            Retry
          </button>
        </div>
      )}

      {/* Result came from browser fallback rather than backend */}
      {fallbackNotice && (
        <div className="arena-notice-banner" role="status">
          <Cpu size={16} className="arena-notice-icon" />
          <span>{fallbackNotice}</span>
          <button
            type="button"
            className="arena-notice-close"
            onClick={() => setFallbackNotice(null)}
            aria-label="Dismiss notice"
          >
            ✕
          </button>
        </div>
      )}

      {toastMessage && (
        <div className="toast-notification">
          {toastMessage}
        </div>
      )}

      {isCompleted && response?.winner && (
        <div className="winner-banner">
          <div className="winner-trophy">🏆</div>
          <div className="winner-details">
            <h3>
              {response.lanes.length === 1
                ? `${response.winner} Completed!`
                : `${response.winner} Wins!`}
            </h3>
            <p>
              Found shortest path in <strong>{formatDurationMs(winnerLane?.stats.timeMs ?? 0)}</strong> taking{' '}
              <strong>{winnerLane?.stats.steps?.toLocaleString() ?? 0}</strong> steps
              {winnerPathCost > 0 ? <> (Total Path Cost: <strong>{winnerPathCost}</strong>)</> : null}.
            </p>
          </div>
        </div>
      )}

      <section className="panel config-panel pathfinding-config">
        {/* 1. Parallel Lanes & Algorithm Selection */}
        <ParallelLanesConfig
          algorithms={algorithms}
          availableAlgorithms={catalog.pathfindingAlgorithms}
          onLaneCountChange={handleLaneCountChange}
          onAlgorithmChange={handleAlgorithmChange}
        />

        <div className="arena-config-divider" />

        {/* 2. Maze Generator & Canvas Tools Grid */}
        <div className="control-suite-grid">
          {/* Maze & Terrain Generator */}
          <div className="suite-section">
            <div className="suite-controls">
              <div className="select-field-container">
                <SelectField
                  label="Maze Layout Pattern"
                  value={mazeType}
                  options={availableMazeTypes}
                  onChange={handleMazeTypeChange}
                />
              </div>
              <button
                type="button"
                className="btn layout-gen-btn"
                onClick={() => {
                  debouncedFetch.cancel();
                  fetchSimulation(true, false);
                }}
                title="Generate new layout from selected algorithm"
              >
                <RefreshCw size={14} />
                <span>Generate</span>
              </button>
            </div>
          </div>

          {/* Interactive Grid Canvas Painting Tools */}
          <div className="suite-section suite-section--paint">
            <div className="field">
              <span>Canvas Paint Tool</span>
              <div className="draw-mode-controls" role="group" aria-label="Canvas Paint Tool">
                <button
                  type="button"
                  className={`draw-mode-btn ${drawMode === 'WALL' ? 'active' : ''}`}
                  onClick={() => setDrawMode('WALL')}
                >
                  <span className="brush-swatch swatch-wall" aria-hidden="true" />
                  <span>Walls</span>
                </button>
                <button
                  type="button"
                  className={`draw-mode-btn ${drawMode === 'START' ? 'active' : ''}`}
                  onClick={() => setDrawMode('START')}
                >
                  <span className="brush-swatch swatch-start" aria-hidden="true" />
                  <span>Start</span>
                </button>
                <button
                  type="button"
                  className={`draw-mode-btn ${drawMode === 'TARGET' ? 'active' : ''}`}
                  onClick={() => setDrawMode('TARGET')}
                >
                  <span className="brush-swatch swatch-target" aria-hidden="true" />
                  <span>Target</span>
                </button>
                <button
                  type="button"
                  className={`draw-mode-btn ${drawMode === 'WEIGHT' ? 'active' : ''}`}
                  onClick={() => setDrawMode('WEIGHT')}
                >
                  <span className="brush-swatch swatch-weight" aria-hidden="true" />
                  <span>Terrain</span>
                </button>
              </div>
            </div>

            {drawMode === 'WEIGHT' && (
              <div className="terrain-brush-container">
                <div className="terrain-brush-title">
                  <span>Terrain Weight Brush</span>
                </div>
                <div className="terrain-brush-grid">
                  {[
                    { label: 'Mud (3x)', weight: 3, color: '#d97706', badgeBg: 'rgba(217, 119, 6, 0.12)' },
                    { label: 'Water (5x)', weight: 5, color: '#0284c7', badgeBg: 'rgba(2, 132, 199, 0.12)' },
                    { label: 'Forest (8x)', weight: 8, color: '#16a34a', badgeBg: 'rgba(22, 163, 74, 0.12)' },
                    { label: 'Mountain (15x)', weight: 15, color: '#64748b', badgeBg: 'rgba(100, 116, 139, 0.12)' },
                    { label: 'Clear (1x)', weight: 1, color: '#e04f16', badgeBg: 'rgba(224, 79, 22, 0.12)' }
                  ].map((t) => (
                    <button
                      key={t.weight}
                      type="button"
                      className={`terrain-brush-btn ${selectedWeight === t.weight ? 'active' : ''}`}
                      style={{
                        '--brush-color': t.color,
                        '--brush-bg': t.badgeBg,
                      } as React.CSSProperties}
                      onClick={() => setSelectedWeight(t.weight)}
                    >
                      <span className="brush-dot" style={{ backgroundColor: t.color }} />
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <Controls
        playing={playback.playing}
        // Only lock the controls while there is genuinely nothing to play.
        disabled={load.showOverlay}
        onStart={startRace}
        onToggle={() => playback.setPlaying(!playback.playing)}
        onReset={handleReset}
        onStepForward={playback.stepForward}
        onStepBackward={playback.stepBackward}
        frameIndex={playback.frameIndex}
        maxFrames={playback.maxFrames}
        onSeek={playback.seek}
        speed={speed}
        onSpeedChange={setSpeed}
      />

      <section className="lane-grid" data-lane-count={activeResponse.lanes.length}>
        <ArenaLoadingOverlay visible={load.showOverlay} state={load.state} />
        {activeResponse.lanes.map((lane, index) => {
          const frame = activeFrames?.[index] ?? lane.frames[0];
          let laneState: LaneState;
          if (!response) laneState = 'ready';
          else if (isCompleted || (frame && frame.done)) laneState = 'finished';
          else if (!playback.playing && playback.frameIndex > 0) laneState = 'paused';
          else if (playback.playing) laneState = 'running';
          else laneState = 'ready';
          return (
            <LaneCard
              key={`${lane.name}-${index}`}
              lane={lane}
              frame={frame}
              laneState={laneState}
              arenaType="pathfinding"
              weights={activeResponse.weights ?? weights}
              skeleton={isPlaceholder}
              onToggleCode={handleToggleCode}
              isCodeOpen={isCodeInspectorOpen && inspectorSelectedAlgo === lane.name}
            >
              <PathCanvas
                frame={frame}
                weights={activeResponse.weights ?? weights}
                editable={!playback.playing}
                onGridClick={handleGridClick}
              />
            </LaneCard>
          );
        })}
      </section>

      {/* Docked DevTools/LeetCode style Arena Code Inspector */}
      <ArenaCodeInspector
        isOpen={isCodeInspectorOpen}
        onClose={() => setIsCodeInspectorOpen(false)}
        lanes={activeResponse.lanes ?? []}
        activeFrames={activeFrames}
        totalFrames={playback.maxFrames}
        initialAlgorithm={inspectorSelectedAlgo}
        onSelectAlgorithm={(name) => setInspectorSelectedAlgo(name)}
        arenaType="pathfinding"
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', marginTop: '24px' }}>
        {/* Suppressed while placeholder data is on screen: these panels would
            otherwise chart an empty grid as if it were a benchmark. */}
        {!isPlaceholder && activeResponse.lanes && activeResponse.lanes.length > 0 && (
          <StepExplanationCard
            lanes={activeResponse.lanes}
            activeFrames={activeFrames}
            frameIndex={playback.frameIndex}
            totalFrames={playback.maxFrames}
            onOpenCodeInspector={(algo) => {
              setIsCodeInspectorOpen(true);
              if (algo) setInspectorSelectedAlgo(algo);
            }}
          />
        )}
        {!isPlaceholder && (
          <PerformanceComparison
            response={activeResponse}
            activeFrames={activeFrames}
            type="pathfinding"
            isCompleted={isCompleted}
            catalog={catalog}
            playing={playback.playing}
            datasetType={mazeType}
            weights={weights}
          />
        )}
        <AlgorithmComparisonCenter
          algorithms={catalog.pathfindingAlgorithms}
          type="pathfinding"
          catalog={catalog}
          activeFrames={activeFramesMap}
          prevFrames={prevFramesMap}
          maxFrames={playback.maxFrames}
        />
        <VisualizationLegend type="pathfinding" />
      </div>
    </main>
  );
}
