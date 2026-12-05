import { useState } from 'react';
import type { CatalogResponse, SimulationFrame } from '../models/types';
import {
  getSortingMeta,
  getSearchingMeta,
  getPathfindingMeta,
} from '../data/algorithmMetadata';
import { PseudocodeViewer } from './PseudocodeViewer';

interface AlgorithmComparisonCenterProps {
  algorithms: string[];
  type: 'sorting' | 'searching' | 'pathfinding';
  catalog: CatalogResponse;
  activeFrames?: Record<string, SimulationFrame | null> | null;
  prevFrames?: Record<string, SimulationFrame | null> | null;
  maxFrames?: number;
}

type CenterViewMode = 'dossier' | 'matrix';

export function AlgorithmComparisonCenter({
  algorithms,
  type,
  catalog,
  activeFrames,
}: AlgorithmComparisonCenterProps) {
  const [active, setActive] = useState(0);
  const [viewMode, setViewMode] = useState<CenterViewMode>('dossier');

  const safeIndex = Math.min(active, Math.max(0, algorithms.length - 1));
  const alg = algorithms[safeIndex] ?? algorithms[0] ?? '';
  const info = catalog?.complexity?.[alg];

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActive((index + 1) % algorithms.length);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActive((index - 1 + algorithms.length) % algorithms.length);
    }
  };

  const renderPropertiesStrip = () => {
    if (type === 'sorting') {
      const m = getSortingMeta(alg);
      return (
        <div className="algo-properties-grid">
          <div className="algo-prop-col">
            <span className="algo-prop-heading">Invariants</span>
            <div className="algo-prop-badges">
              <span className={`algo-prop-tag ${m.stable ? 'is-positive' : ''}`}>
                {m.stable ? 'Stable' : 'Unstable'}
              </span>
              <span className={`algo-prop-tag ${m.inPlace ? 'is-positive' : ''}`}>
                {m.inPlace ? 'In-Place · O(1)' : 'Auxiliary Buffer'}
              </span>
            </div>
          </div>
          <div className="algo-prop-col">
            <span className="algo-prop-heading">Primary Domain</span>
            <p className="algo-prop-text">{m.useCase}</p>
          </div>
          <div className="algo-prop-col">
            <span className="algo-prop-heading">Memory &amp; Order Behavior</span>
            <p className="algo-prop-text">
              {m.stable ? 'Preserves equal-key ordering.' : 'May reorder equal keys.'}{' '}
              {m.inPlace ? 'Mutates array in place.' : 'Requires auxiliary working storage.'}
            </p>
          </div>
        </div>
      );
    }

    if (type === 'searching') {
      const m = getSearchingMeta(alg);
      return (
        <div className="algo-properties-grid">
          <div className="algo-prop-col">
            <span className="algo-prop-heading">Precondition</span>
            <p className="algo-prop-text">{m.requirements}</p>
          </div>
          <div className="algo-prop-col">
            <span className="algo-prop-heading">Advantage</span>
            <p className="algo-prop-text">{m.strengths}</p>
          </div>
          <div className="algo-prop-col">
            <span className="algo-prop-heading">Trade-Off</span>
            <p className="algo-prop-text">{m.weaknesses}</p>
          </div>
        </div>
      );
    }

    const m = getPathfindingMeta(alg);
    return (
      <div className="algo-properties-grid">
        <div className="algo-prop-col">
          <span className="algo-prop-heading">Guarantees</span>
          <div className="algo-prop-badges">
            <span className={`algo-prop-tag ${m.complete ? 'is-positive' : ''}`}>
              {m.complete ? 'Complete' : 'Incomplete'}
            </span>
            <span className={`algo-prop-tag ${m.optimal ? 'is-positive' : ''}`}>
              {m.optimal ? 'Optimal' : 'Suboptimal'}
            </span>
            <span className={`algo-prop-tag ${m.weighted ? 'is-positive' : ''}`}>
              {m.weighted ? 'Weighted' : 'Unweighted'}
            </span>
          </div>
          <p className="algo-prop-sub">{m.bestFor}</p>
        </div>
        <div className="algo-prop-col">
          <span className="algo-prop-heading">Advantage</span>
          <p className="algo-prop-text">{m.advantage}</p>
        </div>
        <div className="algo-prop-col">
          <span className="algo-prop-heading">Trade-Off</span>
          <p className="algo-prop-text">{m.limitation}</p>
        </div>
      </div>
    );
  };

  return (
    <section className="panel compact algo-comparison-center">
      {/* Header Row: Title Left, View Mode Switch Right */}
      <div className="cmp-header">
        <div className="section-title">Algorithm Comparison Center</div>

        <div className="perf-segmented" role="tablist" aria-label="Comparison center view mode">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'dossier'}
            className={`perf-seg-btn ${viewMode === 'dossier' ? 'active' : ''}`}
            onClick={() => setViewMode('dossier')}
          >
            Deep Dive
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'matrix'}
            className={`perf-seg-btn ${viewMode === 'matrix' ? 'active' : ''}`}
            onClick={() => setViewMode('matrix')}
          >
            Catalog Matrix
          </button>
        </div>
      </div>

      {viewMode === 'matrix' ? (
        <div className="complexity-table-wrapper cmp-matrix-wrap">
          <table className="complexity-comparison-table cmp-catalog-table">
            <thead>
              {type === 'sorting' ? (
                <tr>
                  <th>Algorithm</th>
                  <th>Best</th>
                  <th>Average</th>
                  <th>Worst</th>
                  <th>Space</th>
                  <th>Stable</th>
                  <th>In-Place</th>
                  <th>Best Domain</th>
                </tr>
              ) : type === 'searching' ? (
                <tr>
                  <th>Algorithm</th>
                  <th>Best</th>
                  <th>Average</th>
                  <th>Worst</th>
                  <th>Space</th>
                  <th>Precondition</th>
                  <th>Primary Advantage</th>
                </tr>
              ) : (
                <tr>
                  <th>Algorithm</th>
                  <th>Time Bound</th>
                  <th>Space</th>
                  <th>Complete</th>
                  <th>Optimal</th>
                  <th>Weighted</th>
                  <th>Best Domain</th>
                </tr>
              )}
            </thead>
            <tbody>
              {algorithms.map((name, idx) => {
                const c = catalog?.complexity?.[name];
                const isRacing = Boolean(activeFrames?.[name]);
                const isSelected = idx === safeIndex;

                return (
                  <tr
                    key={`cat-${name}`}
                    className={`cmp-catalog-row ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => {
                      setActive(idx);
                      setViewMode('dossier');
                    }}
                    title={`Inspect ${name} specification and code`}
                  >
                    <td>
                      <span className="matrix-algo-cell">
                        {isRacing && (
                          <span
                            className="algo-racing-dot"
                            title="Active in current race lanes"
                          />
                        )}
                        <span className="matrix-algo-name">{name}</span>
                      </span>
                    </td>

                    {type === 'sorting' && (() => {
                      const m = getSortingMeta(name);
                      return (
                        <>
                          <td><code className="complexity-code">{c?.best ?? '—'}</code></td>
                          <td><code className="complexity-code">{c?.average ?? '—'}</code></td>
                          <td><code className="complexity-code">{c?.worst ?? '—'}</code></td>
                          <td><code className="complexity-code">{c?.space ?? '—'}</code></td>
                          <td>
                            <span className={`table-outcome ${m.stable ? 'table-outcome--good' : ''}`}>
                              {m.stable ? 'Yes' : 'No'}
                            </span>
                          </td>
                          <td>
                            <span className={`table-outcome ${m.inPlace ? 'table-outcome--good' : ''}`}>
                              {m.inPlace ? 'Yes' : 'No'}
                            </span>
                          </td>
                          <td className="cmp-domain-cell">{m.useCase}</td>
                        </>
                      );
                    })()}

                    {type === 'searching' && (() => {
                      const m = getSearchingMeta(name);
                      return (
                        <>
                          <td><code className="complexity-code">{c?.best ?? '—'}</code></td>
                          <td><code className="complexity-code">{c?.average ?? '—'}</code></td>
                          <td><code className="complexity-code">{c?.worst ?? '—'}</code></td>
                          <td><code className="complexity-code">{c?.space ?? '—'}</code></td>
                          <td className="cmp-domain-cell">{m.requirements}</td>
                          <td className="cmp-domain-cell">{m.strengths}</td>
                        </>
                      );
                    })()}

                    {type === 'pathfinding' && (() => {
                      const m = getPathfindingMeta(name);
                      return (
                        <>
                          <td>
                            <code className="complexity-code">
                              {c?.average || c?.worst || '—'}
                            </code>
                          </td>
                          <td><code className="complexity-code">{c?.space ?? '—'}</code></td>
                          <td>
                            <span className={`table-outcome ${m.complete ? 'table-outcome--good' : ''}`}>
                              {m.complete ? 'Yes' : 'No'}
                            </span>
                          </td>
                          <td>
                            <span className={`table-outcome ${m.optimal ? 'table-outcome--good' : ''}`}>
                              {m.optimal ? 'Yes' : 'No'}
                            </span>
                          </td>
                          <td>
                            <span className={`table-outcome ${m.weighted ? 'table-outcome--good' : ''}`}>
                              {m.weighted ? 'Yes' : 'No'}
                            </span>
                          </td>
                          <td className="cmp-domain-cell">{m.bestFor}</td>
                        </>
                      );
                    })()}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="algo-tab-section">
          {/* Underline Navigation Tab Bar */}
          <div className="algo-tab-strip" role="tablist" aria-label="Algorithm Deep Dive Tabs">
            {algorithms.map((name, i) => {
              const isRacing = Boolean(activeFrames?.[name]);
              return (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  id={`algo-tab-${i}`}
                  aria-controls={`algo-tabpanel-${i}`}
                  aria-selected={i === safeIndex}
                  tabIndex={i === safeIndex ? 0 : -1}
                  className={`algo-tab-btn ${i === safeIndex ? 'algo-tab-btn--active' : ''}`}
                  onClick={() => setActive(i)}
                  onKeyDown={(e) => handleKeyDown(e, i)}
                >
                  {isRacing && (
                    <span className="algo-racing-dot" title="Active in current race lanes" />
                  )}
                  <span>{name}</span>
                </button>
              );
            })}
          </div>

          {/* Horizontal Specification Sheet + Full-Width Reference Implementation */}
          <div
            id={`algo-tabpanel-${safeIndex}`}
            role="tabpanel"
            aria-labelledby={`algo-tab-${safeIndex}`}
            className="algo-dossier-stack"
          >
            <div className="algo-spec-band">
              <div className="algo-spec-header">
                <div className="algo-spec-intro">
                  <h4 className="algo-spec-name">{alg}</h4>
                  <p className="algo-theory-text">
                    {info?.theory ?? 'Select an algorithm to inspect its mechanism.'}
                  </p>
                </div>

                <div className="algo-bounds-strip">
                  <div className="algo-bound-cell">
                    <span className="algo-bound-label">Best</span>
                    <code className="algo-bound-val">{info?.best ?? '—'}</code>
                  </div>
                  <div className="algo-bound-cell">
                    <span className="algo-bound-label">Average</span>
                    <code className="algo-bound-val">{info?.average ?? '—'}</code>
                  </div>
                  <div className="algo-bound-cell">
                    <span className="algo-bound-label">Worst</span>
                    <code className="algo-bound-val">{info?.worst ?? '—'}</code>
                  </div>
                  <div className="algo-bound-cell">
                    <span className="algo-bound-label">Space</span>
                    <code className="algo-bound-val">{info?.space ?? '—'}</code>
                  </div>
                </div>
              </div>

              {renderPropertiesStrip()}
            </div>

            {info?.pseudocode && (
              <div className="algo-code-full">
                <PseudocodeViewer
                  algorithmName={alg}
                  pseudocode={info.pseudocode}
                  readOnly={true}
                  hideCollapse={true}
                  headerLabel="Reference Implementation"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
