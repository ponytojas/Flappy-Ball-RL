import { type Genome, randomGenome } from '../network';
import type { Rng } from '../rng';
import { decaySigma, type Optimizer, rank, SIGMA } from './types';

const PARENT_SHARE = 0.2;

/** (mu + lambda) evolution strategy: the top fifth survives, the rest are its mutated copies. */
export class EvolutionStrategy implements Optimizer {
  #population: Genome[];
  #sigma: number = SIGMA.start;
  readonly #rng: Rng;

  constructor(size: number, rng: Rng) {
    this.#rng = rng;
    this.#population = Array.from({ length: size }, () => randomGenome(rng));
  }

  ask(): readonly Genome[] {
    return this.#population;
  }

  tell(fitness: ArrayLike<number>): Genome {
    const size = this.#population.length;
    const parents = rank(fitness)
      .slice(0, Math.max(2, Math.floor(size * PARENT_SHARE)))
      .map((i) => this.#population[i]);
    const next = [...parents];
    while (next.length < size) {
      const parent = parents[this.#rng.int(parents.length)];
      next.push(parent.map((weight) => weight + this.#sigma * this.#rng.gaussian()));
    }
    this.#population = next;
    this.#sigma = decaySigma(this.#sigma);
    return parents[0];
  }
}
