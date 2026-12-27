const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const KEY = /\b[0-9a-f]{32}\b|eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/;

test('No published file holds a TMDB key or token', () => {
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(f => /\.(js|cjs|json|html|css|md|toml|ps1|yml)$/.test(f));
  assert.ok(files.includes('config.js'));
  for (const file of files) assert.ok(!KEY.test(fs.readFileSync(path.join(root, file), 'utf8')), `${file} holds something that looks like a key`);
});

test('The page asks the Worker for the catalog and keeps its players', () => {
  const sandbox = {};
  new Function('window', fs.readFileSync(path.join(root, 'config.js'), 'utf8'))(sandbox);
  const config = sandbox.CINENOVA_CONFIG;
  assert.equal(config.tmdbApiKey, '');
  assert.match(config.apiBase, /^https:\/\/[\w.-]+\.workers\.dev\/api$/);
  assert.equal(config.movieEmbed, 'https://streamimdb.ru/embed/movie/');
  assert.equal(config.tvEmbed, 'https://streamimdb.ru/embed/tv/');
});

test('The Worker hides the token, answers the site only and allows every path the page uses', async () => {
  const { default: worker } = await import('data:text/javascript;base64,' + fs.readFileSync(path.join(root, 'worker/index.js')).toString('base64'));
  const env = { TMDB_READ_TOKEN: 'secret-for-test', ALLOWED_ORIGINS: 'https://svn11x.github.io' };
  const sent = [], before = { fetch: globalThis.fetch, caches: globalThis.caches };
  globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
  globalThis.fetch = async (url, options) => { sent.push({ url: String(url), options }); return new Response('{"results":[]}'); };
  const ask = (route, origin = 'https://svn11x.github.io') => worker.fetch(new Request('https://w.example/api' + route, { headers: { Origin: origin } }), env, { waitUntil() {} });
  try {
    assert.equal((await ask('/trending/all/week', 'https://other.example')).status, 403);
    assert.equal((await ask('/account')).status, 404);
    for (const route of ['/trending/all/week', '/trending/movie/week', '/movie/popular', '/movie/upcoming', '/tv/top_rated', '/discover/tv?with_genres=16', '/search/multi?query=dune', '/genre/movie/list', '/movie/27205?append_to_response=credits,similar,external_ids', '/tv/1399/season/1', '/movie/27205/videos', '/tv/1399/watch/providers']) {
      const answer = await ask(route);
      assert.equal(answer.status, 200, route);
      assert.ok(!(await answer.text()).includes(env.TMDB_READ_TOKEN));
    }
    await ask('/movie/popular?api_key=abc');
    assert.ok(!sent.at(-1).url.includes('api_key'));
    assert.equal(sent.at(-1).options.headers.Authorization, 'Bearer secret-for-test');
    assert.notEqual(sent.at(-1).options.redirect, 'error', 'Cloudflare Workers reject this value');
  } finally { Object.assign(globalThis, before); }
});
