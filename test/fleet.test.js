import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkoutResult, combine, gogResult, navigationResult } from '../src/claim-result.js';

const signedIn = JSON.stringify({ isLoggedIn: true });
function store(t) {
  const dir = mkdtempSync(join(tmpdir(), 'claimer-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return {
    run: (expected, env = {}) => {
      const result = spawnSync(process.execPath, [fileURLToPath(new URL('./store-fixture.js', import.meta.url))], {
        cwd: dir,
        encoding: 'utf8',
        timeout: 10000,
        env: {
          STORE: 'gog',
          LOGIN: signedIn,
          FGC_DATA_DIR: dir,
          FGC_CHROME_PATH: '/fake/chromium',
          GOG_NEWSLETTER: '1',
          ...env,
        },
      });
      assert.equal(result.status, expected, result.stderr || String(result.error));
      return result.stderr;
    },
    status: () => JSON.parse(readFileSync(join(dir, 'gog.json'))).alice.Example.status,
  };
}

test('expired and indeterminate sessions require human attention', t => {
  const { run } = store(t);
  assert.match(run(1, { LOGIN: '{"isLoggedIn":false}' }), /saved session expired/);
  assert.match(run(1, { LOGIN: '{}' }), /cannot determine saved login state/);
  assert.match(run(1, { STORE: 'epic-games' }), /saved session expired/);
});

test('both stores report initial network failures to the retry timer', t => {
  const { run } = store(t);
  run(75, { LOGIN: 'offline' });
  run(75, { STORE: 'epic-games', SHOW: '1', LOGIN: 'offline' });
});

test('GOG saves a successful retry and remembers who claimed the game', t => {
  const { run, status } = store(t);
  run(0);
  run(75, { RESPONSE: '{"message":"Service Unavailable"}' });
  assert.equal(status(), 'Service Unavailable');
  run(0, { RESPONSE: '{}' });
  assert.equal(status(), 'claimed');
  run(0, { RESPONSE: '{"message":"Already claimed"}' });
  assert.equal(status(), 'claimed');
});

test('already owned clears a failure and an unknown response fails closed', t => {
  const { run, status } = store(t);
  run(1, { RESPONSE: '{"message":"Unauthorized"}' });
  run(0, { RESPONSE: '{"message":"Already claimed"}' });
  assert.equal(status(), 'existed');
  assert.equal(gogResult('Giveaway has ended'), 0);
  assert.equal(gogResult('Too Many Requests'), 75);
  assert.equal(gogResult(undefined), 1);
});

test('only timeouts without a challenge are retryable at checkout', () => {
  const timeout = { name: 'TimeoutError' };
  assert.equal(navigationResult(timeout), 75);
  assert.equal(navigationResult(new Error('bad selector')), 1);
  assert.equal(checkoutResult(timeout, true), 1);
  assert.equal(checkoutResult(new AggregateError([timeout, timeout]), false), 75);
  assert.equal(checkoutResult(new AggregateError([timeout, Error()]), false), 1);
  assert.equal(checkoutResult(new AggregateError([]), false), 1);
  assert.equal(combine(75, 1), 1);
  assert.equal(combine(1, 75), 1);
  assert.equal(combine(75, 0), 75);
  assert.equal(combine(130, 1), 130);
});
