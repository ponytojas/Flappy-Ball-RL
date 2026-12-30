import { Trainer } from '../engine/trainer';
import type { TrainerMessage } from './client';

let trainer: Trainer | null = null;

self.addEventListener('message', ({ data }: MessageEvent<TrainerMessage>) => {
  if (data.type === 'start') {
    trainer = new Trainer(data.settings);
    return;
  }
  const report = trainer?.runGeneration(data.withCandidates);
  if (!report) return;
  const transfer = report.candidates ? [report.candidates.buffer] : [];
  self.postMessage(report, { transfer });
});
