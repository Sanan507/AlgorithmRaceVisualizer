import { useMemo, useState } from 'react';
import { Award, Camera, Download } from 'lucide-react';
import type { CatalogResponse, RaceResponse, SimulationFrame } from '../models/types';
import { exportComparisonSnapshot } from '../utils/exportComparisonSnapshot';
import {
  buildComparisonCsv,
  computeComparisonInsights,
  computeLaneMetrics,
  computeTrajectorySeries,
  formatDurationMs,
  getGridDimensions,
  rankLanes,
  type ArenaType,
} from '../utils/performanceComparison';
import { PerformanceCharts } from './PerformanceCharts';

interface PerformanceComparisonProps {
  response: RaceResponse | null;
  activeFrames: (SimulationFrame | undefined)[] | undefined;
  type: ArenaType;
  isCompleted: boolean;
  catalog: CatalogResponse;
  playing?: boolean;
  datasetType?: string;
  weights?: number[][] | null;
}

export function PerformanceComparison({
  response,
  activeFrames,
  type,
  isCompleted,
  catalog,
  playing = false,
  datasetType,
  weights,
}: PerformanceComparisonProps) {
  const [hoveredLane, setHoveredLane] = useState<number | null>(null);

  const gridDims = getGridDimensions(response, activeFrames, weights);
  const datasetSize =
    type === 'pathfinding'
      ? gridDims.totalCells
      : (response?.dataset?.length ?? activeFrames?.[0]?.array?.length ?? 0);

  const laneData = useMemo(() => {
    if (!response) return [];
    return computeLaneMetrics(response, activeFrames, type, catalog, isCompleted, weights);
  }, [response, activeFrames, type, catalog, isCompleted, weights]);

  const rankedLanes = useMemo(
    () => rankLanes(laneData, type, response?.winner, isCompleted, playing),
    [laneData, type, response?.winner, isCompleted, playing]
  );

  const trajectorySeries = useMemo(() => {
    if (!response) return [];
    return computeTrajectorySeries(response, activeFrames, type, rankedLanes, isCompleted);
  }, [response, activeFrames, type, rankedLanes, isCompleted]);

  if (!response) {
    return (
      <section className="panel compact performance-comparison-panel">
        <div className="perf-comparison-header">
          <div className="section-title">Performance Comparison</div>
        </div>
        <p className="no-data-msg">Start a race to compare algorithm performance.</p>
      </section>
    );
  }

  const insights = computeComparisonInsights(
    rankedLanes,
    type,
    response.winner,
    isCompleted,
    playing,
    datasetSize
  );

  const hasActivity =
    isCompleted ||
    playing ||
    laneData.some((l) => l.done || l.comparisons > 0 || l.nodesVisited > 0 || l.timeMs > 0);

  function handleDownloadCsv() {
    if (!isCompleted || !response) return;
    const csvContent = buildComparisonCsv({
      type,
      laneData: rankedLanes,
      datasetType,
      datasetSize,
      gridDims,
      winner: response.winner,
      isCompleted,
    });
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `algorace_benchmark_${type}_${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleExportSnapshot() {
    if (!response) return;
    exportComparisonSnapshot({
      type,
      datasetType,
      datasetSize,
      gridDimensions: gridDims,
      isCompleted,
      winner: isCompleted ? response.winner : null,
      efficiencyText: insights.efficiencySentence,
      winnerExplanation: insights.explanation,
      laneData: laneData.map((lane) => ({
        laneNumber: lane.laneNumber,
        name: lane.name,
        complexity: lane.complexityInfo?.worst,
        timeMs: lane.timeMs,
        opLabel: lane.opLabel,
        opValue: lane.opValue,
        secLabel: lane.secLabel,
        secValue: lane.secValue,
        comparisons: lane.comparisons,
        swaps: lane.swaps,
        progressPct: lane.progressPct,
        scanPct: lane.scanPct,
        found: lane.found,
        foundIndex: lane.foundIndex,
        pathFound: lane.pathFound,
        done: lane.done,
        nodesVisited: lane.nodesVisited,
        frontierSize: lane.frontierSize,
        pathLength: lane.pathLength,
        pathCost: lane.pathCost,
      })),
    });
  }

  return (
    <section className="panel compact performance-comparison-panel">
      {/* Header Row: Title Left, Export Actions Right (Zero Subheading Line) */}
      <div className="perf-comparison-header">
        <div className="section-title">Performance Comparison</div>

        <div className="perf-header-actions">
          <button
            type="button"
            className="btn btn-secondary snapshot-export-btn"
            onClick={handleExportSnapshot}
            title="Export benchmark report as PNG"
          >
            <Camera size={14} strokeWidth={2} />
            <span>Export PNG</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary csv-export-btn"
            onClick={handleDownloadCsv}
            disabled={!isCompleted}
            title={
              isCompleted
                ? 'Export benchmark report as CSV'
                : 'Complete the race to enable CSV export'
            }
          >
            <Download size={14} strokeWidth={2} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Concise 1-Line Outcome Bar (only shown once race begins or finishes) */}
      {hasActivity && (
        <div
          className={`perf-outcome-bar ${
            insights.badge === 'WINNER' || insights.badge === 'SOLO RUN'
              ? 'perf-outcome-bar--winner'
              : ''
          }`}
        >
          <div className="perf-outcome-lead">
            <Award size={14} strokeWidth={2.2} />
            <span className="perf-outcome-badge">{insights.badge}</span>
            <strong className="perf-outcome-name">{insights.leaderName}</strong>
          </div>
          <span className="perf-outcome-sep" aria-hidden="true" />
          <span className="perf-outcome-detail">{insights.efficiencySentence}</span>
        </div>
      )}

      {/* Engineered Scientific SVG Plots (Trajectory Curve + Pareto Scatter) */}
      <PerformanceCharts
        type={type}
        lanes={laneData}
        series={trajectorySeries}
        datasetSize={datasetSize}
        hoveredLane={hoveredLane}
        onHoverLane={setHoveredLane}
      />

      {/* Comprehensive Engineering Leaderboard & Asymptotic Bounds Table */}
      <div className="complexity-comparison-table-section">
        <div className="complexity-table-wrapper">
          <table className="complexity-comparison-table">
            <thead>
              {type === 'pathfinding' ? (
                <tr>
                  <th className="rank-col">Rank</th>
                  <th>Algorithm</th>
                  <th className="num-col">Time</th>
                  <th className="num-col">Visited</th>
                  <th className="num-col">Frontier</th>
                  <th className="num-col">Steps</th>
                  <th className="num-col">Cost</th>
                  <th className="num-col">Optimality</th>
                  <th className="num-col">Selectivity</th>
                  <th>Time Bound</th>
                  <th>Space</th>
                </tr>
              ) : type === 'searching' ? (
                <tr>
                  <th className="rank-col">Rank</th>
                  <th>Algorithm</th>
                  <th className="num-col">Time</th>
                  <th className="num-col">Checks</th>
                  <th className="num-col">Scanned</th>
                  <th className="num-col">vs log2(N)</th>
                  <th>Result</th>
                  <th>Worst</th>
                  <th>Space</th>
                </tr>
              ) : (
                <tr>
                  <th className="rank-col">Rank</th>
                  <th>Algorithm</th>
                  <th className="num-col">Time</th>
                  <th className="num-col">Comparisons</th>
                  <th className="num-col">Swaps</th>
                  <th className="num-col">Total Ops</th>
                  <th className="num-col">Work Delta</th>
                  <th>Average</th>
                  <th>Worst</th>
                  <th>Space</th>
                </tr>
              )}
            </thead>
            <tbody>
              {rankedLanes.map((lane, idx) => (
                <tr
                  key={`row-${lane.laneNumber}-${lane.name}`}
                  className={`${lane.isWinner ? 'matrix-row--winner' : ''} ${
                    hoveredLane === lane.laneNumber ? 'matrix-row--hovered' : ''
                  }`}
                  onMouseEnter={() => setHoveredLane(lane.laneNumber)}
                  onMouseLeave={() => setHoveredLane(null)}
                >
                  <td className="rank-col">
                    <span className={`table-rank-num ${lane.isWinner ? 'is-winner' : ''}`}>
                      {idx + 1}
                    </span>
                  </td>
                  <td>
                    <span className="matrix-algo-cell">
                      <span className="perf-series-dot" style={{ background: lane.color }} />
                      <span className="matrix-algo-name">{lane.name}</span>
                    </span>
                  </td>
                  <td className="num-col">{formatDurationMs(lane.timeMs)}</td>

                  {type === 'pathfinding' && (
                    <>
                      <td className="num-col">{lane.nodesVisited}</td>
                      <td className="num-col">{lane.frontierSize}</td>
                      <td className="num-col">
                        {lane.pathFound ? lane.pathLength : lane.done ? '—' : '0'}
                      </td>
                      <td className="num-col">
                        {lane.pathFound ? lane.pathCost : lane.done ? '—' : '0'}
                      </td>
                      <td className="num-col">
                        {lane.optimalityPct !== null ? (
                          <span
                            className={`table-outcome ${
                              lane.costOverOptimal === 0 ? 'table-outcome--good' : 'table-outcome--warn'
                            }`}
                          >
                            {lane.costOverOptimal === 0
                              ? 'Optimal'
                              : `+${lane.costOverOptimal} (${lane.optimalityPct}%)`}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="num-col">
                        {lane.pathFound && lane.nodesVisited > 0 ? `${lane.selectivityPct}%` : '—'}
                      </td>
                      <td>
                        <code className="complexity-code">
                          {lane.complexityInfo?.average || lane.complexityInfo?.worst || '—'}
                        </code>
                      </td>
                      <td>
                        <code className="complexity-code">{lane.complexityInfo?.space || '—'}</code>
                      </td>
                    </>
                  )}

                  {type === 'searching' && (
                    <>
                      <td className="num-col">{lane.comparisons}</td>
                      <td className="num-col">{lane.scanPct}%</td>
                      <td className="num-col">
                        {lane.complexityRatio !== null ? `${lane.complexityRatio}x` : '—'}
                      </td>
                      <td>
                        {lane.found ? (
                          <span className="table-outcome table-outcome--good">
                            Idx {lane.foundIndex}
                          </span>
                        ) : lane.done || isCompleted ? (
                          <span className="table-outcome table-outcome--bad">Miss</span>
                        ) : (
                          <span className="table-outcome">—</span>
                        )}
                      </td>
                      <td>
                        <code className="complexity-code">
                          {lane.complexityInfo?.worst || '—'}
                        </code>
                      </td>
                      <td>
                        <code className="complexity-code">{lane.complexityInfo?.space || '—'}</code>
                      </td>
                    </>
                  )}

                  {type === 'sorting' && (
                    <>
                      <td className="num-col">{lane.comparisons.toLocaleString()}</td>
                      <td className="num-col">{lane.swaps.toLocaleString()}</td>
                      <td className="num-col">{lane.totalOps.toLocaleString()}</td>
                      <td className="num-col">
                        {lane.opDeltaPct === null ? (
                          '—'
                        ) : lane.opDeltaPct === 0 ? (
                          <span className="table-outcome table-outcome--good">Base</span>
                        ) : (
                          `+${lane.opDeltaPct}%`
                        )}
                      </td>
                      <td>
                        <code className="complexity-code">
                          {lane.complexityInfo?.average || '—'}
                        </code>
                      </td>
                      <td>
                        <code className="complexity-code">
                          {lane.complexityInfo?.worst || '—'}
                        </code>
                      </td>
                      <td>
                        <code className="complexity-code">{lane.complexityInfo?.space || '—'}</code>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
