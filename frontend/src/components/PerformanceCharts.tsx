import { useState } from 'react';
import {
  computeParetoFrontier,
  formatDurationMs,
  type ArenaType,
  type LaneComparisonMetrics,
  type LaneTrajectorySeries,
  type TrajectoryPoint,
} from '../utils/performanceComparison';

interface PerformanceChartsProps {
  type: ArenaType;
  lanes: LaneComparisonMetrics[];
  series: LaneTrajectorySeries[];
  datasetSize: number;
  hoveredLane: number | null;
  onHoverLane: (laneNumber: number | null) => void;
}

type TrajectoryChannel = 'primary' | 'secondary' | 'tertiary';
type RightPlotMode = 'pareto' | 'breakdown';

function niceMax(rawMax: number, floorMin = 4): number {
  if (!Number.isFinite(rawMax) || rawMax <= 0) return floorMin;
  const exp = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const fraction = rawMax / exp;
  const steps = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const niceFrac = steps.find((s) => fraction <= s) ?? 10;
  return Math.max(floorMin, Math.ceil(niceFrac * exp));
}

function niceMin(rawMin: number): number {
  if (!Number.isFinite(rawMin) || rawMin <= 0) return 0;
  const exp = Math.pow(10, Math.floor(Math.log10(rawMin)));
  const fraction = rawMin / exp;
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  let chosen = 0;
  for (const s of steps) {
    if (s <= fraction) chosen = s * exp;
  }
  return Math.max(0, Math.floor(chosen));
}

function computeCalibratedDomain(
  values: number[],
  zoomEnabled: boolean,
  isFloat = false,
  fixedMax?: number
): { min: number; max: number; isZoomed: boolean } {
  if (fixedMax !== undefined) {
    return { min: 0, max: fixedMax, isZoomed: false };
  }
  if (values.length === 0) {
    return { min: 0, max: isFloat ? 1 : 4, isZoomed: false };
  }
  const vMin = Math.min(...values);
  const vMax = Math.max(...values);

  if (vMax <= 0) {
    return { min: 0, max: isFloat ? 1 : 4, isZoomed: false };
  }

  // Only zoom if data range is clustered away from 0
  if (zoomEnabled && vMin > 0 && (vMax - vMin) < vMax * 0.55) {
    const span = Math.max(isFloat ? 0.2 : 2, vMax - vMin);
    const pad = Math.max(isFloat ? 0.1 : Math.ceil(span * 0.35), span * 0.35);
    const domainMin = isFloat
      ? Math.max(0, Number((vMin - pad).toFixed(2)))
      : niceMin(Math.max(0, Math.floor(vMin - pad)));
    const domainMax = isFloat
      ? Number((vMax + pad).toFixed(2))
      : niceMax(Math.ceil(vMax + pad), domainMin + 4);
    if (domainMax > domainMin && domainMin > 0) {
      return { min: domainMin, max: domainMax, isZoomed: true };
    }
  }

  return {
    min: 0,
    max: isFloat ? Math.max(1, Number((vMax * 1.2).toFixed(1))) : niceMax(vMax, 4),
    isZoomed: false,
  };
}

function formatTickValue(val: number): string {
  if (Math.abs(val) >= 1000) {
    const k = val / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  if (!Number.isInteger(val)) return val.toFixed(1);
  return String(val);
}

/**
 * Generates a gentle clamped cubic path that preserves monotonicity
 * (never overshoots peaks or dips below zero).
 */
function buildSmoothPath(coords: Array<{ x: number; y: number }>, linear = false): string {
  if (coords.length === 0) return '';
  if (coords.length === 1 || linear) {
    return coords.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  }

  let d = `M${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const dx = p1.x - p0.x;
    const cx1 = p0.x + dx * 0.42;
    const cy1 = p0.y;
    const cx2 = p1.x - dx * 0.42;
    const cy2 = p1.y;
    d += ` C${cx1.toFixed(1)},${cy1.toFixed(1)} ${cx2.toFixed(1)},${cy2.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
  }
  return d;
}

interface PositionedScatterPoint {
  lane: LaneComparisonMetrics;
  cx: number;
  cy: number;
  labelX: number;
  labelY: number;
  anchor: 'start' | 'end' | 'middle';
  needsLeader: boolean;
  isFailed: boolean;
}

function layoutScatterLabels(
  points: Array<{ lane: LaneComparisonMetrics; sx: number; sy: number; isFailed: boolean }>,
  plotLeft: number,
  plotWidth: number,
  plotTop: number,
  plotHeight: number
): PositionedScatterPoint[] {
  const sorted = points.toSorted((a, b) => a.sx - b.sx || a.sy - b.sy);

  const placed: Array<{ lane: LaneComparisonMetrics; cx: number; cy: number; isFailed: boolean }> = [];
  for (const pt of sorted) {
    let dupCount = 0;
    for (const prev of placed) {
      if (Math.hypot(pt.sx - prev.cx, pt.sy - prev.cy) < 10) {
        dupCount++;
      }
    }
    const angle = dupCount * 2.15;
    const radius = dupCount > 0 ? 6 : 0;
    const cx = Math.min(plotLeft + plotWidth - 5, Math.max(plotLeft + 5, pt.sx + Math.cos(angle) * radius));
    const cy = Math.min(plotTop + plotHeight - 5, Math.max(plotTop + 7, pt.sy + Math.sin(angle) * radius));
    placed.push({ lane: pt.lane, cx, cy, isFailed: pt.isFailed });
  }

  const occupiedBoxes: Array<{ x1: number; x2: number; y1: number; y2: number }> = placed.map(
    (p) => ({ x1: p.cx - 9, x2: p.cx + 9, y1: p.cy - 9, y2: p.cy + 9 })
  );

  const candidateOffsets = [
    { dx: 11, dy: -8 },
    { dx: 11, dy: 15 },
    { dx: -11, dy: -8 },
    { dx: -11, dy: 15 },
    { dx: 10, dy: -22 },
    { dx: 10, dy: 27 },
    { dx: -10, dy: -22 },
    { dx: -10, dy: 27 },
    { dx: 0, dy: -34 },
    { dx: 0, dy: 38 },
  ];

  return placed.map((pt) => {
    const textWidth = Math.max(42, pt.lane.name.length * 6.5 + 8);
    const labelH = 14;
    let chosenX = pt.cx + 11;
    let chosenY = pt.cy - 8;
    let chosenAnchor: 'start' | 'end' | 'middle' = 'start';

    for (const off of candidateOffsets) {
      const preferLeft = pt.cx > plotLeft + plotWidth * 0.65;
      if (off.dx > 0 && preferLeft && pt.cx + off.dx + textWidth > plotLeft + plotWidth + 10) {
        continue;
      }
      const anchor: 'start' | 'end' | 'middle' =
        off.dx > 0 ? 'start' : off.dx < 0 ? 'end' : 'middle';
      const lx = Math.min(plotLeft + plotWidth + 4, Math.max(plotLeft + 2, pt.cx + off.dx));
      const ly = Math.min(plotTop + plotHeight - 6, Math.max(plotTop + 12, pt.cy + off.dy));

      const x1 = anchor === 'start' ? lx : anchor === 'end' ? lx - textWidth : lx - textWidth / 2;
      const x2 = anchor === 'start' ? lx + textWidth : anchor === 'end' ? lx : lx + textWidth / 2;
      const y1 = ly - labelH + 2;
      const y2 = ly + 3;

      const overlaps = occupiedBoxes.some(
        (b) => x1 < b.x2 && x2 > b.x1 && y1 < b.y2 && y2 > b.y1
      );
      if (!overlaps && x1 >= plotLeft - 4 && x2 <= plotLeft + plotWidth + 14) {
        chosenX = lx;
        chosenY = ly;
        chosenAnchor = anchor;
        occupiedBoxes.push({ x1: x1 - 4, x2: x2 + 4, y1: y1 - 2, y2: y2 + 2 });
        break;
      }
    }

    const dist = Math.hypot(chosenX - pt.cx, chosenY - pt.cy);
    return {
      lane: pt.lane,
      cx: pt.cx,
      cy: pt.cy,
      labelX: chosenX,
      labelY: chosenY,
      anchor: chosenAnchor,
      needsLeader: dist > 17,
      isFailed: pt.isFailed,
    };
  });
}

function getChannelMeta(type: ArenaType): Array<{ key: TrajectoryChannel; label: string; axis: string }> {
  if (type === 'pathfinding') {
    return [
      { key: 'primary', label: 'Frontier Wave', axis: 'OPEN-SET NODES' },
      { key: 'secondary', label: 'Target Dist', axis: 'MANHATTAN DIST' },
      { key: 'tertiary', label: 'Explored', axis: 'VISITED CELLS' },
    ];
  }
  if (type === 'searching') {
    return [
      { key: 'primary', label: 'Probe Trace', axis: 'PROBED INDEX' },
      { key: 'secondary', label: 'Checks', axis: 'COMPARISONS' },
      { key: 'tertiary', label: 'Scanned %', axis: 'SPACE SCANNED %' },
    ];
  }
  return [
    { key: 'primary', label: 'Total Work', axis: 'CMP + SWAPS' },
    { key: 'secondary', label: 'Sortedness', axis: 'ORDER INDEX %' },
    { key: 'tertiary', label: 'Swaps', axis: 'ARRAY WRITES' },
  ];
}

function readChannelValue(pt: TrajectoryPoint, ch: TrajectoryChannel): number {
  if (ch === 'primary') return pt.primaryY;
  if (ch === 'secondary') return pt.secondaryY;
  return pt.tertiaryY;
}

export function PerformanceCharts({
  type,
  lanes,
  series,
  datasetSize,
  hoveredLane,
  onHoverLane,
}: PerformanceChartsProps) {
  const [channel, setChannel] = useState<TrajectoryChannel>('primary');
  const [rightMode, setRightMode] = useState<RightPlotMode>('pareto');
  const [zoomDomain, setZoomDomain] = useState(true);
  const [pinnedLane, setPinnedLane] = useState<number | null>(null);
  const [cursorStep, setCursorStep] = useState<number | null>(null);

  const activeFocusLane = pinnedLane ?? hoveredLane;
  const channels = getChannelMeta(type);
  const activeChannelMeta = channels.find((c) => c.key === channel) ?? channels[0];

  const hasTrajectoryData = series.some((s) => s.points.length > 1);
  const hasScatterData = lanes.some(
    (l) => l.done || l.comparisons > 0 || l.nodesVisited > 0 || l.timeMs > 0
  );

  // Plot 1 Geometry (560 x 248) — Shared Real Step Count X-Axis
  const w1 = 560;
  const h1 = 248;
  const pad1 = { top: 20, right: 20, bottom: 38, left: 56 };
  const pw1 = w1 - pad1.left - pad1.right;
  const ph1 = h1 - pad1.top - pad1.bottom;

  const maxStep1 = Math.max(4, ...series.map((s) => s.finishStep));
  const xTicks1 = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxStep1 * t));

  const isPercentChannel =
    (type === 'sorting' && channel === 'secondary') ||
    (type === 'searching' && channel === 'tertiary');

  const rawTrajMax = Math.max(
    1,
    ...series.flatMap((s) => s.points.map((p) => readChannelValue(p, channel)))
  );
  const yMax1 = isPercentChannel ? 100 : niceMax(rawTrajMax, 4);
  const yTicks1 = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(yMax1 * t));

  const toX1 = (step: number) =>
    pad1.left + (Math.min(maxStep1, Math.max(0, step)) / Math.max(1, maxStep1)) * pw1;
  const toY1 = (val: number) =>
    pad1.top + ph1 - (Math.min(yMax1, Math.max(0, val)) / yMax1) * ph1;

  // Interpolated crosshair values at hovered step
  const crosshairValues =
    cursorStep !== null && hasTrajectoryData
      ? series.map((s) => {
          let nearest = s.points[0];
          let minDiff = Infinity;
          for (const pt of s.points) {
            const diff = Math.abs(pt.step - cursorStep);
            if (diff < minDiff) {
              minDiff = diff;
              nearest = pt;
            }
          }
          const finishedEarlier = s.done && cursorStep > s.finishStep;
          const ptToShow = finishedEarlier ? s.points[s.points.length - 1] : nearest;
          const val = ptToShow ? readChannelValue(ptToShow, channel) : 0;
          return {
            laneNumber: s.laneNumber,
            name: s.name,
            color: s.color,
            val,
            step: ptToShow?.step ?? 0,
            finishedEarlier,
            x: toX1(ptToShow?.step ?? 0),
            y: toY1(val),
          };
        })
      : [];

  // Plot 2 Geometry (480 x 248) — Pareto Trade-Off Scatter OR Work Composition Profile
  const w2 = 480;
  const h2 = 248;
  const pad2 = { top: 20, right: 20, bottom: 38, left: 56 };
  const pw2 = w2 - pad2.left - pad2.right;
  const ph2 = h2 - pad2.top - pad2.bottom;

  const xAxisTitle = type === 'pathfinding' ? 'Nodes Visited' : 'Comparisons';
  const yAxisTitle =
    type === 'pathfinding' ? 'Path Cost' : type === 'searching' ? 'Time (ms)' : 'Swaps';

  const getScatterX = (l: LaneComparisonMetrics) =>
    type === 'pathfinding' ? l.nodesVisited : l.comparisons;
  const getScatterY = (l: LaneComparisonMetrics) =>
    type === 'pathfinding'
      ? l.pathFound
        ? l.pathCost
        : 0
      : type === 'searching'
        ? l.timeMs
        : l.swaps;

  const activeLanes = lanes.filter((l) => l.done || l.comparisons > 0 || l.nodesVisited > 0 || l.timeMs > 0);
  const xDomain = computeCalibratedDomain(
    activeLanes.map(getScatterX),
    zoomDomain,
    false
  );
  const yDomain = computeCalibratedDomain(
    activeLanes
      .filter((l) => !(type === 'pathfinding' && !l.pathFound))
      .map(getScatterY),
    zoomDomain,
    type === 'searching'
  );

  const toX2 = (val: number) => {
    const ratio = (val - xDomain.min) / Math.max(0.001, xDomain.max - xDomain.min);
    return pad2.left + Math.min(1, Math.max(0, ratio)) * pw2;
  };
  const toY2 = (val: number) => {
    const ratio = (val - yDomain.min) / Math.max(0.001, yDomain.max - yDomain.min);
    return pad2.top + ph2 - Math.min(1, Math.max(0, ratio)) * ph2;
  };

  const optimalPathCost =
    type === 'pathfinding'
      ? Math.min(...lanes.filter((l) => l.pathFound && l.pathCost > 0).map((l) => l.pathCost), Infinity)
      : Infinity;
  const log2N = datasetSize >= 2 ? Math.max(1, Math.ceil(Math.log2(datasetSize))) : null;
  const nLog2N =
    datasetSize >= 2 ? Math.max(1, Math.round(datasetSize * Math.log2(datasetSize))) : null;

  // Compute Pareto-optimal envelope across valid solved lanes
  const validScatterPoints = activeLanes
    .filter(
      (l) =>
        !(type === 'pathfinding' && l.done && !l.pathFound) &&
        !(type === 'searching' && l.done && !l.found)
    )
    .map((l) => ({ lane: l, x: getScatterX(l), y: getScatterY(l) }));

  const paretoPoints =
    hasScatterData && validScatterPoints.length >= 2
      ? computeParetoFrontier(validScatterPoints)
      : [];

  const positionedPoints = hasScatterData
    ? layoutScatterLabels(
        lanes.map((lane) => ({
          lane,
          sx: toX2(getScatterX(lane)),
          sy: toY2(getScatterY(lane)),
          isFailed:
            (type === 'pathfinding' && lane.done && !lane.pathFound) ||
            (type === 'searching' && lane.done && !lane.found),
        })),
        pad2.left,
        pw2,
        pad2.top,
        ph2
      )
    : [];

  const hoveredScatterLane =
    activeFocusLane !== null ? lanes.find((l) => l.laneNumber === activeFocusLane) ?? null : null;

  // Stacked Composition data for Right Plot 'breakdown' mode
  const breakdownMax = Math.max(
    1,
    ...lanes.map((l) => {
      if (type === 'pathfinding') return l.nodesVisited;
      if (type === 'searching') return Math.max(1, datasetSize);
      return l.totalOps;
    })
  );

  return (
    <div className="perf-charts-grid">
      {/* Plot 1: Multi-Channel Real-Step Execution Telemetry */}
      <div className="perf-chart-card">
        <div className="perf-chart-head">
          <div className="perf-chart-title">
            <span>Execution Telemetry</span>
            <span className="perf-chart-axis-note">Step 0–{maxStep1}</span>
          </div>

          <div className="perf-segmented" role="group" aria-label="Telemetry channel">
            {channels.map((ch) => (
              <button
                key={ch.key}
                type="button"
                className={`perf-seg-btn ${channel === ch.key ? 'active' : ''}`}
                onClick={() => setChannel(ch.key)}
              >
                {ch.label}
              </button>
            ))}
          </div>
        </div>

        <svg
          viewBox={`0 0 ${w1} ${h1}`}
          className="perf-svg"
          role="img"
          aria-label="Execution telemetry curves across simulation steps"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const svgX = ((e.clientX - rect.left) / rect.width) * w1;
            if (svgX < pad1.left || svgX > pad1.left + pw1) {
              setCursorStep(null);
              return;
            }
            const step = Math.round(((svgX - pad1.left) / pw1) * maxStep1);
            setCursorStep(step);
          }}
          onMouseLeave={() => setCursorStep(null)}
        >
          {/* Y-axis rotated label */}
          <text
            x={13}
            y={pad1.top + ph1 / 2}
            textAnchor="middle"
            transform={`rotate(-90 13 ${pad1.top + ph1 / 2})`}
            className="chart-axis-caption"
          >
            {activeChannelMeta.axis}
          </text>

          {/* Horizontal Grid + Y Ticks */}
          {yTicks1.map((tick, idx) => {
            const y = toY1(tick);
            return (
              <g key={`y1-${idx}`}>
                <line
                  x1={pad1.left}
                  y1={y}
                  x2={w1 - pad1.right}
                  y2={y}
                  className={idx === 0 ? 'chart-axis-line' : 'chart-grid-line'}
                />
                <text x={pad1.left - 8} y={y + 3.5} textAnchor="end" className="chart-tick-text">
                  {formatTickValue(tick)}
                  {isPercentChannel ? '%' : ''}
                </text>
              </g>
            );
          })}

          {/* Vertical Grid + Step Ticks */}
          {xTicks1.map((tick, idx) => {
            const x = toX1(tick);
            return (
              <g key={`x1-${idx}`}>
                <line
                  x1={x}
                  y1={pad1.top}
                  x2={x}
                  y2={pad1.top + ph1}
                  className={idx === 0 ? 'chart-axis-line' : 'chart-grid-line'}
                />
                <text x={x} y={h1 - 17} textAnchor="middle" className="chart-tick-text">
                  {tick}
                </text>
              </g>
            );
          })}

          <text
            x={pad1.left + pw1 / 2}
            y={h1 - 3}
            textAnchor="middle"
            className="chart-axis-caption"
          >
            SIMULATION STEP
          </text>

          {/* Series Curves */}
          {hasTrajectoryData ? (
            series.map((s) => {
              const isDimmed = activeFocusLane !== null && activeFocusLane !== s.laneNumber;
              const isEmphasized =
                activeFocusLane === s.laneNumber || (activeFocusLane === null && s.isWinner);
              const coords = s.points.map((p) => ({
                x: toX1(p.step),
                y: toY1(readChannelValue(p, channel)),
              }));
              const useLinear = type === 'searching' && channel === 'primary';
              const d = buildSmoothPath(coords, useLinear);
              const lastCoord = coords[coords.length - 1];
              const firstCoord = coords[0];
              const areaD =
                isEmphasized && lastCoord && firstCoord
                  ? `${d} L${lastCoord.x.toFixed(1)},${toY1(0).toFixed(1)} L${firstCoord.x.toFixed(1)},${toY1(0).toFixed(1)} Z`
                  : null;

              return (
                <g
                  key={`series-${s.laneNumber}-${s.name}`}
                  style={{ opacity: isDimmed ? 0.18 : 1, transition: 'opacity 0.15s ease' }}
                >
                  {areaD && <path d={areaD} fill={s.color} opacity={0.09} />}

                  {/* Early completion vertical marker when finishing noticeably before maxStep */}
                  {s.done && s.finishStep < maxStep1 * 0.96 && lastCoord && (
                    <line
                      x1={lastCoord.x}
                      y1={lastCoord.y}
                      x2={lastCoord.x}
                      y2={pad1.top + ph1}
                      stroke={s.color}
                      strokeWidth={1}
                      strokeDasharray="2 3"
                      opacity={0.55}
                    />
                  )}

                  <path
                    d={d}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={isEmphasized ? 2.5 : 1.8}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />

                  {lastCoord && (
                    <circle
                      cx={lastCoord.x}
                      cy={lastCoord.y}
                      r={isEmphasized ? 4.2 : 3.2}
                      fill={s.color}
                      stroke="var(--color-bg-panel)"
                      strokeWidth={1.2}
                    />
                  )}
                </g>
              );
            })
          ) : (
            <text
              x={pad1.left + pw1 / 2}
              y={pad1.top + ph1 / 2}
              textAnchor="middle"
              className="chart-empty-label"
            >
              Start or step simulation to plot execution telemetry
            </text>
          )}

          {/* Hover crosshair */}
          {cursorStep !== null && hasTrajectoryData && crosshairValues.length > 0 && (
            <g>
              <line
                x1={toX1(cursorStep)}
                y1={pad1.top}
                x2={toX1(cursorStep)}
                y2={pad1.top + ph1}
                className="chart-crosshair-line"
              />
              {crosshairValues.map((cv) => (
                <circle
                  key={`ch-${cv.laneNumber}`}
                  cx={cv.x}
                  cy={cv.y}
                  r={4}
                  fill={cv.color}
                  stroke="var(--color-bg-panel)"
                  strokeWidth={1.5}
                />
              ))}
            </g>
          )}
        </svg>
      </div>

      {/* Plot 2: Dual-Mode Efficiency Analysis (Pareto Trade-Off | Work Breakdown) */}
      <div className="perf-chart-card">
        <div className="perf-chart-head">
          <div className="perf-chart-title">
            <span>{rightMode === 'pareto' ? 'Efficiency Trade-Off' : 'Work Composition'}</span>
            {rightMode === 'pareto' && type === 'pathfinding' && Number.isFinite(optimalPathCost) && optimalPathCost > 0 && (
              <span className="perf-ref-badge">
                <span className="perf-ref-swatch" />
                Opt {optimalPathCost}
              </span>
            )}
            {rightMode === 'pareto' && type === 'searching' && log2N !== null && (
              <span className="perf-ref-badge">
                <span className="perf-ref-swatch" />
                log2(N)={log2N}
              </span>
            )}
            {rightMode === 'pareto' && type === 'sorting' && nLog2N !== null && (
              <span className="perf-ref-badge">
                <span className="perf-ref-swatch" />
                NlogN={formatTickValue(nLog2N)}
              </span>
            )}
          </div>

          <div className="perf-chart-controls">
            {rightMode === 'pareto' && (
              <button
                type="button"
                className={`perf-zoom-btn ${zoomDomain ? 'active' : ''}`}
                onClick={() => setZoomDomain((z) => !z)}
                title="Toggle auto-zoomed axes vs zero-origin axes"
              >
                {zoomDomain ? 'Auto-Scale' : '0-Origin'}
              </button>
            )}
            <div className="perf-segmented" role="group" aria-label="Right chart mode">
              <button
                type="button"
                className={`perf-seg-btn ${rightMode === 'pareto' ? 'active' : ''}`}
                onClick={() => setRightMode('pareto')}
              >
                Pareto
              </button>
              <button
                type="button"
                className={`perf-seg-btn ${rightMode === 'breakdown' ? 'active' : ''}`}
                onClick={() => setRightMode('breakdown')}
              >
                Breakdown
              </button>
            </div>
          </div>
        </div>

        {rightMode === 'pareto' ? (
          <svg
            viewBox={`0 0 ${w2} ${h2}`}
            className="perf-svg"
            role="img"
            aria-label="Pareto efficiency trade-off scatter plot"
          >
            {/* Y-axis label */}
            <text
              x={13}
              y={pad2.top + ph2 / 2}
              textAnchor="middle"
              transform={`rotate(-90 13 ${pad2.top + ph2 / 2})`}
              className="chart-axis-caption"
            >
              {yAxisTitle.toUpperCase()}
            </text>

            {/* Horizontal grid + calibrated Y ticks */}
            {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
              const tickVal =
                type === 'searching'
                  ? Number((yDomain.min + (yDomain.max - yDomain.min) * t).toFixed(1))
                  : Math.round(yDomain.min + (yDomain.max - yDomain.min) * t);
              const y = toY2(tickVal);
              return (
                <g key={`y2-${idx}`}>
                  <line
                    x1={pad2.left}
                    y1={y}
                    x2={w2 - pad2.right}
                    y2={y}
                    className={idx === 0 ? 'chart-axis-line' : 'chart-grid-line'}
                  />
                  <text x={pad2.left - 8} y={y + 3.5} textAnchor="end" className="chart-tick-text">
                    {formatTickValue(tickVal)}
                  </text>
                </g>
              );
            })}

            {/* Vertical grid + calibrated X ticks */}
            {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
              const tickVal = Math.round(xDomain.min + (xDomain.max - xDomain.min) * t);
              const x = toX2(tickVal);
              return (
                <g key={`x2-${idx}`}>
                  <line
                    x1={x}
                    y1={pad2.top}
                    x2={x}
                    y2={pad2.top + ph2}
                    className={idx === 0 ? 'chart-axis-line' : 'chart-grid-line'}
                  />
                  <text x={x} y={h2 - 17} textAnchor="middle" className="chart-tick-text">
                    {formatTickValue(tickVal)}
                  </text>
                </g>
              );
            })}

            <text
              x={pad2.left + pw2 / 2}
              y={h2 - 3}
              textAnchor="middle"
              className="chart-axis-caption"
            >
              {xAxisTitle.toUpperCase()}
              {xDomain.isZoomed || yDomain.isZoomed ? ' (ZOOMED)' : ''}
            </text>

            {/* Optimal reference lines when inside calibrated domain */}
            {type === 'pathfinding' &&
              Number.isFinite(optimalPathCost) &&
              optimalPathCost >= yDomain.min &&
              optimalPathCost <= yDomain.max && (
                <line
                  x1={pad2.left}
                  y1={toY2(optimalPathCost)}
                  x2={w2 - pad2.right}
                  y2={toY2(optimalPathCost)}
                  className="chart-ref-line"
                />
              )}

            {type === 'searching' &&
              log2N !== null &&
              log2N >= xDomain.min &&
              log2N <= xDomain.max && (
                <line
                  x1={toX2(log2N)}
                  y1={pad2.top}
                  x2={toX2(log2N)}
                  y2={pad2.top + ph2}
                  className="chart-ref-line"
                />
              )}

            {type === 'sorting' &&
              nLog2N !== null &&
              nLog2N >= xDomain.min &&
              nLog2N <= xDomain.max && (
                <line
                  x1={toX2(nLog2N)}
                  y1={pad2.top}
                  x2={toX2(nLog2N)}
                  y2={pad2.top + ph2}
                  className="chart-ref-line"
                />
              )}

            {/* Pareto Frontier Envelope connecting non-dominated solutions */}
            {paretoPoints.length >= 2 && (
              <path
                d={paretoPoints
                  .map(
                    (p, i) =>
                      `${i === 0 ? 'M' : 'L'}${toX2(p.x).toFixed(1)},${toY2(p.y).toFixed(1)}`
                  )
                  .join(' ')}
                fill="none"
                stroke="var(--color-accent-primary)"
                strokeWidth={1.3}
                strokeDasharray="4 3"
                opacity={0.75}
              />
            )}

            {/* Scatter Markers */}
            {hasScatterData ? (
              positionedPoints.map((pt) => {
                const { lane, cx, cy, labelX, labelY, anchor, needsLeader, isFailed } = pt;
                const isDimmed = activeFocusLane !== null && activeFocusLane !== lane.laneNumber;
                const isEmphasized =
                  activeFocusLane === lane.laneNumber ||
                  (activeFocusLane === null && lane.isWinner);

                return (
                  <g
                    key={`pt-${lane.laneNumber}-${lane.name}`}
                    style={{
                      opacity: isDimmed ? 0.2 : 1,
                      cursor: 'pointer',
                      transition: 'opacity 0.15s ease',
                    }}
                    onMouseEnter={() => onHoverLane(lane.laneNumber)}
                    onMouseLeave={() => onHoverLane(null)}
                    onClick={() =>
                      setPinnedLane((prev) =>
                        prev === lane.laneNumber ? null : lane.laneNumber
                      )
                    }
                  >
                    {needsLeader && (
                      <line
                        x1={cx}
                        y1={cy}
                        x2={labelX}
                        y2={labelY - 3}
                        stroke={lane.color}
                        strokeWidth={1}
                        opacity={0.6}
                      />
                    )}

                    {isEmphasized && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={10}
                        fill="none"
                        stroke={lane.color}
                        strokeWidth={1.3}
                        opacity={0.5}
                      />
                    )}

                    {isFailed ? (
                      <g stroke={lane.color} strokeWidth={2}>
                        <line x1={cx - 4.5} y1={cy - 4.5} x2={cx + 4.5} y2={cy + 4.5} />
                        <line x1={cx + 4.5} y1={cy - 4.5} x2={cx - 4.5} y2={cy + 4.5} />
                      </g>
                    ) : (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isEmphasized ? 6 : 5}
                        fill={lane.color}
                        stroke="var(--color-bg-panel)"
                        strokeWidth={1.6}
                      />
                    )}

                    <text x={labelX} y={labelY} textAnchor={anchor} className="chart-point-label">
                      {lane.name}
                    </text>
                  </g>
                );
              })
            ) : (
              <text
                x={pad2.left + pw2 / 2}
                y={pad2.top + ph2 / 2}
                textAnchor="middle"
                className="chart-empty-label"
              >
                Awaiting trade-off coordinates
              </text>
            )}
          </svg>
        ) : (
          /* Breakdown Mode: Stacked Proportional Resource Decomposition SVG */
          <svg
            viewBox={`0 0 ${w2} ${h2}`}
            className="perf-svg"
            role="img"
            aria-label="Algorithm work composition breakdown"
          >
            {(() => {
              const bPad = { top: 26, right: 56, bottom: 38, left: 108 };
              const bWidth = w2 - bPad.left - bPad.right;
              const bHeight = h2 - bPad.top - bPad.bottom;
              const rowH = Math.min(30, bHeight / Math.max(1, lanes.length) - 6);
              const slotH = bHeight / Math.max(1, lanes.length);
              const xMaxB = niceMax(breakdownMax, 4);

              const legendA =
                type === 'pathfinding'
                  ? { label: 'Path Steps', color: '#10b981' }
                  : type === 'searching'
                    ? { label: 'Checks', color: '#e04f16' }
                    : { label: 'Comparisons', color: '#0284c7' };
              const legendB =
                type === 'pathfinding'
                  ? { label: 'Overhead Visited', color: '#0284c7' }
                  : type === 'searching'
                    ? { label: 'Pruned Space', color: 'rgba(139,144,156,0.28)' }
                    : { label: 'Swaps', color: '#e04f16' };

              return (
                <>
                  {/* Legend swatches inside top margin */}
                  <g transform={`translate(${bPad.left}, 12)`}>
                    <rect x={0} y={-7} width={8} height={8} rx={1.5} fill={legendA.color} />
                    <text x={12} y={0} className="chart-tick-text">
                      {legendA.label}
                    </text>
                    <rect x={105} y={-7} width={8} height={8} rx={1.5} fill={legendB.color} />
                    <text x={117} y={0} className="chart-tick-text">
                      {legendB.label}
                    </text>
                  </g>

                  {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
                    const val = Math.round(xMaxB * t);
                    const x = bPad.left + t * bWidth;
                    return (
                      <g key={`bx-${idx}`}>
                        <line
                          x1={x}
                          y1={bPad.top}
                          x2={x}
                          y2={bPad.top + bHeight}
                          className={idx === 0 ? 'chart-axis-line' : 'chart-grid-line'}
                        />
                        <text x={x} y={h2 - 17} textAnchor="middle" className="chart-tick-text">
                          {formatTickValue(val)}
                        </text>
                      </g>
                    );
                  })}

                  <text
                    x={bPad.left + bWidth / 2}
                    y={h2 - 3}
                    textAnchor="middle"
                    className="chart-axis-caption"
                  >
                    {type === 'pathfinding'
                      ? 'TOTAL CELLS VISITED (PATH VS OVERHEAD)'
                      : type === 'searching'
                        ? 'ARRAY ELEMENTS (CHECKED VS PRUNED)'
                        : 'OPERATIONS (COMPARISONS + SWAPS)'}
                  </text>

                  {lanes.map((lane, idx) => {
                    const y = bPad.top + idx * slotH + (slotH - rowH) / 2;
                    let segA = 0;
                    let segB = 0;
                    let totalText = '0';

                    if (type === 'pathfinding') {
                      segA = lane.pathFound ? Math.min(lane.pathLength, lane.nodesVisited) : 0;
                      segB = Math.max(0, lane.nodesVisited - segA);
                      totalText = `${lane.nodesVisited}`;
                    } else if (type === 'searching') {
                      segA = lane.comparisons;
                      segB = Math.max(0, datasetSize - lane.comparisons);
                      totalText = `${lane.comparisons}/${datasetSize}`;
                    } else {
                      segA = lane.comparisons;
                      segB = lane.swaps;
                      totalText = `${lane.totalOps.toLocaleString()}`;
                    }

                    const wA = (segA / xMaxB) * bWidth;
                    const wB = (segB / xMaxB) * bWidth;
                    const isDimmed = activeFocusLane !== null && activeFocusLane !== lane.laneNumber;

                    return (
                      <g
                        key={`bd-${lane.laneNumber}-${lane.name}`}
                        style={{ opacity: isDimmed ? 0.25 : 1, cursor: 'pointer' }}
                        onMouseEnter={() => onHoverLane(lane.laneNumber)}
                        onMouseLeave={() => onHoverLane(null)}
                      >
                        <text
                          x={bPad.left - 8}
                          y={y + rowH / 2 + 3.5}
                          textAnchor="end"
                          className="chart-point-label"
                        >
                          {lane.name}
                        </text>
                        {wA > 0 && (
                          <rect x={bPad.left} y={y} width={wA} height={rowH} rx={2} fill={legendA.color} />
                        )}
                        {wB > 0 && (
                          <rect
                            x={bPad.left + wA}
                            y={y}
                            width={wB}
                            height={rowH}
                            rx={2}
                            fill={legendB.color}
                          />
                        )}
                        <text
                          x={bPad.left + wA + wB + 6}
                          y={y + rowH / 2 + 3.5}
                          textAnchor="start"
                          className="chart-tick-text"
                        >
                          {totalText}
                        </text>
                      </g>
                    );
                  })}
                </>
              );
            })()}
          </svg>
        )}
      </div>

      {/* Shared Legend + Live Crosshair Readout Bar */}
      <div className="perf-charts-footer">
        <div className="perf-legend-strip">
          {lanes.map((lane) => {
            const isPinned = pinnedLane === lane.laneNumber;
            const isDimmed = activeFocusLane !== null && activeFocusLane !== lane.laneNumber;
            return (
              <button
                key={`leg-${lane.laneNumber}-${lane.name}`}
                type="button"
                className={`perf-legend-item ${isPinned ? 'active' : ''} ${isDimmed ? 'dimmed' : ''}`}
                onMouseEnter={() => onHoverLane(lane.laneNumber)}
                onMouseLeave={() => onHoverLane(null)}
                onClick={() =>
                  setPinnedLane((prev) => (prev === lane.laneNumber ? null : lane.laneNumber))
                }
                title="Hover to highlight or click to isolate across plots"
              >
                <span className="perf-series-dot" style={{ background: lane.color }} />
                <span className="perf-legend-name">{lane.name}</span>
                <span className="perf-legend-time">{formatDurationMs(lane.timeMs)}</span>
              </button>
            );
          })}
        </div>

        {cursorStep !== null && crosshairValues.length > 0 ? (
          <div className="perf-crosshair-readout">
            <span className="perf-ch-step">Step {cursorStep}</span>
            {crosshairValues.map((cv) => (
              <span key={`cr-${cv.laneNumber}`} className="perf-ch-item">
                <span className="perf-series-dot" style={{ background: cv.color }} />
                <span>{cv.name}:</span>
                <strong>
                  {cv.val.toLocaleString()}
                  {isPercentChannel ? '%' : ''}
                </strong>
              </span>
            ))}
          </div>
        ) : hoveredScatterLane && hasScatterData ? (
          <div className="perf-crosshair-readout">
            <span className="perf-series-dot" style={{ background: hoveredScatterLane.color }} />
            <strong>{hoveredScatterLane.name}</strong>
            <span>
              {xAxisTitle}: <strong>{getScatterX(hoveredScatterLane).toLocaleString()}</strong>
            </span>
            <span>
              {yAxisTitle}:{' '}
              <strong>
                {type === 'searching'
                  ? formatDurationMs(hoveredScatterLane.timeMs)
                  : getScatterY(hoveredScatterLane).toLocaleString()}
              </strong>
            </span>
            <span>
              Runtime: <strong>{formatDurationMs(hoveredScatterLane.timeMs)}</strong>
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
