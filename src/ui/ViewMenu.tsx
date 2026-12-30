import { useEffect, useRef } from 'react';
import { useLoop, useSnapshot } from '../app/useStore';
import type { View } from '../engine/persist';

const OPTIONS: readonly { key: keyof View; label: string; hint?: string }[] = [
  { key: 'allAgents', label: 'All agents' },
  {
    key: 'decisionMap',
    label: 'Decision map',
    hint: 'Yellow marks where the outlined agent would jump. Shown at 1× and while paused.',
  },
  { key: 'sound', label: 'Sound', hint: 'Plays at normal speed.' },
];

export function ViewMenu() {
  const { store } = useLoop();
  const { view } = useSnapshot();
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (event: Event) => {
      const menu = ref.current;
      if (!menu?.open) return;
      if (event instanceof KeyboardEvent) {
        if (event.key !== 'Escape') return;
        menu.querySelector('summary')?.focus();
      } else if (event.target instanceof Node && menu.contains(event.target)) {
        return;
      }
      menu.open = false;
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);

  return (
    <details className="menu" ref={ref}>
      <summary>View</summary>
      <div className="menu-panel">
        {OPTIONS.map(({ key, label, hint }) => (
          <div key={key}>
            <label className="check">
              <input
                type="checkbox"
                checked={view[key]}
                aria-describedby={hint && `view-${key}`}
                onChange={(event) => store.setView({ [key]: event.target.checked })}
              />
              {label}
            </label>
            {hint && (
              <p className="hint" id={`view-${key}`}>
                {hint}
              </p>
            )}
          </div>
        ))}
      </div>
    </details>
  );
}
