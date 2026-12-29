/** Code-unit tests shared by the manual Markdown scanners. */

/** A space or a tab: `[ \t]`. */
export function isSpaceTab(code: number): boolean {
  return code === 0x20 || code === 0x09;
}

/** One of the line terminators `.` does not match without the `s` flag: `\n`, `\r`, U+2028 or U+2029. */
export function isLineTerminator(code: number): boolean {
  return code === 0x0a || code === 0x0d || code === 0x2028 || code === 0x2029;
}

/** The characters ECMAScript `\s` matches without the `u` flag. */
export function isWhitespace(code: number): boolean {
  return (
    (code >= 0x09 && code <= 0x0d) ||
    code === 0x20 ||
    code === 0xa0 ||
    code === 0x1680 ||
    (code >= 0x2000 && code <= 0x200a) ||
    code === 0x2028 ||
    code === 0x2029 ||
    code === 0x202f ||
    code === 0x205f ||
    code === 0x3000 ||
    code === 0xfeff
  );
}
