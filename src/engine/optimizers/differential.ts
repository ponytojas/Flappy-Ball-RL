import { type Genome, randomGenome, WEIGHT_COUNT, WEIGHT_LIMIT } from '../network';
import type { Rng } from '../rng';
import { indexOfBest, type Optimizer, rank } from './types';

const CROSSOVER_RATE = 0.9;
const LEADER_SHARE = 0.15;

/**
 * Differential evolution (current-to-pbest/1/bin). The first generation is random and its
 * best half become members. From then on every member flies next to its challenger, so each
 * duel happens on the same courses.
 */
export class Differential implements Optimizer {
  #members: Genome[] = [];
  #challengers: Genome[];
  readonly #rng: Rng;

  constructor(size: number, rng: Rng) {
    this.#rng = rng;
    this.#challengers = Array.from({ length: size }, () => randomGenome(rng));
  }

  ask(): readonly Genome[] {
    return [...this.#members, ...this.#challengers];
  }

  tell(fitness: ArrayLike<number>): Genome {
    const candidates = this.ask();
    const size = this.#members.length;
    const winners =
      size === 0
        ? rank(fitness).slice(0, candidates.length / 2)
        : this.#members.map((_, i) => (fitness[size + i] >= fitness[i] ? size + i : i));
    this.#members = winners.map((i) => candidates[i]);
    const scores = winners.map((i) => fitness[i]);
    this.#challengers = this.#breed(scores);
    return this.#members[indexOfBest(scores)];
  }

  #breed(scores: readonly number[]): Genome[] {
    const rng = this.#rng;
    const members = this.#members;
    const leaders = rank(scores).slice(0, Math.max(2, Math.floor(members.length * LEADER_SHARE)));
    const scale = 0.3 + 0.4 * rng.next();
    return members.map((member, i) => {
      const leader = members[leaders[rng.int(leaders.length)]];
      const [a, b] = this.#pickOthers(i);
      const forced = rng.int(WEIGHT_COUNT);
      return member.map((weight, d) => {
        if (d !== forced && rng.next() >= CROSSOVER_RATE) return weight;
        const mutant = weight + scale * (leader[d] - weight) + scale * (a[d] - b[d]);
        return Math.max(-WEIGHT_LIMIT, Math.min(WEIGHT_LIMIT, mutant));
      });
    });
  }

  /** Two distinct members, neither of them `index`. */
  #pickOthers(index: number): Genome[] {
    const picked = new Set<number>();
    while (picked.size < 2) {
      const candidate = this.#rng.int(this.#members.length);
      if (candidate !== index) picked.add(candidate);
    }
    return [...picked].map((i) => this.#members[i]);
  }
}
