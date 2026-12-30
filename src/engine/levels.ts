import type { Settings, World } from './config';

/** Mean pipes on the test courses, out of TEST_PIPES, needed to pass a level. */
export const PASS_PIPES = 45;

const level = (gap: number, scrollSpeed: number, sway = 0): World => ({
  gap,
  scrollSpeed,
  sway,
  spacing: 300,
  gravity: 0.5,
  jump: 8,
});

/** Narrower and faster first, then a wider gap that starts to move. */
export const LEVELS: readonly World[] = [
  level(140, 2),
  level(130, 2.5),
  level(120, 3),
  level(110, 3),
  level(100, 3),
  level(120, 3, 20),
  level(120, 3, 35),
  level(120, 3, 45),
  level(120, 3, 52),
  level(120, 3, 60),
];

export const LAST_LEVEL = LEVELS.length;

/** Level number used for custom worlds, which have no ladder. */
export const CUSTOM_LEVEL = 0;

export const firstLevel = ({ course }: Settings): number =>
  course === 'levels' ? 1 : CUSTOM_LEVEL;

export function worldOf(settings: Settings, levelNumber: number): World {
  return levelNumber === CUSTOM_LEVEL ? settings.world : LEVELS[levelNumber - 1];
}
