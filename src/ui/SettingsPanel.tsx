import { Download, Upload } from 'lucide-react';
import { type ChangeEvent, useId, useRef, useState } from 'react';
import { useLoop, useSnapshot } from '../app/useStore';
import {
  ALGORITHMS,
  jumpExceedsGap,
  POPULATION_RANGE,
  type Range,
  SEED_RANGE,
  TEST_PIPES,
  type Settings,
  type World,
  WORLD_RANGES,
} from '../engine/config';
import { LAST_LEVEL, PASS_PIPES } from '../engine/levels';
import { ALGORITHM_LABELS } from './labels';
import { Segmented } from './Segmented';

const WORLD_LABELS: Record<keyof World, string> = {
  gap: 'Gap between pipes',
  spacing: 'Distance between pipes',
  scrollSpeed: 'Flight speed',
  gravity: 'Gravity',
  jump: 'Jump strength',
  sway: 'Pipe movement',
};
const COURSES = [
  { value: 'levels', label: 'Levels' },
  { value: 'custom', label: 'Custom' },
] as const;

const WORLD_KEYS = Object.keys(WORLD_LABELS) as (keyof World)[];

export function SettingsPanel() {
  const { settings } = useSnapshot();
  return (
    <details className="settings">
      <summary>Settings</summary>
      {/* A new run (restart, undo, import) resets the draft to what is actually running. */}
      <SettingsForm key={JSON.stringify(settings)} settings={settings} />
      <ChampionFile />
    </details>
  );
}

function SettingsForm({ settings }: { settings: Settings }) {
  const { store } = useLoop();
  const [draft, setDraft] = useState(settings);
  const algorithmId = useId();
  const seedId = useId();
  const isChanged = JSON.stringify(draft) !== JSON.stringify(settings);
  const setWorld = (key: keyof World, value: number) =>
    setDraft({ ...draft, world: { ...draft.world, [key]: value } });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        store.restart(draft);
      }}
    >
      <div className="fields">
        <div className="field">
          <label htmlFor={algorithmId}>Algorithm</label>
          <select
            id={algorithmId}
            value={draft.algorithm}
            onChange={(event) =>
              setDraft({ ...draft, algorithm: event.target.value as Settings['algorithm'] })
            }
          >
            {([...ALGORITHMS, 'all'] as const).map((algorithm) => (
              <option key={algorithm} value={algorithm}>
                {ALGORITHM_LABELS[algorithm].name}
              </option>
            ))}
          </select>
          <p className="hint">{ALGORITHM_LABELS[draft.algorithm].description}</p>
        </div>
        <Slider
          label="Agents per generation"
          range={POPULATION_RANGE}
          value={draft.population}
          onChange={(population) => setDraft({ ...draft, population })}
        />
        <div className="field">
          <label htmlFor={seedId}>Random seed</label>
          <input
            id={seedId}
            type="number"
            required
            {...SEED_RANGE}
            value={Number.isNaN(draft.seed) ? '' : draft.seed}
            onChange={(event) => setDraft({ ...draft, seed: event.target.valueAsNumber })}
          />
          <p className="hint">The same seed repeats the same training.</p>
        </div>
        <div className="field">
          <span>Course</span>
          <Segmented
            legend="Course"
            options={COURSES}
            value={draft.course}
            onChange={(course) => setDraft({ ...draft, course })}
          />
          <p className="hint">
            {draft.course === 'levels'
              ? `${LAST_LEVEL} levels. Agents move up when the best one clears ${PASS_PIPES} of ${TEST_PIPES} test pipes.`
              : 'One fixed world that you design. It has no levels.'}
          </p>
        </div>
        {(draft.course === 'custom' ? WORLD_KEYS : []).map((key) => (
          <Slider
            key={key}
            label={WORLD_LABELS[key]}
            range={WORLD_RANGES[key]}
            value={draft.world[key]}
            onChange={(value) => setWorld(key, value)}
          />
        ))}
      </div>
      {draft.course === 'custom' && jumpExceedsGap(draft.world) && (
        <p className="hint">
          One jump rises higher than the gap, so agents may never learn this world. Widen the gap,
          raise gravity or weaken the jump.
        </p>
      )}
      <p className="actions">
        <button type="submit" className="primary" disabled={!isChanged}>
          Apply and restart
        </button>
        <span className="hint">
          {isChanged
            ? 'Training continues with the old settings until you apply.'
            : 'These are the settings in use.'}
        </span>
      </p>
    </form>
  );
}

interface SliderProps {
  readonly label: string;
  readonly range: Range;
  readonly value: number;
  readonly onChange: (value: number) => void;
}

function Slider({ label, range, value, onChange }: SliderProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>
        {label} <output htmlFor={id}>{value}</output>
      </label>
      <input
        id={id}
        type="range"
        {...range}
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </div>
  );
}

function ChampionFile() {
  const { store } = useLoop();
  const { champion, isChampionSaved } = useSnapshot();
  const inputRef = useRef<HTMLInputElement>(null);

  const download = () => {
    const json = store.exportChampion();
    if (!json) return;
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `flappy-champion-gen-${champion?.generation}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (file) store.importChampion(await file.text());
    input.value = '';
  };

  return (
    <p className="actions">
      <button type="button" onClick={download} disabled={!champion}>
        <Download aria-hidden />
        Export champion
      </button>
      <button type="button" onClick={() => inputRef.current?.click()}>
        <Upload aria-hidden />
        Import champion
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={upload}
        aria-label="Champion file"
      />
      <span className="hint">
        {champion && !isChampionSaved
          ? 'A better or level champion stays saved in this browser. Export this one to keep it.'
          : 'The best champion is also saved in this browser.'}
      </span>
    </p>
  );
}
