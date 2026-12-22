// Run the real entry point in a child process with a fake browser and no network.
import assert from 'node:assert/strict';
import { chromium } from 'patchright';
import { join } from 'node:path';

const { STORE, LOGIN, RESPONSE, FGC_DATA_DIR } = process.env;
globalThis.fetch = async url => {
  if (url.endsWith('/userData.json')) return Response.json({ username: 'alice' });
  if (url.endsWith('/account/basic')) return Response.json({});
  throw new Error('Unexpected request: ' + url);
};
globalThis.localStorage = { getItem: () => LOGIN };
const locator = selector => ({
  first: () => locator(selector),
  count: async () => Number(selector === '#giveaway' && Boolean(RESPONSE)),
  isVisible: async () => false,
  click: async () => {},
  innerText: async () => 'Claim Example and don\'t miss the giveaway',
  getAttribute: async () => selector === 'egs-navigation' ? 'false' : 'https://example.org/',
  screenshot: async () => {},
  locator,
});
const page = {
  locator,
  on: event => assert.equal(event, 'response'),
  setViewportSize: async () => {},
  waitForTimeout: async () => {},
  goto: async () => {
    if (LOGIN === 'offline') throw new Error('net::ERR_NAME_NOT_RESOLVED');
  },
  evaluate: fn => fn(),
  innerText: async () => RESPONSE,
  video: () => null,
};
chromium.launchPersistentContext = async (dir, options) => {
  assert.equal(dir, join(FGC_DATA_DIR, 'browser'));
  assert.equal(options.executablePath, '/fake/chromium');
  assert.equal(options.headless, process.env.SHOW !== '1');
  return {
    pages: () => [page],
    setDefaultTimeout: () => {},
    addCookies: async () => {},
    close: async () => {},
  };
};
await import(`../${STORE}.js`);
