import type { Algorithm, Settings, World } from '../engine/config';
import { LAST_LEVEL, LEVELS } from '../engine/levels';

export const ALGORITHM_LABELS: Record<
  Settings['algorithm'],
  { name: string; description: string }
> = {
  genetic: {
    name: 'Genetic algorithm',
    description: 'The best agents survive. The rest are mixed from two good parents and mutated.',
  },
  'evolution-strategy': {
    name: 'Evolution strategy',
    description: 'The top fifth survives and fills the population with mutated copies of itself.',
  },
  differential: {
    name: 'Differential evolution',
    description:
      'Half the agents are challenged by a blend of others. Each duel keeps only the winner.',
  },
  'particle-swarm': {
    name: 'Particle swarm',
    description: 'Agents drift towards their own best brain and the best one of the swarm.',
  },
  all: {
    name: 'Race all four',
    description: 'Every algorithm trains on the same courses with the same number of flights.',
  },
};

/** Names short enough to sit at the end of a chart line. */
export const SHORT_NAMES: Record<Algorithm, string> = {
  genetic: 'Genetic',
  'evolution-strategy': 'Strategy',
  differential: 'Differential',
  'particle-swarm': 'Swarm',
};

export const levelName = (level: number): string =>
  level === 0 ? 'Custom course' : `Level ${level} of ${LAST_LEVEL}`;

/** What makes a level harder than the one before. */
export function describeLevel(level: number): string {
  const world: World = LEVELS[level - 1];
  const previous = LEVELS[level - 2];
  if (!previous) return '';
  const changes: string[] = [];
  if (previous.sway === 0 && world.sway > 0) changes.push('the pipes start to move');
  else if (world.sway > previous.sway) changes.push('the pipes move further');
  else if (world.gap < previous.gap) changes.push('narrower gaps');
  if (world.scrollSpeed > previous.scrollSpeed) changes.push('faster flight');
  return changes.join(' and ');
}

/** A number with a real minus sign and fixed decimals. */
export const signed = (value: number, digits = 2): string => {
  const text = Math.abs(value).toFixed(digits);
  return value < 0 && Number(text) !== 0 ? `−${text}` : text;
};
