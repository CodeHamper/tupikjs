import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';

type CopyState = 'idle' | 'copied' | 'failed';

/** Island: copies the address of the page. The only script a post ships with the reading bar. */
function CopyLink() {
  const [state, setState] = useState<CopyState>('idle');
  const copy = () => {
    if (!navigator.clipboard) {
      setState('failed');
      return;
    }
    navigator.clipboard.writeText(window.location.href).then(
      () => setState('copied'),
      () => setState('failed'),
    );
  };
  return (
    <div class="cluster">
      <button type="button" class="btn btn-soft btn-sm" onClick={copy}>
        {state === 'copied' ? 'Link copied' : 'Copy link'}
      </button>
      <span class="text-sm text-muted" role="status" aria-live="polite">
        {state === 'failed' ? 'Copying failed. Copy the address from the browser bar.' : ''}
      </span>
    </div>
  );
}

export default island('CopyLink', CopyLink);
