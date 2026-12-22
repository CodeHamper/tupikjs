import { useEffect, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { Icon } from '../components/Icon.js';

const KEY = 'theme';

const isDark = (): boolean => document.documentElement.getAttribute('data-theme') === 'dark';

/** Light or dark, saved in localStorage. The head script already applied the saved choice before paint. */
export default island('ThemeToggle', function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(isDark());
    // The command palette has the same action: tk:command carries the data-value of the chosen option.
    const onCommand = (event: Event) => {
      if (event instanceof CustomEvent && event.detail?.value === 'theme') toggle();
    };
    document.addEventListener('tk:command', onCommand);
    return () => document.removeEventListener('tk:command', onCommand);
  }, []);

  const toggle = () => {
    const next = !isDark();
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
