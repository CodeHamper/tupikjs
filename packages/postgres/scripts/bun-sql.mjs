#!/usr/bin/env bun
// The store contracts on the SQL client of Bun. It reads the built packages, so build first:
//
//   TUPIK_POSTGRES_URL=postgres://... bun scripts/bun-sql.mjs
import { SQL } from 'bun';
import { rateLimitStoreContract, sessionStoreContract, ttlStoreContract } from '@tupik/testing';
import { fromPostgresJs, onceInTransaction, PgRateLimitStore, PgSessionStore, PgTtlStore } from '../dist/index.mjs';

const url = process.env.TUPIK_POSTGRES_URL;
if (url === undefined) throw new Error('TUPIK_POSTGRES_URL is not set');
const sql = new SQL(url);
const client = fromPostgresJs(sql);
const elapse = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let tables = 0;
let failed = 0;
for (const [contract, Store] of [[ttlStoreContract, PgTtlStore], [sessionStoreContract, PgSessionStore], [rateLimitStoreContract, PgRateLimitStore]]) {
  const create = async () => {
    const table = `bun_${crypto.randomUUID().slice(0, 8)}_${(tables += 1)}`;
    for (const statement of Store.schema(table).split(';').filter((each) => each.trim() !== '')) await client.query(statement);
    return new Store({ client, table });
  };
  const cases = contract({ create, elapse, ttlMs: 1000 });
  const outcomes = await Promise.allSettled(cases.map((each) => each.run()));
  for (const outcome of outcomes) if (outcome.status === 'rejected') console.error(outcome.reason);
  const rejected = outcomes.filter((outcome) => outcome.status === 'rejected').length;
  failed += rejected;
  console.log(`${contract.name} on Bun ${Bun.version}: ${cases.length - rejected} of ${cases.length} passed`);
}

// onceInTransaction in sql.begin(): 40 callers of one key, one effect, and a clear refusal outside a transaction.
const table = `bun_${crypto.randomUUID().slice(0, 8)}_once`;
await client.query(PgTtlStore.schema(table));
let runs = 0;
const once = (tx) => onceInTransaction(fromPostgresJs(tx), { key: 'k', fingerprint: 'f', ttlMs: 60_000, table }, async () => (runs += 1));
const answers = await Promise.all(Array.from({ length: 40 }, () => sql.begin(once)));
const refused = await once(sql).then(() => false, (error) => /inside a transaction/.test(error.message));
const exact = runs === 1 && refused && answers.every((answer) => answer.result === 1);
if (!exact) failed += 1;
console.log(`onceInTransaction on Bun ${Bun.version}: ${exact ? 'passed' : 'failed'}`);
await sql.end();
process.exit(failed === 0 ? 0 : 1);
