import { useEffect } from 'react';
import { type Loop, LoopContext } from '../app/useStore';
import { isChampionLink } from '../engine/share';
import { Champion } from './Champion';
import { LearningChart } from './LearningChart';
import { NetworkView } from './NetworkView';
import { Notice } from './Notice';
import { SettingsPanel } from './SettingsPanel';
import { playSound } from './sound';
import { Stage } from './Stage';
import { Header } from './Status';
import { Transport } from './Transport';

/** Controls that already use Space themselves. Radios do not, once chosen. */
const USES_SPACE = 'button, [role="button"], select, summary, a, input:not([type="radio"])';

/** Once a link is kept, dismissed or rejected, a reload must not open it again. */
function clearLink(): void {
  if (!isChampionLink(window.location.hash)) return;
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
}

export function App({ loop }: { loop: Loop }) {
  const { store } = loop;

  useEffect(() => loop.start(), [loop]);

  useEffect(
    () =>
      store.onFlight((event) => {
        if (store.getSnapshot().view.sound) playSound(event);
      }),
    [store],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      if (event.target instanceof Element && event.target.closest(USES_SPACE)) return;
      event.preventDefault();
      if (!event.repeat) store.press();
    };
    const onHashChange = () => {
      store.openLink(window.location.hash);
      clearUnusedLink();
    };
    const clearUnusedLink = () => {
      if (!store.getSnapshot().isGuest) clearLink();
    };
    clearUnusedLink();
    const unsubscribe = store.subscribe(clearUnusedLink);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      unsubscribe();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [store]);

  return (
    <LoopContext value={loop}>
      <Header />
      <main>
        <Stage />
        <Transport />
        <Notice />
        <NetworkView />
        <section className="section" aria-labelledby="learning-title">
          <Champion />
          <LearningChart />
        </section>
        <SettingsPanel />
      </main>
    </LoopContext>
  );
}
