import { useEffect, useState } from 'preact/hooks';
import { island } from '@tupik/pages';

/** Island: the share of the article (`id="article"`) scrolled past, as a bar fixed to the top edge. */
function ReadingProgress() {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const article = document.getElementById('article');
    if (article === null) return;
    const update = () => {
      const total = article.offsetHeight - window.innerHeight;
      const passed = window.scrollY - article.offsetTop;
      const share = total <= 0 ? 100 : (passed / total) * 100;
      setValue(Math.round(Math.min(100, Math.max(0, share))));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return (
    <div class="progress reading-progress" role="progressbar" aria-label="Reading progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} style={{ '--value': `${value}%` }} />
  );
}

export default island('ReadingProgress', ReadingProgress);
