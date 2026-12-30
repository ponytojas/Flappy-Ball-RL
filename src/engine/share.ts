import type { SavedChampion } from './champion';
import { ALGORITHMS, DEFAULT_SETTINGS, type World } from './config';
import { CUSTOM_LEVEL } from './levels';
import { WEIGHT_COUNT } from './network';
import { type ParseResult, validateChampion } from './persist';

const VERSION = 1;
const HEADER_BYTES = 8;
const WORLD_KEYS = Object.keys(DEFAULT_SETTINGS.world) as (keyof World)[];
const PREFIX = '#champion=';

/**
 * A champion as a URL fragment, which browsers never send to the server. Layout: version,
 * algorithm, level, unused byte, generation (uint32), the custom world if any, the weights.
 */
export function encodeChampion({ champion, settings }: SavedChampion): string {
  const world = champion.level === CUSTOM_LEVEL ? WORLD_KEYS.map((key) => settings.world[key]) : [];
  const numbers = [...world, ...champion.genome];
  const view = new DataView(new ArrayBuffer(HEADER_BYTES + numbers.length * 4));
  view.setUint8(0, VERSION);
  view.setUint8(1, ALGORITHMS.indexOf(champion.algorithm));
  view.setUint8(2, champion.level);
  view.setUint32(4, champion.generation);
  numbers.forEach((value, i) => view.setFloat32(HEADER_BYTES + i * 4, value));
  const binary = String.fromCharCode(...new Uint8Array(view.buffer));
  return PREFIX + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export const isChampionLink = (hash: string): boolean => hash.startsWith(PREFIX);

const DAMAGED: ParseResult = { ok: false, error: 'The link is incomplete or damaged.' };

export function decodeChampion(hash: string): ParseResult {
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    const text = hash.slice(PREFIX.length).replaceAll('-', '+').replaceAll('_', '/');
    bytes = Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
  } catch {
    return DAMAGED;
  }
  if (bytes.length < HEADER_BYTES || bytes[0] !== VERSION) return DAMAGED;
  const view = new DataView(bytes.buffer);
  const level = view.getUint8(2);
  const worldSize = level === CUSTOM_LEVEL ? WORLD_KEYS.length : 0;
  if (bytes.length !== HEADER_BYTES + (worldSize + WEIGHT_COUNT) * 4) return DAMAGED;

  const numbers = Array.from({ length: worldSize + WEIGHT_COUNT }, (_, i) =>
    view.getFloat32(HEADER_BYTES + i * 4),
  );
  const algorithm = ALGORITHMS[view.getUint8(1)];
  // Float32 cannot hold 0.55 exactly; two decimals restore every value the sliders allow.
  const world = Object.fromEntries(
    WORLD_KEYS.map((key, i) => [key, Math.round(numbers[i] * 100) / 100]),
  );
  return validateChampion({
    weights: numbers.slice(worldSize),
    algorithm,
    level,
    generation: view.getUint32(4),
    settings: {
      ...DEFAULT_SETTINGS,
      algorithm,
      ...(level === CUSTOM_LEVEL && { course: 'custom', world }),
    },
  });
}
