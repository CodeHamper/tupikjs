import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';

/** Island: the only JavaScript a post page ships. Props are public JSON. */
function LikeButton({ initial }: { readonly initial: number }) {
  const [likes, setLikes] = useState(initial);
  return (
    <button type="button" class="btn btn-soft" onClick={() => setLikes(likes + 1)}>
      Like · {likes}
    </button>
  );
}

export default island('LikeButton', LikeButton);
