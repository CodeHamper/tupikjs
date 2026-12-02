#!/usr/bin/env node
import { runContractCli } from '../dist/cli.mjs';

process.exitCode = await runContractCli(process.argv.slice(2));
