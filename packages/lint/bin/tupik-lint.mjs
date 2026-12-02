#!/usr/bin/env node
import { runLintCli } from '../dist/cli.mjs';

process.exitCode = await runLintCli(process.argv.slice(2));
