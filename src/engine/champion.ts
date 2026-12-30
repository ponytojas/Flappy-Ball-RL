import type { Algorithm, Settings } from './config';
import { worldOf } from './levels';
import type { Genome } from './network';
import { type GenerationReport, judgeGenome } from './trainer';

export interface Champion {
  readonly genome: Genome;
  readonly algorithm: Algorithm;
  readonly generation: number;
  readonly level: number;
  /** Mean pipes cleared on the test courses of its level, out of TEST_PIPES. */
  readonly pipes: number;
  readonly score: number;
  readonly passed: boolean;
}

/** A champion together with the settings that produced it. */
export interface SavedChampion {
  readonly champion: Champion;
  readonly settings: Settings;
}

export function championFrom(report: GenerationReport, algorithm: Algorithm): Champion {
  const { genome, generation, level, pipes, score, passed } = report;
  return { genome, algorithm, generation, level, pipes, score, passed };
}

/** Measure a genome that came from outside instead of trusting its claims. */
export function measureChampion(
  claim: Pick<Champion, 'genome' | 'algorithm' | 'generation' | 'level'>,
  settings: Settings,
): Champion {
  return { ...claim, ...judgeGenome(claim.genome, worldOf(settings, claim.level)) };
}

/** A higher level always wins. Within a level, the test score decides. */
export function isBetter(a: Champion, b: Champion | null): boolean {
  if (!b) return true;
  return a.level === b.level ? a.score > b.score : a.level > b.level;
}
