import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';

/** Interactive island; hydrated on the client only on pages that render it, once it scrolls into view. */
function Counter() {
  const [count, setCount] = useState(0);
  return (
    <div class="cluster">
      <button class="btn btn-primary" type="button" onClick={() => setCount(count + 1)}>
        Count: {count}
      </button>
      <button class="btn" type="button" onClick={() => setCount(0)}>
        Reset
      </button>
    </div>
  );
}

export default island('Counter', Counter, { hydrate: 'visible' });
