import { type Champion, isBetter, type SavedChampion } from '../engine/champion';
import { DEFAULT_SETTINGS, type Settings, TICKS_PER_SECOND, type World } from '../engine/config';
import { createCourse } from '../engine/course';
import { worldOf } from '../engine/levels';
import { unpackGenomes } from '../engine/network';
import {
  clearStoredChampion,
  loadRecords,
  loadStoredChampion,
  loadView,
  parseChampion,
  type ParseResult,
  recordKey,
  serializeChampion,
  storeChampion,
  storeRecords,
  storeView,
  type View,
} from '../engine/persist';
import { type Pilot, Race } from '../engine/race';
import { decodeChampion, encodeChampion, isChampionLink } from '../engine/share';
import { createTrainingRaces } from '../engine/trainer';
import type { ClientFactory } from './client';
import { type Lane, type Round, Session } from './session';

export type Mode = 'train' | 'watch' | 'play';
export const SPEEDS = [1, 4, 16, 'max'] as const;
export type Speed = (typeof SPEEDS)[number];
export type FlightEvent = 'jump' | 'pipe' | 'crash';

export interface Notice {
  readonly text: string;
  readonly action?: 'undo' | 'keep';
}

/** Everything React renders. The simulation itself stays outside React. */
export interface Snapshot {
  readonly mode: Mode;
  readonly running: boolean;
  readonly speed: Speed;
  readonly view: View;
  /** The decision map depends on the fall speed, so it only makes sense in slow motion. */
  readonly canShowMap: boolean;
  readonly settings: Settings;
  readonly level: number;
  readonly generation: number;
  /** True while the level on screen has just been unlocked. */
  readonly isNewLevel: boolean;
  /** True at Max speed, where the stage shows only the best agent so far. */
  readonly isShowcase: boolean;
  readonly alive: number;
  readonly total: number;
  readonly pipe: number;
  readonly lanes: readonly Lane[];
  readonly shownLane: number;
  readonly champion: Champion | null;
  readonly isMastered: boolean;
  /** False when the saved champion is a different, better one. */
  readonly isChampionSaved: boolean;
  /** The pilot in Watch and Play, or null when there is none yet. */
  readonly pilot: Champion | null;
  /** Generation picked for Watch and Play, or null for the champion. */
  readonly pick: number | null;
  readonly isGuest: boolean;
  readonly matchPhase: 'ready' | 'flying' | 'over';
  readonly record: number | null;
  readonly isNewRecord: boolean;
  readonly notice: Notice | null;
}

const TICK_MS = 1000 / TICKS_PER_SECOND;
const FRAME_BUDGET_MS = 10;
const LONGEST_FRAME_MS = 100;
/** Pause after the last crash, so it can be seen. */
const HOLD_MS = 800;
const NEW_LEVEL_TICKS = 240;
const MATCH_PIPES = 200;

/** Pilot 0 is the network. In Play, pilot 1 is the person. */
export const NETWORK_PILOT = 0;
export const HUMAN = 1;

interface Replay {
  readonly round: Round;
  races: Race[];
  course: number;
}

const sameWorld = (a: SavedChampion, b: SavedChampion) =>
  a.champion.level === b.champion.level &&
  JSON.stringify(worldOf(a.settings, a.champion.level)) ===
    JSON.stringify(worldOf(b.settings, b.champion.level));

export class Store {
  readonly #createClient: ClientFactory;
  #session: Session;
  #replaced: Session | null = null;
  #stored: SavedChampion | null;
  #guest: SavedChampion | null = null;

  #mode: Mode = 'train';
  #running = false;
  #speed: Speed = 1;
  #view: View = loadView();
  #notice: Notice | null = null;
  #shownLane = 0;
  #pick: number | null = null;

  #replay: Replay | null = null;
  #showcase: Race | null = null;
  #match: Race | null = null;
  #placeholder: Race;
  #matchPhase: Snapshot['matchPhase'] = 'ready';
  #records = loadRecords();
  #isNewRecord = false;
  #jumpQueued = false;
  #pendingMs = 0;
  #holdMs = 0;
  #followed = 0;

  #snapshot: Snapshot;
  readonly #listeners = new Set<() => void>();
  readonly #flightListeners = new Set<(event: FlightEvent) => void>();

  constructor(createClient: ClientFactory, hash = '') {
    this.#createClient = createClient;
    this.#stored = loadStoredChampion();
    this.#session = this.#createSession(
      this.#stored?.settings ?? DEFAULT_SETTINGS,
      this.#stored?.champion ?? null,
    );
    this.#placeholder = this.#createPlaceholder();
    this.#session.request(true);
    if (isChampionLink(hash)) this.#openGuest(decodeChampion(hash));
    this.#snapshot = this.#createSnapshot();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Jumps, pipes and crashes of the pilot being followed, at normal speed only. */
  onFlight(listener: (event: FlightEvent) => void): () => void {
    this.#flightListeners.add(listener);
    return () => this.#flightListeners.delete(listener);
  }

  getSnapshot = (): Snapshot => this.#snapshot;

  /** Publish the current state to React. */
  publish(): void {
    this.#snapshot = this.#createSnapshot();
    for (const listener of this.#listeners) listener();
  }

  // What the stage shows

  get race(): Race {
    if (this.#match) return this.#match;
    if (this.#showcase) return this.#showcase;
    if (!this.#replay) return this.#placeholder;
    const { races } = this.#replay;
    if (races[this.#replay.course].finished) {
      const next = races.findIndex((race) => !race.finished);
      if (next !== -1) this.#replay.course = next;
    }
    return races[this.#replay.course];
  }

  /** Race time plus the pause at the end, so falling agents keep falling during it. */
  get stageTick(): number {
    return this.race.tick + this.#holdMs / TICK_MS;
  }

  /**
   * The agent whose network and trail are shown. It is kept until it crashes, so the view
   * does not jump around. Optimizers list proven candidates first, so the first survivor
   * is usually a good one.
   */
  get followed(): number {
    if (this.#match || this.#showcase) return NETWORK_PILOT;
    const { alive } = this.race;
    if (!alive[this.#followed]) {
      const survivor = alive.indexOf(1);
      if (survivor !== -1) this.#followed = survivor;
    }
    return this.#followed;
  }

  // Actions

  setMode(mode: Mode): void {
    if (mode !== 'train' && !this.#pilot) return;
    this.#mode = mode;
    this.#pendingMs = 0;
    this.#match = null;
    this.#holdMs = 0;
    if (mode === 'train') {
      this.#pick = null;
      if (this.#guest) this.#closeGuest();
    } else {
      this.#newMatch();
    }
    this.publish();
  }

  setSpeed(speed: Speed): void {
    this.#speed = speed;
    this.#pendingMs = 0;
    if (speed !== 'max') this.#showcase = null;
    this.publish();
  }

  setView(change: Partial<View>): void {
    this.#view = { ...this.#view, ...change };
    storeView(this.#view);
    this.publish();
  }

  /** Choose which algorithm of a race is shown, at the same moment of the same generation. */
  showLane(lane: number): void {
    if (lane === this.#shownLane) return;
    this.#shownLane = lane;
    this.#showcase = null;
    this.#followed = 0;
    if (this.#replay) {
      const { tick } = this.race;
      const races = this.#createRaces(this.#replay.round);
      for (const race of races) while (race.tick < tick && !race.finished) race.step();
      this.#replay = { ...this.#replay, races, course: 0 };
    }
    if (this.#match) {
      this.#pick = null;
      this.#newMatch();
    }
    this.publish();
  }

  /** Fly the best agent of a generation, or the champion when null. */
  pickGeneration(pick: number | null): void {
    this.#pick = pick;
    if (this.#mode !== 'train') this.#newMatch();
    this.publish();
  }

  toggleRunning(): void {
    this.#running = !this.#running;
    this.publish();
  }

  /** The single main control: flap in Play, start or pause in Train. */
  press(): void {
    if (this.#mode === 'train') this.toggleRunning();
    if (this.#mode !== 'play') return;
    if (this.#matchPhase === 'over') this.#newMatch();
    this.#matchPhase = 'flying';
    this.#jumpQueued = true;
    this.publish();
  }

  restart(settings: Settings = this.#session.settings): void {
    this.#replaceSession(settings, null, 'Training restarted with new random agents.');
  }

  undo(): void {
    if (!this.#replaced) return;
    this.#session.dispose();
    this.#installSession(this.#replaced);
    this.#replaced = null;
    this.#notice = null;
    const { champion, settings } = this.#session;
    if (champion) {
      this.#store({ champion, settings });
    } else {
      this.#stored = null;
      clearStoredChampion();
    }
    this.publish();
  }

  dismissNotice(): void {
    if (this.#guest) {
      this.setMode('train');
      return;
    }
    this.#notice = null;
    this.#replaced?.dispose();
    this.#replaced = null;
    this.publish();
  }

  /** Make the champion from a link the current one. */
  keepGuest(): void {
    const guest = this.#guest;
    if (guest) this.#adopt(guest, 'Champion kept.');
  }

  /** Show a champion from a link without touching the training or the saved champion. */
  openLink(hash: string): void {
    if (!isChampionLink(hash)) return;
    this.#openGuest(decodeChampion(hash));
    this.publish();
  }

  exportChampion(): string | null {
    const { champion, settings } = this.#session;
    return champion && serializeChampion({ champion, settings });
  }

  /** The champion as a URL fragment. */
  shareChampion(): string | null {
    const { champion, settings } = this.#session;
    return champion && encodeChampion({ champion, settings });
  }

  importChampion(json: string): void {
    const result = parseChampion(json);
    if (result.ok) {
      this.#adopt(result.value, 'Champion imported.');
      return;
    }
    this.#notice = { text: `Could not import. ${result.error}` };
    this.publish();
  }

  // Simulation

  /**
   * Advance by real time, so the speed does not depend on the display's refresh rate.
   * Returns false when nothing on screen changed.
   */
  advance(elapsedMs: number): boolean {
    const elapsed = Math.min(elapsedMs, LONGEST_FRAME_MS);
    if (this.#mode !== 'train') return this.#advanceMatch(elapsed);
    if (!this.#running) return this.#prepareReplay();
    if (this.#speed === 'max') return this.#advanceShowcase(elapsed);

    this.#session.request(true);
    const isHolding = this.#replay?.races.every((race) => race.finished);
    if (isHolding) {
      this.#holdMs += elapsed;
      if (this.#speed === 16 || this.#holdMs >= HOLD_MS) this.#finishReplay();
      return true;
    }
    if (!this.#replay && !this.#prepareReplay()) return false;
    this.#runTicks(elapsed * this.#speed, () => {
      const { race } = this;
      if (this.#speed === 1) this.#listen(race, this.followed, () => this.#stepReplay());
      else this.#stepReplay();
    });
    return true;
  }

  #runTicks(milliseconds: number, tick: () => void): void {
    const deadline = performance.now() + FRAME_BUDGET_MS;
    this.#pendingMs += milliseconds;
    while (this.#pendingMs >= TICK_MS) {
      this.#pendingMs -= TICK_MS;
      tick();
      // A slow device runs slower instead of falling further and further behind.
      if (performance.now() > deadline) this.#pendingMs = 0;
    }
  }

  #stepReplay(): void {
    for (const race of this.#replay?.races ?? []) race.step();
  }

  /** Put the next round on stage. Rounds trained at Max have nothing to replay. */
  #prepareReplay(): boolean {
    if (this.#replay || this.#showcase) return false;
    let round = this.#session.take();
    while (round && !round[0].candidates) {
      this.#commit(round);
      round = this.#session.take();
    }
    if (!round) return false;
    this.#replay = { round, races: this.#createRaces(round), course: 0 };
    this.#followed = 0;
    this.#holdMs = 0;
    return true;
  }

  #createRaces(round: Round): Race[] {
    const { generation, level, candidates } = round[this.#shownLane];
    const genomes = candidates ? unpackGenomes(candidates) : [];
    return createTrainingRaces(this.#session.settings, level, generation, genomes);
  }

  #finishReplay(): void {
    if (this.#replay) this.#commit(this.#replay.round);
    this.#replay = null;
    this.#holdMs = 0;
    this.#pendingMs = 0;
  }

  /** At Max, training runs ahead while the stage flies the latest best agent. */
  #advanceShowcase(elapsed: number): boolean {
    this.#finishReplay();
    const round = this.#session.take();
    if (round) this.#commit(round);
    this.#session.request(false);
    if (this.#showcase?.finished) {
      this.#holdMs += elapsed;
      if (this.#holdMs < HOLD_MS) return true;
      this.#showcase = null;
      this.#holdMs = 0;
    }
    const latest = this.#session.lanes[this.#shownLane].history.at(-1);
    if (!latest) return false;
    this.#showcase ??= this.#createMatch(latest.level, [latest.genome]);
    const race = this.#showcase;
    this.#runTicks(elapsed, () => this.#listen(race, NETWORK_PILOT, () => race.step()));
    return true;
  }

  #commit(round: Round): void {
    const before = this.#session.champion;
    this.#session.commit(round);
    const { champion, settings } = this.#session;
    if (!champion || champion === before) return;
    const saved = { champion, settings };
    if (this.#shouldStore(saved)) this.#store(saved);
  }

  // Watch and Play

  get #pilot(): Champion | null {
    if (this.#guest) return this.#guest.champion;
    if (this.#pick === null) return this.#session.champion;
    const { algorithm, history } = this.#session.lanes[this.#shownLane];
    const record = history[this.#pick - 1];
    return record ? { ...record, algorithm } : this.#session.champion;
  }

  #createMatch(level: number, pilots: Pilot[]): Race {
    const world = this.#worldOf(level);
    const seed = Math.floor(Math.random() * 2 ** 32);
    return new Race(world, createCourse(seed, MATCH_PIPES, world), pilots);
  }

  #worldOf(level: number): World {
    return worldOf(this.#guest?.settings ?? this.#session.settings, level);
  }

  #newMatch(): void {
    const pilot = this.#pilot;
    if (!pilot) return;
    const isPlay = this.#mode === 'play';
    this.#match = this.#createMatch(pilot.level, isPlay ? [pilot.genome, null] : [pilot.genome]);
    this.#matchPhase = isPlay ? 'ready' : 'flying';
    this.#jumpQueued = false;
    this.#isNewRecord = false;
    this.#pendingMs = 0;
    this.#holdMs = 0;
  }

  #advanceMatch(elapsed: number): boolean {
    const match = this.#match;
    if (!match || this.#matchPhase === 'ready') return false;
    if (this.#matchPhase === 'over') {
      if (this.#holdMs >= HOLD_MS) return false;
      this.#holdMs += elapsed;
      return true;
    }
    if (match.finished) {
      this.#holdMs += elapsed;
      if (this.#holdMs >= HOLD_MS) this.#newMatch();
      return true;
    }
    const speed = this.#mode === 'play' ? 1 : this.#speed;
    const factor = speed === 'max' ? 16 : speed;
    const tracked = this.#mode === 'play' ? HUMAN : NETWORK_PILOT;
    const step = () => {
      match.step(this.#jumpQueued);
      this.#jumpQueued = false;
    };
    this.#runTicks(elapsed * factor, () => {
      if (this.#matchPhase === 'over') return;
      if (factor === 1) this.#listen(match, tracked, step);
      else step();
      if (this.#mode === 'play' && (match.finished || !match.alive[HUMAN])) this.#endMatch(match);
    });
    return true;
  }

  #endMatch(match: Race): void {
    this.#matchPhase = 'over';
    const { level = 0 } = this.#pilot ?? {};
    const key = recordKey(level, match.world);
    const pipes = match.pipes[HUMAN];
    if (pipes > (this.#records[key] ?? 0)) {
      this.#records = { ...this.#records, [key]: pipes };
      this.#isNewRecord = true;
      storeRecords(this.#records);
    }
    this.publish();
  }

  /** Run a step and announce what it did to one pilot. */
  #listen(race: Race, pilot: number, step: () => void): void {
    const wasAlive = race.alive[pilot];
    const pipes = race.pipes[pilot];
    step();
    if (!wasAlive) return;
    if (!race.alive[pilot]) this.#announce('crash');
    else if (race.pipes[pilot] > pipes) this.#announce('pipe');
    else if (race.vy[pilot] === -race.world.jump) this.#announce('jump');
  }

  #announce(event: FlightEvent): void {
    for (const listener of this.#flightListeners) listener(event);
  }

  // Sessions and champions

  #createSession(settings: Settings, champion: Champion | null): Session {
    return new Session(settings, champion, this.#createClient, () => {
      this.#running = false;
      this.#notice = { text: 'Training stopped because of an error. Restart to try again.' };
      this.publish();
    });
  }

  #adopt(saved: SavedChampion, text: string): void {
    this.#store(saved);
    this.#replaceSession(saved.settings, saved.champion, text);
  }

  #replaceSession(settings: Settings, champion: Champion | null, text: string): void {
    const previous = this.#session;
    if (this.#replay) previous.giveBack(this.#replay.round);
    this.#replaced?.dispose();
    this.#replaced = null;
    this.#installSession(this.#createSession(settings, champion));
    if (previous.generations > 0 || previous.champion) {
      this.#replaced = previous;
      this.#notice = { text, action: 'undo' };
    } else {
      previous.dispose();
      this.#notice = null;
    }
    this.publish();
  }

  #installSession(session: Session): void {
    this.#session = session;
    this.#guest = null;
    this.#mode = 'train';
    this.#match = null;
    this.#replay = null;
    this.#showcase = null;
    this.#shownLane = 0;
    this.#pick = null;
    this.#followed = 0;
    this.#pendingMs = 0;
    this.#holdMs = 0;
    this.#placeholder = this.#createPlaceholder();
    session.request(this.#speed !== 'max');
  }

  /** The empty course shown until the first agents arrive. */
  #createPlaceholder(): Race {
    const session = this.#session;
    const level = session.nextLevel(0);
    return createTrainingRaces(session.settings, level, session.generations + 1, [])[0];
  }

  #openGuest(result: ParseResult): void {
    if (!result.ok) {
      this.#notice = { text: `Could not open the shared champion. ${result.error}` };
      return;
    }
    this.#guest = result.value;
    this.#pick = null;
    this.#mode = 'watch';
    this.#newMatch();
    this.#notice = {
      text: 'You are watching a shared champion. Keep it to make it yours.',
      action: 'keep',
    };
  }

  #closeGuest(): void {
    this.#guest = null;
    this.#notice = null;
  }

  /** Neither a restarted run nor a custom course may overwrite a better level champion. */
  #shouldStore(next: SavedChampion): boolean {
    const stored = this.#stored;
    if (!stored) return true;
    if (stored.settings.course !== next.settings.course) return next.settings.course === 'levels';
    if (!sameWorld(stored, next) && next.settings.course === 'custom') return true;
    return isBetter(next.champion, stored.champion);
  }

  #store(saved: SavedChampion): void {
    this.#stored = saved;
    if (storeChampion(saved) || this.#notice) return;
    this.#notice = {
      text: 'This browser is blocking storage. Export the champion to keep it.',
    };
  }

  #createSnapshot(): Snapshot {
    const { race } = this;
    const session = this.#session;
    const isTraining = this.#mode === 'train';
    const pilot = this.#pilot;
    const isShowcase = isTraining && this.#showcase !== null;
    const last = session.lanes[this.#shownLane].history.at(-1);
    const shown = this.#replay?.round[this.#shownLane] ?? (isShowcase ? last : undefined);
    const trainingLevel = shown?.level ?? session.nextLevel(this.#shownLane);
    const level = isTraining ? trainingLevel : (pilot?.level ?? 0);
    const record = this.#records[recordKey(level, race.world)] ?? null;
    return {
      mode: this.#mode,
      running: this.#running,
      speed: this.#speed,
      view: this.#view,
      canShowMap: isTraining
        ? !this.#running || this.#speed === 1
        : this.#mode === 'play' || this.#speed === 1,
      settings: session.settings,
      level,
      generation: shown?.generation ?? session.generations + 1,
      isNewLevel:
        isTraining &&
        !isShowcase &&
        last !== undefined &&
        last.level < level &&
        race.tick < NEW_LEVEL_TICKS,
      isShowcase,
      alive: race.aliveCount,
      total: race.pilots.length,
      pipe: this.#mode === 'play' ? race.pipes[HUMAN] : race.nextPipe,
      lanes: session.lanes,
      shownLane: this.#shownLane,
      champion: session.champion,
      isMastered: session.isMastered,
      isChampionSaved: this.#stored?.champion.genome === session.champion?.genome,
      pilot,
      pick: this.#pick,
      isGuest: this.#guest !== null,
      matchPhase: this.#matchPhase,
      record,
      isNewRecord: this.#isNewRecord,
      notice: this.#notice,
    };
  }
}
