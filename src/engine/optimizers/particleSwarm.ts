import { type Genome, randomGenome, WEIGHT_LIMIT } from '../network';
import type { Rng } from '../rng';
import { indexOfBest, type Optimizer, rank } from './types';

const INERTIA = 0.73;
const PULL = 1.5;
const MAX_VELOCITY = 1;

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/**
 * Particle swarm. The first generation is random and its best half become particles.
 * Courses change every generation, so remembered bests are flown again next to the current
 * positions instead of trusting an old score.
 */
export class ParticleSwarm implements Optimizer {
  #bests: Genome[] = [];
  #positions: Genome[];
  #velocities: Genome[] = [];
  readonly #rng: Rng;

  constructor(size: number, rng: Rng) {
    this.#rng = rng;
    this.#positions = Array.from({ length: size }, () => randomGenome(rng));
  }

  ask(): readonly Genome[] {
    return [...this.#bests, ...this.#positions];
  }

  tell(fitness: ArrayLike<number>): Genome {
    const rng = this.#rng;
    const candidates = this.ask();
    const size = this.#bests.length;
    let winners: number[];
    if (size === 0) {
      winners = rank(fitness).slice(0, candidates.length / 2);
      this.#positions = winners.map((i) => candidates[i]);
      this.#velocities = this.#positions.map((p) => p.map(() => 0.1 * rng.gaussian()));
    } else {
      winners = this.#bests.map((_, i) => (fitness[size + i] > fitness[i] ? size + i : i));
    }
    this.#bests = winners.map((i) => candidates[i]);
    const leader = this.#bests[indexOfBest(winners.map((i) => fitness[i]))];

    this.#positions = this.#positions.map((position, i) => {
      const velocity = this.#velocities[i];
      const own = this.#bests[i];
      return position.map((x, d) => {
        const pull = rng.next() * (own[d] - x) + rng.next() * (leader[d] - x);
        velocity[d] = clamp(INERTIA * velocity[d] + PULL * pull, MAX_VELOCITY);
        return clamp(x + velocity[d], WEIGHT_LIMIT);
      });
    });
    return leader;
  }
}
