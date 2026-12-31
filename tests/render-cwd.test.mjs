import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire, syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';

// File terpisah: bundle tiruan harus terpasang sebelum render.mjs dimuat.
test('bundel yang gagal tidak memindahkan folder kerja server', async () => {
  const require = createRequire(import.meta.url);
  require('../node_modules/@remotion/bundler/dist/bundle.js').bundle = async () => { process.chdir(tmpdir()); throw new Error('webpack gagal'); };
  const ada = fs.existsSync;
  fs.existsSync = (p) => !String(p).endsWith('selesai') && ada(p);
  syncBuiltinESMExports();
  const { renderStill } = await import('../mcp/lib/render.mjs');
  const awal = process.cwd();
  await assert.rejects(renderStill({ timeline: { baris: [] }, detik: 0, out: 'x.png' }), /webpack gagal/);
  assert.equal(process.cwd(), awal);
});
