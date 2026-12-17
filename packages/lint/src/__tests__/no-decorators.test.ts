import { describe, expect, it } from 'vitest';
import { lintSource } from '../lint.js';
import { findings } from './helpers.js';

const RULE = 'tupik/no-decorators';

describe('tupik/no-decorators', () => {
  const positives: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['a class decorator', `@Controller('/users') class UsersController {}`, /@Controller/],
    ['a decorator on an exported class', `@Injectable() export class Repo {}`, /@Injectable/],
    ['a class expression decorator', `const Svc = @Service class {};`, /@Service/],
    ['a method decorator', `class A { @Get('/x') handle() {} }`, /@Get/],
    ['a property decorator', `class A { @Inject() db: Db; }`, /@Inject/],
    ['an accessor decorator', `class A { @Observed accessor value = 1; }`, /@Observed/],
    ['a parameter decorator', `class A { handle(@Body() body: unknown) {} }`, /@Body/],
    ['a constructor parameter property decorator', `class A { constructor(@Inject() private db: Db) {} }`, /@Inject/],
    ['a member decorator', `class A { @ns.Guard() run() {} }`, /@ns\.Guard/],
    ['a decorator in a .js file', `@dec class A {}`, /@dec/],
    ['a computed decorator expression', `@(flag ? a : b) class A {}`, /@expression/],
  ];

  it.each(positives)('flags %s', (_name, source, name) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(name);
    expect(result[0]?.message).toMatch(/fluent builders/);
  });

  it('reports one finding per decorator', () => {
    expect(findings(RULE, `@a @b class A { @c @d m(@e p: string) {} }`)).toHaveLength(5);
  });

  it('reports the decorator itself with its position', () => {
    const [diagnostic] = lintSource(`class A {\n  @Inject() db: Db;\n}`, { filename: 'a.ts' }).filter((d) => d.ruleId === RULE);
    expect(diagnostic).toMatchObject({ line: 2, column: 3, endColumn: 12 });
  });

  const reflect: ReadonlyArray<readonly [string, string]> = [
    ['a side-effect import', `import 'reflect-metadata';`],
    ['a named import', `import { Reflect } from 'reflect-metadata';`],
    ['a default import', `import rm from 'reflect-metadata';`],
    ['a require call', `require('reflect-metadata');`],
    ['a dynamic import', `await import('reflect-metadata');`],
    ['a re-export', `export * from 'reflect-metadata';`],
  ];

  it.each(reflect)('flags reflect-metadata via %s', (_name, source) => {
    const result = findings(RULE, source);
    expect(result).toHaveLength(1);
    expect(result[0]?.message).toMatch(/reflect-metadata/);
    expect(result[0]?.message).toMatch(/fluent builders/);
  });

  const negatives: ReadonlyArray<readonly [string, string]> = [
    ['an at-sign in a string', `const handle = '@user';`],
    ['an at-sign in a comment', `// email me @ the office\nconst x = 1;`],
    ['an at-sign in a template', 'const s = `@${name}`;'],
    ['a package that only shares a prefix', `import 'reflect-metadata-shim';`],
    ['a package that mentions the name', `import x from 'my-reflect-metadata';`],
    ['the Reflect global without an import', `const keys = Reflect.ownKeys(target);`],
    ['a plain class', `class A { run() {} }`],
    ['a decorator-like name in a string import', `import { x } from './decorator.js';`],
  ];

  it.each(negatives)('does not flag %s', (_name, source) => {
    expect(findings(RULE, source)).toHaveLength(0);
  });
});
