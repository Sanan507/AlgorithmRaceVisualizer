import { Layers } from 'lucide-react';
import { SelectField } from './SelectField';
import { MAX_PARALLEL_LANES, MIN_PARALLEL_LANES } from '../utils/laneHelpers';

export interface ParallelLanesConfigProps {
  algorithms: string[];
  availableAlgorithms: string[];
  onLaneCountChange: (count: number) => void;
  onAlgorithmChange: (index: number, nextAlgo: string) => void;
  disabled?: boolean;
}

/**
 * Shared lane-count selector (1..6 parallel lanes) and per-lane algorithm
 * assignment grid used across Sorting, Searching, and Pathfinding arenas.
 */
export function ParallelLanesConfig({
  algorithms,
  availableAlgorithms,
  onLaneCountChange,
  onAlgorithmChange,
  disabled = false,
}: ParallelLanesConfigProps) {
  const maxLanes = Math.max(
    MIN_PARALLEL_LANES,
    Math.min(MAX_PARALLEL_LANES, availableAlgorithms.length || MAX_PARALLEL_LANES)
  );
  const laneCounts = Array.from(
    { length: maxLanes - MIN_PARALLEL_LANES + 1 },
    (_, i) => MIN_PARALLEL_LANES + i
  );

  return (
    <div className="parallel-lanes-section">
      <div className="parallel-lanes-header">
        <div className="parallel-lanes-title-group">
          <Layers size={14} className="parallel-lanes-icon" aria-hidden="true" />
          <span className="parallel-lanes-title">Parallel Lanes</span>
          <span className="parallel-lanes-badge tabular-nums">
            {algorithms.length} {algorithms.length === 1 ? 'Algorithm' : 'Algorithms'}
          </span>
        </div>

        <div className="lane-count-control" role="group" aria-label="Number of parallel lanes">
          <span className="lane-count-label">Lanes</span>
          <div className="lane-count-pills">
            {laneCounts.map((count) => {
              const isActive = algorithms.length === count;
              return (
                <button
                  key={count}
                  type="button"
                  disabled={disabled}
                  className={`lane-count-pill tabular-nums ${isActive ? 'active' : ''}`}
                  aria-pressed={isActive}
                  aria-label={`Run ${count} ${count === 1 ? 'lane' : 'lanes'} in parallel`}
                  onClick={() => {
                    if (!isActive) onLaneCountChange(count);
                  }}
                >
                  {count}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="lane-select-grid">
        {algorithms.map((value, index) => (
          <SelectField
            key={`lane-select-${index}`}
            label={`Lane ${index + 1}`}
            value={value}
            options={availableAlgorithms}
            disabled={disabled}
            onChange={(next) => onAlgorithmChange(index, next)}
          />
        ))}
      </div>
    </div>
  );
}
