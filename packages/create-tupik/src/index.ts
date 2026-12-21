#!/usr/bin/env node
import process from 'node:process';
import { run } from './cli.js';

process.exitCode = await run(process.argv.slice(2), {
  cwd: process.cwd(),
  input: process.stdin,
  stdout: process.stdout,
  stderr: process.stderr,
  env: process.env,
});
