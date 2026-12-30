/** Fixed dimensions of the world, in world units. The simulation runs at TICKS_PER_SECOND. */
export const WORLD = {
  height: 480,
  ballX: 160,
  ballRadius: 6,
  pipeWidth: 60,
  firstPipeX: 640,
  maxFallSpeed: 12,
  edgeMargin: 50,
  /** A moving gap swings up and down once every this many ticks. */
  swayPeriod: 180,
} as const;

export const TICKS_PER_SECOND = 60;

/** Courses each agent flies per generation, and how many pipes each one has. */
export const TRAINING_COURSES = 3;
export const TRAINING_PIPES = 20;

/** Fixed courses used only to judge champions. They never contribute to training fitness. */
export const TEST_COURSES = 20;
export const TEST_PIPES = 50;

export const ALGORITHMS = [
  'genetic',
  'evolution-strategy',
  'differential',
  'particle-swarm',
] as const;
export type Algorithm = (typeof ALGORITHMS)[number];

export interface World {
  readonly gap: number;
  readonly spacing: number;
  readonly scrollSpeed: number;
  readonly gravity: number;
  readonly jump: number;
  /** How far each gap swings from its centre. */
  readonly sway: number;
}

export interface Settings {
  /** One algorithm, or all of them racing on the same courses. */
  readonly algorithm: Algorithm | 'all';
  /** Agents flown per generation. */
  readonly population: number;
  readonly seed: number;
  /** Levels get harder as agents master them. Custom always uses `world`. */
  readonly course: 'levels' | 'custom';
  readonly world: World;
}

export const DEFAULT_SETTINGS: Settings = {
  algorithm: 'genetic',
  population: 150,
  seed: 42,
  course: 'levels',
  world: { gap: 140, spacing: 300, scrollSpeed: 2, gravity: 0.5, jump: 8, sway: 0 },
};

export interface Range {
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

export const POPULATION_RANGE: Range = { min: 50, max: 300, step: 10 };
export const SEED_RANGE: Range = { min: 0, max: 999_999, step: 1 };
export const WORLD_RANGES: Record<keyof World, Range> = {
  gap: { min: 100, max: 200, step: 5 },
  spacing: { min: 240, max: 400, step: 10 },
  scrollSpeed: { min: 1, max: 3, step: 0.25 },
  gravity: { min: 0.4, max: 0.8, step: 0.05 },
  jump: { min: 6, max: 9, step: 0.5 },
  sway: { min: 0, max: 60, step: 5 },
};

/** True when a single jump rises higher than the gap leaves room for. */
export function jumpExceedsGap({ gap, gravity, jump }: World): boolean {
  return jump ** 2 / (2 * gravity) > gap - 2 * WORLD.ballRadius;
}
