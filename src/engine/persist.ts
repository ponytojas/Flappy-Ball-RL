import { measureChampion, type SavedChampion } from './champion';
import {
  type Algorithm,
  ALGORITHMS,
  DEFAULT_SETTINGS,
  POPULATION_RANGE,
  type Range,
  SEED_RANGE,
  type Settings,
  type World,
  WORLD_RANGES,
} from './config';
import { CUSTOM_LEVEL, LAST_LEVEL } from './levels';
import { WEIGHT_COUNT } from './network';

const VERSION = 3;
const STORAGE_KEY = 'flappy-ball.champion';

/** Version 2 networks had four inputs and no gap speed. */
const V2 = { version: 2, inputs: 4, hidden: 4, weights: 25 } as const;

export type ParseResult =
  | { readonly ok: true; readonly value: SavedChampion }
  | { readonly ok: false; readonly error: string };

export function serializeChampion({ champion, settings }: SavedChampion): string {
  const { genome, algorithm, generation, level } = champion;
  return JSON.stringify(
    { version: VERSION, algorithm, generation, level, settings, weights: Array.from(genome) },
    null,
    2,
  );
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isInRange = (value: unknown, { min, max }: Range): value is number =>
  typeof value === 'number' && value >= min && value <= max;

const isInteger = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && isInRange(value, { min, max, step: 1 });

const isAlgorithm = (value: unknown): value is Algorithm =>
  ALGORITHMS.some((algorithm) => algorithm === value);

export function parseWorld(value: unknown): World | null {
  if (!isRecord(value)) return null;
  const world: Record<keyof World, number> = { ...DEFAULT_SETTINGS.world };
  for (const key of Object.keys(world) as (keyof World)[]) {
    const field = value[key];
    if (!isInRange(field, WORLD_RANGES[key])) return null;
    world[key] = field;
  }
  return world;
}

function parseSettings(value: unknown): Settings | null {
  if (!isRecord(value)) return null;
  const { algorithm, population, seed, course } = value;
  const world = parseWorld(value.world);
  if (!world || (course !== 'levels' && course !== 'custom')) return null;
  if (!isAlgorithm(algorithm) && algorithm !== 'all') return null;
  if (!isInteger(population, POPULATION_RANGE.min, POPULATION_RANGE.max)) return null;
  // Two algorithms split the population into equal halves.
  if (population % 2 !== 0 || !isInteger(seed, SEED_RANGE.min, SEED_RANGE.max)) return null;
  return { algorithm, population, seed, course, world };
}

/** Bring a version 2 file up to date. The new input gets weight 0, so it flies the same. */
function upgrade(data: Record<string, unknown>): Record<string, unknown> {
  const { weights, settings } = data;
  if (data.version !== V2.version || !isRecord(settings) || !isRecord(settings.world)) return data;
  if (!Array.isArray(weights) || weights.length !== V2.weights) return data;

  const upgraded: unknown[] = [];
  for (let h = 0; h < V2.hidden; h++) {
    const start = h * (V2.inputs + 1);
    const bias = start + V2.inputs;
    upgraded.push(...weights.slice(start, bias), 0, weights[bias]);
  }
  upgraded.push(...weights.slice(V2.hidden * (V2.inputs + 1)));

  const world = { ...settings.world, sway: 0 };
  const defaults = DEFAULT_SETTINGS.world;
  const isDefault = (Object.keys(defaults) as (keyof World)[]).every(
    (key) => (world as Record<string, unknown>)[key] === defaults[key],
  );
  return {
    ...data,
    version: VERSION,
    weights: upgraded,
    level: isDefault ? 1 : CUSTOM_LEVEL,
    settings: { ...settings, world, course: isDefault ? 'levels' : 'custom' },
  };
}

/** Check untrusted fields and measure the champion again. Shared by files and links. */
export function validateChampion(fields: Record<string, unknown>): ParseResult {
  const { weights, algorithm, generation, level } = fields;
  if (
    !Array.isArray(weights) ||
    weights.length !== WEIGHT_COUNT ||
    !weights.every((weight) => Number.isFinite(weight))
  ) {
    return { ok: false, error: `The champion needs exactly ${WEIGHT_COUNT} numeric weights.` };
  }
  const settings = parseSettings(fields.settings);
  const lowest = settings?.course === 'levels' ? 1 : CUSTOM_LEVEL;
  const highest = settings?.course === 'levels' ? LAST_LEVEL : CUSTOM_LEVEL;
  if (
    !settings ||
    !isAlgorithm(algorithm) ||
    !isInteger(generation, 1, 1e9) ||
    !isInteger(level, lowest, highest)
  ) {
    return { ok: false, error: 'The champion has missing or out-of-range settings.' };
  }
  const genome = Float32Array.from(weights);
  const champion = measureChampion({ genome, algorithm, generation, level }, settings);
  return { ok: true, value: { champion, settings } };
}

/** Parse a saved or exported champion. */
export function parseChampion(json: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, error: 'The file is not valid JSON.' };
  }
  const current = isRecord(data) ? upgrade(data) : null;
  if (current?.version !== VERSION) {
    return { ok: false, error: 'The file is not a champion this version can read.' };
  }
  return validateChampion(current);
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Returns false when the browser refuses to store it. */
function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export const storeChampion = (saved: SavedChampion): boolean =>
  write(STORAGE_KEY, serializeChampion(saved));

export function clearStoredChampion(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage is unavailable, so there is nothing to clear.
  }
}

export function loadStoredChampion(): SavedChampion | null {
  const json = read(STORAGE_KEY);
  if (!json) return null;
  const result = parseChampion(json);
  return result.ok ? result.value : null;
}

const RECORDS_KEY = 'flappy-ball.records';

/** Personal bests in Play, one per level or custom world. */
export type Records = Record<string, number>;

export function recordKey(level: number, world: World): string {
  if (level !== CUSTOM_LEVEL) return `level-${level}`;
  return `custom-${Object.keys(DEFAULT_SETTINGS.world)
    .map((key) => world[key as keyof World])
    .join('-')}`;
}

export function loadRecords(): Records {
  try {
    const data: unknown = JSON.parse(read(RECORDS_KEY) ?? '{}');
    if (!isRecord(data)) return {};
    return Object.fromEntries(
      Object.entries(data).filter((entry): entry is [string, number] =>
        isInteger(entry[1], 0, 1e6),
      ),
    );
  } catch {
    return {};
  }
}

export const storeRecords = (records: Records): boolean =>
  write(RECORDS_KEY, JSON.stringify(records));

const VIEW_KEY = 'flappy-ball.view';

export interface View {
  readonly allAgents: boolean;
  readonly decisionMap: boolean;
  readonly sound: boolean;
}

export const DEFAULT_VIEW: View = { allAgents: true, decisionMap: false, sound: false };

export function loadView(): View {
  try {
    const data: unknown = JSON.parse(read(VIEW_KEY) ?? '{}');
    if (!isRecord(data)) return DEFAULT_VIEW;
    const pick = (key: keyof View) =>
      typeof data[key] === 'boolean' ? data[key] : DEFAULT_VIEW[key];
    return {
      allAgents: pick('allAgents'),
      decisionMap: pick('decisionMap'),
      sound: pick('sound'),
    };
  } catch {
    return DEFAULT_VIEW;
  }
}

export const storeView = (view: View): boolean => write(VIEW_KEY, JSON.stringify(view));
