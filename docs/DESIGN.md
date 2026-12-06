# Visual Design System: AlgoRace

## Theme & Atmosphere
- **Style**: Swiss Precision Workbench — crisp hairline borders (`1px`), warm alabaster paper in Light mode (`#f6f5f1`) and matte charcoal obsidian in Dark mode (`#0c0d10`), zero heavy neon shadows, and calibrated scientific SVG telemetry.
- **Dual Polarity**: First-class Light and Dark themes (`data-theme="light" | "dark"`), persisted via `ThemeContext.tsx`.
- **End-to-End Color Vision Accessibility**: Four synchronized modes (`data-accessibility`) applied uniformly across CSS tokens, `VisualizationLegend`, Settings preview bars, DP matrices, and all HTML5 Canvas renderers (`frontend/src/utils/canvasPalette.ts`):
  - **Standard (`default`)**: Indigo idle, Amber compare, Vermilion swap, Pink pivot, Emerald sorted.
  - **Deuteranopia (`deuteranopia`)**: Okabe-Ito red-green safe palette (Deep Blue `#0072b2`, Orange `#e69f00`, Bluish-Teal `#009e73`, Reddish Purple `#cc79a7`).
  - **Protanopia (`protanopia`)**: Red-blind safe palette (Royal Blue `#2563eb`, Gold Yellow `#eab308`, Cyan-Teal `#06b6d4`, Amber `#f59e0b`).
  - **High contrast (`high-contrast`)**: WCAG AAA dark high-contrast palette (`#000000` surfaces, `#ffffff` borders, Yellow `#ffff00` compare, Magenta `#ff00ff` swap/pivot, Cyan `#00ffff` sorted).

---

## Core CSS Design Tokens

```css
:root {
  --color-bg-primary: #0c0d10;
  --color-bg-panel: #12141a;
  --color-bg-panel-2: #181b22;
  --color-border-line: rgba(255, 255, 255, 0.08);
  --color-border-strong: rgba(255, 255, 255, 0.15);
  --color-text-primary: #f3f2ee;
  --color-text-muted: #8b909c;
  --color-accent-primary: #e04f16;

  /* Semantic Algorithm Visualization Tokens (--viz-*) */
  --viz-bar: #4f46e5;
  --viz-compare: #f59e0b;
  --viz-sorted: #10b981;
  --viz-pivot: #db2777;
  --viz-heap: #fb923c;
  --viz-merge: #0ea5e9;
}

:root[data-theme='light'] {
  --color-bg-primary: #f6f5f1;
  --color-bg-panel: #ffffff;
  --color-bg-panel-2: #efeee9;
  --color-border-line: #e2e0d8;
  --color-text-primary: #141518;
  --color-accent-primary: #d4460f;
}
```

---

## Typography
- **Display & Headings**: `Space Grotesk` (`--font-display`, `--font-heading`)
- **UI Body & Controls**: `IBM Plex Sans` (`--font-body`)
- **Telemetry & Code**: `JetBrains Mono` (`--font-mono`) with `tabular-nums` strictly on numeric cells, microsecond runtimes, step counters, Big-O labels, and coordinates.

---

## Component Standards

### 1. Parallel Race Lanes (`LaneCard.tsx` + Canvas Visualizers)
- Supports `1–6` simultaneous lanes inside responsive multi-column grids.
- Canvas renderers (`SortingCanvas.tsx`, `SearchCanvas.tsx`, `PathCanvas.tsx`, `TreeCanvas.tsx`, `GymShowdownCanvas.tsx`) resolve their color table via `getCanvasPalette()` with an in-memory `theme:accessibility` cache and observe `data-theme` + `data-accessibility` mutations without layout thrashing.

### 2. Step Explanation Workbench (`StepExplanationCard.tsx`)
- Two-region layout matching `Performance Comparison`:
  - **Narrative Surface**: Semantic operation badge, complexity strategy hint, lane step counter (`Step X / N`), concrete state action, and algorithmic invariant reason.
  - **Telemetry Ledger**: Hairline-bordered `2×2` grid of live lane frame metrics (`Comparisons`, `Swaps`/`Writes`, `Explored`, `Frontier`, `Heuristic h`, `Elapsed`).
- Segmented lane selector + **View Code** deep link aligned in the panel header.

### 3. Engineered SVG Plots (`PerformanceCharts.tsx` & `BenchmarkCharts.tsx`)
- Direct SVG data visualizations with calibrated gridlines, hover crosshairs, theoretical reference thresholds (`Opt`, `log2(N)`, `N log N`), and explicit **`Auto` | `0-Origin`** domain scaling.
- `niceChartMax` / `computeCalibratedDomain` handle both large integer operation counts and sub-millisecond (`µs`) runtimes cleanly.

### 4. Dynamic Programming & Tree Visuals
- **DP Matrix (`DPCanvas.tsx`)**: Active state cell (`--viz-dp-active`), source dependency cells (`--viz-dp-dep`), and optimal backtrack path (`--viz-dp-backtrack`) with inline recurrence formula banner.
- **Trees (`TreeCanvas.tsx`)**: BST, AVL balance factor badges (`BF: ±N` warning/ok), rotation event banners (`LL/RR/LR/RL`), and Red-Black invariant coloring (`--viz-tree-red`, `--viz-tree-black`).
