import type { Snapshot } from '../app/store';
import { useSnapshot } from '../app/useStore';
import { describeLevel, levelName } from './labels';

const pipes = (count: number) => `${count} ${count === 1 ? 'pipe' : 'pipes'}`;

function trainingPrompt({ running, lanes, isNewLevel, isShowcase, level, speed }: Snapshot) {
  if (isShowcase) return 'Training runs ahead. You are watching its best agent so far.';
  if (isNewLevel) return `Level ${level}: ${describeLevel(level)}.`;
  if (running && speed === 'max' && lanes[0].history.length === 0) return 'Training…';
  if (running || lanes[0].history.length > 0) return null;
  return 'Every agent starts with a random brain. Press Start to see who survives.';
}

function matchPrompt({ matchPhase, pipe, isNewRecord, record }: Snapshot) {
  if (matchPhase === 'ready') return 'You are the pink ball. Press Space or tap to fly.';
  if (matchPhase !== 'over') return null;
  const comparison = record && !isNewRecord ? ` Your best here is ${record}.` : '';
  const result = isNewRecord ? `New personal best: ${pipes(pipe)}.` : `You cleared ${pipes(pipe)}.`;
  return `${result}${comparison} Press Space or tap to try again.`;
}

export function Header() {
  const { mode, level, generation, alive, total, pipe, isShowcase, record } = useSnapshot();
  return (
    <header className="top">
      <h1>Flappy-Ball RL</h1>
      <p>
        <strong>{levelName(level)}</strong>{' '}
        {mode === 'train' && (
          <>
            <span>Generation {generation}</span>{' '}
            {!isShowcase && total > 0 && (
              <span>
                {alive} of {total} flying
              </span>
            )}{' '}
          </>
        )}
        <span>{pipes(pipe)}</span>{' '}
        {mode === 'play' && record !== null && <span>Best {record}</span>}
      </p>
    </header>
  );
}

export function StagePrompt() {
  const snapshot = useSnapshot();
  let prompt = null;
  if (snapshot.mode === 'train') prompt = trainingPrompt(snapshot);
  if (snapshot.mode === 'play') prompt = matchPrompt(snapshot);
  return <output className="stage-prompt">{prompt}</output>;
}
