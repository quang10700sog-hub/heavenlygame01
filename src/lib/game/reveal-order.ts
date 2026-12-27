import type { GridSize, RevealPattern } from "./types";

/**
 * Mulberry32 deterministic PRNG so Host and every Player uncover
 * the exact same tiles in the exact same order given a shared `seed`.
 */
function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns an ordered array of tile indices [0 .. gridSize*gridSize - 1]
 * indicating the exact sequence in which tiles flip open.
 */
export function buildRevealOrder(
  gridSize: GridSize,
  pattern: RevealPattern,
  seed: number
): number[] {
  const total = gridSize * gridSize;
  const indices = Array.from({ length: total }, (_, i) => i);

  if (pattern === "top_to_bottom") {
    return indices;
  }

  if (pattern === "random") {
    const rng = mulberry32(seed || 1337);
    const shuffled = [...indices];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  // Spiral ordering from outside in
  const spiralIn: number[] = [];
  let top = 0;
  let bottom = gridSize - 1;
  let left = 0;
  let right = gridSize - 1;

  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) spiralIn.push(top * gridSize + c);
    top++;
    for (let r = top; r <= bottom; r++) spiralIn.push(r * gridSize + right);
    right--;
    if (top <= bottom) {
      for (let c = right; c >= left; c--) spiralIn.push(bottom * gridSize + c);
      bottom--;
    }
    if (left <= right) {
      for (let r = bottom; r >= top; r--) spiralIn.push(r * gridSize + left);
      left++;
    }
  }

  if (pattern === "spiral_in") {
    return spiralIn;
  }

  // spiral_out: start from center and expand outward
  return spiralIn.reverse();
}

/**
 * Computes how many tiles should be revealed at a given elapsed time.
 * Always leaves the final ~10% of time with almost all tiles revealed,
 * starting with 1 tile revealed immediately at t=0.4s so players see action right away.
 */
export function getRevealedTileCount(
  elapsedMs: number,
  timeLimitSec: number,
  totalTiles: number
): number {
  if (elapsedMs < 350) return 0;
  const revealWindowMs = Math.max(1000, timeLimitSec * 1000 * 0.88);
  const ratio = Math.min(1, Math.max(0, (elapsedMs - 350) / revealWindowMs));
  // Reveal at least 1 tile once started, up to totalTiles - 1 while active
  const maxActiveReveal = Math.max(1, totalTiles - 1);
  return Math.min(maxActiveReveal, Math.max(1, Math.floor(ratio * maxActiveReveal) + 1));
}
