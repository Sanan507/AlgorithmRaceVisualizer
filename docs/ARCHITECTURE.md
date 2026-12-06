# AlgoRace: System Architecture & Engineering Blueprint

This document details the architectural design, execution models, and data flows of **AlgoRace**, a concurrent, head-to-head algorithm benchmarking and visualization engine.

---

## 1. High-Level System Architecture

AlgoRace is engineered as a **hybrid dual-execution platform**:

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                CLIENT RUNTIME (BROWSER)                                │
│                                                                                        │
│  ┌─────────────────────────┐   ┌──────────────────────────┐   ┌─────────────────────┐  │
│  │   React 18 View Layer   │   │  HTML5 Canvas 2D Engine  │   │  SVG Telemetry &    │  │
│  │  (Hooks / Context / UI) │──▶│   (60 FPS • palette CSS) │   │  Step Explainer     │  │
│  └────────────┬────────────┘   └─────────────▲────────────┘   └─────────────────────┘  │
│               │                              │                                         │
│               ▼                              │                                         │
│  ┌─────────────────────────┐                 │                                         │
│  │ Simulation Coordinator  │─────────────────┘                                         │
│  │  (REST / SSE / Worker)  │                                                           │
│  └────────────┬────────────┘                                                           │
│               │                                                                        │
│       ┌───────┴───────────────────────────────┐                                        │
│       │ Online / Connected                    │ Offline / Fallback                     │
│       ▼                                       ▼                                        │
│  ┌─────────────────────────┐         ┌─────────────────────────┐                       │
│  │ REST / SSE HTTP Client  │         │ Browser Simulators &    │                       │
│  │ (services/api.ts,       │         │ Web Workers             │                       │
│  │  services/sseClient.ts) │         │ • simulationWorker.ts   │                       │
│  └────────────┬────────────┘         │ • clientPathfindingSim  │                       │
│               │                      │ • treeSimulator.ts      │                       │
│               │                      │ • dpUtils.ts            │                       │
│               │                      │ • timingPrecision.ts    │                       │
└───────────────┼──────────────────────┴─────────────────────────┴───────────────────────┘
                │ HTTP Requests (JSON / SSE)
                ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                           SERVER ENGINE (SPRING BOOT 3.4)                              │
│                                                                                        │
│  ┌─────────────────────────┐   ┌──────────────────────────┐   ┌─────────────────────┐  │
│  │ RateLimiter & Security  │──▶│  Simulation / Stream     │──▶│  SimulationService  │  │
│  │ (Bucket4j / Headers)    │   │  Controllers             │   │  StreamingService   │  │
│  └─────────────────────────┘   └──────────────────────────┘   └──────────┬──────────┘  │
│                                                                          │             │
│                                ┌─────────────────────────────────────────┴──────────┐  │
│                                │             Algorithm Step Generators              │  │
│                                │  • sorting/     (Quick, Merge, Heap, Tim, Shell…)  │  │
│                                │  • searching/   (Binary, Jump, Ternary, Interp…)   │  │
│                                │  • pathfinding/ (A*, Dijkstra, BFS, Bidir, JPS…)   │  │
│                                │  • trees/       (BST, AVL, Red-Black)              │  │
│                                └────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Core Frontend Modules

### 2.1 Multi-Lane Canvas Visualizers & Accessible Palette (`canvasPalette.ts`)
- **Canvas Components**:
  - `SortingCanvas.tsx`: Multi-lane array bars with comparison, swap, pivot, merge subarray, heap boundary, and sorted states.
  - `SearchCanvas.tsx`: Search window bars highlighting active probe, visited search trail, and matched target index.
  - `PathCanvas.tsx`: Interactive 2D maze grid supporting wall/start/target/terrain weight painting (`Mud 3×`, `Water 5×`, `Forest 8×`, `Mountain 15×`) and bidirectional frontiers.
  - `TreeCanvas.tsx`: Recursive BST, AVL (with balance factor `BF` annotations and rotation banners), and Red-Black tree renderer.
  - `GymShowdownCanvas.tsx`: Embedded multi-lane race canvas for AlgoGym challenges.
- **Color Vision Resolution**:
  - `canvasPalette.ts` caches resolved palettes by `${theme}:${accessibility}` key and pairs with `MutationObserver` subscriptions on `data-theme` and `data-accessibility` so switching **Standard**, **Deuteranopia**, **Protanopia**, or **High contrast** repaints all canvases immediately.

### 2.2 Sub-Millisecond Timing & Benchmark Engine (`timingPrecision.ts`)
- Browsers quantize `performance.now()` (often to `0.1 ms`), which previously collapsed fast sorting/searching runs to `0 ms` or `0.1 ms`.
- `measureMicrobenchmarkMs()` executes an uninstrumented benchmark loop inside an adaptive time budget (e.g. `6 ms`) after warmup, averages exact wall-clock cost (`0.1 µs` resolution via `roundPreciseMs`), and interpolates frame timestamps smoothly with `interpolateFrameTimeMs()`.
- `formatDurationMs()` scales readouts cleanly across `< 0.01 ms` (`4.25 µs`), `< 1 ms` (`108.7 µs`), `ms`, and `s`.

### 2.3 Per-Algorithm Step Explanation Workbench (`stepExplainer.ts`)
- `StepExplanationCard.tsx` delegates to pure analysis logic in `stepExplainer.ts`, inspecting algorithm-specific frame signals across Sorting, Searching, Pathfinding, DP, and Trees (pivot partitions, subarray merges, Shell/Comb gaps, Counting/Radix bucket writes, Ternary midpoints, and live A\* Manhattan distance $h$ computed from the target cell).

### 2.4 Calibrated Telemetry Plots & Benchmarks (`PerformanceCharts.tsx`, `BenchmarksDashboard.tsx`)
- `PerformanceCharts.tsx`: Renders **Execution Telemetry** (multi-channel real-step trajectories) and **Efficiency Trade-Off / Work Composition** (`Pareto` scatter with `computeCalibratedDomain` supporting **`Auto`** fit vs **`0-Origin`** anchoring, and stacked breakdown bars).
- `BenchmarksDashboard.tsx` & `BenchmarkCharts.tsx`: Arena-scoped (`sorting`, `searching`, `pathfinding`, `dp`, `trees`) history analytics, **Scaling Lab** asymptotic comparison plots, side-by-side **Run Comparison Diff**, sample benchmark sets, Replay URLs, and CSV/JSON import/export.

### 2.5 Acoustic Synthesis Engine
- Powered by the browser Web Audio API (`useSound.ts` + `useAudioSettings.ts`), mapping active data values logarithmically across `120 Hz – 1200 Hz` with master/effects volume controls configurable in `SettingsPage.tsx`.

---

## 3. Threading & Dual-Execution Model

1. **Networked Mode**:
   - Requests route to `/api/simulations/*` or `/api/stream/*` on the Spring Boot backend (`SimulationController.java`, `StreamController.java`).
2. **Offline / Worker Fallback Mode**:
   - If the backend is unreachable or times out, `workerSimulationService.ts` runs Sorting and Searching off the main UI thread inside `simulationWorker.ts`, while `clientPathfindingSimulator.ts`, `treeSimulator.ts`, and `dpUtils.ts` handle Pathfinding, Trees, and DP locally in-browser.

---

## 4. Security & Reliability Architecture
- **Rate Limiting**: Token-bucket rate limiting (`RateLimitFilter.java`) on backend endpoints.
- **CSV Formula-Injection Protection**: `sanitizeCsvField()` escapes leading `=`, `+`, `-`, `@`, tab, and carriage return characters on exported benchmark CSVs.
- **Security Headers**: Enforce `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and strict CSP policies.
