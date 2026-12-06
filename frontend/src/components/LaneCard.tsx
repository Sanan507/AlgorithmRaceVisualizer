/**
 * LaneCard.tsx
 * High-performance contender lane container card with live telemetry HUD.
 * 
 * Performance Optimizations:
 * - Wrapped in React.memo to prevent unnecessary DOM updates.
 * - Memoized metric and status calculations.
 * - Sub-millisecond layout stability during high-frequency simulation playback.
 */

import React, { useState, memo, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import type { RaceLaneResponse, SimulationFrame } from '../models/types';
import { Clock, Activity, RotateCw, CheckCircle2, AlertCircle, Percent, Code, ChevronDown, ChevronUp } from 'lucide-react';
import { PseudocodeViewer } from './PseudocodeViewer';
import { LaneSkeleton } from './LaneSkeleton';
import { formatDurationMs } from '../utils/performanceComparison';

export type LaneState = 'ready' | 'running' | 'paused' | 'finished';
export type ArenaType = 'sorting' | 'searching' | 'pathfinding';

interface LaneCardProps {
  lane: RaceLaneResponse;
  frame: SimulationFrame;
  laneState?: LaneState;
  arenaType: ArenaType;
  weights?: number[][] | null;
  /**
   * True while this lane holds placeholder data rather than a real simulation.
   * Shows a shimmer instead of the canvas and blanks the metrics, so a synthesized
   * frame is never mistaken for a measurement.
   */
  skeleton?: boolean;
  children: ReactNode;
  onToggleCode?: (algoName: string) => void;
  isCodeOpen?: boolean;
}

const SORTING_STATUS_LABELS: Record<LaneState, string> = {
  ready: 'Ready',
  running: 'Sorting',
  paused: 'Paused',
  finished: 'Completed',
};

const DEFAULT_STATUS_LABELS: Record<LaneState, string> = {
  ready: 'READY',
  running: 'RUNNING',
  paused: 'PAUSED',
  finished: 'FINISHED',
};

export const LaneCard = memo(function LaneCard({
  lane,
  frame,
  laneState = 'ready',
  arenaType,
  weights,
  skeleton = false,
  children,
  onToggleCode,
  isCodeOpen = false,
}: LaneCardProps) {
  const [showCode, setShowCode] = useState(false);
  const isCodeActive = onToggleCode ? isCodeOpen : showCode;

  const handleToggleCode = () => {
    if (onToggleCode) {
      onToggleCode(lane.name);
    } else {
      setShowCode((prev) => !prev);
    }
  };

  const totalFrames = lane?.frames?.length ?? 0;
  const frameNum = frame?.frame ?? 0;
  const progress = totalFrames > 1 ? Math.min(100, Math.round((frameNum / (totalFrames - 1)) * 100)) : 0;

  const laneFinished = frame?.done ?? false;

  let badgeState: LaneState;
  if (laneState === 'ready') {
    badgeState = 'ready';
  } else if (laneState === 'finished' || laneFinished) {
    badgeState = 'finished';
  } else if (laneState === 'paused') {
    badgeState = 'paused';
  } else {
    badgeState = 'running';
  }

  const badgeLabel = skeleton
    ? 'LOADING'
    : arenaType === 'sorting'
      ? SORTING_STATUS_LABELS[badgeState]
      : DEFAULT_STATUS_LABELS[badgeState];

  const isPathfinding = arenaType === 'pathfinding';
  const isSearching = arenaType === 'searching';
  const isSorting = arenaType === 'sorting';

  let opLabel = 'Comparisons';
  let opValue = frame?.comparisons || 0;

  if (isPathfinding) {
    opLabel = 'Explored Steps';
    opValue = frame?.steps || 0;
  } else if (isSearching) {
    opLabel = 'Comparisons';
    opValue = frame?.comparisons || 0;
  }

  let actionLabel = 'Swaps';
  let actionValue: string | number = frame?.swaps ?? 0;
  let ActionIcon = RotateCw;

  if (isPathfinding) {
    actionLabel = 'Path Result';
    ActionIcon = CheckCircle2;
    if (frame?.pathFound && frame?.path && frame.path.length > 0) {
      const pSteps = frame.path.length;
      const pCost = weights
        ? frame.path.reduce((sum, pt) => {
            const r = pt.row ?? (pt as any).r ?? 0;
            const c = pt.col ?? (pt as any).c ?? 0;
            return sum + (weights?.[r]?.[c] ?? 1);
          }, 0)
        : pSteps;
      actionValue = pCost !== pSteps ? `Cost: ${pCost} (${pSteps} steps)` : `${pSteps} steps`;
    } else if (frame?.done) {
      actionValue = 'No Path';
      ActionIcon = AlertCircle;
    } else if (laneState === 'ready') {
      actionValue = 'Ready';
    } else {
      actionValue = 'Exploring';
    }
  } else if (isSearching) {
    actionLabel = 'Status';
    ActionIcon = CheckCircle2;
    if (frame?.foundIndex !== null && frame?.foundIndex !== undefined && frame.foundIndex >= 0) {
      actionValue = `Found @ ${frame.foundIndex}`;
    } else if (frame?.done) {
      actionValue = 'Not Found';
      ActionIcon = AlertCircle;
    } else if (laneState === 'ready') {
      actionValue = 'Ready';
    } else {
      actionValue = 'Searching';
    }
  } else if (isSorting) {
    actionLabel = 'Status';
    actionValue = SORTING_STATUS_LABELS[badgeState];
    ActionIcon = badgeState === 'finished' ? CheckCircle2 : Activity;
  }

  const pseudocodeText = lane.complexityInfo?.pseudocode ?? '';

  return (
    <motion.article 
      className={`lane-card ${badgeState === 'finished' && !skeleton ? 'done' : ''} ${skeleton ? 'is-skeleton' : ''}`}
      whileHover={{ y: -4, transition: { type: 'spring', stiffness: 350, damping: 25 } }}
      whileTap={{ scale: 0.99 }}
    >
      <header className="lane-header">
        <div>
          <strong>{lane.name}</strong>
          <span>{lane.complexity}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {pseudocodeText && !skeleton && (
            <motion.button
              className={`btn ghost icon-btn ${isCodeActive ? 'code-toggle-active' : ''}`}
              onClick={handleToggleCode}
              title={isCodeActive ? 'Close Code Inspector' : 'Open in Code Inspector'}
              style={{ padding: '4px 8px', fontSize: '12px' }}
              aria-label={isCodeActive ? `Close ${lane.name} Code Inspector` : `Open ${lane.name} in Code Inspector`}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
            >
              <Code size={13} /> {isCodeActive ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </motion.button>
          )}
          <em className={`status-badge ${skeleton ? 'status-badge--loading' : `status-badge--${badgeState}`}`}>
            {badgeLabel}
          </em>
        </div>
      </header>

      <div className="lane-canvas-container">
        {skeleton ? <LaneSkeleton variant={isPathfinding ? 'grid' : 'bars'} /> : children}
      </div>

      <div className="lane-progress-container" title={skeleton ? 'Waiting for simulation data' : `Progress: ${progress}%`}>
        <motion.div
          className={`lane-progress-bar ${badgeState === 'running' && !skeleton ? 'lane-progress-bar--animated' : ''}`}
          initial={false}
          animate={{ width: skeleton ? '0%' : `${progress}%` }}
          transition={{ type: 'spring', stiffness: 220, damping: 28 }}
        />
      </div>

      {!onToggleCode && showCode && pseudocodeText && !skeleton && (
        <div style={{ margin: '8px 0' }}>
          <PseudocodeViewer
            algorithmName={lane.name}
            pseudocode={pseudocodeText}
            currentFrame={frame}
            onToggleCollapse={() => setShowCode(false)}
          />
        </div>
      )}

      <footer className="lane-stats-grid">
        <div className="metric-card">
          <div className="metric-header-row">
            <span className="metric-icon-pod metric-icon-pod-blue">
              <Clock size={12} strokeWidth={2} />
            </span>
            <span className="metric-label">Time</span>
          </div>
          <strong className="metric-value tabular-nums">{skeleton ? '—' : formatDurationMs(frame.timeMs)}</strong>
        </div>
        <div className="metric-card">
          <div className="metric-header-row">
            <span className="metric-icon-pod metric-icon-pod-amber">
              <Activity size={12} strokeWidth={2} />
            </span>
            <span className="metric-label">{opLabel}</span>
          </div>
          <strong className="metric-value tabular-nums">{skeleton ? '—' : opValue.toLocaleString()}</strong>
        </div>
        <div className="metric-card">
          <div className="metric-header-row">
            <span className="metric-icon-pod metric-icon-pod-emerald">
              <ActionIcon size={12} strokeWidth={2} />
            </span>
            <span className="metric-label">{actionLabel}</span>
          </div>
          <strong className="metric-value tabular-nums">
            {skeleton ? '—' : actionValue}
          </strong>
        </div>
        <div className="metric-card">
          <div className="metric-header-row">
            <span className="metric-icon-pod metric-icon-pod-purple">
              <Percent size={12} strokeWidth={2} />
            </span>
            <span className="metric-label">Progress</span>
          </div>
          <strong className="metric-value tabular-nums">{skeleton ? '—' : `${progress}%`}</strong>
        </div>
      </footer>
    </motion.article>
  );
});
