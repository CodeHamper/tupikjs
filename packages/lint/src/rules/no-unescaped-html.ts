import type { Node } from 'oxc-parser';
import { calledMethod, isCall, keyName, memberPath, propertyOf, stringValue, unwrap, walk } from '../ast.js';
import { callName, createTaint } from '../taint.js';
import type { RuleDefinition } from '../types.js';

/** Functions that make a value safe to place in HTML. */
const ESCAPER = /escape|sanitiz|purif|encodeHtml|htmlEncode|stripTags/i;
const HTML_PROPERTIES = new Set(['innerHTML', 'outerHTML']);

const FIX =
  'Escape it for HTML first (`escapeHtml` from @tupik/pages, which covers `& < > " \'`), or render it as JSX text, which is escaped. ' +
  'A value placed in a `<script>`, an event attribute or a URL needs the encoding of that context instead.';

/** `new Response(body, { headers: { 'content-type': 'text/html' } })`. */
function isHtmlResponse(init: Node | undefined): boolean {
  const options = init ? unwrap(init) : undefined;
  if (options?.type !== 'ObjectExpression') return false;
  const headers = propertyOf(options, 'headers')?.value;
  const object = headers ? unwrap(headers) : undefined;
  if (object?.type !== 'ObjectExpression') return false;
  return object.properties.some((property) => property.type === 'Property' && keyName(property.key)?.toLowerCase() === 'content-type' && /^text\/html/i.test(stringValue(property.value) ?? ''));
}

export const noUnescapedHtml: RuleDefinition = {
  id: 'tupik/no-unescaped-html',
  defaultSeverity: 'error',
  category: 'security',
  cwe: 'CWE-79',
  description: 'Request data written into HTML without escaping (ctx.html, text/html responses, dangerouslySetInnerHTML, innerHTML).',
  check({ program, routes, report }) {
    const taint = createTaint(program, routes, { sanitizer: (name) => name !== undefined && ESCAPER.test(name) });
    const flag = (node: Node, ancestors: readonly Node[], sink: string): void => {
      if (taint.flows(node, ancestors)) report(node, `Request data reaches ${sink} without escaping: markup in the value runs as script in the visitor's session (XSS). ${FIX}`);
    };
    walk(program, (node, ancestors) => {
      const path = [...ancestors, node];
      if (isCall(node)) {
        const method = calledMethod(node);
        const [first, second] = node.arguments;
        if (callName(node) === 'html' && first && node.arguments.length === 1) flag(first, path, '`html()`');
        if (method === 'insertAdjacentHTML' && second) flag(second, path, '`insertAdjacentHTML`');
        if ((method === 'write' || method === 'writeln') && first && memberPath(node.callee)?.startsWith('document.')) flag(first, path, '`document.write`');
        return;
      }
      if (node.type === 'NewExpression') {
        const [body, init] = node.arguments;
        if (memberPath(node.callee) === 'Response' && body && isHtmlResponse(init)) flag(body, path, 'a `text/html` response');
        return;
      }
      if (node.type === 'AssignmentExpression' && node.left.type === 'MemberExpression' && !node.left.computed && HTML_PROPERTIES.has(node.left.property.name)) {
        flag(node.right, path, `\`${node.left.property.name}\``);
        return;
      }
      if (node.type === 'JSXAttribute' && node.name.type === 'JSXIdentifier' && node.name.name === 'dangerouslySetInnerHTML' && node.value?.type === 'JSXExpressionContainer') {
        const value = unwrap(node.value.expression);
        const html = value.type === 'ObjectExpression' ? propertyOf(value, '__html')?.value : undefined;
        if (html) flag(html, path, '`dangerouslySetInnerHTML`');
      }
    });
  },
};
