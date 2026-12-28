import { CONSENT_KEY } from './consent-choice.js';
import { escapeHtml } from './render.js';

export { readConsent, writeConsent } from './consent-choice.js';
export type { ConsentChoice } from './consent-choice.js';

/** A third-party script that waits for consent. */
export interface ConsentScriptOptions {
  /** Address of the script. */
  readonly src: string;
  /** Category the visitor grants or refuses, such as `analytics`. Compared as written, case included. */
  readonly category: string;
  /** Run as soon as it arrives. Without it, the scripts loaded together run in document order. */
  readonly async?: boolean;
  /** Copied to the tag. It changes nothing: a script the gate inserts never blocks the parser. */
  readonly defer?: boolean;
  /** Subresource Integrity hash. For another origin it also needs `crossOrigin`. */
  readonly integrity?: string;
  readonly crossOrigin?: string;
  readonly referrerPolicy?: string;
}

/** `escapeHtml`, and the two line separators that end a line in some readers of the markup. */
function attribute(name: string, value: string): string {
  return ` ${name}="${escapeHtml(value).replace(/[\u2028\u2029]/g, (char) => `&#${char.charCodeAt(0)};`)}"`;
}

/** What plain JavaScript may pass for each option. `undefined` counts as absent, `null` does not. */
const OPTION_TYPES: Readonly<Record<keyof ConsentScriptOptions, 'string' | 'boolean'>> = {
  src: 'string',
  category: 'string',
  async: 'boolean',
  defer: 'boolean',
  integrity: 'string',
  crossOrigin: 'string',
  referrerPolicy: 'string',
};

/**
 * An inert `<script type="text/plain">` tag: the browser neither fetches nor runs it. `consentGate` replaces it by a real
 * script once the visitor grants its category. Put it in the head or in the body, anywhere in the document.
 */
export function consentScript(options: ConsentScriptOptions): string {
  for (const [name, type] of Object.entries(OPTION_TYPES)) {
    const value: unknown = options[name as keyof ConsentScriptOptions];
    if (value !== undefined && typeof value !== type) throw new TypeError(`pages: consentScript ${name} must be a ${type}`);
  }
  for (const name of ['src', 'category'] as const) {
    const value: string | undefined = options[name]; // plain JavaScript can leave it out
    if (value === undefined || value.trim() === '') throw new TypeError(`pages: consentScript needs a \`${name}\` that is not empty`);
  }
  let tag = `<script type="text/plain"${attribute('data-consent', options.category)}${attribute('src', options.src)}`;
  if (options.async === true) tag += ' async';
  if (options.defer === true) tag += ' defer';
  if (options.integrity !== undefined) tag += attribute('integrity', options.integrity);
  if (options.crossOrigin !== undefined) tag += attribute('crossorigin', options.crossOrigin);
  if (options.referrerPolicy !== undefined) tag += attribute('referrerpolicy', options.referrerPolicy);
  return `${tag}></script>`;
}

// Written as text, not taken from a function with `toString()`: a bundler would change the code, and with it the hash
// a Content-Security-Policy names. `read` applies the rules of `readConsent`; the tests compare the two.
// - `async = false` comes before the attributes: an inserted script is async by default, which loses the order, and an
//   `async` attribute of the tag turns it on again.
// - The second `stored()` finds the tags the parser had not reached when the gate ran.
const GATE = `(function(d){
function read(){try{var t=localStorage.getItem('${CONSENT_KEY}');if(t==='all'||t==='none')return t;var v=JSON.parse(t);return v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(function(k){return typeof v[k]==='boolean'})?v:null}catch(e){return null}}
function load(ok){d.querySelectorAll('script[type="text/plain"][data-consent][src]').forEach(function(o){if(!ok(o.getAttribute('data-consent')))return;var s=d.createElement('script');s.async=false;Array.from(o.attributes).forEach(function(a){if(a.name!=='type')s.setAttribute(a.name,a.value)});s.setAttribute('data-consent-loaded','');o.replaceWith(s)})}
function stored(){var c=read();if(c&&c!=='none')load(function(n){return c==='all'||c[n]===true})}
stored();
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',stored);
d.addEventListener('tk:consent',function(e){var t=e.detail,c=t&&t.granted===true&&t.categories;if(c==='all'||Array.isArray(c))load(function(n){return c==='all'||c.indexOf(n)>-1})});
})(document);`;

/**
 * The inline `<script>` that loads the tags of `consentScript`: at once those the stored choice grants, and the others when
 * a `tk:consent` event on `document` grants them (`detail: { categories: string[] | 'all', granted: boolean }`). With no
 * valid choice and no event, nothing loads. Each tag loads once. An event with `granted: false` loads nothing and cannot
 * unload a script that ran: reload the page for that. The text is the same on every call, so its CSP hash is stable.
 */
export function consentGate(): string {
  return `<script>${GATE}</script>`;
}
