import type { RaceResponse } from '../models/types';

export const MIN_PARALLEL_LANES = 1;
export const MAX_PARALLEL_LANES = 6;

/**
 * Resizes the selected algorithm lanes to `nextCount` (clamped to
 * [MIN_PARALLEL_LANES, min(MAX_PARALLEL_LANES, catalogAlgorithms.length)]),
 * preserving existing lane choices and filling new slots with distinct
 * unselected algorithms from the catalog when available.
 */
export function resizeAlgorithmLanes(
  current: string[],
  nextCount: number,
  catalogAlgorithms: string[]
): string[] {
  const maxAllowed = Math.max(
    MIN_PARALLEL_LANES,
    Math.min(MAX_PARALLEL_LANES, catalogAlgorithms.length || MAX_PARALLEL_LANES)
  );
  const clampedCount = Math.max(MIN_PARALLEL_LANES, Math.min(maxAllowed, nextCount));

  if (clampedCount <= current.length) {
    return current.slice(0, clampedCount);
  }

  const next = [...current];
  while (next.length < clampedCount) {
    const unused = catalogAlgorithms.find((algo) => !next.includes(algo));
    if (unused) {
      next.push(unused);
    } else if (catalogAlgorithms.length > 0) {
      next.push(catalogAlgorithms[next.length % catalogAlgorithms.length]);
    } else {
      break;
    }
  }
  return next;
}

/**
 * Checks whether a cached simulation response matches the currently selected
 * lane count and algorithm order.
 */
export function lanesMatchAlgorithms(
  response: RaceResponse | null | undefined,
  algorithms: string[]
): boolean {
  if (!response?.lanes || response.lanes.length !== algorithms.length) {
    return false;
  }
  return response.lanes.every((lane, idx) => lane.name === algorithms[idx]);
}

/**
 * Normalizes URL-provided algorithms up to MAX_PARALLEL_LANES, preserving
 * dynamic lane counts for shared benchmarks and history replays.
 */
export function parseUrlAlgorithms(
  urlAlgos: string[] | undefined,
  fallback: string[],
  catalogAlgorithms: string[]
): string[] {
  if (!urlAlgos || urlAlgos.length === 0) {
    return [...fallback];
  }
  const cleaned = urlAlgos
    .map((a) => a.trim())
    .filter((a) => a.length > 0 && (catalogAlgorithms.length === 0 || catalogAlgorithms.includes(a)))
    .slice(0, MAX_PARALLEL_LANES);

  return cleaned.length > 0 ? cleaned : [...fallback];
}
