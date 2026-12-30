import { type Genome, randomGenome } from '../network';
import type { Rng } from '../rng';
import { decaySigma, type Optimizer, rank, SIGMA } from './types';

const ELITE_SHARE = 0.05;
const TOURNAMENT = 4;
const CROSSOVER_RATE = 0.7;
const GENE_MUTATION_RATE = 0.2;
const NEWCOMER_RATE = 0.02;

/** Genetic algorithm: elitism, tournament selection, uniform crossover, sparse mutation. */
export class Genetic implements Optimizer {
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
    const rng = this.#rng;
    const parents = this.#population;
    const order = rank(fitness);
    const eliteCount = Math.max(2, Math.round(parents.length * ELITE_SHARE));
    const next = order.slice(0, eliteCount).map((i) => parents[i]);

    const select = () => {
      let winner = rng.int(parents.length);
      for (let i = 1; i < TOURNAMENT; i++) {
        const rival = rng.int(parents.length);
        if (fitness[rival] > fitness[winner]) winner = rival;
      }
      return parents[winner];
    };

    while (next.length < parents.length) {
      if (rng.next() < NEWCOMER_RATE) {
        next.push(randomGenome(rng));
        continue;
      }
      const a = select();
      const b = rng.next() < CROSSOVER_RATE ? select() : a;
      next.push(
        a.map((weight, d) => {
          const gene = rng.next() < 0.5 ? weight : b[d];
          return rng.next() < GENE_MUTATION_RATE ? gene + 2 * this.#sigma * rng.gaussian() : gene;
        }),
      );
    }

    this.#population = next;
    this.#sigma = decaySigma(this.#sigma);
    return parents[order[0]];
  }
}
