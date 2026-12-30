import { type GenerationReport, Trainer, type TrainerSettings } from '../engine/trainer';

export type TrainerMessage =
  | { readonly type: 'start'; readonly settings: TrainerSettings }
  | { readonly type: 'run'; readonly withCandidates: boolean };

/** Runs generations of one trainer, in order, wherever it lives. */
export interface TrainerClient {
  run(withCandidates: boolean): void;
  dispose(): void;
}

export interface ClientEvents {
  readonly onReport: (report: GenerationReport) => void;
  readonly onError: () => void;
}

export type ClientFactory = (settings: TrainerSettings, events: ClientEvents) => TrainerClient;

/** Trains in a Web Worker, so the interface stays responsive at any speed. */
export const createWorkerClient: ClientFactory = (settings, { onReport, onError }) => {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const send = (message: TrainerMessage) => worker.postMessage(message);
  worker.addEventListener('message', (event: MessageEvent<GenerationReport>) =>
    onReport(event.data),
  );
  worker.addEventListener('error', onError);
  send({ type: 'start', settings });
  return {
    run: (withCandidates) => send({ type: 'run', withCandidates }),
    dispose: () => worker.terminate(),
  };
};

/** Trains right here and reports before `run` returns. Used by the tests. */
export const createInlineClient: ClientFactory = (settings, { onReport }) => {
  const trainer = new Trainer(settings);
  return {
    run: (withCandidates) => onReport(trainer.runGeneration(withCandidates)),
    dispose: () => undefined,
  };
};
