#!/usr/bin/env node
import { runFuzzCli } from '../dist/cli.mjs';

process.exitCode = await runFuzzCli(process.argv.slice(2));
