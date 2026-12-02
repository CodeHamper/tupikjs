// Loads `fixture.ts` on any supported Node (20/22/24) without tsx: the file is
// transpiled with the workspace `typescript` and imported from a data: URL.
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(new URL('./fixture.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});

/** @type {{ generateFixture: (routes: number, options?: { shape?: string, client?: boolean, handler?: string }) => string, FIXTURE_SHAPES: readonly string[], FIXTURE_HANDLERS: readonly string[], applyTypeVariant: (coreDts: string, variant: string) => string, TYPE_VARIANTS: readonly string[] }} */
const mod = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

export const { generateFixture, FIXTURE_SHAPES, FIXTURE_HANDLERS, applyTypeVariant, TYPE_VARIANTS } = mod;
