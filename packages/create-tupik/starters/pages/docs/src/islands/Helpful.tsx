import { useEffect, useState } from 'preact/hooks';
import { island } from '@tupik/pages';

type Answer = 'yes' | 'no';

const storageKey = (slug: string): string => 'tupik-docs-feedback:' + slug;

function readAnswer(slug: string): Answer | null {
  try {
    const saved = localStorage.getItem(storageKey(slug));
    return saved === 'yes' || saved === 'no' ? saved : null;
  } catch {
    return null; // storage can be blocked: the buttons still work for this visit
  }
}

function saveAnswer(slug: string, answer: Answer): void {
  try {
    localStorage.setItem(storageKey(slug), answer);
  } catch {
    /* storage can be blocked */
  }
}

const THANKS: Record<Answer, string> = {
  yes: 'Thanks. Glad the page helped.',
  no: 'Thanks. Tell us what was missing, or suggest an edit.',
};

/** Island: "Was this page helpful?" Remembers the answer per page. A "no" offers an edit link. Props are public JSON. */
function Helpful({ slug, editHref }: { readonly slug: string; readonly editHref: string }) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  useEffect(() => setAnswer(readAnswer(slug)), [slug]);

  const choose = (next: Answer) => {
    setAnswer(next);
    saveAnswer(slug, next);
  };

  return (
    <section class="card card-muted card-compact" aria-labelledby="helpful-title">
      <div class="card-body stack stack-sm">
        <p id="helpful-title" class="font-semibold">
          Was this page helpful?
        </p>
        <div class="cluster">
          <button type="button" class="btn btn-sm" aria-pressed={answer === 'yes' ? 'true' : 'false'} onClick={() => choose('yes')}>
            Yes
          </button>
          <button type="button" class="btn btn-sm" aria-pressed={answer === 'no' ? 'true' : 'false'} onClick={() => choose('no')}>
            No
          </button>
        </div>
        {answer !== null && (
          <p class="text-sm text-muted" role="status">
            {THANKS[answer]}{' '}
            {answer === 'no' && <a href={editHref}>Edit this page</a>}
          </p>
        )}
      </div>
    </section>
  );
}

export default island('Helpful', Helpful);
