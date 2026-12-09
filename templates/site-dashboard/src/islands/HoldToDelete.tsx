import { useEffect, useRef, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { Icon } from '../components/Icon.js';

const HOLD = '1.5s';

/**
 * Island: the hold-to-confirm button. The CSS fills it while the button is pressed or while data-holding is set;
 * the action runs when the fill ends, so a quick click does nothing. Enter starts the hold, Space works through :active.
 */
export default island('HoldToDelete', function HoldToDelete({ label, hint, done }: { readonly label: string; readonly hint: string; readonly done: string }) {
  const button = useRef<HTMLButtonElement>(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    const el = button.current;
    if (!el) return;
    const onEnd = (event: AnimationEvent) => {
      if (event.pseudoElement !== '::before') return;
      setStatus(done);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        el.dataset['holding'] = '';
      }
    };
    const onRelease = () => delete el.dataset['holding'];
    el.addEventListener('animationend', onEnd as EventListener);
    el.addEventListener('keydown', onKeyDown);
    el.addEventListener('keyup', onRelease);
    el.addEventListener('blur', onRelease);
    return () => {
      el.removeEventListener('animationend', onEnd as EventListener);
      el.removeEventListener('keydown', onKeyDown);
      el.removeEventListener('keyup', onRelease);
      el.removeEventListener('blur', onRelease);
    };
  }, [done]);

  return (
    <div class="flex flex-wrap items-center gap-3">
      <button ref={button} class="btn btn-danger hold-confirm" type="button" style={{ '--hold': HOLD }} aria-describedby="hold-hint">
        <Icon name="trash" />
        {label}
      </button>
      <p class="hint" id="hold-hint">
        {hint}
      </p>
      <p class="sr-only" role="status">
        {status}
      </p>
    </div>
  );
});
