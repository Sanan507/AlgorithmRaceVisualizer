# Product Context & Vision: AlgoRace

## Overview & Mission
**AlgoRace** is an interactive, full-stack computer science engineering platform designed to benchmark, inspect, and race algorithms head-to-head in real time.

By replacing static textbook complexity charts with concurrent deterministic races, per-step invariant explanations, sub-millisecond timing telemetry, and interactive scaling labs, AlgoRace turns asymptotic theory into measurable engineering evidence.

---

## Target Audience
1. **Software Engineers & CS Students**: Building intuition for operation counts, constant factors, spatial pruning, and worst-case behavior across distributions.
2. **Technical Interview Candidates**: Drilling complexity pitfalls, adversarial edge cases, and diagnostic bug hunts in AlgoGym.
3. **CS Educators & Technical Writers**: Embedding live interactive benchmarks directly inside tutorials, course pages, and blogs via `?embed=true`.

---

## Core Product Workspaces

### 1. Head-to-Head Multi-Lane Sorting Arena (`1–6` Lanes)
- Race up to **6 sorting algorithms** side-by-side on identical arrays (`Random`, `Nearly Sorted`, `Reversed`, `Few Unique`, `Custom`, CSV upload, or Math Suite distributions).
- Telemetry tracks comparisons, swaps/writes, microsecond execution time, Sortedness %, and Pareto work trade-offs.

### 2. Search Space Elimination Arena (`1–6` Lanes, 6 Algorithms)
- Compares **Linear, Binary, Jump, Exponential, Interpolation, and Ternary Search** simultaneously with highlighted active intervals, pruned candidates, comparisons vs. $\log_2(N)$, and sub-millisecond runtime plots.

### 3. 2D Grid Pathfinding Arena (`1–6` Lanes, 7 Catalog Algorithms + 9 Mazes)
- Compares **A\* Search, Dijkstra, BFS, DFS, Bidirectional BFS, Greedy Best-First, and Bellman-Ford** on editable mazes with painted Walls, Start, Target, and Weighted Terrain (`Mud 3×`, `Water 5×`, `Forest 8×`, `Mountain 15×`).

### 4. Dynamic Programming & Tree Data Structures Arenas
- **DP Arena**: Interactive recurrence tables with live formula evaluation and backtracking for **0/1 Knapsack**, **Longest Common Subsequence (LCS)**, and **Edit Distance**.
- **Tree Arena**: Live insertions, searches, **BST**, self-balancing **AVL rotations (`LL`, `RR`, `LR`, `RL`)**, **Red-Black recoloring**, and animated traversals (`In-Order`, `Pre-Order`, `Post-Order`, `Level-Order`).

### 5. Utility Workspaces (`AlgoGym`, `Benchmarks`, `Settings`)
- **AlgoGym Arena**: *Predict the Winner*, *Spot the Bug*, *Procedural Infinite*, and *Daily Challenge* modes with persisted Elo rating and streaks.
- **Benchmarks**: Strictly arena-scoped historical analytics (`Runs` + `Scaling Lab`), P50/P95 latency & work percentiles, side-by-side Run Comparison Diff, sample datasets, Replay links, and JSON/CSV import & export.
- **Settings**: Theme (`Light` / `Dark`), end-to-end **Color Vision** accessibility modes (`Standard`, `Deuteranopia`, `Protanopia`, `High contrast`), Reduce motion, default playback speed/array size/auto-recording preferences, Web Audio faders, and live backend health status.

---

## Strategic Product Principles
1. **Deterministic Empirical Parity**: Contenders run on identical PRNG seeds, array inputs, and grid obstacles.
2. **Sub-Millisecond Accuracy**: Adaptive microbenchmarks avoid browser timer quantization, reporting accurate microseconds (`µs`) alongside operation counts.
3. **Resilient Dual-Execution**: Web Workers and client pathfinding/tree/DP simulators mirror the Java 21 Spring Boot backend seamlessly when running standalone or offline.
4. **Accessible by Default**: Full WCAG focus states, keyboard navigation shortcuts, reduced motion support, and Okabe-Ito colorblind-safe visualization tokens.
