interface LegendItem {
  name: string;
  color: string;
  desc: string;
}

interface LegendGroup {
  title: string;
  items: LegendItem[];
}

interface VisualizationLegendProps {
  type: 'sorting' | 'searching' | 'pathfinding' | 'dp' | 'trees';
}

export function VisualizationLegend({ type }: VisualizationLegendProps) {
  const flatLegends: Record<'sorting' | 'searching' | 'dp' | 'trees', LegendItem[]> = {
    sorting: [
      {
        name: 'Unprocessed',
        color: 'var(--viz-bar, #4f46e5)',
        desc: 'Array bars waiting to be partitioned or compared.',
      },
      {
        name: 'Comparing / Active',
        color: 'var(--viz-compare, #f59e0b)',
        desc: 'Elements currently under comparison or swap.',
      },
      {
        name: 'Sorted',
        color: 'var(--viz-sorted, #10b981)',
        desc: 'Elements locked into their final sorted indices.',
      },
      {
        name: 'Pivot Element',
        color: 'var(--viz-pivot, #db2777)',
        desc: 'Active pivot reference during Quick Sort partitions.',
      },
      {
        name: 'Heap Boundary',
        color: 'var(--viz-heap, #fb923c)',
        desc: 'Divider between binary heap region and sorted suffix.',
      },
      {
        name: 'Merge Range',
        color: 'var(--viz-merge, #0ea5e9)',
        desc: 'Subarray slice currently merging in Merge Sort.',
      },
    ],
    searching: [
      {
        name: 'Candidate Range',
        color: 'var(--viz-bar, #4f46e5)',
        desc: 'Indices within the active search window.',
      },
      {
        name: 'Current Probe',
        color: 'var(--viz-compare, #f59e0b)',
        desc: 'Element currently tested against the search key.',
      },
      {
        name: 'Target Found',
        color: 'var(--viz-sorted, #10b981)',
        desc: 'Exact array index where the search key matched.',
      },
      {
        name: 'Visited / Pruned',
        color: 'var(--viz-search-visit, #7c3aed)',
        desc: 'Indices inspected or eliminated by bounds.',
      },
    ],
    dp: [
      {
        name: 'Active State',
        color: 'var(--viz-dp-active, #e04f16)',
        desc: 'Current subproblem cell being evaluated in the DP table.',
      },
      {
        name: 'Dependencies',
        color: 'var(--viz-dp-dep, #2563eb)',
        desc: 'Prior table states read to compute the current transition.',
      },
      {
        name: 'Optimal Path',
        color: 'var(--viz-dp-backtrack, #10b981)',
        desc: 'Backtracked choices reconstructing the optimal solution.',
      },
      {
        name: 'Memoized Cell',
        color: 'var(--viz-bar, #4f46e5)',
        desc: 'Completed DP states cached for constant-time lookup.',
      },
    ],
    trees: [
      {
        name: 'Standard Node',
        color: 'var(--viz-tree-black, #1e293b)',
        desc: 'Unvisited binary search tree vertex.',
      },
      {
        name: 'Active / Visited',
        color: 'var(--viz-compare, #f59e0b)',
        desc: 'Node currently inspected during traversal or rotation.',
      },
      {
        name: 'Search Path',
        color: 'var(--viz-dp-dep, #2563eb)',
        desc: 'Ancestor trail traversed toward the queried key.',
      },
      {
        name: 'Red Link / Node',
        color: 'var(--viz-tree-red, #ef4444)',
        desc: 'Red-Black tree node carrying a red color invariant.',
      },
      {
        name: 'Black Link / Node',
        color: 'var(--viz-tree-black, #1e293b)',
        desc: 'Black-colored node enforcing equal black-height paths.',
      },
      {
        name: 'Balance Factor',
        color: 'var(--viz-sorted, #10b981)',
        desc: 'AVL subtree height delta (left - right) checked per step.',
      },
    ],
  };

  const pathfindingGroups: LegendGroup[] = [
    {
      title: 'Traversal States',
      items: [
        { name: 'Unvisited Cell', color: 'var(--viz-path-empty, #181b22)', desc: 'Open traversable grid cell.' },
        { name: 'Visited Node', color: 'var(--viz-path-visited, #312e81)', desc: 'Popped and fully expanded coordinate.' },
        { name: 'Frontier Queue', color: 'var(--viz-path-frontier, #0ea5e9)', desc: 'Discovered node queued for expansion.' },
        { name: 'Active Coordinate', color: 'var(--viz-path-active, #e04f16)', desc: 'Current vertex under inspection.' },
      ],
    },
    {
      title: 'Endpoints & Solution',
      items: [
        { name: 'Start Origin', color: 'var(--viz-path-start, #10b981)', desc: 'Initial search origin coordinate.' },
        { name: 'Target Goal', color: 'var(--viz-path-end, #ff0055)', desc: 'Destination coordinate.' },
        { name: 'Wall Obstacle', color: 'var(--viz-path-wall, #334155)', desc: 'Blocked cell excluded from traversal.' },
        { name: 'Shortest Path', color: 'var(--viz-path-route, #ffd166)', desc: 'Reconstructed route from Start to Target.' },
      ],
    },
    {
      title: 'Terrain Weights',
      items: [
        { name: 'Mud (3x Cost)', color: 'var(--viz-terrain-mud, #d97706)', desc: 'Soft terrain imposing 3x movement penalty.' },
        { name: 'Water (5x Cost)', color: 'var(--viz-terrain-water, #0284c7)', desc: 'Shallow water imposing 5x cost penalty.' },
        { name: 'Forest (8x Cost)', color: 'var(--viz-terrain-forest, #16a34a)', desc: 'Dense canopy imposing 8x cost penalty.' },
        { name: 'Mountain (15x Cost)', color: 'var(--viz-terrain-mountain, #64748b)', desc: 'Steep elevation imposing 15x cost penalty.' },
      ],
    },
  ];

  return (
    <section className="panel compact legend-panel">
      <div className="legend-header">
        <div className="section-title">Understanding the Visualization</div>
      </div>

      {type === 'pathfinding' ? (
        <div className="legend-categories-grid">
          {pathfindingGroups.map((group) => (
            <div className="legend-group-col" key={group.title}>
              <div className="legend-group-title">{group.title}</div>
              <div className="legend-group-rows">
                {group.items.map((item) => (
                  <div className="legend-row-item" key={item.name}>
                    <span
                      className="legend-swatch"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <div className="legend-details">
                      <span className="legend-name">{item.name}</span>
                      <span className="legend-desc">{item.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div
          className={`legend-spec-grid ${
            flatLegends[type].length === 4 ? 'legend-spec-grid--two' : ''
          }`}
        >
          {flatLegends[type].map((item) => (
            <div className="legend-row-item legend-row-item--cell" key={item.name}>
              <span
                className="legend-swatch"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              <div className="legend-details">
                <span className="legend-name">{item.name}</span>
                <span className="legend-desc">{item.desc}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
