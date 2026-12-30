import type { FlightEvent } from '../app/store';

interface Tone {
  readonly type: OscillatorType;
  readonly from: number;
  readonly to: number;
  readonly seconds: number;
  readonly volume: number;
}

const TONES: Record<FlightEvent, Tone> = {
  jump: { type: 'sine', from: 340, to: 460, seconds: 0.07, volume: 0.05 },
  pipe: { type: 'triangle', from: 660, to: 880, seconds: 0.14, volume: 0.08 },
  crash: { type: 'triangle', from: 190, to: 60, seconds: 0.25, volume: 0.14 },
};

let context: AudioContext | null = null;

export function playSound(event: FlightEvent): void {
  context ??= new AudioContext();
  // Browsers suspend audio until the page is clicked; skip sounds rather than queue them.
  if (context.state !== 'running') {
    void context.resume();
    return;
  }
  const { type, from, to, seconds, volume } = TONES[event];
  const start = context.currentTime;
  const end = start + seconds;
  const oscillator = new OscillatorNode(context, { type, frequency: from });
  const gain = new GainNode(context, { gain: volume });
  oscillator.frequency.exponentialRampToValueAtTime(to, end);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(end);
}
