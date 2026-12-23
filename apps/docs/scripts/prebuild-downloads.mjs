#!/usr/bin/env node
/**
 * No início do `vite build` de produção (downloads-plugin.mjs), atualiza src/data/downloads.json com os downloads do npm.
 *
 * Roda só quando o build é de produção do Cloudflare Pages (`CF_PAGES=1`) ou quando
 * `TUPIK_FETCH_DOWNLOADS=1` está definido. CI e build local não acessam a rede e usam o JSON do repositório.
 * O log do build sempre diz se a coleta rodou, foi pulada ou falhou.
 * Falha do npm (erro, timeout total) nunca quebra o build: avisa no log e segue com o JSON que já existe.
 */
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const FETCH_SCRIPT = join(HERE, 'fetch-downloads.mjs');
/** Teto total da coleta: o build não pode ficar preso esperando o npm. */
export const FETCH_TIMEOUT_MS = 180_000;

/** Sim quando o build roda no Cloudflare Pages ou quando a env explícita está ligada. */
export function shouldFetchDownloads(env = process.env) {
  return env.CF_PAGES === '1' || env.TUPIK_FETCH_DOWNLOADS === '1';
}

/**
 * Executa a coleta e devolve `true` se gravou os dados. Nunca lança: qualquer falha vira aviso.
 * `run` é injetável nos testes (mesmo contrato de `spawnSync`).
 */
export function prebuildDownloads({
  env = process.env,
  run = spawnSync,
  script = FETCH_SCRIPT,
  timeoutMs = FETCH_TIMEOUT_MS,
  write = (text) => process.stderr.write(text),
} = {}) {
  if (!shouldFetchDownloads(env)) {
    write('npm downloads: not collected (CF_PAGES and TUPIK_FETCH_DOWNLOADS are not 1); using the committed downloads.json\n');
    return false;
  }
  write('npm downloads: collecting from the npm registry\n');
  const result = run(process.execPath, [script], { stdio: 'inherit', timeout: timeoutMs });
  if (result.error) {
    const reason = result.error.code === 'ETIMEDOUT' ? `timeout after ${timeoutMs} ms` : result.error.message;
    write(`warning: npm downloads not updated (${reason}); building with the committed downloads.json\n`);
    return false;
  }
  if (result.status !== 0) {
    write(`warning: npm downloads not updated (exit ${result.status}); building with the committed downloads.json\n`);
    return false;
  }
  return true;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  prebuildDownloads();
  // Sempre sucesso: a coleta é opcional para o build.
  process.exitCode = 0;
}
