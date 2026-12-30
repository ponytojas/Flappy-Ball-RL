import { useId } from 'react';
import { useLoop, useSnapshot } from '../app/useStore';
import { levelName } from './labels';

/** The timeline: fly, or fly against, the best agent of any generation of this run. */
export function GenerationPicker() {
  const { store } = useLoop();
  const { mode, pilot, pick, lanes, shownLane, isGuest } = useSnapshot();
  const id = useId();
  if (mode === 'train' || !pilot || isGuest) return null;

  const { length } = lanes[shownLane].history;
  const who = pick === null ? 'Champion' : 'Best agent';
  return (
    <div className="picker">
      <label htmlFor={id}>
        {mode === 'play' ? 'Opponent: ' : ''}
        <b>
          {who} of generation {pilot.generation}
        </b>
        , {levelName(pilot.level).toLowerCase()}
      </label>
      {length > 1 ? (
        <input
          id={id}
          type="range"
          min={1}
          max={length}
          value={Math.min(pilot.generation, length)}
          onChange={(event) => store.pickGeneration(event.target.valueAsNumber)}
        />
      ) : (
        <span className="hint">Train more generations to choose between them.</span>
      )}
      <button type="button" disabled={pick === null} onClick={() => store.pickGeneration(null)}>
        Champion
      </button>
      {length > 1 && <span className="hint">Past generations are kept until you reload.</span>}
    </div>
  );
}
