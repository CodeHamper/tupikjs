import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';

const ANSWERS: readonly string[] = ['Yes', 'No'];

/** Island: "Was this page helpful?" with a thank-you after a click. Props are public JSON. */
function Helpful({ page }: { readonly page: string }) {
  const [answer, setAnswer] = useState<string | null>(null);
  if (answer !== null) return <p class="text-muted">Thanks for the feedback on {page}.</p>;
  return (
    <div class="cluster">
      <span class="text-muted">Was this page helpful?</span>
      {ANSWERS.map((label) => (
        <button key={label} type="button" class="btn btn-sm" onClick={() => setAnswer(label)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export default island('Helpful', Helpful);
