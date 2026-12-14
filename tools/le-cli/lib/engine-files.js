'use strict';
/* The AI engine (onnxruntime-web's WebAssembly file) for the local servers.

   The npm package ships only the Brotli copy of the engine (assets/engine/ort-<sha16>.wasm, 1.8 MB) and not the full
   file (assets/vendor/ort/ort-wasm-simd-threaded.wasm, 11.2 MB). The table that ties the two together is FILES in
   assets/js/le-ai-engine.js (made and checked by scripts/engine-files.js): full path → { copy, bytes, packed, sha256 }.

   - copyEncoding(rel, req): the copy is sent with Content-Encoding: br when the client accepts br (Chromium does), so the
     browser loader (le-ai-engine.js) gets the real file, checked by its length and SHA-256, the same way as on the site.
   - full(root, rel): the full file, when the folder lacks it, decoded here from the copy and checked (length and SHA-256)
     before a byte is served; anything that does not check out is a 404, as before. Kept in memory once decoded. */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const tables = new Map();   // root → { full path → spec } (or {})
const decoded = new Map();  // root|rel → Buffer
function table(root) {
  if (!tables.has(root)) {
    let t = {};
    try {
      const file = path.join(root, 'assets', 'js', 'le-ai-engine.js');
      const m = require(file);
      t = (m && (m.FILES || (m.LEAiEngine && m.LEAiEngine.FILES))) || {};
    } catch (e) { t = {}; }
    tables.set(root, t);
  }
  return tables.get(root);
}
const COPY_RE = /^assets\/engine\/[\w.-]+\.wasm$/;
/* Is rel one of the copies, and may it go out as br? */
function copyEncoding(root, rel, req) {
  if (!COPY_RE.test(rel)) return null;
  const ae = String((req && req.headers && req.headers['accept-encoding']) || '');
  const br = ae.split(',').map((s) => s.trim().split(/\s*;\s*/)).find((p) => p[0].toLowerCase() === 'br');
  if (!br || br.slice(1).some((x) => /^q=0(\.0*)?$/i.test(x))) return null;
  const t = table(root);
  return Object.keys(t).some((k) => t[k] && t[k].copy === rel) ? 'br' : null;
}
/* The full engine file for rel, decoded from its copy → Buffer, or null (not an engine file, no copy, or a bad copy). */
function full(root, rel, open) {
  const spec = table(root)[rel];
  if (!spec || typeof spec.copy !== 'string') return null;
  const k = root + '|' + rel;
  if (decoded.has(k)) return decoded.get(k);
  const h = open(root, spec.copy);
  if (!h || h.dir) return null;
  let packed;
  try {
    packed = Buffer.alloc(h.size);
    let at = 0;
    while (at < h.size) { const n = fs.readSync(h.fd, packed, at, h.size - at, at); if (!n) break; at += n; }
    if (at !== h.size) return null;
  } finally { fs.closeSync(h.fd); }
  let buf;
  try { buf = zlib.brotliDecompressSync(packed, { maxOutputLength: spec.bytes + 1 }); } catch (e) { return null; }
  if (buf.length !== spec.bytes || crypto.createHash('sha256').update(buf).digest('hex') !== spec.sha256) return null;
  decoded.set(k, buf);
  return buf;
}
module.exports = { table, copyEncoding, full };
