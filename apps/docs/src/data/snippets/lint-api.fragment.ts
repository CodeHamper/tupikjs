import { lintFiles, lintSource } from '@tupik/lint';

const diagnostics = lintSource(source, { filename: 'routes.ts', config: { rules: { 'tupik/no-raw-row-response': 'off' } } });
const { errorCount, warningCount } = await lintFiles(['src'], { cwd: process.cwd() });
