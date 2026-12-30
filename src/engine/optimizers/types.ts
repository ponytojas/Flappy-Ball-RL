import type { Genome } from '../network';

/**
 * Ask/tell contract. `ask` always returns as many candidates as the population size, so a
 * generation costs the same number of flights for every algorithm; `tell` receives their
 * fitness, where `fitness[i]` always belongs to `ask()[i]`, and returns the best genome.
 */
export interface Optimizer {
  ask(): readonly Genome[];
  tell(fitness: ArrayLike<number>): Genome;
}

/** Candidate indices from best to worst. The fitness array itself is never reordered. */
export function rank(fitness: ArrayLike<number>): number[] {
  return Array.from({ length: fitness.length }, (_, i) => i).toSorted(
    (a, b) => fitness[b] - fitness[a],
  );
}

export function indexOfBest(fitness: ArrayLike<number>): number {
  let best = 0;
  for (let i = 1; i < fitness.length; i++) if (fitness[i] > fitness[best]) best = i;
  return best;
}

/** Mutation strength shared by the genetic algorithm and the evolution strategy. */
export const SIGMA = { start: 0.3, decay: 0.98, min: 0.05 } as const;

export function decaySigma(sigma: number): number {
  return Math.max(SIGMA.min, sigma * SIGMA.decay);
}
