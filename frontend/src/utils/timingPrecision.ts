/**
 * Pure TypeScript timing utilities shared between Web Workers and UI components.
 * Zero DOM dependencies so it runs identically in worker and main-thread contexts.
 */

export interface MicrobenchmarkOptions {
  minBudgetMs?: number;
  maxIterations?: number;
}

/**
 * Preserves sub-millisecond resolution up to 0.1 µs while formatting larger numbers cleanly.
 */
export function roundPreciseMs(ms: number): number {
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  if (ms < 1) return Math.round(ms * 10000) / 10000;
  if (ms < 10) return Math.round(ms * 1000) / 1000;
  if (ms < 100) return Math.round(ms * 100) / 100;
  return Math.round(ms * 10) / 10;
}

export function roundSignedPreciseMs(deltaMs: number): number {
  if (!Number.isFinite(deltaMs) || deltaMs === 0) return 0;
  return Math.sign(deltaMs) * roundPreciseMs(Math.abs(deltaMs));
}

/**
 * Repeats fast operations inside an adaptive timing window so browser
 * performance.now() timer coarsening (~0.1 ms) never collapses real runtimes
 * to 0 ms or quantized 0.1 ms steps.
 */
export function measureMicrobenchmarkMs(
  runOnce: () => void,
  options?: MicrobenchmarkOptions
): number {
  const minBudgetMs = options?.minBudgetMs ?? 6;
  const maxIterations = options?.maxIterations ?? 4000;

  // Warm up JIT once
  runOnce();

  const singleStart = performance.now();
  runOnce();
  const singleElapsed = performance.now() - singleStart;
  if (singleElapsed >= minBudgetMs) {
    return roundPreciseMs(singleElapsed);
  }

  let iterations = 0;
  let batchSize = 4;
  const start = performance.now();

  while (iterations < maxIterations) {
    const remaining = maxIterations - iterations;
    const count = Math.min(batchSize, remaining);
    for (let i = 0; i < count; i++) {
      runOnce();
    }
    iterations += count;

    const elapsed = performance.now() - start;
    if (elapsed >= minBudgetMs) {
      return roundPreciseMs(Math.max(0.0001, elapsed / iterations));
    }
    if (elapsed < 0.25 && batchSize < 256) {
      batchSize *= 2;
    }
  }

  const totalElapsed = performance.now() - start;
  return roundPreciseMs(Math.max(0.0001, totalElapsed / Math.max(1, iterations)));
}

/**
 * Distributes measured wall-clock runtime smoothly across recorded visualization frames.
 */
export function interpolateFrameTimeMs(
  frameIndex: number,
  totalFrames: number,
  totalMeasuredMs: number
): number {
  if (frameIndex <= 0 || totalFrames <= 1 || !Number.isFinite(totalMeasuredMs) || totalMeasuredMs <= 0) {
    return 0;
  }
  if (frameIndex >= totalFrames - 1) {
    return roundPreciseMs(totalMeasuredMs);
  }
  return roundPreciseMs((frameIndex / (totalFrames - 1)) * totalMeasuredMs);
}
