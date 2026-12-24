#!/usr/bin/env bun
// The store contracts on the Redis client of Bun. It reads the built packages, so build first:
//
//   TUPIK_REDIS_URL=redis://... bun scripts/bun-redis.mjs
import { RedisClient } from 'bun';
import { rateLimitStoreContract, sessionStoreContract, ttlStoreContract } from '@tupik/testing';
import { RedisRateLimitStore, RedisSessionStore, RedisTtlStore } from '../dist/index.mjs';

const url = process.env.TUPIK_REDIS_URL;
if (url === undefined) throw new Error('TUPIK_REDIS_URL is not set');
const redis = new RedisClient(url);
const client = { command: ([name, ...args]) => redis.send(name, args) };
const elapse = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let failed = 0;
for (const [contract, Store] of [[ttlStoreContract, RedisTtlStore], [sessionStoreContract, RedisSessionStore], [rateLimitStoreContract, RedisRateLimitStore]]) {
  const cases = contract({ create: () => new Store({ client, prefix: `bun:${crypto.randomUUID()}:` }), elapse, ttlMs: 1000 });
  const outcomes = await Promise.allSettled(cases.map((each) => each.run()));
  for (const outcome of outcomes) if (outcome.status === 'rejected') console.error(outcome.reason);
  const rejected = outcomes.filter((outcome) => outcome.status === 'rejected').length;
  failed += rejected;
  console.log(`${contract.name} on Bun ${Bun.version}: ${cases.length - rejected} of ${cases.length} passed`);
}
redis.close();
process.exit(failed === 0 ? 0 : 1);
