import { fill } from './prerender.js';

type Letter =
  | 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h' | 'i' | 'j' | 'k' | 'l' | 'm'
  | 'n' | 'o' | 'p' | 'q' | 'r' | 's' | 't' | 'u' | 'v' | 'w' | 'x' | 'y' | 'z';
type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
/** The characters of a parameter name, as the router reads them: `[A-Za-z_$][\w$]*`. */
type NameStart = Letter | Uppercase<Letter> | '_' | '$';
type NameChar = NameStart | Digit;

/** The parameter name at the start of `S` and the text after it. */
type TakeName<S extends string, Name extends string = ''> = S extends `${infer Char}${infer Rest}`
  ? Char extends NameChar
    ? TakeName<Rest, `${Name}${Char}`>
    : [Name, S]
  : [Name, ''];

/** The names after each `:` or `*` of a pattern, read one character at a time; `:` before anything else is text. */
type ParamNames<S extends string, Found extends string = never> = S extends `${infer Char}${infer Rest}`
  ? Char extends ':' | '*'
    ? Rest extends `${NameStart}${string}`
      ? TakeName<Rest> extends [infer Name extends string, infer After extends string]
        ? ParamNames<After, Found | Name>
        : never
      : ParamNames<Rest, Found>
    : ParamNames<Rest, Found>
  : Found;

/**
 * The parameters of a route pattern: `PatternParams<'/users/:id/posts/:post'>` is `{ id: string; post: string }`.
 * A wildcard (`/docs/*path`) is a parameter too, and so is one with text around it (`/docs/:slug.md`). A pattern
 * that is not a literal gives `Record<string, string>`.
 */
export type PatternParams<Pattern extends string> = string extends Pattern
  ? Readonly<Record<string, string>>
  : { readonly [Name in ParamNames<Pattern>]: string };

/**
 * The routes of the app, filled by the file the Vite plugin writes (`tupikPages({ routeTypes })`). While it is
 * empty `href` takes any pattern; once it has the routes, `href` takes only those.
 */
export interface RegisteredRoutes {}

/** The patterns a route map allows: its keys, or any string while it is empty. */
export type HrefPatternOf<Routes> = [keyof Routes] extends [never] ? string : keyof Routes & string;

/** The patterns `href` takes: the registered routes, or any string without them. */
export type HrefPattern = HrefPatternOf<RegisteredRoutes>;

/** The arguments after the pattern: the parameters, which a pattern without any may leave out. */
export type HrefArgs<Pattern extends string> = string extends Pattern
  ? [params?: Readonly<Record<string, string>>]
  : [ParamNames<Pattern>] extends [never]
    ? [params?: Readonly<Record<string, never>>]
    : [params: PatternParams<Pattern>];

/**
 * The signature of `href` for a route map. The parameters do not take part in the inference of the pattern: with
 * them, a pattern out of a union of routes would be read as the whole union.
 */
export type HrefOf<Routes> = <Pattern extends HrefPatternOf<Routes>>(pattern: Pattern, ...args: HrefArgs<NoInfer<Pattern>>) => string;

/**
 * The address of a route: `href('/blog/:slug', { slug: 'hello world' })` is `/blog/hello%20world`. The pattern is
 * the route of a page file as the file routing table shows it (`/users/:id`, `/docs/*path`, `/docs/:slug.md`), and
 * the parameters are checked against it at compile time. Each value is percent-encoded; a wildcard keeps its
 * slashes. The result has no locale prefix and no trailing slash: pass it to `localePath` or `canonicalPath`.
 */
export const href: HrefOf<RegisteredRoutes> = (pattern: string, ...args: readonly [params?: Readonly<Record<string, string>>]): string =>
  fill(pattern, args[0] ?? {}, 'href');
