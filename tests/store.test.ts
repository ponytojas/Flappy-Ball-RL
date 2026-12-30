import { beforeEach, describe, expect, it } from 'vitest';
import { type ClientFactory, createInlineClient } from '../src/app/client';
import { HUMAN, Store } from '../src/app/store';
import { DEFAULT_SETTINGS } from '../src/engine/config';

const FRAME = 1000 / 60;
const SMALL = { ...DEFAULT_SETTINGS, population: 50 };

function createStore(hash?: string): Store {
  const store = new Store(createInlineClient, hash);
  // The smaller population keeps these tests fast.
  if (!store.getSnapshot().champion) store.restart(SMALL);
  return store;
}

function frames(store: Store, count: number, ms = FRAME): void {
  for (let i = 0; i < count; i++) store.advance(ms);
  store.publish();
}

/** Train at full speed until this many generations are finished. */
function train(store: Store, generations: number): void {
  if (!store.getSnapshot().running) store.toggleRunning();
  store.setSpeed('max');
  while (store.getSnapshot().lanes[0].history.length < generations) frames(store, 1);
}

/** Watch at 16x until this many generations are finished. */
function replay(store: Store, generations: number): void {
  if (!store.getSnapshot().running) store.toggleRunning();
  store.setSpeed(16);
  while (store.getSnapshot().lanes[0].history.length < generations) frames(store, 1);
}

/** How far the first generation gets after some frames of a given length. */
const distance = (count: number, ms: number) => {
  const store = createStore();
  store.toggleRunning();
  frames(store, count, ms);
  return store.race.scrollX;
};

beforeEach(() => localStorage.clear());

describe('time', () => {
  it('covers the same distance on 60 Hz and 120 Hz displays', () => {
    const difference = Math.abs(distance(21, FRAME) - distance(42, FRAME / 2));
    expect(difference).toBeLessThanOrEqual(DEFAULT_SETTINGS.world.scrollSpeed);
  });

  it('shows the first agents but does not move them while paused', () => {
    const store = createStore();
    frames(store, 3);
    expect(store.race.pilots).toHaveLength(50);
    expect(store.race.scrollX).toBe(0);
  });

  it('learns the same whether it is watched or runs at full speed', () => {
    const watched = createStore();
    const fast = createStore();
    replay(watched, 3);
    train(fast, 3);
    expect(watched.getSnapshot().lanes[0].history.slice(0, 3)).toEqual(
      fast.getSnapshot().lanes[0].history.slice(0, 3),
    );
  });

  it('does not finish a generation by changing the speed while paused', () => {
    const store = createStore();
    frames(store, 1);
    store.setSpeed('max');
    frames(store, 5);
    expect(store.getSnapshot()).toMatchObject({ generation: 1, champion: null });
  });

  it('hides a result until its generation has been shown', () => {
    const store = createStore();
    store.toggleRunning();
    frames(store, 5);
    expect(store.getSnapshot()).toMatchObject({ generation: 1, champion: null });
  });
});

describe('settings', () => {
  it('changes speed and view without touching the training', () => {
    const store = createStore();
    train(store, 2);
    const { lanes } = store.getSnapshot();
    store.setSpeed(4);
    store.setView({ allAgents: false });
    expect(store.getSnapshot()).toMatchObject({ running: true, speed: 4, lanes });
  });

  it('undoes a restart in the middle of a replay without losing a generation', () => {
    const store = createStore();
    replay(store, 2);
    frames(store, 3);
    const { champion, lanes } = store.getSnapshot();
    store.restart({ ...SMALL, algorithm: 'all' });
    expect(store.getSnapshot().lanes).toHaveLength(4);
    expect(store.getSnapshot().champion).toBeNull();

    store.undo();
    expect(store.getSnapshot()).toMatchObject({ champion, lanes, settings: SMALL });
    replay(store, 4);
    const generations = store.getSnapshot().lanes[0].history.map(({ generation }) => generation);
    expect(generations.slice(0, 4)).toEqual([1, 2, 3, 4]);
  });

  it('stops and explains itself when a trainer fails', () => {
    const failures: (() => void)[] = [];
    const createClient: ClientFactory = (_, { onError }) => {
      failures.push(onError);
      return { run: () => undefined, dispose: () => undefined };
    };
    const store = new Store(createClient);
    store.toggleRunning();
    failures[0]();
    expect(store.getSnapshot().running).toBe(false);
    expect(store.getSnapshot().notice?.text).toContain('Training stopped');
  });
});

describe('race of algorithms', () => {
  it('advances every lane together and keeps the moment when switching', () => {
    const store = createStore();
    store.restart({ ...SMALL, algorithm: 'all' });
    train(store, 2);
    store.setSpeed(1);
    frames(store, 30);
    const { tick } = store.race;
    const { pilots } = store.race;
    store.showLane(2);
    expect(store.getSnapshot().lanes.map(({ history }) => history.length)).toEqual(
      Array.from({ length: 4 }, () => store.getSnapshot().lanes[0].history.length),
    );
    // All lanes start from the same random agents, so compare whole populations.
    expect(store.race.pilots).not.toEqual(pilots);
    expect(store.race.tick).toBe(tick);
  });
});

describe('champion', () => {
  it('is restored in a new session', () => {
    const store = createStore();
    train(store, 3);
    expect(createStore().getSnapshot().champion).toEqual(store.getSnapshot().champion);
  });

  it('is not overwritten in storage by a worse run or a custom course', () => {
    const store = createStore();
    train(store, 8);
    const best = store.getSnapshot().champion;
    store.restart();
    train(store, 1);
    store.restart({ ...SMALL, course: 'custom' });
    train(store, 2);
    expect(store.getSnapshot().isChampionSaved).toBe(false);
    const restored = createStore().getSnapshot().champion;
    expect(restored?.level).toBeGreaterThanOrEqual(best?.level ?? 1);
  });

  it('explains a failed import and keeps everything else', () => {
    const store = createStore();
    train(store, 2);
    const { champion } = store.getSnapshot();
    store.importChampion('nope');
    expect(store.getSnapshot().notice?.text).toContain('not valid JSON');
    expect(store.getSnapshot().champion).toBe(champion);
  });

  it('from a link is only watched until it is kept', () => {
    const author = createStore();
    train(author, 4);
    const link = author.shareChampion() ?? '';
    localStorage.clear();

    const visitor = new Store(createInlineClient, link);
    expect(visitor.getSnapshot()).toMatchObject({ mode: 'watch', isGuest: true, champion: null });
    expect(createStore().getSnapshot().champion).toBeNull();

    visitor.keepGuest();
    expect(visitor.getSnapshot()).toMatchObject({ mode: 'train', isGuest: false });
    expect(visitor.getSnapshot().champion?.genome).toEqual(author.getSnapshot().champion?.genome);
    expect(createStore().getSnapshot().champion).not.toBeNull();
  });

  it('from a damaged link explains the problem', () => {
    const store = new Store(createInlineClient, '#champion=abc');
    expect(store.getSnapshot()).toMatchObject({ mode: 'train', isGuest: false });
    expect(store.getSnapshot().notice?.text).toContain('damaged');
  });
});

describe('watch and play', () => {
  it('are unavailable without a pilot', () => {
    const store = createStore();
    store.setMode('play');
    expect(store.getSnapshot().mode).toBe('train');
  });

  it('fly the best agent of the chosen generation on its own level', () => {
    const store = createStore();
    train(store, 6);
    store.setMode('watch');
    store.pickGeneration(2);
    const record = store.getSnapshot().lanes[0].history[1];
    expect(store.getSnapshot().pilot).toMatchObject({ generation: 2, level: record.level });
    expect(store.race.pilots[0]).toBe(record.genome);
  });

  it('wait for the first press, end when the person crashes, and restart', () => {
    const store = createStore();
    train(store, 2);
    store.setMode('play');
    expect(store.getSnapshot().matchPhase).toBe('ready');
    expect(store.advance(FRAME)).toBe(false);

    store.press();
    frames(store, 300);
    expect(store.getSnapshot()).toMatchObject({ matchPhase: 'over', record: null });

    store.press();
    expect(store.getSnapshot().matchPhase).toBe('flying');
  });

  it('remember the personal best of the level', () => {
    const store = createStore();
    train(store, 2);
    store.setMode('play');
    store.press();
    // Fly by hand: flap whenever the ball drops below the middle of the next gap.
    for (let i = 0; i < 2000 && store.race.pipes[HUMAN] < 2; i++) {
      if (store.race.y[HUMAN] > store.race.gapY + 25) store.press();
      store.advance(FRAME);
    }
    while (store.race.alive[HUMAN]) store.advance(FRAME);
    store.publish();
    const { record, isNewRecord, level } = store.getSnapshot();
    expect(record).toBeGreaterThanOrEqual(2);
    expect(isNewRecord).toBe(true);
    expect(JSON.parse(localStorage.getItem('flappy-ball.records') ?? '{}')).toEqual({
      [`level-${level}`]: record,
    });
  });
});

it('announces jumps and crashes at normal speed only', () => {
  const store = createStore();
  const events: string[] = [];
  store.onFlight((event) => events.push(event));
  replay(store, 1);
  expect(events).toEqual([]);

  store.setMode('play');
  store.press();
  frames(store, 300);
  expect(events[0]).toBe('jump');
  expect(events.at(-1)).toBe('crash');
});
