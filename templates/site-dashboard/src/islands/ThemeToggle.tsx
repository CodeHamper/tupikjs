import { useEffect, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { Icon } from '../components/Icon.js';
import { isDark, onSystemTheme, toggleTheme } from '../theme.js';

/** Light or dark, saved in localStorage. The head script already applied the saved choice before paint. */
export default island('ThemeToggle', function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const toggle = () => setDark(toggleTheme());

  useEffect(() => {
    const sync = () => setDark(isDark());
    sync();
    // The command palette has the same action: tk:command carries the data-value of the chosen option.
    const onCommand = (event: Event) => {
      if (event instanceof CustomEvent && event.detail?.value === 'theme') toggle();
    };
    document.addEventListener('tk:command', onCommand);
    const stop = onSystemTheme(sync);
    return () => {
      document.removeEventListener('tk:command', onCommand);
      stop();
    };
  }, []);

  return (
    <button class="btn btn-ghost btn-icon" type="button" onClick={toggle} aria-pressed={dark} aria-label="Dark theme">
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
});
