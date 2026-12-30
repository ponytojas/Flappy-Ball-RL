import { type Champion, championFrom, isBetter } from '../engine/champion';
import { type Algorithm, ALGORITHMS, type Settings } from '../engine/config';
import { firstLevel, LAST_LEVEL } from '../engine/levels';
import type { GenerationReport } from '../engine/trainer';
import type { ClientFactory, TrainerClient } from './client';

/** What is remembered of a finished generation: enough to plot it and to fly its best agent. */
export type GenerationRecord = Omit<GenerationReport, 'candidates'>;

export interface Lane {
  readonly algorithm: Algorithm;
  readonly history: readonly GenerationRecord[];
}

/** One report per lane, all for the same generation. */
export type Round = readonly GenerationReport[];

/** Rounds requested ahead, so training does not wait for the screen. */
const LOOKAHEAD = 2;

/**
 * One training run: a trainer per algorithm, advancing generation by generation together.
 * Finished rounds wait in a queue until they are committed, which is when they become part
 * of the visible history.
 */
export class Session {
  readonly settings: Settings;
  lanes: readonly Lane[];
  champion: Champion | null;
  readonly #clients: TrainerClient[];
  readonly #queues: GenerationReport[][];
  #returned: Round | null = null;
  #requested = 0;
  #taken = 0;

  constructor(
    settings: Settings,
    champion: Champion | null,
    createClient: ClientFactory,
    onError: () => void,
  ) {
    this.settings = settings;
    this.champion = champion;
    const algorithms = settings.algorithm === 'all' ? ALGORITHMS : [settings.algorithm];
    this.lanes = algorithms.map((algorithm) => ({ algorithm, history: [] }));
    this.#queues = algorithms.map(() => []);
    this.#clients = algorithms.map((algorithm, i) =>
      createClient(
        { ...settings, algorithm },
        { onReport: (report) => this.#queues[i].push(report), onError },
      ),
    );
  }

  get generations(): number {
    return this.lanes[0].history.length;
  }

  /** Whether some algorithm has passed the last level. */
  get isMastered(): boolean {
    const { champion } = this;
    return champion !== null && champion.level === LAST_LEVEL && champion.passed;
  }

  /** Level the next generation of a lane will fly. */
  nextLevel(lane: number): number {
    const last = this.lanes[lane].history.at(-1);
    if (!last) return firstLevel(this.settings);
    return last.passed && last.level > 0 ? Math.min(LAST_LEVEL, last.level + 1) : last.level;
  }

  /** Keep the trainers busy without running far ahead of what has been taken. */
  request(withCandidates: boolean): void {
    while (this.#requested - this.#taken < LOOKAHEAD) {
      this.#requested++;
      for (const client of this.#clients) client.run(withCandidates);
    }
  }

  /** The next round, once every lane has finished it. */
  take(): Round | null {
    if (this.#returned) {
      const round = this.#returned;
      this.#returned = null;
      return round;
    }
    if (this.#queues.some((queue) => queue.length === 0)) return null;
    this.#taken++;
    return this.#queues.map((queue) => queue.shift()).filter((report) => report !== undefined);
  }

  /** Put back a round that was taken but never committed. */
  giveBack(round: Round): void {
    this.#returned = round;
  }

  commit(round: Round): void {
    this.lanes = this.lanes.map(({ algorithm, history }, i) => {
      const { candidates: _, ...record } = round[i];
      const contender = championFrom(round[i], algorithm);
      if (isBetter(contender, this.champion)) this.champion = contender;
      return { algorithm, history: [...history, record] };
    });
  }

  dispose(): void {
    for (const client of this.#clients) client.dispose();
  }
}
