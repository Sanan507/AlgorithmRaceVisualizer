# AlgoRace: Algorithm Benchmark & Visualization Engine

<div align="center">

![Build Status](https://img.shields.io/badge/Build-Passing-emerald?style=for-the-badge&logo=githubactions)
![Performance](https://img.shields.io/badge/Performance-60FPS_Canvas-6366f1?style=for-the-badge&logo=speedtest)
![Frontend](https://img.shields.io/badge/Frontend-React_18_|_TypeScript_|_Vite-61dafb?style=for-the-badge&logo=react)
![Backend](https://img.shields.io/badge/Backend-Spring_Boot_3.4_|_Java_21-6db33f?style=for-the-badge&logo=springboot)
![Deployment](https://img.shields.io/badge/Deploy-Vercel_|_Render-000000?style=for-the-badge&logo=vercel)
![License](https://img.shields.io/badge/License-Source--Available-purple?style=for-the-badge)

### **Visualize • Compare • Benchmark • Race**

*A full-stack interactive computer science workbench designed to benchmark, inspect, and race algorithms head-to-head with microsecond telemetry.*

[**Live Application**](https://algorithm-race-visualizer.vercel.app) • [**API Documentation**](https://algorithmracevisualizer.onrender.com/swagger-ui.html) • [**Quickstart**](#-local-development--setup) • [**Architecture**](docs/ARCHITECTURE.md) • [**Deployment**](docs/DEPLOYMENT.md) • [**Design System**](docs/DESIGN.md) • [**Contributing**](CONTRIBUTING.md) • [**License**](LICENSE)

</div>

---

## Visual Showcase & Arenas

<div align="center">

### **Live Walkthrough Demo**
![AlgoRace Live Walkthrough Demo](docs/images/algorace_demo.webp)

[Watch 720p H.264 MP4 Walkthrough](docs/images/algorace_demo.mp4)

</div>

| **Overview & Arena Portal** | **Multi-Lane Sorting Arena (1–6 Lanes)** |
|:---:|:---:|
| ![AlgoRace Overview Portal](docs/images/image-landing.png) | ![AlgoRace Multi-Lane Sorting Arena](docs/images/image.png) |

| **Step Explanation & SVG Telemetry Plots** | **Search Space Elimination Arena** |
|:---:|:---:|
| ![AlgoRace Step Explanation and Telemetry](docs/images/image-telemetry.png) | ![AlgoRace Search Arena](docs/images/image-search.png) |

| **2D Grid Pathfinding Arena** | **Dynamic Programming Arena** |
|:---:|:---:|
| ![AlgoRace Pathfinding Arena](docs/images/image-1.png) | ![AlgoRace Dynamic Programming Arena](docs/images/image-dp.png) |

| **Tree Data Structures Arena** | **AlgoGym Diagnostic Arena** |
|:---:|:---:|
| ![AlgoRace Tree Arena](docs/images/image-trees.png) | ![AlgoRace AlgoGym Arena](docs/images/image-quiz.png) |

| **Benchmarks & Scaling Lab** | **Settings & Color Vision Calibration** |
|:---:|:---:|
| ![AlgoRace Benchmarks Dashboard](docs/images/image-benchmarks.png) | ![AlgoRace Settings Workbench](docs/images/image-settings.png) |

---

## What Makes AlgoRace Different?

Unlike single-algorithm demos, **AlgoRace** runs a concurrent **Head-to-Head Deterministic Race Engine**. Between **1 and 6 algorithms** (such as *Bubble Sort vs. Quick Sort vs. Merge Sort*, or *BFS vs. Dijkstra vs. A\* Search vs. DFS*) execute simultaneously on **identical array seeds and maze topographies**.

### Core Engineering Highlights
- **HTML5 Canvas 60 FPS Hardware Renderer**: Renders multi-lane races, 2D grids, and balanced binary trees smoothly via `CanvasRenderingContext2D` without DOM layout thrashing.
- **Sub-Millisecond Precision Telemetry (`timingPrecision.ts`)**: Uses adaptive microbenchmark windows so browser timer quantization never collapses fast runs to `0 ms` or flat `0.1 ms` steps—reporting calibrated microseconds (`µs`) and multi-decimal `ms`.
- **Calibrated SVG Telemetry & Pareto Plots**: Every competitive race renders interactive **Execution Telemetry** (multi-channel step curves with hover crosshairs) alongside **Efficiency Trade-Off** (`Pareto` scatter with `Auto` vs. `0-Origin` calibrated axis scaling) and stacked **Work Composition** (`Breakdown`).
- **2-Column Step Explanation Workbench (`stepExplainer.ts`)**: Explains every step for 30+ algorithms—including gap sizes in Shell/Comb Sort, frequency vs. bucket writes in Counting/Radix Sort, three-way bounds in Ternary Search, and live Manhattan heuristic distance $h(n)$ in A\*—paired with a 4-cell live telemetry ledger.
- **Arena-Scoped Benchmarks & Scaling Lab**: Analyze historical races scoped cleanly by arena (`Sorting`, `Search`, `Pathfinding`, `DP`, `Trees`), inspect P50/P95 percentiles, run side-by-side comparison diffs, load sample benchmarks, and import/export JSON or formula-safe CSV.
- **End-to-End Color Vision & Swiss Workbench Theme**: Dark (`Obsidian`) and Light (`Paper`) modes with semantic **Deuteranopia** (Okabe-Ito), **Protanopia**, and **High contrast** presets synchronized live across CSS variables, legends, DP tables, and all 5 Canvas renderers.
- **Hybrid Dual-Execution Architecture**: Connects to a **Spring Boot 3.4 (Java 21)** backend for REST/SSE simulations and seamlessly falls back to browser **Web Workers** (`simulationWorker.ts`) and client simulators when offline.
- **Synchronized Multi-Language Code Inspector**: Step-by-step code highlighting across **TypeScript, Java, Python, and C++** alongside the visualization.
- **AlgoGym & CS Interview Drills**: Interactive challenges (*Predict the Winner* on adversarial distributions, *Spot the Bug*, daily & infinite challenges) with persistent Elo rating and streak tracking.
- **Web Audio Synthesizer & Reproducible Links**: Logarithmic pitch-mapped audio feedback (`120 Hz–1200 Hz`), timeline scrubbing (`1×–10×`), deep-link shareable URLs, and zero-chrome `?embed=true` iframe support.

---

## Why I Built AlgoRace

> *"I built AlgoRace because Big-O notation and static pseudocode never fully captured how algorithms actually behave for me. O(n log n) tells you the growth rate, but it doesn't show you why Quick Sort pulls ahead of Bubble Sort on the same dataset, or how Dijkstra's algorithm actually explores a graph step by step.*
>
> *AlgoRace turns that into something you can watch and interact with. Sorting algorithms race side by side on identical dataset seeds, search algorithms visualize their space elimination as it happens, and pathfinding runs on 2D grids you can edit and re-run in real time.*
>
> *It's a full-stack project: a Spring Boot Java backend generates deterministic simulation steps, a React 18 + TypeScript frontend renders them on HTML5 Canvas, and a Web Audio synthesizer adds sound feedback for comparisons and swaps."*
>
> — **Muhammad Sanan Sarwar** (Creator & Lead Engineer)

---

## Supported Algorithms & Interactive Workspaces

### 1. Sorting Arena (`1–6` Parallel Lanes)
Compare comparison-based and linear distribution sorts side-by-side on identical array distributions:
- **O(n log n) & Hybrid**: Quick Sort, Merge Sort, Heap Sort, Tim Sort (backend)
- **Sub-quadratic & Gapped**: Shell Sort, Comb Sort
- **Quadratic In-Place**: Insertion Sort, Selection Sort, Bubble Sort, Cocktail Shaker Sort
- **Linear Bucket Sorts**: Counting Sort, Radix Sort
- **Distributions**: Random, Nearly Sorted, Reversed, Few Unique, Custom Arrays, CSV import, and Math Suite distributions

### 2. Search Arena (`1–6` Parallel Lanes, 6 Algorithms)
Inspect search window elimination and probe counts:
- **Linear Search**: $O(n)$ sequential scan
- **Binary Search**: $O(\log n)$ sorted midpoint halving
- **Jump Search**: $O(\sqrt{n})$ fixed-block jumping + local scan
- **Exponential Search**: $O(\log n)$ $2^k$ range doubling + binary refinement
- **Interpolation Search**: $O(\log \log n)$ value-proportioned probing
- **Ternary Search**: $O(\log_3 n)$ three-way interval splitting (`mid1`, `mid2`)

### 3. Pathfinding Arena (`1–6` Parallel Lanes, 7 Algorithms + 9 Mazes)
Race weighted and unweighted graph traversals on interactive editable grids:
- **Optimal Weighted / Heuristic**: A\* Search ($f = g + h$), Dijkstra, Bellman-Ford
- **Unweighted & Dual-Frontier**: BFS, Bidirectional BFS
- **Heuristic / Exploratory**: Greedy Best-First, DFS (plus JPS backend model)
- **Canvas Tools & Mazes**: Paint Walls, Start, Target, Weighted Terrain (Mud $3\times$, Water $5\times$, Forest $8\times$, Mountain $15\times$), and generate 9 procedural maze patterns.

### 4. Dynamic Programming Arena (3 Recurrences)
Step through memoization matrices with dependency highlights and backtracking reconstruction:
- **0/1 Knapsack**: Capacity vs. item subproblem grid with live `dp[i][w]` formula banner
- **Longest Common Subsequence (LCS)**: 2D string alignment & optimal subsequence traceback
- **Edit Distance (Levenshtein)**: Minimum insert, delete, and replace transition table

### 5. Tree Arena (3 Tree Structures)
Visualize node insertions, searches, balance factors, rotations, and recoloring:
- **Binary Search Tree (BST)**, **AVL Tree** (`LL`, `RR`, `LR`, `RL` rotations with `BF` indicators), **Red-Black Tree**
- **Traversals**: In-order ($L-N-R$), Pre-order ($N-L-R$), Post-order ($L-R-N$), Level-order (BFS)

### 6. AlgoGym, Benchmarks & Settings
- **AlgoGym Arena (`Q`)**: Predict-the-Winner races, Spot-the-Bug challenges, Infinite Showdowns, Daily Challenge, Elo tier progression
- **Benchmarks (`H`)**: Arena-scoped Run telemetry (`Runs` & `Scaling Lab`), side-by-side comparison diff, JSON/CSV import & export, sample data loader
- **Settings (`S`)**: Theme (`Light` / `Dark`), Color Vision presets (`Standard`, `Deuteranopia`, `Protanopia`, `High contrast`), Reduce motion, Arena defaults (`speed`, `array size`, `auto-record`), Web Audio gain controls, and Backend health ping

---

## Global Keyboard Shortcuts

| Shortcut | Destination / Action | Shortcut | Destination / Action |
|:---:|:---|:---:|:---|
| <kbd>0</kbd> | Overview / Landing Portal | <kbd>Q</kbd> | AlgoGym Arena |
| <kbd>1</kbd> | Sorting Arena | <kbd>H</kbd> | Benchmarks & Scaling Lab |
| <kbd>2</kbd> | Search Arena | <kbd>S</kbd> | Settings & Color Vision |
| <kbd>3</kbd> | Pathfinding Arena | <kbd>T</kbd> | Toggle Theme (Dark / Light) |
| <kbd>4</kbd> | Dynamic Programming Arena | <kbd>5</kbd> | Tree Data Structures Arena |

---

## Embedding AlgoRace in Your Website / Blog

```html
<iframe
  src="https://algorithm-race-visualizer.vercel.app/?page=sorting&embed=true#sorting"
  width="100%"
  height="540"
  frameborder="0"
  loading="lazy"
  style="border-radius: 10px; border: 1px solid rgba(255,255,255,0.12);">
</iframe>
```

---

## Technology Stack & Architecture

```text
   ┌────────────────────────────────────────────────────────────────────────┐
   │                            CLIENT LAYER                                │
   │  React 18 • TypeScript • Vite • HTML5 Canvas (60 FPS) • SVG Telemetry │
   │  Web Workers • Microbenchmark Timing • Web Audio • Color Vision Tokens │
   └───────────────────────────────────┬────────────────────────────────────┘
                                       │ REST / SSE Stream / Offline Worker Fallback
   ┌───────────────────────────────────┴────────────────────────────────────┐
   │                           BACKEND ENGINE                               │
   │  Java 21 • Spring Boot 3.4 • Maven • Spotless • Swagger / OpenAPI      │
   └───────────────────────────────────┬────────────────────────────────────┘
                                       │ Edge & Cloud Hosting
   ┌───────────────────────────────────┴────────────────────────────────────┐
   │  Frontend: Vercel Global Edge CDN  │  Backend: Render Cloud Service    │
   └────────────────────────────────────────────────────────────────────────┘
```

---

## Local Development & Setup

### Prerequisites
- **Node.js** (v18+ / v20+ LTS)
- **Java JDK** (v21+) & **Apache Maven** (v3.9+) *(optional if using browser worker fallback or Docker)*

### Option A: Docker Compose
```bash
cp .env.example .env
docker compose up --build -d
```
- Frontend: `http://localhost:3000`
- Backend & Swagger: `http://localhost:8080/swagger-ui.html`

### Option B: Manual Local Development

1. **Clone Repository**:
   ```bash
   git clone https://github.com/Sanan507/AlgorithmRaceVisualizer.git
   cd AlgorithmRaceVisualizer
   ```
2. **Backend (Spring Boot 3.4)** *(optional — frontend runs full local simulations offline too)*:
   ```bash
   cd backend
   mvn spring-boot:run
   ```
3. **Frontend (React 18 + Vite)**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

---

## Testing & Code Quality

```bash
# Frontend ESLint, Typecheck, Build & Vitest Unit Tests
cd frontend
npm run lint
npm run build
npm test

# Backend Spotless Format & JUnit Tests
cd backend
mvn spotless:check
mvn test
```

---

## Author & Contact

- **Author**: **Muhammad Sanan Sarwar**
- **Email**: [sanansarwar507@gmail.com](mailto:sanansarwar507@gmail.com)
- **LinkedIn**: [sanan-sarwar](https://www.linkedin.com/in/sanan-sarwar)
- **GitHub**: [Sanan507](https://github.com/Sanan507)
- **Live App**: [algorithm-race-visualizer.vercel.app](https://algorithm-race-visualizer.vercel.app)
- **License**: [AlgoRace Source-Available Non-Commercial License](LICENSE) (All Commercial Rights Reserved)
