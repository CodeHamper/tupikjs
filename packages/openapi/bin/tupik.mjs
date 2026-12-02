#!/usr/bin/env node
import { runTupikCli } from '../dist/cli.mjs';

process.exitCode = await runTupikCli(process.argv.slice(2));
