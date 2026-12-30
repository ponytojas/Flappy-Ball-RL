import { useLoop, useSnapshot } from '../app/useStore';

export function Notice() {
  const { store } = useLoop();
  const { notice } = useSnapshot();
  return (
    <output>
      {notice && (
        <span className="notice">
          {notice.text}
          {notice.action === 'undo' && (
            <button type="button" onClick={() => store.undo()}>
              Undo
            </button>
          )}
          {notice.action === 'keep' && (
            <button type="button" onClick={() => store.keepGuest()}>
              Keep
            </button>
          )}
          <button type="button" onClick={() => store.dismissNotice()}>
            Dismiss
          </button>
        </span>
      )}
    </output>
  );
}
