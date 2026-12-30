import { describe, expect, it } from 'vitest';
import { ALGORITHMS } from '../src/engine/config';
import { WEIGHT_COUNT } from '../src/engine/network';
import { createOptimizer } from '../src/engine/optimizers';
import { Rng } from '../src/engine/rng';

const SIZE = 60;

/** Highest when every weight is 1. */
const score = (genome: Float32Array) => -genome.reduce((sum, w) => sum + (w - 1) ** 2, 0);

describe.each(ALGORITHMS)('%s', (algorithm) => {
  const create = () => createOptimizer(algorithm, SIZE, new Rng(3));

  // The original bug: fitness was sorted first and then read by position, so whoever sat
  // at index 0 was called the best and nothing was ever selected.
  it('returns the candidate that owns the best fitness', () => {
    const optimizer = create();
    const candidates = optimizer.ask();
    const best = optimizer.tell(candidates.map((_, i) => (i === 47 ? 9 : i / 100)));
    expect(best).toBe(candidates[47]);
  });

  it('keeps the best candidate in the next generation', () => {
    const optimizer = create();
    const best = optimizer.tell(optimizer.ask().map((_, i) => (i === 47 ? 9 : 0)));
    expect(optimizer.ask()).toContain(best);
  });

  it('always flies the same number of agents, so races are fair', () => {
    const optimizer = create();
    for (let i = 0; i < 3; i++) {
      expect(optimizer.ask()).toHaveLength(SIZE);
      optimizer.tell(optimizer.ask().map(score));
    }
  });

  it('improves on a simple target and keeps valid genomes', () => {
    const optimizer = create();
    const first = Math.max(...optimizer.ask().map(score));
    let best = optimizer.ask()[0];
    for (let i = 0; i < 80; i++) best = optimizer.tell(optimizer.ask().map(score));
    expect(score(best)).toBeGreaterThan(first / 3);
    for (const genome of optimizer.ask()) {
      expect(genome).toHaveLength(WEIGHT_COUNT);
      expect(genome.every(Number.isFinite)).toBe(true);
    }
  });
});

it.each(['differential', 'particle-swarm'] as const)(
  '%s never replaces a parent or memory with something worse',
  (algorithm) => {
    const optimizer = createOptimizer(algorithm, SIZE, new Rng(3));
    optimizer.tell(optimizer.ask().map((_, i) => i));
    const second = optimizer.ask();
    // Everything new scores below everything remembered.
    optimizer.tell(second.map((_, i) => (i < SIZE / 2 ? 1 : 0)));
    expect(optimizer.ask().slice(0, SIZE / 2)).toEqual(second.slice(0, SIZE / 2));
  },
);
