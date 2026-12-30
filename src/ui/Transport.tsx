import { Pause, Play, RotateCcw } from 'lucide-react';
import { type Mode, type Speed, SPEEDS } from '../app/store';
import { useLoop, useSnapshot } from '../app/useStore';
import { GenerationPicker } from './GenerationPicker';
import { Segmented } from './Segmented';
import { ViewMenu } from './ViewMenu';

const MODES: readonly { value: Mode; label: string }[] = [
  { value: 'train', label: 'Train' },
  { value: 'watch', label: 'Watch' },
  { value: 'play', label: 'Play' },
];

const speedKey = (speed: Speed) => String(speed);
const SPEED_OPTIONS = SPEEDS.map((speed) => ({
  value: speedKey(speed),
  label: speed === 'max' ? 'Max' : `${speed}×`,
}));

export function Transport() {
  const { store } = useLoop();
  const { mode, running, speed, pilot, lanes } = useSnapshot();
  const start = lanes[0].history.length === 0 ? 'Start' : 'Resume';

  return (
    <div className="transport">
      <Segmented
        legend="Mode"
        options={MODES}
        value={mode}
        onChange={(next) => store.setMode(next)}
        disabled={(value) => value !== 'train' && !pilot}
        describedBy={pilot ? undefined : 'mode-hint'}
      />
      {!pilot && (
        <span id="mode-hint" className="hint">
          Watch and Play need a first generation.
        </span>
      )}
      <div className="transport-actions">
        {mode === 'train' && (
          <>
            <button type="button" className="primary" onClick={() => store.toggleRunning()}>
              {running ? <Pause aria-hidden /> : <Play aria-hidden />}
              {running ? 'Pause' : start}
            </button>
            <button type="button" onClick={() => store.restart()}>
              <RotateCcw aria-hidden />
              Restart
            </button>
          </>
        )}
        {mode !== 'play' && (
          <Segmented
            legend="Speed"
            options={SPEED_OPTIONS}
            value={speedKey(speed)}
            onChange={(key) => store.setSpeed(SPEEDS.find((s) => speedKey(s) === key) ?? 1)}
          />
        )}
        <ViewMenu />
      </div>
      <GenerationPicker />
    </div>
  );
}
