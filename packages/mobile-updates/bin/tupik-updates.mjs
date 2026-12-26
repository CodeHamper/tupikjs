#!/usr/bin/env node
import { runUpdatesCli } from '../dist/cli.mjs';

process.exitCode = await runUpdatesCli(process.argv.slice(2));
