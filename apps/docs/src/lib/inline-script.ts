/**
 * A string as a JavaScript literal that is safe inside an inline `<script>`. `JSON.stringify` alone leaves `<` as it is,
 * so a value with `</script>` or `<!--` would end the script or change how the rest of the page is parsed. U+2028 and
 * U+2029 were line breaks inside string literals before ES2019. The escapes read back as the same characters.
 */
export function scriptString(value: string): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}
