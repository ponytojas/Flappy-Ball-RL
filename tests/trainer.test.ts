import { expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/engine/config';
import { LEVELS } from '../src/engine/levels';
import { unpackGenomes } from '../src/engine/network';
import { createTrainingRaces, judgeGenome, Trainer } from '../src/engine/trainer';

const settings = { ...DEFAULT_SETTINGS, algorithm: 'genetic', population: 50 } as const;

it('is deterministic for a seed, with or without candidates', () => {
  const [a, b] = [new Trainer(settings), new Trainer(settings)];
  for (let i = 0; i < 3; i++) {
    const { candidates, ...report } = b.runGeneration(true);
    expect(candidates).not.toBeNull();
    expect(a.runGeneration()).toEqual({ ...report, candidates: null });
  }
});

it('can be replayed exactly from its candidates', () => {
  const trainer = new Trainer(settings);
  trainer.runGeneration();
  const { generation, level, candidates, genome } = trainer.runGeneration(true);
  const agents = unpackGenomes(candidates ?? new Float32Array());
  const races = createTrainingRaces(settings, level, generation, agents);
  const fitness = agents.map((_, i) => races.reduce((sum, r) => sum + r.run().fitness[i], 0));
  expect(agents[fitness.indexOf(Math.max(...fitness))]).toEqual(genome);
});

it('uses new courses every generation', () => {
  const [first] = createTrainingRaces(settings, 1, 1, []);
  const [second] = createTrainingRaces(settings, 1, 2, []);
  expect(first.course).not.toEqual(second.course);
});

it('moves up exactly when a level is passed, and never on a custom course', () => {
  const levels = new Trainer(settings);
  const custom = new Trainer({ ...settings, course: 'custom' });
  let expected = 1;
  let customPasses = 0;
  for (let i = 0; i < 25; i++) {
    const report = levels.runGeneration();
    expect(report.level).toBe(expected);
    if (report.passed) expected++;
    const other = custom.runGeneration();
    expect(other.level).toBe(0);
    if (other.passed) customPasses++;
  }
  expect(expected).toBeGreaterThan(1);
  expect(customPasses).toBeGreaterThan(0);
});

it('does not pass an agent that never jumps', () => {
  expect(judgeGenome(new Float32Array(29), LEVELS[0])).toMatchObject({ pipes: 0, passed: false });
});
