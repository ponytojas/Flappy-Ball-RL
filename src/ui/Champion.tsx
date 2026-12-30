import { Link } from 'lucide-react';
import { useState } from 'react';
import { useLoop, useSnapshot } from '../app/useStore';
import { TEST_COURSES, TEST_PIPES } from '../engine/config';
import { LAST_LEVEL, PASS_PIPES } from '../engine/levels';
import { ALGORITHM_LABELS } from './labels';

export function Champion() {
  const { champion, isMastered } = useSnapshot();
  if (!champion) {
    return (
      <header className="lead">
        <h2 id="learning-title">No champion yet</h2>
        <p>The first one is chosen when generation 1 ends.</p>
      </header>
    );
  }
  const { pipes, generation, algorithm, level, genome } = champion;
  const result = `${Number(pipes.toFixed(1))} of ${TEST_PIPES} pipes`;
  let title = `The champion clears ${result}`;
  if (level > 0) title = `The champion clears ${result} on level ${level}`;
  if (isMastered) title = `All ${LAST_LEVEL} levels mastered`;

  return (
    <header className="lead">
      <h2 id="learning-title">{title}</h2>
      <p>
        {ALGORITHM_LABELS[algorithm].name}, generation {generation}. Average over {TEST_COURSES}{' '}
        test courses that are never used for training.
        {level > 0 && !isMastered && ` It takes ${PASS_PIPES} to pass a level.`}
      </p>
      <CopyLink key={`${level}-${generation}-${genome[0]}`} />
    </header>
  );
}

function CopyLink() {
  const { store } = useLoop();
  const [state, setState] = useState<{ link: string; copied: boolean } | null>(null);

  const copy = async () => {
    const hash = store.shareChampion();
    if (!hash) return;
    const link = new URL(hash, window.location.href).href;
    try {
      await navigator.clipboard.writeText(link);
      setState({ link, copied: true });
    } catch {
      setState({ link, copied: false });
    }
  };

  return (
    <p className="actions">
      <button type="button" onClick={copy}>
        <Link aria-hidden />
        Copy link to champion
      </button>
      <output className="hint">{state?.copied && 'Link copied.'}</output>
      {state && !state.copied && (
        <label className="copy-fallback">
          The browser blocked the clipboard. Copy the link from here:
          <input type="text" readOnly value={state.link} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </p>
  );
}
