import { useState, useMemo } from 'react';
import type { RaceLaneResponse, SimulationFrame } from '../models/types';
import { Code } from 'lucide-react';
import { getStepDetails } from '../utils/stepExplainer';

export interface StepExplanationCardProps {
  lanes?: RaceLaneResponse[];
  activeFrames?: (Partial<SimulationFrame> | null | undefined)[];
  frameIndex: number;
  totalFrames: number;
  algorithmName?: string;
  frame?: Partial<SimulationFrame> | null;
  target?: number;
  onOpenCodeInspector?: (algoName?: string) => void;
}

export function StepExplanationCard({
  lanes = [],
  activeFrames = [],
  frameIndex,
  totalFrames,
  algorithmName,
  frame,
  target,
  onOpenCodeInspector,
}: StepExplanationCardProps) {
  const [selectedLane, setSelectedLane] = useState(0);
  const safeSelectedLane = lanes.length > 0 ? Math.min(selectedLane, lanes.length - 1) : 0;

  const activeLaneObj = lanes[safeSelectedLane] ?? (algorithmName ? { name: algorithmName } : null);
  const laneFrames = activeLaneObj?.frames;
  const laneTotalFrames =
    laneFrames && laneFrames.length > 0 ? laneFrames.length : Math.max(1, totalFrames);
  const effectiveFrameIdx = Math.max(0, Math.min(frameIndex, laneTotalFrames - 1));
  const fallbackFrame =
    laneFrames && laneFrames.length > 0 ? laneFrames[effectiveFrameIdx] : null;
  const activeFrameObj = activeFrames[safeSelectedLane] ?? fallbackFrame ?? frame ?? null;
  const currentAlgoName = activeLaneObj?.name || algorithmName || 'Algorithm';

  const prevFrameObj = useMemo(() => {
    if (laneFrames && laneFrames.length > 0) {
      const prevIdx = Math.max(0, Math.min(effectiveFrameIdx - 1, laneFrames.length - 1));
      return laneFrames[prevIdx];
    }
    return null;
  }, [laneFrames, effectiveFrameIdx]);

  const details = useMemo(() => {
    return getStepDetails(
      currentAlgoName,
      activeFrameObj,
      prevFrameObj,
      effectiveFrameIdx,
      laneTotalFrames,
      target
    );
  }, [currentAlgoName, activeFrameObj, prevFrameObj, effectiveFrameIdx, laneTotalFrames, target]);

  if (!activeFrameObj && !activeLaneObj) return null;

  const handleOpenCodeInspector = () => {
    if (onOpenCodeInspector) {
      onOpenCodeInspector(currentAlgoName);
    }
    const codeEl = document.querySelector('.arena-code-inspector, .cv-card, .pseudocode-viewer-card');
    if (codeEl) {
      codeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <section className="panel step-inspector-card" aria-label="Step explanation">
      <div className="step-inspector-header">
        <div className="step-inspector-title-group">
          <h2 className="step-inspector-title">Step Explanation</h2>
        </div>

        <div className="step-inspector-controls">
          {lanes.length > 1 && (
            <div className="perf-segmented" role="tablist" aria-label="Inspect algorithm lane">
              {lanes.map((lane, index) => (
                <button
                  key={lane.name + index}
                  type="button"
                  role="tab"
                  aria-selected={safeSelectedLane === index}
                  className={`perf-seg-btn ${safeSelectedLane === index ? 'active' : ''}`}
                  onClick={() => setSelectedLane(index)}
                >
                  {lane.name}
                </button>
              ))}
            </div>
          )}

          {onOpenCodeInspector && (
            <button
              type="button"
              className="btn secondary step-inspector-code-btn"
              onClick={handleOpenCodeInspector}
            >
              <Code size={14} />
              <span>View Code</span>
            </button>
          )}
        </div>
      </div>

      <div className="step-inspector-grid">
        <div className="step-inspector-narrative">
          <div className="step-inspector-meta">
            <span className={`step-inspector-op-pill op-${details.badgeType}`}>
              {details.badge}
            </span>
            <span className="step-inspector-strategy">{details.strategy}</span>
            <span className="step-inspector-counter">
              Step {effectiveFrameIdx + 1} / {laneTotalFrames}
            </span>
          </div>

          <div className="step-inspector-action">{details.action}</div>
          <div className="step-inspector-reason">{details.reason}</div>
        </div>

        {details.metrics.length > 0 && (
          <div
            className={`step-inspector-ledger ${details.metrics.length <= 3 ? 'is-compact' : ''}`}
            aria-label="Step telemetry"
          >
            {details.metrics.map((cell) => (
              <div key={cell.label} className="step-inspector-ledger-cell">
                <span className="step-inspector-ledger-label">{cell.label}</span>
                <strong className="step-inspector-ledger-val">{cell.value}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export const LiveStepInspector = StepExplanationCard;
