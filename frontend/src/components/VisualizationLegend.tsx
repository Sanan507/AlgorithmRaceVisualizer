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
        color: '#4f46e5',
        desc: 'Array bars waiting to be partitioned or compared.',
      },
      {
        name: 'Comparing / Active',
        color: '#f59e0b',
        desc: 'Elements currently under comparison or swap.',
      },
      {
        name: 'Sorted',
        color: '#10b981',
        desc: 'Elements locked into their final sorted indices.',
      },
      {
        name: 'Pivot Element',
        color: '#db2777',
        desc: 'Active pivot reference during Quick Sort partitions.',
      },
      {
        name: 'Heap Boundary',
        color: '#f97316',
        desc: 'Divider between binary heap region and sorted suffix.',
      },
      {
        name: 'Merge Range',
        color: '#0284c7',
        desc: 'Subarray slice currently merging in Merge Sort.',
      },
    ],
    searching: [
      {
        name: 'Candidate Range',
        color: '#4f46e5',
        desc: 'Indices within the active search window.',
      },
      {
        name: 'Current Probe',
        color: '#f59e0b',
        desc: 'Element currently tested against the search key.',
      },
      {
        name: 'Target Found',
        color: '#10b981',
        desc: 'Exact array index where the search key matched.',
      },
      {
        name: 'Pruned Range',
        color: '#334155',
        desc: 'Indices discarded outside current low/high bounds.',
      },
    ],
    dp: [
      {
        name: 'Active State',
        color: '#f59e0b',
        desc: 'Current subproblem cell being evaluated in the DP table.',
      },
      {
        name: 'Dependencies',
        color: '#3b82f6',
        desc: 'Prior table states read to compute the current transition.',
      },
      {
        name: 'Optimal Path',
        color: '#10b981',
        desc: 'Backtracked choices reconstructing the optimal solution.',
      },
      {
        name: 'Memoized Cell',
        color: '#6366f1',
        desc: 'Completed DP states cached for constant-time lookup.',
      },
    ],
    trees: [
      {
        name: 'Standard Node',
        color: '#334155',
        desc: 'Unvisited binary search tree vertex.',
      },
      {
        name: 'Active / Visited',
        color: '#f59e0b',
        desc: 'Node currently inspected during traversal or rotation.',
      },
      {
        name: 'Search Path',
        color: '#2563eb',
        desc: 'Ancestor trail traversed toward the queried key.',
      },
      {
        name: 'Red Link / Node',
        color: '#ef4444',
        desc: 'Red-Black tree node carrying a red color invariant.',
      },
      {
        name: 'Black Link / Node',
        color: '#0f172a',
        desc: 'Black-colored node enforcing equal black-height paths.',
      },
      {
        name: 'Balance Factor',
        color: '#10b981',
        desc: 'AVL subtree height delta (left - right) checked per step.',
      },
    ],
  };

  const pathfindingGroups: LegendGroup[] = [
    {
      title: 'Traversal States',
      items: [
        { name: 'Unvisited Cell', color: '#181b22', desc: 'Open traversable grid cell.' },
        { name: 'Visited Node', color: '#312e81', desc: 'Popped and fully expanded coordinate.' },
        { name: 'Frontier Queue', color: '#6d28d9', desc: 'Discovered node queued for expansion.' },
        { name: 'Active Coordinate', color: '#e04f16', desc: 'Current vertex under inspection.' },
      ],
    },
    {
      title: 'Endpoints & Solution',
      items: [
        { name: 'Start Origin', color: '#10b981', desc: 'Initial search origin coordinate.' },
        { name: 'Target Goal', color: '#ef4444', desc: 'Destination coordinate.' },
        { name: 'Wall Obstacle', color: '#334155', desc: 'Blocked cell excluded from traversal.' },
        { name: 'Shortest Path', color: '#f59e0b', desc: 'Reconstructed route from Start to Target.' },
      ],
    },
    {
      title: 'Terrain Weights',
      items: [
        { name: 'Mud (3x Cost)', color: '#92400e', desc: 'Soft terrain imposing 3x movement penalty.' },
        { name: 'Water (5x Cost)', color: '#0284c7', desc: 'Shallow water imposing 5x cost penalty.' },
        { name: 'Forest (8x Cost)', color: '#15803d', desc: 'Dense canopy imposing 8x cost penalty.' },
        { name: 'Mountain (15x Cost)', color: '#64748b', desc: 'Steep elevation imposing 15x cost penalty.' },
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
