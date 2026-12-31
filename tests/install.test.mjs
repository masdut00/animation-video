import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pasang, periksaServer } from '../install.mjs';

const AKAR = fileURLToPath(new URL('../', import.meta.url));
const tulis = (path, isi) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, isi); };
const baca = (path) => readFileSync(path, 'utf8');

const SERVER = `
import { createInterface } from 'node:readline';
const kirim = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\\n');
console.log('baris bukan JSON');
createInterface({ input: process.stdin }).on('line', (baris) => {
  const p = JSON.parse(baris);
  if (p.method === 'initialize') kirim(p.id, { protocolVersion: p.params.protocolVersion, capabilities: {}, serverInfo: { name: 'palsu', version: '1' } });
  if (p.method === 'tools/list') kirim(p.id, { tools: [{ name: 'a' }, { name: 'b' }] });
});
`;

// clone palsu di folder berspasi dan beraksara non-ASCII
function clone(t, { server = true } = {}) {
  const induk = mkdtempSync(join(tmpdir(), 'pasang-'));
  t.after(() => rmSync(induk, { recursive: true, force: true, maxRetries: 5 }));
  const root = join(induk, 'Video Saya Éka');
  mkdirSync(root, { recursive: true });
  copyFileSync(join(AKAR, '.env.example'), join(root, '.env.example'));
  tulis(join(root, 'skills', 'lanjut', 'SKILL.md'), 'versi 1\n');
  if (server) tulis(join(root, 'mcp', 'server.mjs'), SERVER);
  return root;
}

// pengganti semua perintah luar
function palsu({ python = '3.12', gagal } = {}) {
  const perintah = [], baris = [];
  return {
    perintah,
    baris,
    teks: () => baris.join('\n'),
    log: (s) => baris.push(s),
    jalankan(cmd, args) {
      const semua = [cmd, ...args].join(' ');
      perintah.push(semua);
      if (args.includes('-c')) return python ? { status: 0, stdout: `${python}\n` } : { status: 9009, stdout: '' };
      if (gagal && semua.includes(gagal)) return { status: 1 };
      return { status: 0 };
    },
  };
}
const jalan = (root, p, lain) => pasang({ root, platform: 'win32', jalankan: p.jalankan, log: p.log, ...lain });
const isiFolder = (root) => readdirSync(root, { recursive: true }).sort();

test('--dry-run tidak menulis apa pun', async (t) => {
  const root = clone(t), sebelum = isiFolder(root), p = palsu();
  assert.equal(await jalan(root, p, { argv: ['--dry-run'] }), 0);
  assert.deepEqual(isiFolder(root), sebelum);
  assert.ok(p.perintah.every((c) => c.includes(' -c ')), p.perintah.join('\n'));
});

test('pemasangan baru: urutan perintah, konfigurasi, skill, .env, dan pemeriksaan diri', async (t) => {
  const root = clone(t), p = palsu();
  assert.equal(await jalan(root, p), 0, p.teks());
  const urutan = ['npm ci', '-m venv', 'pip install -r requirements.txt', 'browser ensure'].map((k) => p.perintah.findIndex((c) => c.includes(k)));
  assert.ok(urutan.every((n, i) => n >= 0 && (i === 0 || n > urutan[i - 1])), p.perintah.join('\n'));
  const server = join(root, 'mcp', 'server.mjs');
  assert.deepEqual(JSON.parse(baca(join(root, '.agents', 'mcp_config.json'))).mcpServers['studio-animasi'],
    { command: process.execPath, args: [server], cwd: root, timeoutSeconds: 600 });
  assert.deepEqual(JSON.parse(baca(join(root, '.mcp.json'))).mcpServers['studio-animasi'],
    { type: 'stdio', command: process.execPath, args: [server] });
  for (const c of ['.agents', '.claude']) assert.equal(baca(join(root, c, 'skills', 'lanjut', 'SKILL.md')), 'versi 1\n');
  assert.equal(baca(join(root, '.env')), baca(join(root, '.env.example')));
  assert.match(p.teks(), /2 alat/);
  assert.match(p.teks(), /ELEVENLABS_API_KEY/);
});

test('--tanpa-agy dan --tanpa-claude melewati klien itu', async (t) => {
  const a = clone(t), b = clone(t);
  await jalan(a, palsu(), { argv: ['--tanpa-agy'] });
  assert.ok(!existsSync(join(a, '.agents')) && existsSync(join(a, '.mcp.json')));
  await jalan(b, palsu(), { argv: ['--tanpa-claude'] });
  assert.ok(!existsSync(join(b, '.claude')) && !existsSync(join(b, '.mcp.json')) && existsSync(join(b, '.agents', 'mcp_config.json')));
});

test('pilihan salah ketik ditolak tanpa menjalankan apa pun', async (t) => {
  const root = clone(t), p = palsu();
  assert.equal(await jalan(root, p, { argv: ['--dryrun'] }), 1);
  assert.equal(p.perintah.length, 0);
  assert.match(p.teks(), /--dryrun/);
});

test('.env yang ada tidak ditimpa, dan kunci tidak pernah dicetak', async (t) => {
  const root = clone(t), p = palsu();
  const isi = '\uFEFFELEVENLABS_API_KEY="rahasia-palsu-123"\r\nexport ELEVENLABS_MODEL_ID=eleven_v3\r\nDEFAULT_TTS_PROVIDER=\'gemini\' # lama\r\n';
  writeFileSync(join(root, '.env'), isi);
  assert.equal(await jalan(root, p), 0);
  assert.equal(baca(join(root, '.env')), isi);
  assert.doesNotMatch(p.teks(), /rahasia-palsu-123|eleven_v3|gemini #|=gemini/);
  for (const baris of ['ELEVENLABS_MODEL_ID=eleven_v4', 'DEFAULT_TTS_PROVIDER=elevenlabs']) assert.ok(p.teks().includes(baris), baris);
  assert.doesNotMatch(p.teks(), /ELEVENLABS_API_KEY/);
});

test('skill lain milik pengguna dengan nama sama tidak ditimpa tanpa peringatan', async (t) => {
  const root = clone(t), milik = join(root, '.claude', 'skills', 'lanjut', 'SKILL.md'), p = palsu();
  tulis(milik, 'punya saya\n');
  assert.equal(await jalan(root, p), 0);
  assert.equal(baca(milik), 'punya saya\n');
  assert.match(p.teks(), /PERINGATAN.*lanjut/);
});

test('skill pasangan sendiri diperbarui, kecuali sudah diubah pengguna', async (t) => {
  const root = clone(t), sumber = join(root, 'skills', 'lanjut', 'SKILL.md');
  const agy = join(root, '.agents', 'skills', 'lanjut', 'SKILL.md'), claude = join(root, '.claude', 'skills', 'lanjut', 'SKILL.md');
  await jalan(root, palsu());
  writeFileSync(claude, 'diubah pengguna\n');
  writeFileSync(sumber, 'versi 2\n');
  const p = palsu();
  await jalan(root, p);
  assert.equal(baca(agy), 'versi 2\n');
  assert.equal(baca(claude), 'diubah pengguna\n');
  assert.match(p.teks(), /PERINGATAN.*lanjut/);
});

test('penyalinan skill yang terputus diperbaiki saat dijalankan lagi', async (t) => {
  const root = clone(t), tujuan = join(root, '.claude', 'skills', 'lanjut');
  tulis(join(tujuan, 'SKILL.md'), 'setengah');
  tulis(join(tujuan, '.studio-animasi'), 'sedang-disalin\n');
  const p = palsu();
  assert.equal(await jalan(root, p), 0);
  assert.equal(baca(join(tujuan, 'SKILL.md')), 'versi 1\n');
  assert.doesNotMatch(p.teks(), /PERINGATAN/);
  assert.match(p.teks(), /Memperbaiki salinan skill yang terputus/);
});

test('file yang tidak bisa ditulis dilaporkan tanpa crash', async (t) => {
  const root = clone(t), p = palsu();
  mkdirSync(join(root, '.mcp.json.tmp'));
  writeFileSync(join(root, '.claude'), 'ini file, bukan folder');
  assert.equal(await jalan(root, p), 1);
  assert.match(p.teks(), /GAGAL:.*\.mcp\.json/);
  assert.match(p.teks(), /GAGAL:.*lanjut/);
  assert.ok(existsSync(join(root, '.agents', 'skills', 'lanjut', 'SKILL.md')));
});

test('linux memakai npm, python3, dan .venv/bin/python', async (t) => {
  const root = clone(t), p = palsu();
  await jalan(root, p, { platform: 'linux' });
  assert.ok(p.perintah.includes('npm ci'), p.perintah.join('\n'));
  assert.ok(p.perintah.includes('python3 -m venv .venv'));
  assert.ok(p.perintah.some((c) => c.startsWith(join(root, '.venv', 'bin', 'python') + ' -m pip')));
});

test('dijalankan dua kali hasilnya sama', async (t) => {
  const root = clone(t);
  const potret = () => isiFolder(root).map((f) => { try { return [f, baca(join(root, f))]; } catch { return [f]; } });
  await jalan(root, palsu());
  const pertama = potret(), p = palsu();
  assert.equal(await jalan(root, p), 0);
  assert.deepEqual(potret(), pertama);
  assert.doesNotMatch(p.teks(), /PERINGATAN/);
});

test('konfigurasi yang sudah berisi digabung, bukan ditimpa', async (t) => {
  const root = clone(t), path = join(root, '.mcp.json');
  writeFileSync(path, `\uFEFF${JSON.stringify({ lain: 1, mcpServers: { punyaku: { command: 'x' }, 'studio-animasi': { command: 'lama', env: { A: 'b' } } } })}`);
  await jalan(root, palsu());
  const isi = JSON.parse(baca(path));
  assert.equal(isi.lain, 1);
  assert.deepEqual(isi.mcpServers.punyaku, { command: 'x' });
  assert.equal(isi.mcpServers['studio-animasi'].command, process.execPath);
  assert.deepEqual(isi.mcpServers['studio-animasi'].env, { A: 'b' });
});

test('JSON rusak dibiarkan dan dilaporkan', async (t) => {
  for (const rusak of ['{ "mcpServers": ', '[]', '{"mcpServers": []}']) {
    const root = clone(t), path = join(root, '.agents', 'mcp_config.json'), p = palsu();
    tulis(path, rusak);
    assert.equal(await jalan(root, p), 1, rusak);
    assert.equal(baca(path), rusak);
    assert.match(p.teks(), /mcp_config\.json.*rusak/);
    assert.ok(existsSync(join(root, '.mcp.json')));
  }
});

test('Python tidak ada menghasilkan pesan cara memasangnya', async (t) => {
  for (const python of [null, '3.9']) {
    const root = clone(t), sebelum = isiFolder(root), p = palsu({ python });
    assert.equal(await jalan(root, p), 1);
    assert.match(p.teks(), /Python 3\.10[\s\S]*winget install/);
    assert.ok(p.perintah.every((c) => c.includes(' -c ')));
    assert.deepEqual(isiFolder(root), sebelum);
  }
});

test('Node terlalu lama ditolak', async (t) => {
  const p = palsu();
  assert.equal(await jalan(clone(t), p, { nodeVersion: '22.11.0' }), 1);
  assert.match(p.teks(), /22\.12/);
  assert.equal(p.perintah.length, 0);
});

test('perintah gagal menghentikan pemasangan', async (t) => {
  const root = clone(t), p = palsu({ gagal: 'npm ci' });
  assert.equal(await jalan(root, p), 1);
  assert.match(p.teks(), /npm ci/);
  assert.ok(!existsSync(join(root, '.mcp.json')));
});

test('server yang belum ada dilaporkan tanpa crash', async (t) => {
  const p = palsu();
  assert.equal(await jalan(clone(t, { server: false }), p), 1);
  assert.match(p.teks(), /server\.mjs belum ada/);
});

test('periksaServer melaporkan server yang mati atau diam', async (t) => {
  const root = clone(t), file = join(root, 'mcp', 'server.mjs');
  writeFileSync(file, 'console.error("meledak"); process.exit(3);\n');
  await assert.rejects(periksaServer(file, { cwd: root }), /meledak/);
  writeFileSync(file, `process.stdin.on('data', (d) => { for (const b of String(d).trim().split('\\n')) { const { id } = JSON.parse(b); if (id) console.log(JSON.stringify({ jsonrpc: '2.0', id })); } });\n`);
  await assert.rejects(periksaServer(file, { cwd: root }), /daftar alat/);
  writeFileSync(file, 'process.stdin.resume();\n');
  await assert.rejects(periksaServer(file, { cwd: root, batas: 500 }), /tidak menjawab/);
});

test('CLI --dry-run jalan dari salinan tanpa node_modules', (t) => {
  const root = clone(t);
  copyFileSync(join(AKAR, 'install.mjs'), join(root, 'install.mjs'));
  const sebelum = isiFolder(root);
  const h = spawnSync(process.execPath, [join(root, 'install.mjs'), '--dry-run'], { encoding: 'utf8' });
  assert.equal(h.status, 0, h.stderr);
  assert.match(h.stdout, /dry-run/);
  assert.deepEqual(isiFolder(root), sebelum);
});
