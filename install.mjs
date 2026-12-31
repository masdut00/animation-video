// Pemasang: node install.mjs [--dry-run] [--tanpa-agy] [--tanpa-claude]
// Hanya modul bawaan Node, karena clone baru belum punya node_modules.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const NAMA = 'studio-animasi';
const PILIHAN = ['--dry-run', '--tanpa-agy', '--tanpa-claude'];
const SETELAN = ['ELEVENLABS_MODEL_ID', 'DEFAULT_TTS_PROVIDER', 'FREE_TIER_ONLY'];
const TANDA = '.studio-animasi';
const SEDANG = 'sedang-disalin';

const jalankanAsli = (cmd, args, { cwd, tangkap }) => spawnSync(cmd, args, { cwd, encoding: 'utf8', stdio: tangkap ? 'pipe' : 'inherit' });
const cukup = (versi, [a, b]) => { const [x, y] = versi.split('.').map(Number); return x > a || (x === a && y >= b); };
const bacaTeks = (path) => readFileSync(path, 'utf8').replace(/^\uFEFF/, '');

function cariPython(kandidat, jalankan, cwd) {
  for (const [cmd, ...awal] of kandidat) {
    const h = jalankan(cmd, [...awal, '-c', 'import sys; print("%d.%d" % sys.version_info[:2])'], { cwd, tangkap: true });
    const versi = h.status === 0 && /^\d+\.\d+/.exec(String(h.stdout).trim())?.[0];
    if (versi && cukup(versi, [3, 10])) return [cmd, ...awal];
  }
  return null;
}

// ---------- konfigurasi MCP ----------
const objek = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

function daftarkan(path, entri, { dry, log }) {
  let teks = '';
  if (existsSync(path)) teks = bacaTeks(path);
  let isi;
  try { isi = teks.trim() ? JSON.parse(teks) : {}; } catch { isi = null; }
  if (!objek(isi) || !objek(isi.mcpServers ?? {})) {
    log(`GAGAL: ${path} rusak (bukan JSON yang benar), jadi tidak diubah. Perbaiki atau hapus file itu, lalu jalankan node install.mjs lagi.`);
    return false;
  }
  const baru = { ...isi, mcpServers: { ...isi.mcpServers, [NAMA]: { ...isi.mcpServers?.[NAMA], ...entri } } };
  const hasil = `${JSON.stringify(baru, null, 2)}\n`;
  if (hasil === teks) log(`Sudah terdaftar: ${path}`);
  else if (dry) log(`(dry-run) akan mendaftarkan ${NAMA} di ${path}`);
  else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(`${path}.tmp`, hasil);
    try { renameSync(`${path}.tmp`, path); } finally { rmSync(`${path}.tmp`, { force: true }); }
    log(`Mendaftarkan ${NAMA} di ${path}`);
  }
  return true;
}

// ---------- skill ----------
// cpSync tidak dipakai: di Windows ia pernah salah menangani path non-ASCII
const daftarFile = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== TANDA).map((f) => relative(dir, join(f.parentPath, f.name))).sort();
const sidik = (dir) => daftarFile(dir)
  .reduce((h, f) => h.update(f.replaceAll('\\', '/')).update('\0').update(readFileSync(join(dir, f))).update('\0'), createHash('sha256')).digest('hex');

// Folder tujuan hanya diganti bila isinya persis seperti yang terakhir dipasang pemasang ini.
function salinSkill(sumber, tujuan, { dry, log }) {
  const baru = sidik(sumber), tanda = join(tujuan, TANDA);
  const ada = lstatSync(tujuan, { throwIfNoEntry: false });
  const lama = ada?.isDirectory() ? sidik(tujuan) : null;
  const tercatat = existsSync(tanda) ? bacaTeks(tanda).trim() : null;
  if (ada && lama !== baru && (!lama || (tercatat !== lama && tercatat !== SEDANG))) {
    log(`PERINGATAN: ${tujuan} sudah ada dengan isi lain, jadi tidak ditimpa. Ganti namanya lalu jalankan lagi bila ingin memakai skill bawaan studio.`);
    return;
  }
  if (lama === baru && tercatat === baru) return;
  if (dry) return void log(`(dry-run) akan menyalin skill ke ${tujuan}`);
  if (tercatat === SEDANG) log(`Memperbaiki salinan skill yang terputus: ${tujuan}`);
  if (lama !== baru) {
    // ditandai lebih dulu: bila terputus, jalan berikutnya tahu folder ini boleh diperbaiki
    mkdirSync(tujuan, { recursive: true });
    writeFileSync(tanda, `${SEDANG}\n`);
    const isi = daftarFile(sumber);
    for (const f of isi) {
      mkdirSync(dirname(join(tujuan, f)), { recursive: true });
      copyFileSync(join(sumber, f), join(tujuan, f));
    }
    for (const f of daftarFile(tujuan)) if (!isi.includes(f)) rmSync(join(tujuan, f));
  }
  writeFileSync(tanda, `${baru}\n`);
  log(`Skill dipasang: ${tujuan}`);
}

// ---------- .env ----------
function bacaEnv(path) {
  const isi = {};
  for (const baris of bacaTeks(path).split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=\s*(.*)$/.exec(baris);
    if (!m) continue;
    const kutip = /^(["'])(.*?)\1/.exec(m[2]);
    isi[m[1]] = kutip ? kutip[2] : m[2].replace(/(^|\s+)#.*$/, '').trim();
  }
  return isi;
}

// Hanya nama variabel dan nilai anjuran yang dicetak, tidak pernah nilai milik pemilik.
function periksaEnv(root, { dry, log }) {
  const contoh = join(root, '.env.example'), env = join(root, '.env');
  if (!existsSync(env)) {
    if (dry) log('(dry-run) akan membuat .env dari .env.example');
    else { copyFileSync(contoh, env); log('Membuat .env dari .env.example'); }
  } else log('.env sudah ada, tidak diubah.');
  const anjuran = bacaEnv(contoh), punya = existsSync(env) ? bacaEnv(env) : anjuran;
  for (const k of SETELAN) {
    if (punya[k] && punya[k].toLowerCase() !== anjuran[k].toLowerCase()) log(`Ubah satu baris di .env menjadi: ${k}=${anjuran[k]}`);
  }
  return Object.keys(anjuran).filter((k) => k.endsWith('_API_KEY') && !punya[k]);
}

// ---------- pemeriksaan diri ----------
export function periksaServer(file, { cwd, batas = 60_000 }) {
  return new Promise((beres, gagal) => {
    const anak = spawn(process.execPath, [file], { cwd, stdio: 'pipe' });
    let sisa = '', galat = '', usai = false;
    const tutup = (fn, nilai) => {
      if (usai) return;
      usai = true;
      clearTimeout(jam);
      // tunggu sampai benar-benar mati: di Windows prosesnya masih memegang folder kerja
      if (!anak.pid || anak.exitCode !== null || anak.signalCode !== null) return fn(nilai);
      anak.once('exit', () => fn(nilai));
      anak.kill();
    };
    const jam = setTimeout(() => tutup(gagal, new Error(`Server tidak menjawab dalam ${batas / 1000} detik.`)), batas);
    const kirim = (pesan) => anak.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...pesan })}\n`);
    let jumlah = 0;
    anak.on('error', (e) => tutup(gagal, e));
    anak.on('close', (kode) => tutup(gagal, new Error(`Server berhenti (kode ${kode}) sebelum menjawab.\n${galat.slice(-2000)}`)));
    anak.stdin.on('error', () => {}); // server mati duluan: dilaporkan oleh 'close'
    anak.stderr.on('data', (d) => { galat += d; });
    anak.stdout.setEncoding('utf8').on('data', (d) => {
      const baris = (sisa + d).split('\n');
      sisa = baris.pop();
      for (const b of baris) {
        let p;
        try { p = JSON.parse(b); } catch { continue; }
        if (p.error) return tutup(gagal, new Error(`Server menolak: ${p.error.message}`));
        if (p.id === 1) {
          kirim({ method: 'notifications/initialized' });
          kirim({ id: 2, method: 'tools/list', params: {} });
        } else if (p.id === 2) {
          if (!p.result?.tools) return tutup(gagal, new Error('Server tidak mengirim daftar alat.'));
          jumlah += p.result.tools.length;
          if (p.result.nextCursor) kirim({ id: 2, method: 'tools/list', params: { cursor: p.result.nextCursor } });
          else tutup(beres, jumlah);
        }
      }
    });
    kirim({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'pemasang', version: '1' } } });
  });
}

// ---------- alur ----------
export async function pasang({
  root = fileURLToPath(new URL('./', import.meta.url)), argv = [], platform = process.platform,
  nodeVersion = process.versions.node, jalankan = jalankanAsli, log = console.log,
} = {}) {
  root = resolve(root);
  const asing = argv.filter((a) => !PILIHAN.includes(a));
  if (asing.length) {
    log(`Pilihan tidak dikenal: ${asing.join(' ')}. Yang ada: ${PILIHAN.join(' ')}.`);
    return 1;
  }
  const dry = argv.includes('--dry-run'), opsi = { dry, log }, win = platform === 'win32';

  if (!cukup(nodeVersion, [22, 12])) {
    log(`Node ${nodeVersion} terlalu lama, perlu 22.12 atau lebih baru. Unduh versi LTS di https://nodejs.org, buka terminal baru, lalu ulangi.`);
    return 1;
  }
  const venv = join(root, '.venv', ...(win ? ['Scripts', 'python.exe'] : ['bin', 'python']));
  const punyaVenv = existsSync(venv) && cariPython([[venv]], jalankan, root);
  const python = punyaVenv || cariPython(win ? [['py', '-3'], ['python'], ['python3']] : [['python3'], ['python']], jalankan, root);
  if (!python) {
    const cara = { win32: 'winget install Python.Python.3.12', darwin: 'brew install python@3.12' }[platform] ?? 'sudo apt install python3 python3-venv';
    log(`Python 3.10 atau lebih baru tidak ditemukan. Pasang dengan: ${cara} (atau unduh di https://www.python.org/downloads/), buka terminal baru, lalu jalankan node install.mjs lagi.`);
    return 1;
  }

  const langkah = [
    // npm di Windows berupa npm.cmd, yang tidak bisa dijalankan langsung oleh Node
    ['Memasang paket Node (npm ci)', ...(win ? ['cmd.exe', ['/d', '/c', 'npm', 'ci']] : ['npm', ['ci']])],
    ...(punyaVenv ? [] : [['Membuat .venv', python[0], [...python.slice(1), '-m', 'venv', ...(existsSync(venv) ? ['--clear'] : []), '.venv']]]),
    ['Memasang paket Python', venv, ['-m', 'pip', 'install', '-r', 'requirements.txt']],
    ['Mengunduh browser Remotion', process.execPath, [join(root, 'node_modules', '@remotion', 'cli', 'remotion-cli.js'), 'browser', 'ensure']],
  ];
  for (const [judul, cmd, args] of langkah) {
    if (dry) { log(`(dry-run) ${judul}: ${[cmd, ...args].join(' ')}`); continue; }
    log(`\n== ${judul} ==`);
    const h = jalankan(cmd, args, { cwd: root });
    if (h.status !== 0) {
      log(`GAGAL: ${judul} (${[cmd, ...args].join(' ')}), ${h.error?.message ?? `kode ${h.status}`}. Tutup agy dan Claude Code yang membuka folder ini, periksa internet, lalu jalankan node install.mjs lagi. Lihat INSTALL.md.`);
      return 1;
    }
  }

  log('');
  const kosong = periksaEnv(root, opsi);
  const server = join(root, 'mcp', 'server.mjs');
  const entri = { command: process.execPath, args: [server] };
  const klien = [
    !argv.includes('--tanpa-agy') && ['.agents', join(root, '.agents', 'mcp_config.json'), { ...entri, cwd: root, timeoutSeconds: 600 }],
    !argv.includes('--tanpa-claude') && ['.claude', join(root, '.mcp.json'), { type: 'stdio', ...entri }],
  ].filter(Boolean);
  const skills = join(root, 'skills');
  const nama = existsSync(skills) ? readdirSync(skills).filter((n) => existsSync(join(skills, n, 'SKILL.md'))) : [];
  if (!nama.length) log('PERINGATAN: folder skills/ kosong, tidak ada skill yang dipasang.');
  let beres = true;
  for (const [folder, config, isi] of klien) {
    const coba = (apa, fn) => {
      try { return fn(); } catch (e) {
        log(`GAGAL: ${apa} tidak bisa ditulis (${e.code ?? e.message}). Tutup agy dan Claude Code, lalu jalankan node install.mjs lagi.`);
        return false;
      }
    };
    if (coba(config, () => daftarkan(config, isi, opsi)) === false) beres = false;
    for (const n of nama) {
      const tujuan = join(root, folder, 'skills', n);
      if (coba(tujuan, () => salinSkill(join(skills, n), tujuan, opsi)) === false) beres = false;
    }
  }

  if (dry) log('(dry-run) pemeriksaan diri dilewati. Tidak ada yang diubah.');
  else if (!existsSync(server)) {
    log(`Pemeriksaan diri GAGAL: ${server} belum ada. Jalankan git pull, lalu node install.mjs lagi.`);
    beres = false;
  } else {
    try {
      log(`Pemeriksaan diri: server menjawab dengan ${await periksaServer(server, { cwd: root })} alat.`);
    } catch (e) {
      log(`Pemeriksaan diri GAGAL: ${e.message}`);
      beres = false;
    }
  }

  log('\nLangkah berikutnya:');
  if (kosong.includes('ELEVENLABS_API_KEY')) log('- Isi ELEVENLABS_API_KEY di file .env (buka sendiri dengan editor teks, jangan kirim kunci lewat chat).');
  const lain = kosong.filter((k) => k !== 'ELEVENLABS_API_KEY');
  if (lain.length) log(`- Masih kosong dan boleh dibiarkan: ${lain.join(', ')}.`);
  log(`- Buka agy atau Claude Code di folder ${root}, percayai (trust) folder itu, lalu mulai dengan /ide-cerita.`);
  if (!beres) log('\nPemasangan BELUM lengkap, lihat pesan GAGAL di atas.');
  return beres ? 0 : 1;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await pasang({ argv: process.argv.slice(2) });
}
