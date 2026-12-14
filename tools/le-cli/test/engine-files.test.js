'use strict';
/* The AI engine in a packaged site: only its Brotli copy ships (scripts/prepack.js), and the local server sends it as
   Content-Encoding: br, or decodes the full file from it (checked) when that is asked for. Also: models pull --dry-run
   and --smallest. Run: node tools/le-cli/test/engine-files.test.js */
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const zlib = require('zlib');
const crypto = require('crypto');
const assert = require('assert');
const { spawnSync } = require('child_process');

const PKG = path.resolve(__dirname, '..');
const REPO = path.resolve(PKG, '..', '..');
const S = require('../lib/static-server');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const FULL = 'assets/vendor/ort/ort-wasm-simd-threaded.wasm';

/* A packaged-style site with a small stand-in engine: le-ai-engine.js names its copy, the copy is Brotli. */
function makeSite(o) {
  o = o || {};
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'le-ef-'));
  const put = (f, b) => { fs.mkdirSync(path.dirname(path.join(site, f)), { recursive: true }); fs.writeFileSync(path.join(site, f), b); };
  put('studio/index.html', '<!-- x -->'); put('assets/js/le-design.js', '//');
  const raw = Buffer.concat([Buffer.from([0x00, 0x61, 0x73, 0x6d]), crypto.randomBytes(300 * 1024)]);
  const copy = 'assets/engine/ort-' + sha(raw).slice(0, 16) + '.wasm';
  let br = zlib.brotliCompressSync(raw);
  if (o.badCopy) br = zlib.brotliCompressSync(Buffer.concat([raw.subarray(0, 100), Buffer.from('x'), raw.subarray(101)]));
  put(copy, br);
  put('assets/js/le-ai-engine.js', '(function(g){var FILES={' + JSON.stringify(FULL) + ':{copy:' + JSON.stringify(copy) + ',bytes:' + raw.length + ',packed:' + br.length + ',sha256:' + JSON.stringify(sha(raw)) + '}};' +
    'if(typeof module!=="undefined"&&module.exports)module.exports={FILES:FILES};g.LEAiEngine={FILES:FILES};})(typeof self!=="undefined"?self:this);');
  return { site, raw, br, copy };
}
function get(port, p, headers) {
  return new Promise((ok, no) => {
    http.get({ host: '127.0.0.1', port, path: p, headers: Object.assign({ Host: '127.0.0.1:' + port }, headers || {}) }, (res) => {
      const parts = []; res.on('data', (c) => parts.push(c)); res.on('end', () => ok({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }));
    }).on('error', no);
  });
}

const cases = {};
cases['the copy goes out as Content-Encoding: br to a client that accepts br, raw otherwise'] = async () => {
  const f = makeSite();
  const srv = await S.start({ root: f.site, assets: false });
  try {
    const a = await get(srv.port, '/' + f.copy, { 'Accept-Encoding': 'gzip, deflate, br' });
    assert.equal(a.status, 200); assert.equal(a.headers['content-encoding'], 'br'); assert.equal(Number(a.headers['content-length']), f.br.length);
    assert.equal(sha(zlib.brotliDecompressSync(a.body)), sha(f.raw));
    const b = await get(srv.port, '/' + f.copy, { 'Accept-Encoding': 'gzip' });
    assert.equal(b.headers['content-encoding'], undefined, 'no br without Accept-Encoding: br');
    const c = await get(srv.port, '/' + f.copy, { 'Accept-Encoding': 'br;q=0, gzip' });
    assert.equal(c.headers['content-encoding'], undefined, 'br;q=0 means no');
  } finally { await srv.close(); fs.rmSync(f.site, { recursive: true, force: true }); }
};
cases['the full engine file is decoded from the copy and checked'] = async () => {
  const f = makeSite();
  const srv = await S.start({ root: f.site, assets: false });
  try {
    const r = await get(srv.port, '/' + FULL);
    assert.equal(r.status, 200); assert.equal(r.headers['content-type'], 'application/wasm');
    assert.equal(r.body.length, f.raw.length); assert.equal(sha(r.body), sha(f.raw));
  } finally { await srv.close(); fs.rmSync(f.site, { recursive: true, force: true }); }
};
cases['a copy that does not decode to the engine is never served as it'] = async () => {
  const f = makeSite({ badCopy: true });
  const srv = await S.start({ root: f.site, assets: false });
  try { assert.equal((await get(srv.port, '/' + FULL)).status, 404); } finally { await srv.close(); fs.rmSync(f.site, { recursive: true, force: true }); }
};
cases['this checkout\'s table names copies that decode to the engine files'] = async () => {
  const t = require('../lib/engine-files').table(REPO);
  const w = t[FULL];
  assert(w && fs.existsSync(path.join(REPO, w.copy)), 'the WebAssembly engine copy is in the checkout');
  assert.equal(sha(zlib.brotliDecompressSync(fs.readFileSync(path.join(REPO, w.copy)))), w.sha256);
};

/* models pull: --dry-run fetches and writes nothing; --smallest picks the smallest model of the tool. */
function je(args, env) {
  return spawnSync(process.execPath, [path.join(PKG, 'bin', 'justedit.js')].concat(args), { encoding: 'utf8', env: Object.assign({}, process.env, env), timeout: 60000 });
}
cases['models pull --dry-run names files, sizes, sources and where, and downloads nothing'] = async () => {
  const store = fs.mkdtempSync(path.join(os.tmpdir(), 'le-ef-store-'));
  fs.rmSync(store, { recursive: true, force: true });
  const r = je(['models', 'pull', '--for', 'bgremove', '--dry-run', '--json'], { LE_MODELS_DIR: store });
  assert.equal(r.status, 0, r.stderr);
  const x = JSON.parse(r.stdout);
  assert.equal(x.dryRun, true); assert(x.items.length >= 2);
  for (const i of x.items) { assert(i.bytes > 0 && i.sources.length && /^https:\/\//.test(i.sources[0].url) && i.file.indexOf(store) === 0, JSON.stringify(i)); }
  assert(!fs.existsSync(store), 'the store was not even created');
  const t = je(['models', 'pull', '--for', 'bgremove', '--smallest', '--dry-run'], { LE_MODELS_DIR: store });
  assert.equal(t.status, 0, t.stderr);
  assert(/Dry run: nothing downloaded/.test(t.stdout) && /u2netp/.test(t.stdout) && !/u2net-int8/.test(t.stdout), t.stdout);
  assert(!fs.existsSync(store));
};
cases['models pull --smallest without --for says how to use it'] = async () => {
  const r = je(['models', 'pull', 'u2netp', '--smallest', '--dry-run']);
  assert.equal(r.status, 2); assert(/--for <tool> --smallest/.test(r.stderr), r.stderr);
};

(async () => {
  const only = process.env.TEST_CASE || '';
  let pass = 0, fail = 0;
  for (const name of Object.keys(cases)) {
    if (only && name.indexOf(only) < 0) continue;
    const t0 = Date.now();
    try { await cases[name](); pass++; console.log('  ok   engine-files › ' + name + ' (' + (Date.now() - t0) + 'ms)'); } catch (e) { fail++; console.log('  FAIL engine-files › ' + name + '\n       ' + String(e && e.stack || e).split('\n').slice(0, 4).join('\n       ')); }
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
