import { expect } from 'vitest';
import { type Algorithm, DEFAULT_SETTINGS } from '../../src/engine/config';
import { worldOf } from '../../src/engine/levels';
import { testGenome, Trainer } from '../../src/engine/trainer';

const HELD_OUT_SEED = 987_654;
const TARGET_LEVEL = 4;
const MOST_GENERATIONS = 60;

/** Require an algorithm to climb to level 4 with agents that also fly courses nobody has used. */
export function expectLearning(algorithm: Algorithm): void {
  for (const seed of [7, 42]) {
    const settings = { ...DEFAULT_SETTINGS, algorithm, seed };
    const trainer = new Trainer(settings);
    let level = 1;
    for (let i = 0; i < MOST_GENERATIONS && level < TARGET_LEVEL; i++) {
      const report = trainer.runGeneration();
      if (!report.passed) continue;
      const { pipes } = testGenome(report.genome, worldOf(settings, level), HELD_OUT_SEED);
      expect(pipes).toBeGreaterThanOrEqual(35);
      level++;
    }
    expect(level).toBe(TARGET_LEVEL);
  }
}
