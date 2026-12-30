import { beforeEach, describe, expect, it } from 'vitest';
import { measureChampion } from '../src/engine/champion';
import { DEFAULT_SETTINGS } from '../src/engine/config';
import { forward, randomGenome } from '../src/engine/network';
import {
  loadRecords,
  loadStoredChampion,
  loadView,
  parseChampion,
  serializeChampion,
  storeChampion,
  storeRecords,
  storeView,
} from '../src/engine/persist';
import { Rng } from '../src/engine/rng';
import { decodeChampion, encodeChampion } from '../src/engine/share';

const genome = randomGenome(new Rng(1));
const settings = DEFAULT_SETTINGS;
const claim = { genome, algorithm: 'genetic', generation: 3, level: 4 } as const;
const saved = { settings, champion: measureChampion(claim, settings) };
const altered = (changes: object) =>
  JSON.stringify({ ...JSON.parse(serializeChampion(saved)), ...changes });

beforeEach(() => localStorage.clear());

describe('files', () => {
  it('survive a round trip through storage', () => {
    expect(loadStoredChampion()).toBeNull();
    expect(storeChampion(saved)).toBe(true);
    expect(loadStoredChampion()).toEqual(saved);
  });

  it('are measured again instead of trusted', () => {
    const result = parseChampion(altered({ pipes: 50, passed: true }));
    expect(result).toEqual({ ok: true, value: saved });
  });

  it.each([
    ['malformed JSON', '{'],
    ['another version', altered({ version: 1 })],
    ['too few weights', altered({ weights: [1, 2, 3] })],
    ['a non-numeric weight', altered({ weights: Array.from(genome, () => null) })],
    ['an unknown algorithm', altered({ algorithm: 'cma-es' })],
    ['a level that does not exist', altered({ level: 11 })],
    ['an odd population', altered({ settings: { ...settings, population: 151 } })],
    [
      'an impossible world',
      altered({ settings: { ...settings, world: { ...settings.world, scrollSpeed: 0 } } }),
    ],
  ])('are rejected with %s', (_, json) => {
    expect(parseChampion(json).ok).toBe(false);
  });
});

describe('version 2 files', () => {
  const weights = Array.from({ length: 25 }, (_, i) => Math.sin(i));
  const { sway: _, ...world } = settings.world;
  const file = (changes = {}) =>
    JSON.stringify({
      version: 2,
      algorithm: 'genetic',
      generation: 8,
      weights,
      settings: {
        algorithm: 'genetic',
        population: 150,
        seed: 42,
        world: { ...world, ...changes },
      },
    });

  it('load at level 1 and ignore the new input', () => {
    const result = parseChampion(file());
    if (!result.ok) throw new Error(result.error);
    const { champion } = result.value;
    expect(champion.level).toBe(1);

    const hidden = new Float64Array(4);
    const still = forward(champion.genome, Float64Array.of(0.1, 0.2, 0.3, 0.4, 0), hidden);
    const moving = forward(champion.genome, Float64Array.of(0.1, 0.2, 0.3, 0.4, 1), hidden);
    expect(moving).toBe(still);
    // First neuron: four weights and the bias, in their old places.
    const sum = 0.1 * weights[0] + 0.2 * weights[1] + 0.3 * weights[2] + 0.4 * weights[3];
    expect(hidden[0]).toBeCloseTo(Math.tanh(sum + weights[4]));
  });

  it('become a custom course when their world was changed', () => {
    const result = parseChampion(file({ gap: 160 }));
    expect(result).toMatchObject({
      ok: true,
      value: { champion: { level: 0 }, settings: { course: 'custom', world: { gap: 160 } } },
    });
  });
});

describe('links', () => {
  it('carry a level champion', () => {
    expect(decodeChampion(encodeChampion(saved))).toEqual({
      ok: true,
      value: { ...saved, settings: { ...settings, algorithm: 'genetic' } },
    });
  });

  it('carry the world of a custom champion', () => {
    const world = { ...settings.world, gap: 165, gravity: 0.55, sway: 25 };
    const custom = { ...settings, course: 'custom', world } as const;
    const champion = measureChampion({ ...claim, level: 0 }, custom);
    const result = decodeChampion(encodeChampion({ champion, settings: custom }));
    expect(result).toEqual({ ok: true, value: { champion, settings: custom } });
  });

  it('are rejected when damaged', () => {
    const link = encodeChampion(saved);
    expect(decodeChampion(link.slice(0, -6)).ok).toBe(false);
    expect(decodeChampion('#champion=%%%').ok).toBe(false);
    expect(decodeChampion('#champion=').ok).toBe(false);
  });
});

it('remembers records and view options, and ignores damaged ones', () => {
  storeRecords({ 'level-1': 12 });
  storeView({ allAgents: false, decisionMap: true, sound: true });
  expect(loadRecords()).toEqual({ 'level-1': 12 });
  expect(loadView()).toEqual({ allAgents: false, decisionMap: true, sound: true });

  localStorage.setItem('flappy-ball.records', '{"level-1":"many"}');
  localStorage.setItem('flappy-ball.view', '[');
  expect(loadRecords()).toEqual({});
  expect(loadView().sound).toBe(false);
});
