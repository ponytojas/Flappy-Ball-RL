import type { Algorithm } from '../config';
import type { Rng } from '../rng';
import { Differential } from './differential';
import { EvolutionStrategy } from './evolutionStrategy';
import { Genetic } from './genetic';
import { ParticleSwarm } from './particleSwarm';
import type { Optimizer } from './types';

export type { Optimizer } from './types';

const CONSTRUCTORS: Record<Algorithm, new (size: number, rng: Rng) => Optimizer> = {
  genetic: Genetic,
  'evolution-strategy': EvolutionStrategy,
  differential: Differential,
  'particle-swarm': ParticleSwarm,
};

export function createOptimizer(algorithm: Algorithm, size: number, rng: Rng): Optimizer {
  return new CONSTRUCTORS[algorithm](size, rng);
}
