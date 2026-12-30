import {
  type Algorithm,
  type Settings,
  TEST_COURSES,
  TEST_PIPES,
  TRAINING_COURSES,
  TRAINING_PIPES,
  type World,
} from './config';
import { createCourse } from './course';
import { CUSTOM_LEVEL, firstLevel, LAST_LEVEL, PASS_PIPES, worldOf } from './levels';
import { type Genome, packGenomes } from './network';
import { createOptimizer, type Optimizer } from './optimizers';
import { Race } from './race';
import { hashSeed, Rng } from './rng';

const TEST_SEED = 0x7e57;
const CONFIRMATION_SEED = 0xc0f1;

export interface TestResult {
  /** Mean pipes cleared, out of TEST_PIPES. */
  readonly pipes: number;
  /** Mean fitness; breaks ties between equal pipe counts. */
  readonly score: number;
}

/** Settings for one trainer, which always runs a single algorithm. */
export type TrainerSettings = Settings & { readonly algorithm: Algorithm };

/** Everything a finished generation produces. */
export interface GenerationReport extends TestResult {
  readonly generation: number;
  readonly level: number;
  readonly genome: Genome;
  /** Whether the best agent passed the level, confirmed on a second set of courses. */
  readonly passed: boolean;
  /** Every agent that flew, packed, when the caller wants to replay the generation. */
  readonly candidates: Float32Array<ArrayBuffer> | null;
}

/** Fly a genome over a fixed set of courses that is never used for training. */
export function testGenome(genome: Genome, world: World, seed = TEST_SEED): TestResult {
  let pipes = 0;
  let score = 0;
  for (let i = 0; i < TEST_COURSES; i++) {
    const course = createCourse(hashSeed(seed, i), TEST_PIPES, world);
    const race = new Race(world, course, [genome]).run();
    pipes += race.pipes[0];
    score += race.fitness[0];
  }
  return { pipes: pipes / TEST_COURSES, score: score / TEST_COURSES };
}

/**
 * Test a genome and decide whether it passes. One lucky set of courses is not enough: the
 * average must hold when a second set is added.
 */
export function judgeGenome(genome: Genome, world: World): TestResult & { passed: boolean } {
  const result = testGenome(genome, world);
  if (result.pipes < PASS_PIPES) return { ...result, passed: false };
  const confirmation = testGenome(genome, world, CONFIRMATION_SEED);
  return { ...result, passed: (result.pipes + confirmation.pipes) / 2 >= PASS_PIPES };
}

/**
 * The races of one generation. The trainer runs them to learn and the stage runs them again
 * to show them; the same inputs always give the same flights.
 */
export function createTrainingRaces(
  settings: Settings,
  level: number,
  generation: number,
  candidates: readonly Genome[],
): Race[] {
  const world = worldOf(settings, level);
  // New courses every generation: agents must learn to fly, not memorise a layout.
  return Array.from({ length: TRAINING_COURSES }, (_, i) => {
    const course = createCourse(hashSeed(settings.seed, generation, i), TRAINING_PIPES, world);
    return new Race(world, course, candidates);
  });
}

/** Trains one algorithm, one generation at a time, moving up a level when one is passed. */
export class Trainer {
  readonly settings: TrainerSettings;
  #generation = 1;
  #level: number;
  #judged: { genome: Genome; level: number; verdict: TestResult & { passed: boolean } } | null =
    null;
  readonly #optimizer: Optimizer;

  constructor(settings: TrainerSettings) {
    this.settings = settings;
    this.#level = firstLevel(settings);
    const rng = new Rng(hashSeed(settings.seed));
    this.#optimizer = createOptimizer(settings.algorithm, settings.population, rng);
  }

  runGeneration(withCandidates = false): GenerationReport {
    const generation = this.#generation++;
    const level = this.#level;
    const agents = this.#optimizer.ask();
    const candidates = withCandidates ? packGenomes(agents) : null;
    const races = createTrainingRaces(this.settings, level, generation, agents);
    for (const race of races) race.run();
    const fitness = agents.map(
      (_, i) => races.reduce((sum, race) => sum + race.fitness[i], 0) / races.length,
    );
    const genome = this.#optimizer.tell(fitness);
    const verdict = this.#judge(genome, level);
    if (verdict.passed && level !== CUSTOM_LEVEL && level < LAST_LEVEL) this.#level++;
    return { generation, level, genome, candidates, ...verdict };
  }

  /** The best agent often survives unchanged, so remember its last verdict. */
  #judge(genome: Genome, level: number) {
    if (this.#judged?.genome !== genome || this.#judged.level !== level) {
      const verdict = judgeGenome(genome, worldOf(this.settings, level));
      this.#judged = { genome, level, verdict };
    }
    return this.#judged.verdict;
  }
}
