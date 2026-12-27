import { useEffect, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { Icon } from '../components/Icon.js';
import { isDark, onSystemTheme, toggleTheme } from '../theme.js';

/** Island: switches the page between the light and dark theme and remembers the choice in localStorage. */
function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const sync = () => setDark(isDark());
    sync();
    return onSystemTheme(sync);
  }, []);
  return (
    <button type="button" class="btn btn-ghost btn-icon" aria-pressed={dark} aria-label="Dark theme" onClick={() => setDark(toggleTheme())}>
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
}

export default island('ThemeToggle', ThemeToggle);
