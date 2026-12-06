import { useEffect, useMemo, useState } from 'react';
import {
  AlgoMeta,
  AlgorithmPerformanceDatum,
  buildAsymptoticScalingSeries,
  buildMultiAlgoComparisonSeries,
  getArenaWorkMeta,
  isCompetitiveArena,
  ModalLaneDatum,
  SessionTrajectoryPoint,
} from '../utils/benchmarkAnalytics';
import type { ArenaType } from '../utils/historyStorage';
import { formatDurationMs } from '../utils/performanceComparison';

function niceMax(value: number, minFloor = 0.01): number {
  if (!Number.isFinite(value) || value <= minFloor) return minFloor;
  const pow = Math.pow(10, Math.floor(Math.log10(value)));
  const norm = value / pow;
  const steps = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const niceFrac = steps.find((s) => norm <= s) ?? 10;
  const res = niceFrac * pow;
  return res >= 10 ? Math.ceil(res) : Number(res.toPrecision(3));
}

function formatMsTick(val: number): string {
  return formatDurationMs(val);
}

function formatCompactCount(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(val >= 10_000 ? 0 : 1)}k`;
  return String(val);
}

type DominanceMetric = 'winRate' | 'work' | 'latency' | 'runs';

export function AlgorithmDominanceSvg({
  arena,
  stats,
  selectedAlgo,
  onSelectAlgo,
}: {
  arena: ArenaType;
  stats: AlgorithmPerformanceDatum[];
  selectedAlgo: string | null;
  onSelectAlgo: (name: string | null) => void;
}) {
  const competitive = isCompetitiveArena(arena);
  const workMeta = getArenaWorkMeta(arena);
  const [metric, setMetric] = useState<DominanceMetric>(competitive ? 'winRate' : 'work');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    setMetric(competitive ? 'winRate' : 'work');
    setHoveredIdx(null);
  }, [arena, competitive]);

  const effectiveMetric: DominanceMetric = competitive
    ? metric === 'runs'
      ? 'winRate'
      : metric
    : metric === 'winRate'
      ? 'work'
      : metric;

  const rows = useMemo(() => {
    const copy = [...stats];
    if (effectiveMetric === 'runs') {
      copy.sort((a, b) => b.appearances - a.appearances || a.avgWorkUnits - b.avgWorkUnits);
    } else if (effectiveMetric === 'work') {
      copy.sort((a, b) => a.avgWorkUnits - b.avgWorkUnits || a.avgTimeMs - b.avgTimeMs);
    } else if (effectiveMetric === 'latency') {
      copy.sort((a, b) => a.avgTimeMs - b.avgTimeMs || b.winRatePct - a.winRatePct);
    } else {
      copy.sort((a, b) => b.winRatePct - a.winRatePct || b.wins - a.wins || a.avgTimeMs - b.avgTimeMs);
    }
    return copy.slice(0, 7);
  }, [stats, effectiveMetric]);

  const width = 560;
  const rowH = 33;
  const pad = { top: 18, right: 118, bottom: 28, left: 134 };
  const rowsHeight = Math.max(4, rows.length) * rowH;
  const height = pad.top + rowsHeight + pad.bottom;
  const innerW = width - pad.left - pad.right;

  const maxVal = useMemo(() => {
    if (effectiveMetric === 'winRate') return 100;
    if (effectiveMetric === 'runs') return Math.max(1, ...rows.map((r) => r.appearances));
    if (effectiveMetric === 'work') return niceMax(Math.max(10, ...rows.map((r) => r.avgWorkUnits)), 10);
    return niceMax(Math.max(0.005, ...rows.map((r) => r.avgTimeMs)), 0.005);
  }, [effectiveMetric, rows]);

  const xTicks = useMemo(() => {
    if (effectiveMetric === 'winRate') return [0, 50, 100];
    if (effectiveMetric === 'latency') {
      const mid = maxVal / 2;
      return [0, mid, maxVal].filter((v, i, arr) => arr.indexOf(v) === i);
    }
    return [0, Math.ceil(maxVal / 2), maxVal].filter((v, i, arr) => arr.indexOf(v) === i);
  }, [effectiveMetric, maxVal]);

  const activeDatum =
    hoveredIdx !== null
      ? rows[hoveredIdx]
      : (selectedAlgo ? rows.find((r) => r.name === selectedAlgo) : undefined) ?? rows[0] ?? null;

  return (
    <div className="benchmark-chart-panel">
      <div className="benchmark-chart-head">
        <div className="benchmark-chart-title-group">
          <h3>{competitive ? 'Win rate and speed' : 'Execution profile'}</h3>
          <div className="benchmark-chart-toggle" role="group" aria-label="Algorithm metric">
            {competitive ? (
              <>
                <button
                  type="button"
                  className={effectiveMetric === 'winRate' ? 'is-active' : ''}
                  onClick={() => setMetric('winRate')}
                >
                  Win rate
                </button>
                <button
                  type="button"
                  className={effectiveMetric === 'work' ? 'is-active' : ''}
                  onClick={() => setMetric('work')}
                >
                  Avg {workMeta.plural}
                </button>
                <button
                  type="button"
                  className={effectiveMetric === 'latency' ? 'is-active' : ''}
                  onClick={() => setMetric('latency')}
                >
                  Avg time
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className={effectiveMetric === 'work' ? 'is-active' : ''}
                  onClick={() => setMetric('work')}
                >
                  Avg {workMeta.plural}
                </button>
                <button
                  type="button"
                  className={effectiveMetric === 'latency' ? 'is-active' : ''}
                  onClick={() => setMetric('latency')}
                >
                  Avg time
                </button>
                <button
                  type="button"
                  className={effectiveMetric === 'runs' ? 'is-active' : ''}
                  onClick={() => setMetric('runs')}
                >
                  Runs
                </button>
              </>
            )}
          </div>
        </div>
        {activeDatum ? (
          <span className="benchmark-chart-readout">
            {competitive
              ? `${activeDatum.name} — won ${activeDatum.wins} of ${activeDatum.appearances} races (avg ${formatDurationMs(activeDatum.avgTimeMs)}, ${activeDatum.avgWorkUnits.toLocaleString()} ${workMeta.plural})`
              : `${activeDatum.name} — ${activeDatum.appearances} ${activeDatum.appearances === 1 ? 'run' : 'runs'}, avg ${activeDatum.avgWorkUnits.toLocaleString()} ${workMeta.plural} (${formatDurationMs(activeDatum.avgTimeMs)})`}
          </span>
        ) : (
          <span className="benchmark-chart-readout">No runs recorded</span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="benchmark-svg"
        role="img"
        aria-label={
          competitive
            ? 'Algorithm win rate and average execution chart'
            : 'Algorithm execution steps and timing chart'
        }
      >
        {xTicks.map((tick) => {
          const x = pad.left + (tick / maxVal) * innerW;
          const label =
            effectiveMetric === 'winRate'
              ? `${tick}%`
              : effectiveMetric === 'latency'
                ? formatMsTick(tick)
                : formatCompactCount(tick);
          return (
            <g key={`dom-tick-${tick}`}>
              <line
                x1={x}
                y1={pad.top - 4}
                x2={x}
                y2={height - pad.bottom}
                className="benchmark-svg-grid"
              />
              <text x={x} y={height - 8} textAnchor="middle" className="benchmark-svg-tick">
                {label}
              </text>
            </g>
          );
        })}

        <line
          x1={pad.left}
          y1={height - pad.bottom}
          x2={width - pad.right}
          y2={height - pad.bottom}
          className="benchmark-svg-axis"
        />

        {rows.length === 0 ? (
          <text
            x={pad.left + innerW / 2}
            y={pad.top + rowsHeight / 2}
            textAnchor="middle"
            className="benchmark-svg-empty-label"
          >
            Run a race or load sample runs to compare algorithms
          </text>
        ) : (
          rows.map((row, idx) => {
            const cy = pad.top + idx * rowH + rowH / 2;
            const rawVal =
              effectiveMetric === 'winRate'
                ? row.winRatePct
                : effectiveMetric === 'runs'
                  ? row.appearances
                  : effectiveMetric === 'work'
                    ? row.avgWorkUnits
                    : row.avgTimeMs;
            const barW = Math.max(4, (rawVal / maxVal) * innerW);
            const isHovered = hoveredIdx === idx;
            const isSelected = selectedAlgo === row.name;
            const isLeader = idx === 0;
            const valueLabel =
              effectiveMetric === 'winRate'
                ? `${row.winRatePct}% (${row.wins}/${row.appearances})`
                : effectiveMetric === 'runs'
                  ? `${row.appearances} ${row.appearances === 1 ? 'run' : 'runs'}`
                  : effectiveMetric === 'work'
                    ? `${formatCompactCount(row.avgWorkUnits)} ${workMeta.plural}`
                    : formatDurationMs(row.avgTimeMs);

            return (
              <g
                key={row.name}
                className="benchmark-svg-row"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => onSelectAlgo(isSelected ? null : row.name)}
              >
                <rect
                  x={4}
                  y={cy - rowH / 2 + 2}
                  width={width - 8}
                  height={rowH - 4}
                  rx={4}
                  className={
                    isHovered || isSelected
                      ? 'benchmark-svg-hover-band is-visible'
                      : 'benchmark-svg-hover-band'
                  }
                />
                <text
                  x={pad.left - 10}
                  y={cy + 4}
                  textAnchor="end"
                  className={isLeader || isSelected ? 'benchmark-svg-label is-leader' : 'benchmark-svg-label'}
                >
                  {row.name.length > 16 ? `${row.name.slice(0, 15)}…` : row.name}
                </text>
                <line
                  x1={pad.left}
                  y1={cy}
                  x2={pad.left + innerW}
                  y2={cy}
                  className="benchmark-svg-track"
                />
                <rect
                  x={pad.left}
                  y={cy - 4.5}
                  width={barW}
                  height={9}
                  rx={2}
                  className={isLeader || isSelected ? 'benchmark-svg-bar is-leader' : 'benchmark-svg-bar'}
                />
                <circle
                  cx={pad.left + barW}
                  cy={cy}
                  r={isHovered || isSelected ? 5.2 : 3.8}
                  className={isLeader || isSelected ? 'benchmark-svg-dot is-leader' : 'benchmark-svg-dot'}
                />
                <text
                  x={width - pad.right + 10}
                  y={cy + 4}
                  textAnchor="start"
                  className="benchmark-svg-value"
                >
                  {valueLabel}
                </text>
              </g>
            );
          })
        )}
      </svg>
    </div>
  );
}

type ScalingChartMode = 'scatter' | 'timeline';

const ARENA_DOT_CLASSES: Record<ArenaType, string> = {
  sorting: 'is-arena-sorting',
  searching: 'is-arena-searching',
  pathfinding: 'is-arena-pathfinding',
  dp: 'is-arena-dp',
  trees: 'is-arena-trees',
};

export function EmpiricalScalingSvg({
  arena,
  trajectory,
  medianWinnerTimeMs,
  medianWorkUnits,
  onSelectSession,
}: {
  arena: ArenaType;
  trajectory: SessionTrajectoryPoint[];
  medianWinnerTimeMs: number;
  medianWorkUnits: number;
  onSelectSession: (entryId: string) => void;
}) {
  const [mode, setMode] = useState<ScalingChartMode>('scatter');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    setHoveredIdx(null);
  }, [arena]);

  const competitive = isCompetitiveArena(arena);
  const isPathfinding = arena === 'pathfinding';
  const isSoloSteps = !competitive;

  const width = 560;
  const height = 228;
  const pad = { top: 24, right: 20, bottom: 30, left: 58 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const maxY = useMemo(() => {
    if (isSoloSteps) {
      return niceMax(Math.max(5, ...trajectory.map((t) => t.winnerWorkUnits)), 5);
    }
    return niceMax(Math.max(0.005, ...trajectory.map((t) => t.winnerTimeMs)), 0.005);
  }, [trajectory, isSoloSteps]);

  const yTicks = useMemo(() => {
    if (isSoloSteps) {
      return [0, Math.round(maxY / 2), maxY];
    }
    const mid = maxY / 2;
    return [0, mid, maxY].filter((v, i, arr) => arr.indexOf(v) === i);
  }, [maxY, isSoloSteps]);

  const { minX, maxX, xTicks } = useMemo(() => {
    if (trajectory.length === 0) {
      return { minX: 0, maxX: 100, xTicks: [0, 50, 100] };
    }
    const xVals = trajectory.map((t) =>
      isPathfinding ? Math.max(1, t.winnerWorkUnits) : Math.max(1, t.datasetSize),
    );
    const rawMin = Math.min(...xVals);
    const rawMax = Math.max(...xVals);
    const span = Math.max(10, rawMax - rawMin);
    const lo =
      rawMin === rawMax
        ? Math.max(0, Math.floor(rawMin * 0.5))
        : Math.max(0, Math.floor(rawMin - span * 0.1));
    const hi =
      rawMin === rawMax
        ? Math.ceil(rawMax * 1.5)
        : niceMax(Math.ceil(rawMax + span * 0.08), lo + 10);
    const mid = Math.round((lo + hi) / 2);
    return {
      minX: lo,
      maxX: hi,
      xTicks: [lo, mid, hi].filter((v, i, arr) => arr.indexOf(v) === i),
    };
  }, [trajectory, isPathfinding]);

  const coords = useMemo(() => {
    return trajectory.map((pt, idx) => {
      const rawX = isPathfinding ? pt.winnerWorkUnits : pt.datasetSize;
      const rawY = isSoloSteps ? pt.winnerWorkUnits : pt.winnerTimeMs;
      const x =
        mode === 'timeline'
          ? trajectory.length === 1
            ? pad.left + innerW / 2
            : pad.left + (idx / (trajectory.length - 1)) * innerW
          : pad.left + ((Math.max(minX, rawX) - minX) / Math.max(1, maxX - minX)) * innerW;
      const y = pad.top + innerH - (rawY / maxY) * innerH;
      return { x, y, pt };
    });
  }, [trajectory, mode, isPathfinding, isSoloSteps, pad.left, pad.top, innerW, innerH, minX, maxX, maxY]);

  const polyPoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const medianTarget = isSoloSteps ? medianWorkUnits : medianWinnerTimeMs;
  const medianY = pad.top + innerH - (Math.min(medianTarget, maxY) / maxY) * innerH;
  const active = hoveredIdx !== null ? coords[hoveredIdx] : coords[coords.length - 1] ?? null;

  const title = isPathfinding
    ? 'Finish time by cells explored'
    : isSoloSteps
      ? 'Steps by input size'
      : 'Finish time by input size';

  const scatterToggleLabel = isPathfinding
    ? 'Time vs cells explored'
    : isSoloSteps
      ? 'Steps vs input size'
      : 'Time vs array size';

  const arenaDotClass = ARENA_DOT_CLASSES[arena] ?? '';

  return (
    <div className="benchmark-chart-panel">
      <div className="benchmark-chart-head">
        <div className="benchmark-chart-title-group">
          <h3>{title}</h3>
          <div className="benchmark-chart-toggle" role="group" aria-label="Scaling plot mode">
            <button
              type="button"
              className={mode === 'scatter' ? 'is-active' : ''}
              onClick={() => setMode('scatter')}
            >
              {scatterToggleLabel}
            </button>
            <button
              type="button"
              className={mode === 'timeline' ? 'is-active' : ''}
              onClick={() => setMode('timeline')}
            >
              Over time
            </button>
          </div>
        </div>
        {active ? (
          <span className="benchmark-chart-readout">
            {isPathfinding
              ? `Run #${active.pt.index}: ${active.pt.winner} finished in ${formatDurationMs(active.pt.winnerTimeMs)} (${active.pt.winnerWorkUnits} cells explored)`
              : isSoloSteps
                ? `Run #${active.pt.index}: ${active.pt.winner} took ${active.pt.winnerWorkUnits} steps (${formatDurationMs(active.pt.winnerTimeMs)}) at n = ${active.pt.datasetSize}`
                : `Run #${active.pt.index}: ${active.pt.winner} finished in ${formatDurationMs(active.pt.winnerTimeMs)} at n = ${active.pt.datasetSize}`}
          </span>
        ) : (
          <span className="benchmark-chart-readout">
            {isSoloSteps ? 'Median 0 steps' : 'Median 0 ms'}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="benchmark-svg"
        role="img"
        aria-label={title}
      >
        {yTicks.map((tick) => {
          const y = pad.top + innerH - (tick / maxY) * innerH;
          return (
            <g key={`lat-y-${tick}`}>
              <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} className="benchmark-svg-grid" />
              <text x={pad.left - 8} y={y + 3.5} textAnchor="end" className="benchmark-svg-tick">
                {isSoloSteps ? `${formatCompactCount(tick)}st` : formatMsTick(tick)}
              </text>
            </g>
          );
        })}

        {mode === 'scatter' &&
          xTicks.map((tick) => {
            const x = pad.left + ((tick - minX) / Math.max(1, maxX - minX)) * innerW;
            return (
              <g key={`lat-x-${tick}`}>
                <line
                  x1={x}
                  y1={pad.top}
                  x2={x}
                  y2={height - pad.bottom}
                  className="benchmark-svg-grid"
                />
                <text x={x} y={height - 8} textAnchor="middle" className="benchmark-svg-tick">
                  {isPathfinding ? `${formatCompactCount(tick)} cells` : `n=${formatCompactCount(tick)}`}
                </text>
              </g>
            );
          })}

        <line
          x1={pad.left}
          y1={height - pad.bottom}
          x2={width - pad.right}
          y2={height - pad.bottom}
          className="benchmark-svg-axis"
        />

        {trajectory.length > 0 && (
          <>
            <line
              x1={pad.left}
              y1={medianY}
              x2={width - pad.right}
              y2={medianY}
              className="benchmark-svg-ref-line"
            />
            <text
              x={width - pad.right}
              y={13}
              textAnchor="end"
              className="benchmark-svg-ref-label"
            >
              {isSoloSteps ? `Median ${medianWorkUnits} steps` : `Median ${formatDurationMs(medianWinnerTimeMs)}`}
            </text>
          </>
        )}

        {mode === 'timeline' && coords.length >= 2 && (
          <polyline fill="none" points={polyPoints} className="benchmark-svg-line" />
        )}

        {active && (
          <>
            <line
              x1={active.x}
              y1={pad.top}
              x2={active.x}
              y2={height - pad.bottom}
              className="benchmark-svg-crosshair"
            />
            {mode === 'scatter' && (
              <line
                x1={pad.left}
                y1={active.y}
                x2={width - pad.right}
                y2={active.y}
                className="benchmark-svg-crosshair"
              />
            )}
          </>
        )}

        {trajectory.length === 0 ? (
          <text
            x={pad.left + innerW / 2}
            y={pad.top + innerH / 2}
            textAnchor="middle"
            className="benchmark-svg-empty-label"
          >
            Runs appear here after your first session
          </text>
        ) : (
          coords.map(({ x, y, pt }, idx) => {
            const isActive = active?.pt.id === pt.id;
            return (
              <g
                key={pt.id}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => onSelectSession(pt.id)}
                className="benchmark-svg-point-hit"
              >
                <circle cx={x} cy={y} r={12} fill="transparent" />
                <circle
                  cx={x}
                  cy={y}
                  r={isActive ? 5.8 : 4.1}
                  className={`benchmark-svg-dot ${arenaDotClass} ${isActive ? 'is-focused-pt' : ''}`}
                />
                {mode === 'timeline' &&
                  (idx === 0 || idx === coords.length - 1 || coords.length <= 6) && (
                    <text x={x} y={height - 8} textAnchor="middle" className="benchmark-svg-tick">
                      #{pt.index}
                    </text>
                  )}
              </g>
            );
          })
        )}
      </svg>
    </div>
  );
}

type ModalMetricMode = 'time' | 'work';

export function ModalSessionSvg({ lanes }: { lanes: ModalLaneDatum[] }) {
  const [metric, setMetric] = useState<ModalMetricMode>('time');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const width = 580;
  const rowH = 34;
  const pad = { top: 18, right: 128, bottom: 26, left: 132 };
  const rowsHeight = Math.max(2, lanes.length) * rowH;
  const height = pad.top + rowsHeight + pad.bottom;
  const innerW = width - pad.left - pad.right;

  const leaderVal = useMemo(() => {
    if (lanes.length === 0) return 1;
    const vals = lanes.map((l) => (metric === 'time' ? l.timeMs : l.workUnits)).filter((v) => v > 0);
    return vals.length > 0 ? Math.min(...vals) : 1;
  }, [lanes, metric]);

  const maxVal = useMemo(() => {
    if (metric === 'time') {
      return niceMax(Math.max(0.005, ...lanes.map((l) => l.timeMs)), 0.005);
    }
    return niceMax(Math.max(10, ...lanes.map((l) => l.workUnits)), 10);
  }, [lanes, metric]);

  const xTicks = useMemo(() => {
    if (metric === 'time') {
      const mid = maxVal / 2;
      return [0, mid, maxVal].filter((v, i, arr) => arr.indexOf(v) === i);
    }
    return [0, Math.round(maxVal / 2), maxVal];
  }, [maxVal, metric]);

  const leaderX = pad.left + (Math.min(leaderVal, maxVal) / maxVal) * innerW;
  const focused = hoveredIdx !== null ? lanes[hoveredIdx] : lanes[0] ?? null;
  const focusedRatio =
    focused && leaderVal > 0 && (metric === 'time' ? focused.timeMs : focused.workUnits) > 0
      ? ((metric === 'time' ? focused.timeMs : focused.workUnits) / leaderVal).toFixed(2)
      : '1.00';

  return (
    <div className="benchmark-modal-chart-wrap">
      <div className="benchmark-chart-head">
        <div className="benchmark-chart-title-group">
          <h3>Lane breakdown</h3>
          <div className="benchmark-chart-toggle" role="group" aria-label="Lane metric toggle">
            <button
              type="button"
              className={metric === 'time' ? 'is-active' : ''}
              onClick={() => setMetric('time')}
            >
              Finish time
            </button>
            <button
              type="button"
              className={metric === 'work' ? 'is-active' : ''}
              onClick={() => setMetric('work')}
            >
              Operations
            </button>
          </div>
        </div>
        {focused && (
          <span className="benchmark-chart-readout">
            {focused.name}: {formatDurationMs(focused.timeMs)} ({focusedRatio}× leader),{' '}
            {focused.workUnits.toLocaleString()} {focused.workLabel}
          </span>
        )}
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="benchmark-svg"
        role="img"
        aria-label="Session lane execution comparison"
      >
        {xTicks.map((tick) => {
          const x = pad.left + (tick / maxVal) * innerW;
          return (
            <g key={`modal-tick-${tick}`}>
              <line
                x1={x}
                y1={pad.top - 4}
                x2={x}
                y2={height - pad.bottom}
                className="benchmark-svg-grid"
              />
              <text x={x} y={height - 7} textAnchor="middle" className="benchmark-svg-tick">
                {metric === 'time' ? formatMsTick(tick) : formatCompactCount(tick)}
              </text>
            </g>
          );
        })}

        {lanes.length > 1 && leaderVal > 0 && (
          <line
            x1={leaderX}
            y1={pad.top - 4}
            x2={leaderX}
            y2={height - pad.bottom}
            className="benchmark-svg-ref-line"
          />
        )}

        <line
          x1={pad.left}
          y1={height - pad.bottom}
          x2={width - pad.right}
          y2={height - pad.bottom}
          className="benchmark-svg-axis"
        />

        {lanes.map((lane, idx) => {
          const cy = pad.top + idx * rowH + rowH / 2;
          const val = metric === 'time' ? lane.timeMs : lane.workUnits;
          const barW = Math.max(4, (val / maxVal) * innerW);
          const ratio = leaderVal > 0 && val > 0 ? (val / leaderVal).toFixed(2) : '1.00';
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={`${lane.name}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="benchmark-svg-row"
            >
              <rect
                x={4}
                y={cy - rowH / 2 + 2}
                width={width - 8}
                height={rowH - 4}
                rx={4}
                className={isHovered ? 'benchmark-svg-hover-band is-visible' : 'benchmark-svg-hover-band'}
              />
              <text
                x={pad.left - 10}
                y={cy + 4}
                textAnchor="end"
                className={lane.isWinner ? 'benchmark-svg-label is-leader' : 'benchmark-svg-label'}
              >
                {lane.name.length > 16 ? `${lane.name.slice(0, 15)}…` : lane.name}
              </text>
              <line
                x1={pad.left}
                y1={cy}
                x2={pad.left + innerW}
                y2={cy}
                className="benchmark-svg-track"
              />
              <rect
                x={pad.left}
                y={cy - 5}
                width={barW}
                height={10}
                rx={2}
                className={lane.isWinner ? 'benchmark-svg-bar is-leader' : 'benchmark-svg-bar'}
              />
              <text
                x={width - pad.right + 10}
                y={cy + 4}
                textAnchor="start"
                className="benchmark-svg-value"
              >
                {metric === 'time'
                  ? `${formatDurationMs(lane.timeMs)} (${ratio}×)`
                  : `${lane.workUnits.toLocaleString()} (${ratio}×)`}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

type AsymptoticMode = 'envelope' | 'compare';

export function AsymptoticComparisonSvg({
  focusedAlgo,
  pinnedAlgos,
}: {
  focusedAlgo: AlgoMeta;
  pinnedAlgos: AlgoMeta[];
}) {
  const [requestedMode, setRequestedMode] = useState<AsymptoticMode>('compare');
  const [hoverIdx, setHoverIdx] = useState<number>(3); // Default highlight at n=1k

  const canCompare = pinnedAlgos.length >= 2;
  const activeMode: AsymptoticMode = canCompare ? requestedMode : 'envelope';

  const envelopeSeries = useMemo(
    () => buildAsymptoticScalingSeries(focusedAlgo.best, focusedAlgo.average, focusedAlgo.worst),
    [focusedAlgo.best, focusedAlgo.average, focusedAlgo.worst],
  );

  const compareData = useMemo(
    () => buildMultiAlgoComparisonSeries(pinnedAlgos),
    [pinnedAlgos],
  );

  const width = 440;
  const height = 196;
  const pad = { top: 18, right: 16, bottom: 26, left: 40 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const yGridTicks = [
    { frac: 0, label: '10⁰' },
    { frac: 0.35, label: '10²' },
    { frac: 0.68, label: '10⁵' },
    { frac: 1, label: '10⁷' },
  ];

  const envelopeCoords = useMemo(
    () =>
      envelopeSeries.map((pt, idx) => {
        const x = pad.left + (idx / (envelopeSeries.length - 1)) * innerW;
        const bestY = pad.top + innerH - pt.bestNorm * innerH;
        const avgY = pad.top + innerH - pt.avgNorm * innerH;
        const worstY = pad.top + innerH - pt.worstNorm * innerH;
        const refY = pad.top + innerH - pt.refNorm * innerH;
        return { x, bestY, avgY, worstY, refY, pt };
      }),
    [envelopeSeries, innerW, innerH, pad.left, pad.top],
  );

  const compareCoords = useMemo(() => {
    const scaleCount = compareData.scales.length;
    const refPoints = compareData.scales
      .map((sc, idx) => {
        const x = pad.left + (idx / Math.max(1, scaleCount - 1)) * innerW;
        const y = pad.top + innerH - sc.refNorm * innerH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    const seriesLines = compareData.series.map((s) => {
      const pts = s.points.map((pt, idx) => {
        const x = pad.left + (idx / Math.max(1, s.points.length - 1)) * innerW;
        const y = pad.top + innerH - pt.norm * innerH;
        return { x, y, pt };
      });
      return {
        algoName: s.algoName,
        avgExpr: s.avgExpr,
        poly: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
        pts,
      };
    });

    return { refPoints, seriesLines };
  }, [compareData, innerW, innerH, pad.left, pad.top]);

  const activeEnv = envelopeCoords[hoverIdx] ?? envelopeCoords[envelopeCoords.length - 1];
  const activeScale = compareData.scales[hoverIdx] ?? compareData.scales[compareData.scales.length - 1];
  const activeX = pad.left + (hoverIdx / 4) * innerW;

  const compareSummary = useMemo(() => {
    if (activeMode !== 'compare' || compareCoords.seriesLines.length < 2) return '';
    const atScale = compareCoords.seriesLines
      .map((s) => ({ name: s.algoName, ops: s.pts[hoverIdx]?.pt.ops ?? 0 }))
      .sort((a, b) => a.ops - b.ops);
    const fastest = atScale[0];
    const slowest = atScale[atScale.length - 1];
    if (!fastest || !slowest || fastest.ops <= 0) return '';
    const ratio = Math.round(slowest.ops / fastest.ops);
    if (ratio <= 1) {
      return `At n = ${activeScale.nLabel}: all pinned algorithms take ~${formatCompactCount(fastest.ops)} ops`;
    }
    return `At n = ${activeScale.nLabel}: ${slowest.name} does ${ratio}× more work than ${fastest.name}`;
  }, [activeMode, compareCoords.seriesLines, hoverIdx, activeScale.nLabel]);

  return (
    <div className="benchmark-scaling-panel">
      <div className="benchmark-chart-head">
        <div className="benchmark-chart-title-group">
          <h4>{activeMode === 'compare' ? 'Growth comparison' : 'Complexity bounds'}</h4>
          {canCompare && (
            <div className="benchmark-chart-toggle" role="group" aria-label="Asymptotic view mode">
              <button
                type="button"
                className={activeMode === 'compare' ? 'is-active' : ''}
                onClick={() => setRequestedMode('compare')}
              >
                Compare ({pinnedAlgos.length})
              </button>
              <button
                type="button"
                className={activeMode === 'envelope' ? 'is-active' : ''}
                onClick={() => setRequestedMode('envelope')}
              >
                Bounds
              </button>
            </div>
          )}
        </div>

        {activeMode === 'envelope' ? (
          <span className="benchmark-chart-readout">
            At n = {activeEnv.pt.nLabel}: best {formatCompactCount(activeEnv.pt.bestOps)}, avg{' '}
            {formatCompactCount(activeEnv.pt.avgOps)}, worst {formatCompactCount(activeEnv.pt.worstOps)} ops
          </span>
        ) : (
          <span className="benchmark-chart-readout">{compareSummary}</span>
        )}
      </div>

      {activeMode === 'envelope' ? (
        <div className="benchmark-scaling-legend">
          <span>
            <i className="legend-swatch is-best" /> Best ({focusedAlgo.best})
          </span>
          <span>
            <i className="legend-swatch is-avg" /> Avg ({focusedAlgo.average})
          </span>
          <span>
            <i className="legend-swatch is-worst" /> Worst ({focusedAlgo.worst})
          </span>
          <span>
            <i className="legend-swatch is-ref" /> O(N log N)
          </span>
        </div>
      ) : (
        <div className="benchmark-scaling-legend">
          {compareCoords.seriesLines.map((s, idx) => (
            <span key={s.algoName}>
              <i className={`legend-swatch is-series-${idx}`} /> {s.algoName} ({s.avgExpr})
            </span>
          ))}
          <span>
            <i className="legend-swatch is-ref" /> O(N log N)
          </span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="benchmark-svg"
        role="img"
        aria-label={
          activeMode === 'compare'
            ? 'Pinned algorithm asymptotic comparison chart'
            : `Log-scale asymptotic curve for ${focusedAlgo.name}`
        }
      >
        {yGridTicks.map((t) => {
          const y = pad.top + innerH - t.frac * innerH;
          return (
            <g key={`scale-y-${t.label}`}>
              <line x1={pad.left} y1={y} x2={width - pad.right} y2={y} className="benchmark-svg-grid" />
              <text x={pad.left - 6} y={y + 3.5} textAnchor="end" className="benchmark-svg-tick">
                {t.label}
              </text>
            </g>
          );
        })}

        <line
          x1={pad.left}
          y1={height - pad.bottom}
          x2={width - pad.right}
          y2={height - pad.bottom}
          className="benchmark-svg-axis"
        />

        {activeMode === 'envelope' ? (
          <>
            <polyline
              fill="none"
              points={envelopeCoords.map((c) => `${c.x.toFixed(1)},${c.refY.toFixed(1)}`).join(' ')}
              className="benchmark-svg-ref-curve"
            />
            <polyline
              fill="none"
              points={envelopeCoords.map((c) => `${c.x.toFixed(1)},${c.worstY.toFixed(1)}`).join(' ')}
              className="benchmark-svg-worst-curve"
            />
            <polyline
              fill="none"
              points={envelopeCoords.map((c) => `${c.x.toFixed(1)},${c.bestY.toFixed(1)}`).join(' ')}
              className="benchmark-svg-best-curve"
            />
            <polyline
              fill="none"
              points={envelopeCoords.map((c) => `${c.x.toFixed(1)},${c.avgY.toFixed(1)}`).join(' ')}
              className="benchmark-svg-avg-curve"
            />
          </>
        ) : (
          <>
            <polyline fill="none" points={compareCoords.refPoints} className="benchmark-svg-ref-curve" />
            {compareCoords.seriesLines.map((s, sIdx) => (
              <polyline
                key={s.algoName}
                fill="none"
                points={s.poly}
                className={`benchmark-svg-series-${sIdx}`}
              />
            ))}
          </>
        )}

        <line
          x1={activeX}
          y1={pad.top}
          x2={activeX}
          y2={height - pad.bottom}
          className="benchmark-svg-crosshair"
        />

        {envelopeCoords.map((c, idx) => {
          const isFocused = idx === hoverIdx;
          return (
            <g
              key={c.pt.n}
              onMouseEnter={() => setHoverIdx(idx)}
              className="benchmark-svg-point-hit"
            >
              <rect
                x={c.x - 24}
                y={pad.top}
                width={48}
                height={innerH + pad.bottom}
                fill="transparent"
              />
              {activeMode === 'envelope' ? (
                <>
                  <circle
                    cx={c.x}
                    cy={c.worstY}
                    r={isFocused ? 4.2 : 2.8}
                    className="benchmark-svg-dot is-leader"
                  />
                  <circle
                    cx={c.x}
                    cy={c.bestY}
                    r={isFocused ? 4 : 2.6}
                    className="benchmark-svg-dot is-best"
                  />
                  <circle
                    cx={c.x}
                    cy={c.avgY}
                    r={isFocused ? 4.5 : 3.2}
                    className="benchmark-svg-dot"
                  />
                </>
              ) : (
                compareCoords.seriesLines.map((s, sIdx) => {
                  const pt = s.pts[idx];
                  if (!pt) return null;
                  return (
                    <circle
                      key={s.algoName}
                      cx={pt.x}
                      cy={pt.y}
                      r={isFocused ? 4.4 : 3}
                      className={`benchmark-svg-series-dot-${sIdx}`}
                    />
                  );
                })
              )}
              <text x={c.x} y={height - 7} textAnchor="middle" className="benchmark-svg-tick">
                {c.pt.nLabel}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
