/** What a highlighted token is: the `tok-*` class it gets. */
export type TokenKind = 'keyword' | 'string' | 'number' | 'comment' | 'type' | 'function' | 'constant' | 'macro' | 'attribute';

/**
 * A language as data: rules tried in order at each position (regex sources with no capturing group), then
 * identifiers sorted into keywords, constants and types. A rule must always succeed once it starts.
 */
export interface Language {
  readonly rules: readonly (readonly [TokenKind, string])[];
  readonly keywords: ReadonlySet<string>;
  readonly constants?: ReadonlySet<string>;
  readonly types?: ReadonlySet<string>;
  /** `name!` is a macro call (Rust). */
  readonly macros?: boolean;
  /** `name(` is a function call; default true. */
  readonly calls?: boolean;
  /** A capitalized identifier is a type. */
  readonly capitalizedTypes?: boolean;
  readonly caseInsensitive?: boolean;
  readonly identifier?: RegExp;
}

const words = (list: string): ReadonlySet<string> => new Set(list === '' ? [] : list.split(' '));

const END = String.raw`(?![\s\S])`;
const LINE_COMMENT = String.raw`\/\/.*`;
const HASH_COMMENT = String.raw`(?<![\w$])#.*`;
const BLOCK_COMMENT = String.raw`\/\*[\s\S]*?(?:\*\/|${END})`;
/** Strings that may span lines, and strings that stop at the end of their line. */
const multiline = (quote: string): string => String.raw`${quote}(?:[^${quote}\\]|\\[\s\S])*(?:${quote}|${END})`;
const oneLine = (quote: string): string => String.raw`${quote}(?:[^${quote}\\\n]|\\.)*(?:${quote}|$)`;
const NUMBER = String.raw`\b(?:0[xX][\da-fA-F_]+|0[oObB][\d_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)(?:[a-zA-Z]\w*)?\b`;

const rust: Language = {
  rules: [
    ['comment', LINE_COMMENT],
    ['comment', BLOCK_COMMENT],
    ['attribute', String.raw`#!?\[[^\]\n]*\]?`],
    ['string', String.raw`b?r#*"[\s\S]*?(?:"#*|${END})`],
    ['string', String.raw`b?${multiline('"')}`],
    ['string', String.raw`b?'(?:\\.[^'\n]{0,8}|[^\\'\n])'`],
    ['attribute', String.raw`'[A-Za-z_]\w*`],
    ['number', NUMBER],
  ],
  keywords: words('as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait type unsafe use where while'),
  constants: words('true false None Some Ok Err'),
  types: words('i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str String Vec Option Result Box'),
  macros: true,
  capitalizedTypes: true,
};

const ts: Language = {
  rules: [
    ['comment', LINE_COMMENT],
    ['comment', BLOCK_COMMENT],
    ['string', multiline('`')],
    ['string', oneLine('"')],
    ['string', oneLine("'")],
    ['attribute', String.raw`@[A-Za-z_$][\w$.]*`],
    ['number', NUMBER],
  ],
  keywords: words('abstract as async await break case catch class const continue debugger declare default delete do else enum export extends finally for from function get if implements import in instanceof interface keyof let new of private protected public readonly return satisfies set static switch throw try type typeof var void while with yield'),
  constants: words('true false null undefined NaN Infinity this super'),
  types: words('string number boolean bigint symbol object unknown never any void'),
  capitalizedTypes: true,
};

const bash: Language = {
  rules: [
    ['comment', HASH_COMMENT],
    ['string', multiline('"')],
    ['string', String.raw`'[^']*(?:'|${END})`],
    ['constant', String.raw`\$(?:\{[^}\n]*\}?|\w+|[@*#?$!-])`],
    ['attribute', String.raw`(?<=\s)--?[A-Za-z][\w-]*`],
    ['number', String.raw`\b\d+\b`],
  ],
  keywords: words('if then else elif fi for in do done while until case esac function return local export readonly set unset source sudo'),
  types: words('echo cd ls cat grep sed awk mkdir rm cp mv curl npm npx pnpm node cargo rustc git'),
  calls: false,
  identifier: /[A-Za-z_][\w-]*/,
};

const toml: Language = {
  rules: [
    ['comment', HASH_COMMENT],
    ['type', String.raw`^[ \t]*\[\[?[^\]\n]*\]?\]?`],
    ['attribute', String.raw`[\w-]+(?=[ \t]*=)|"[^"\n]*"(?=[ \t]*=)`],
    ['string', String.raw`"""[\s\S]*?(?:"""|${END})`],
    ['string', String.raw`'''[\s\S]*?(?:'''|${END})`],
    ['string', oneLine('"')],
    ['string', String.raw`'[^'\n]*(?:'|$)`],
    ['number', String.raw`\b\d{4}-\d\d-\d\d(?:[T ][\d:.]+(?:Z|[+-]\d\d:\d\d)?)?`],
    ['number', String.raw`[+-]?${NUMBER}`],
  ],
  keywords: words(''),
  constants: words('true false inf nan'),
  calls: false,
};

const yaml: Language = {
  rules: [
    ['comment', HASH_COMMENT],
    ['attribute', String.raw`^[ \t]*(?:- )?[\w./-]+(?=[ \t]*:(?:[ \t]|$))`],
    ['string', oneLine('"')],
    ['string', String.raw`'[^'\n]*(?:'|$)`],
    ['number', NUMBER],
  ],
  keywords: words(''),
  constants: words('true false null yes no on off'),
  calls: false,
};

const json: Language = {
  rules: [
    ['comment', LINE_COMMENT],
    ['comment', BLOCK_COMMENT],
    ['attribute', String.raw`"(?:[^"\\\n]|\\.)*"(?=\s*:)`],
    ['string', oneLine('"')],
    ['number', String.raw`-?${NUMBER}`],
  ],
  keywords: words(''),
  constants: words('true false null'),
  calls: false,
};

const html: Language = {
  rules: [
    ['comment', String.raw`<!--[\s\S]*?(?:-->|${END})`],
    ['keyword', String.raw`<\/?[A-Za-z][\w:-]*|\/?>`],
    ['attribute', String.raw`[\w:@.-]+(?==)`],
    ['string', oneLine('"')],
    ['string', oneLine("'")],
  ],
  keywords: words(''),
  calls: false,
};

const css: Language = {
  rules: [
    ['comment', BLOCK_COMMENT],
    ['string', oneLine('"')],
    ['string', oneLine("'")],
    ['keyword', String.raw`@[\w-]+|!important`],
    ['attribute', String.raw`--[\w-]+|[a-z-]+(?=[ \t]*:(?!:))`],
    ['number', String.raw`#[\da-fA-F]{3,8}\b|-?\d*\.?\d+(?:[a-z]+|%)?`],
  ],
  keywords: words(''),
  constants: words('inherit initial unset none auto'),
  identifier: /[A-Za-z_][\w-]*/,
};

const python: Language = {
  rules: [
    ['comment', HASH_COMMENT],
    ['string', String.raw`[rbfuRBFU]{0,2}"""[\s\S]*?(?:"""|${END})`],
    ['string', String.raw`[rbfuRBFU]{0,2}'''[\s\S]*?(?:'''|${END})`],
    ['string', String.raw`[rbfuRBFU]{0,2}${oneLine('"')}`],
    ['string', String.raw`[rbfuRBFU]{0,2}${oneLine("'")}`],
    ['attribute', String.raw`@[A-Za-z_][\w.]*`],
    ['number', NUMBER],
  ],
  keywords: words('and as assert async await break class continue def del elif else except finally for from global if import in is lambda match nonlocal not or pass raise return try while with yield case'),
  constants: words('True False None self cls'),
  types: words('int float str bool list dict set tuple bytes object'),
  capitalizedTypes: true,
};

const go: Language = {
  rules: [
    ['comment', LINE_COMMENT],
    ['comment', BLOCK_COMMENT],
    ['string', String.raw`\`[^\`]*(?:\`|${END})`],
    ['string', oneLine('"')],
    ['string', oneLine("'")],
    ['number', NUMBER],
  ],
  keywords: words('break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var'),
  constants: words('true false nil iota'),
  types: words('bool byte complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 uintptr any'),
  capitalizedTypes: true,
};

const sql: Language = {
  rules: [
    ['comment', String.raw`--.*`],
    ['comment', BLOCK_COMMENT],
    ['string', String.raw`'(?:[^']|'')*(?:'|${END})`],
    ['number', NUMBER],
  ],
  keywords: words('select from where and or not insert into values update set delete create table index view drop alter add column primary key foreign references join left right inner outer on as group by order having limit offset distinct union all case when then else end if exists returning default unique check begin commit rollback with is in like between asc desc'),
  constants: words('null true false'),
  types: words('integer int text varchar char boolean real numeric blob date timestamp serial bigint'),
  caseInsensitive: true,
};

export const LANGUAGES: Readonly<Record<string, Language>> = { rust, ts, bash, toml, yaml, json, html, css, python, go, sql };
