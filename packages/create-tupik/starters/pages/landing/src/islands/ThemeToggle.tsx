import { useEffect, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { Icon } from '../components/Icon.js';

const KEY = 'tupik-theme';

/** Island: switches the page between the light and dark theme and remembers the choice in localStorage. */
function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === 'dark');
  }, []);
  const toggle = () => {
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* no storage: the choice lasts for this page only */
    }
    setDark(!dark);
  };
  return (
    <button type="button" class="btn btn-ghost btn-icon" aria-pressed={dark} aria-label="Dark theme" onClick={toggle}>
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
}

export default island('ThemeToggle', ThemeToggle);
