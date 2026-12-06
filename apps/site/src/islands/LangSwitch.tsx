import { useEffect, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { DEFAULT_LANG, LANG_QUERY_PARAM, LANG_STORAGE_KEY } from '@site-data/i18n';
import type { Lang } from '@site-data/i18n';

function normalize(value: string | null): Lang | null {
  if (!value) return null;
  const lang = value.toLowerCase();
  if (lang === 'pt' || lang === 'pt-br' || lang === 'pt_br') return 'pt-BR';
  if (lang === 'en' || lang === 'en-us') return 'en';
  return null;
}

function apply(lang: Lang, updateUrl: boolean): void {
  const root = document.documentElement;
  root.lang = lang;
  root.dataset.lang = lang;
  const title = lang === 'en' ? root.dataset.titleEn : root.dataset.titlePt;
  const description = lang === 'en' ? root.dataset.descriptionEn : root.dataset.descriptionPt;
  if (title) document.title = title;
  if (description) document.querySelector('meta[name="description"]')?.setAttribute('content', description);
  for (const button of document.querySelectorAll<HTMLElement>('[data-set-lang]')) {
    button.setAttribute('aria-pressed', String(button.dataset.setLang === lang));
  }
  if (!updateUrl) return;
  const url = new URL(location.href);
  if (lang === DEFAULT_LANG) url.searchParams.delete(LANG_QUERY_PARAM);
  else url.searchParams.set(LANG_QUERY_PARAM, lang);
  history.replaceState(null, '', url);
}

function LangSwitch() {
  const [lang, setLang] = useState<Lang>(DEFAULT_LANG);

  useEffect(() => {
    const chosen =
      normalize(new URLSearchParams(location.search).get(LANG_QUERY_PARAM)) ??
      normalize(localStorage.getItem(LANG_STORAGE_KEY)) ??
      DEFAULT_LANG;
    setLang(chosen);
    apply(chosen, false);
  }, []);

  const choose = (next: Lang) => {
    setLang(next);
    localStorage.setItem(LANG_STORAGE_KEY, next);
    apply(next, true);
  };

  return (
    <div class="lang-switch" role="group" aria-label="Language" data-aria-en="Language" data-aria-pt="Idioma">
      <button class="lang-switch__btn" type="button" data-set-lang="en" aria-pressed={lang === 'en'} onClick={() => choose('en')}>
        EN
      </button>
      <button
        class="lang-switch__btn"
        type="button"
        data-set-lang="pt-BR"
        aria-pressed={lang === 'pt-BR'}
        onClick={() => choose('pt-BR')}
      >
        PT
      </button>
    </div>
  );
}

export default island('LangSwitch', LangSwitch, { hydrate: 'load' });
