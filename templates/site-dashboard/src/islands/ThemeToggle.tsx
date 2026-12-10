import { useEffect, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { Icon } from '../components/Icon.js';

const KEY = 'theme';

/** Light or dark, saved in localStorage. The head script already applied the saved choice before paint. */
export default island('ThemeToggle', function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.getAttribute('data-theme') === 'dark');
  }, []);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
    try {
      localStorage.setItem(KEY, next ? 'dark' : 'light');
    } catch {
      // Storage can be blocked; the theme still changes for this visit.
    }
  };

  return (
    <button class="btn btn-ghost btn-icon" type="button" onClick={toggle} aria-pressed={dark} aria-label="Dark theme">
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
});
