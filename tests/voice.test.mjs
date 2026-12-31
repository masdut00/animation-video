import { test, mock, after } from 'node:test';
import assert from 'node:assert/strict';
import fs, { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { saveConcept, setCast, saveScript, approve, openSeries, folderEpisode } from '../mcp/lib/series.mjs';
import { tulisWav } from '../mcp/lib/wav.mjs';
import { catatRencana, planVoice, makeVoice, rencanaAda, spawnPython, PYTHON } from '../mcp/lib/voice.mjs';

delete process.env.ELEVENLABS_MODEL_ID;
const contoh = JSON.parse(readFileSync(new URL('fixtures/episode-contoh.json', import.meta.url), 'utf8'));
const akar = mkdtempSync(join(tmpdir(), 'suara uji é-'));
after(() => rmSync(akar, { recursive: true, force: true }));
let n = 0;

const naskah = (baris, ubah = () => {}) => {
  const sb = structuredClone(contoh);
  const [adegan] = sb.adegan;
  adegan.shot = baris.map(([karakter, teks]) => ({ kamera: 'lebar', dialog: { karakter, teks } }));
  sb.adegan = [adegan];
  sb.akhir = { jenis: 'terpotong' };
  ubah(sb);
  return sb;
};
const banyak = (jumlah) => Array.from({ length: jumlah }, (_, i) => ['bimo', `Kalimat nomor ${i + 1}.`]);
const siap = (sb, pemain = [{ id: 'bimo' }, { id: 'raka' }]) => {
  const f = join(akar, `cerita ${++n}`);
  saveConcept(f, { judul: 'Kisah Eka', jumlahEpisode: 3, garisBesar: ['a', 'b', 'c'], gaya: 'A' });
  setCast(f, pemain);
  for (const j of ['konsep', 'gaya', 'pemain']) approve(f, j);
  saveScript(f, 1, sb);
  approve(f, 'naskah', 1);
  return f;
};
const opsi = (args, nama) => args[args.indexOf(nama) + 1];

// mesin suara tiruan: mencatat setiap jalan, bisa berhenti sesudah `kuota` baris
// meniru hasil generate_voice.py di folder keluaran: WAV lalu meta-nya
const buat = (args, d, nilai = 0.2) => {
  const dasar = join(opsi(args, '--output-dir'), `${d.turn_id}_${d.character_id}`);
  // bunyi dan panjangnya mengikuti teks, supaya rekaman yang tertukar ketahuan
  const isi = d.text ?? d.catatan.teks, bunyi = new Float64Array(2400 + 100 * isi.length).fill(nilai);
  [...isi].forEach((h, i) => { bunyi[i] = h.charCodeAt(0) / 1000; });
  tulisWav(`${dasar}.wav`, bunyi, 24000);
  const sha = createHash('sha256').update(readFileSync(`${dasar}.wav`)).digest('hex');
  writeFileSync(`${dasar}.meta.json`, JSON.stringify({ catatan: d.catatan, audio_sha256: sha }));
  return dasar;
};
const mesin = ({ kuota = Infinity, galat = '', peringatan, nilai = 0.2 } = {}) => {
  const jalan = [];
  const jalankan = async (args, { onLine }) => {
    const dialog = JSON.parse(readFileSync(opsi(args, '--input'), 'utf8'));
    const dirProfil = opsi(args, '--profiles-dir');
    const profil = Object.fromEntries(readdirSync(dirProfil).map((f) => [f, JSON.parse(readFileSync(join(dirProfil, f), 'utf8'))]));
    jalan.push({ args, dialog, profil, penyedia: opsi(args, '--provider'), id: dialog.dialogues.map((d) => d.turn_id) });
    if (peringatan) onLine(`@@MODEL_ENV ${peringatan}`);
    for (const d of dialog.dialogues) {
      if (kuota-- <= 0) return { kode: 1, galat };
      buat(args, d, nilai);
      onLine(`@@SELESAI ${d.turn_id}`);
    }
    return { kode: 0, galat: '' };
  };
  return { jalan, jalankan };
};
const wav = (f, id) => join(folderEpisode(f, 1), 'suara', `${id}.wav`);
const id = (i) => `a01-s${String(i).padStart(2, '0')}`;

test('ditolak jika naskah belum disetujui', async () => {
  const f = siap(naskah(banyak(2)));
  saveScript(f, 1, naskah(banyak(3)));
  const { jalan, jalankan } = mesin();
  await assert.rejects(makeVoice(f, 1, { jalankan }), /belum disetujui/);
  assert.equal(jalan.length, 0);
});

test('24 baris dalam satu adegan dipecah jadi 10 + 10 + 4', async () => {
  const f = siap(naskah(banyak(24)));
  const { jalan, jalankan } = mesin();
  const kemajuan = [];
  const hasil = await makeVoice(f, 1, { jalankan, onProgress: (p) => kemajuan.push(p) });
  assert.deepEqual(jalan.map((j) => j.id.length), [10, 10, 4]);
  assert.equal(hasil.selesai.length, 24);
  assert.deepEqual(hasil.kurang, []);
  assert.equal(hasil.sebab, undefined);
  assert.deepEqual(kemajuan.at(-1), { id: id(24), selesai: 24, total: 24 });
  assert.equal(kemajuan.length, 24);
  assert.ok(existsSync(wav(f, id(24))));
  assert.ok(!existsSync(opsi(jalan[0].args, '--input')), 'file sementara dibuang');
  assert.ok(!existsSync(opsi(jalan[0].args, '--profiles-dir')));
});

test('dua suara dari penyedia berbeda dijalankan terpisah', async () => {
  const f = siap(naskah([['bimo', 'Satu.'], ['raka', 'Dua.'], ['bimo', 'Tiga.']]),
    [{ id: 'bimo' }, { id: 'raka', suara: { penyedia: 'gemini', profil: 'raka' } }]);
  const { jalan, jalankan } = mesin();
  await makeVoice(f, 1, { jalankan });
  assert.deepEqual(jalan.map((j) => [j.penyedia, j.id]), [['elevenlabs', [id(1), id(3)]], ['gemini', [id(2)]]]);
  assert.equal(opsi(jalan[0].args, '--model'), 'eleven_v4');
  assert.ok(!jalan[1].args.includes('--model'));
});

test('kuota habis di baris 7: 6 baris tersimpan, kurang berisi sisanya, percobaan ulang hanya meminta sisanya', async () => {
  const f = siap(naskah(banyak(12)));
  const galat = 'Traceback ...\nvoice_engine.base_provider.AuthenticationError: ElevenLabs authentication/plan error: headers: {\'x\': \'1\'}, status_code: 401, body: {\'detail\': {\'status\': \'quota_exceeded\'}} sk_rahasia123';
  const awal = await makeVoice(f, 1, { jalankan: mesin({ kuota: 6, galat }).jalankan });
  assert.equal(awal.selesai.length, 6);
  assert.deepEqual(awal.kurang, [7, 8, 9, 10, 11, 12].map(id));
  assert.match(awal.sebab, /kredit/i);
  assert.doesNotMatch(awal.sebab, /sk_|Traceback/);
  assert.deepEqual(planVoice(f, 1).kurang, awal.kurang);
  const { jalan, jalankan } = mesin();
  const ulang = await makeVoice(f, 1, { jalankan });
  assert.deepEqual(jalan.flatMap((j) => j.id), awal.kurang);
  assert.deepEqual(ulang.kurang, []);
});

test('pesan kesalahan lain diterjemahkan tanpa membocorkan isi aslinya', async () => {
  const f = siap(naskah(banyak(1)));
  const kasus = [
    ["AuthenticationError: {'status': 'missing_permissions'}", /izin/],
    ['AuthenticationError: Missing ELEVENLABS_API_KEY. Set it in .env', /kunci API/i],
    ["ProviderError: status_code: 401, body: {'status': 'invalid_api_key'}", /kunci API/i],
    ["ModelUnavailableError: ElevenLabs voice/model unavailable: {'status': 'voice_not_found'}", /atur_pemain/],
    ['ProviderError: ElevenLabs TTS generation failed: [Errno 11001] getaddrinfo failed', /internet/],
    ["ModuleNotFoundError: No module named 'yaml'", /pip install -r requirements.txt/],
    ['ValueError: sk_rahasia123', /ValueError/],
  ];
  for (const [galat, pesan] of kasus) {
    const { sebab, kurang } = await makeVoice(f, 1, { jalankan: mesin({ kuota: 0, galat: `  line 429, in x\n${galat}\n` }).jalankan });
    assert.match(sebab, pesan, galat);
    assert.doesNotMatch(sebab, /sk_/);
    assert.deepEqual(kurang, [id(1)]);
  }
});

test('tidak pernah mengganti penyedia sendiri', async () => {
  const f = siap(naskah([['bimo', 'Satu.'], ['raka', 'Dua.']]));
  const { jalan, jalankan } = mesin({ kuota: 0, galat: 'QuotaExhaustedError: quota' });
  const hasil = await makeVoice(f, 1, { jalankan });
  assert.deepEqual(jalan.map((j) => j.penyedia), ['elevenlabs']);
  assert.equal(hasil.kurang.length, 2);
});

test('scene_id memuat id serial, episode, dan adegan', async () => {
  const f = siap(naskah(banyak(1)));
  const { jalan, jalankan } = mesin();
  await makeVoice(f, 1, { jalankan });
  const serial = openSeries(f).id;
  assert.match(serial, /^kisah-eka-[0-9a-f]{6}$/);
  assert.equal(jalan[0].dialog.scene_id, `${serial}-ep001-a01`);
  assert.deepEqual(Object.keys(jalan[0].profil), [`${serial}__bimo.json`]);
});

test('baris basi direkam ulang, yang lain tidak dikirim lagi', async () => {
  const sb = naskah([['bimo', 'Satu.'], ['raka', 'Dua.']]);
  const f = siap(sb);
  await makeVoice(f, 1, { jalankan: mesin().jalankan });
  const rekaman = () => JSON.parse(readFileSync(join(folderEpisode(f, 1), 'suara', 'rekaman.json'), 'utf8'));
  assert.deepEqual(rekaman()[id(1)], {
    penyedia: 'elevenlabs', suara: 'Om57ag5yxmqd8BMDQ4A0', model: 'eleven_v4',
    setelan: { stability: 0.35, similarity_boost: 0.75 }, teks: 'Satu.', tanda: ['[exaggerated cartoon voice]', '[excited]'],
  });
  assert.deepEqual(planVoice(f, 1).kurang, []);

  const lama = new Date(Date.now() - 100_000);
  utimesSync(wav(f, id(1)), lama, lama);
  const utuh = statSync(wav(f, id(2))).mtimeMs;
  const baru = structuredClone(sb);
  baru.adegan[0].shot[0].dialog.emosi = 'sad';
  saveScript(f, 1, baru);
  approve(f, 'naskah', 1);
  let { jalan, jalankan } = mesin();
  await makeVoice(f, 1, { jalankan });
  assert.deepEqual(jalan.flatMap((j) => j.id), [id(1)]);
  assert.ok(statSync(wav(f, id(1))).mtimeMs > lama.getTime() + 50_000);
  assert.equal(statSync(wav(f, id(2))).mtimeMs, utuh);

  // suara diganti pemilik
  setCast(f, [{ id: 'bimo' }, { id: 'raka', suara: 'abcdefghij0123456789' }]);
  approve(f, 'pemain');
  ({ jalan, jalankan } = mesin());
  await makeVoice(f, 1, { jalankan });
  assert.deepEqual(jalan.flatMap((j) => j.id), [id(2)]);
  const profil = jalan[0].profil[`${openSeries(f).id}__raka.json`];
  assert.equal(profil.provider_overrides.elevenlabs.voice_id, 'abcdefghij0123456789');
  assert.equal(rekaman()[id(2)].suara, 'abcdefghij0123456789');

  rmSync(wav(f, id(2)));
  assert.deepEqual(planVoice(f, 1).kurang, [id(2)]);
});

test('planVoice menghitung huruf yang benar-benar dikirim, hanya untuk yang belum direkam', async () => {
  const f = siap(naskah([['bimo', 'Satu.'], ['raka', 'Dua.']]));
  const rencana = planVoice(f, 1);
  const huruf = rencana.baris.map((b) => [...b.tanda, b.teks].join(' ').length);
  assert.deepEqual(rencana.baris.map((b) => [b.id, b.huruf, b.perlu]), [[id(1), huruf[0], true], [id(2), huruf[1], true]]);
  assert.equal(rencana.huruf, huruf[0] + huruf[1]);
  assert.deepEqual(rencana.perPenyedia, { elevenlabs: { baris: 2, huruf: rencana.huruf } });
  await makeVoice(f, 1, { jalankan: mesin().jalankan });
  assert.deepEqual(planVoice(f, 1).perPenyedia, {});
  assert.equal(planVoice(f, 1).huruf, 0);
});

test('model lain di komputer pemilik menghasilkan peringatan', async () => {
  const f = siap(naskah(banyak(1)));
  const { peringatan } = await makeVoice(f, 1, { jalankan: mesin({ peringatan: 'eleven_v3' }).jalankan });
  assert.match(peringatan.join(), /eleven_v3.*eleven_v4/);
  process.env.ELEVENLABS_MODEL_ID = 'eleven_flash_v2_5';
  try { assert.match(planVoice(f, 1).peringatan.join(), /eleven_flash_v2_5/); } finally { delete process.env.ELEVENLABS_MODEL_ID; }
});

test('pembatalan menyimpan yang sudah jadi', async () => {
  const f = siap(naskah(banyak(12)));
  const batal = new AbortController();
  const { jalan, jalankan } = mesin();
  const hasil = await makeVoice(f, 1, { jalankan, signal: batal.signal, onProgress: () => batal.abort() });
  assert.equal(jalan.length, 1);
  assert.equal(hasil.selesai.length, 10);
  assert.deepEqual(hasil.kurang, [id(11), id(12)]);
  assert.match(hasil.sebab, /dibatalkan/i);
});

test('spawnPython: Python tidak ada, dan pembatalan mematikan proses', async () => {
  await assert.rejects(spawnPython([], { python: join(akar, 'tak ada') }), /pip install -r requirements.txt/);
  const batal = new AbortController();
  const jalan = spawnPython(['-e', 'console.log("hidup"); setTimeout(() => {}, 60000)'],
    { python: process.execPath, skrip: null, signal: batal.signal, onLine: () => batal.abort() });
  assert.notEqual((await jalan).kode, 0);
});

// memastikan argumen diterima skrip asli dan teks yang dihitung Node sama dengan yang dikirim Python
test('cocok dengan generate_voice.py asli (--dry-run)', { skip: !existsSync(PYTHON) }, async () => {
  const f = siap(naskah([['bimo', 'Waduh, gawat!'], ['raka', 'Tenang saja.'], ['narrator', 'Sore itu.']]));
  const kirim = [];
  const palsu = mesin();
  const hasil = await makeVoice(f, 1, {
    jalankan: async (args, opsiJalan) => {
      const kering = await spawnPython([...args, '--dry-run'], { onLine: (b) => { const t = b.match(/^\s+Prompt: (.*)$/); if (t) kirim.push(t[1]); } });
      assert.equal(kering.kode, 0, kering.galat);
      return palsu.jalankan(args, opsiJalan);
    },
  });
  assert.equal(hasil.kurang.length, 0);
  const rekaman = JSON.parse(readFileSync(join(folderEpisode(f, 1), 'suara', 'rekaman.json'), 'utf8'));
  assert.deepEqual(kirim, [1, 2, 3].map((i) => [...rekaman[id(i)].tanda, rekaman[id(i)].teks].join(' ')));
});

test('gagal menyimpan: mesin dihentikan supaya tidak membeli baris berikutnya', async () => {
  const f = siap(naskah(banyak(2)));
  mkdirSync(wav(f, id(1)), { recursive: true });
  const palsu = mesin();
  let sinyal;
  const hasil = await makeVoice(f, 1, { jalankan: (args, o) => { sinyal = o.signal; return palsu.jalankan(args, o); } });
  assert.ok(sinyal.aborted);
  assert.match(hasil.sebab, /tidak bisa disimpan.*Tutup program/);
  // baris 2 sudah telanjur dibuat mesin, jadi tetap disimpan
  assert.deepEqual([hasil.selesai, hasil.kurang], [[id(2)], [id(1)]]);
});

test('episode yang sudah ditutup tidak direkam ulang', async () => {
  const f = siap(naskah(banyak(2)));
  const serial = join(f, 'serial.json');
  writeFileSync(serial, JSON.stringify({ ...openSeries(f), episode: [{ ep: 1 }] }));
  const { jalan, jalankan } = mesin();
  await assert.rejects(makeVoice(f, 1, { jalankan }), /sudah ditutup/);
  assert.equal(jalan.length, 0);
});

test('model lain di .env diperingatkan sebelum merekam', () => {
  const f = siap(naskah(banyak(1)));
  assert.match(planVoice(f, 1, { modelEnv: 'eleven_v3' }).peringatan[0], /eleven_v3.*eleven_v4/);
  assert.deepEqual(planVoice(f, 1, { modelEnv: 'eleven_v4' }).peringatan, []);
});

// gagalkan renameSync ke file tertentu; `lolos` panggilan pertama dibiarkan
const gagalGanti = (akhiran, lolos = 0) => {
  const asli = fs.renameSync;
  mock.method(fs, 'renameSync', (dari, ke) => {
    if (String(ke).endsWith(akhiran) && lolos-- <= 0) throw Object.assign(new Error('dipegang'), { code: 'EPERM' });
    return asli(dari, ke);
  });
  syncBuiltinESMExports();
  return () => { mock.restoreAll(); syncBuiltinESMExports(); };
};
const ganti = (f, sb) => { saveScript(f, 1, sb); approve(f, 'naskah', 1); };
const direkamLaluDiubah = async () => {
  const sb = naskah(banyak(1));
  const f = siap(sb);
  await makeVoice(f, 1, { jalankan: mesin().jalankan });
  const lama = readFileSync(wav(f, id(1)));
  const baru = structuredClone(sb);
  baru.adegan[0].shot[0].dialog.emosi = 'sad';
  ganti(f, baru);
  return { f, sb, lama };
};
// nama simpanan memuat sidik, jadi hanya jenisnya yang dibandingkan
const sisa = (f) => readdirSync(join(folderEpisode(f, 1), 'suara')).map((x) => x.replace(/^(arsip|baru)-[0-9a-f]{12}/, '$1')).sort();

test('rekaman.json gagal ditulis: audio baru tidak pernah dianggap cocok dengan catatan lama', async () => {
  for (const lolos of [0, 1]) {
    const { f, sb, lama } = await direkamLaluDiubah();
    const pulih = gagalGanti('rekaman.json', lolos);
    const hasil = await makeVoice(f, 1, { jalankan: mesin({ nilai: 0.5 }).jalankan }).finally(pulih);
    assert.match(hasil.sebab, /tidak bisa disimpan/);
    ganti(f, sb);
    assert.ok(planVoice(f, 1).kurang.length || readFileSync(wav(f, id(1))).equals(lama), `lolos ${lolos}`);
  }
});

test('gagal mengganti WAV lama: audio yang sudah dibayar dipakai di percobaan berikutnya tanpa dikirim lagi', async () => {
  const { f, lama } = await direkamLaluDiubah();
  const pulih = gagalGanti(`${id(1)}.wav`);
  const awal = await makeVoice(f, 1, { jalankan: mesin({ nilai: 0.5 }).jalankan }).finally(pulih);
  assert.match(awal.sebab, /tidak bisa disimpan/);
  const rencana = planVoice(f, 1);
  assert.deepEqual([rencana.kurang, rencana.huruf, rencana.perPenyedia], [[id(1)], 0, {}]);
  const { jalan, jalankan } = mesin();
  const ulang = await makeVoice(f, 1, { jalankan });
  assert.equal(jalan.length, 0);
  assert.deepEqual([ulang.selesai, ulang.kurang], [[id(1)], []]);
  assert.ok(!readFileSync(wav(f, id(1))).equals(lama));
  assert.deepEqual(sisa(f), [`${id(1)}.wav`, 'arsip.wav', 'rekaman.json']);
});

test('audio menunggu yang tidak cocok lagi tidak dipakai, tetapi disimpan karena sudah dibayar', async () => {
  const { f, sb } = await direkamLaluDiubah();
  const pulih = gagalGanti(`${id(1)}.wav`);
  await makeVoice(f, 1, { jalankan: mesin().jalankan }).finally(pulih);
  const lain = structuredClone(sb);
  lain.adegan[0].shot[0].dialog.teks = 'Lain lagi.';
  ganti(f, lain);
  const { jalan, jalankan } = mesin();
  await makeVoice(f, 1, { jalankan });
  assert.deepEqual(jalan.flatMap((j) => j.id), [id(1)]);
  assert.deepEqual(sisa(f), [`${id(1)}.wav`, 'arsip.wav', 'baru.wav', 'rekaman.json']);
});

test('galat dari onProgress tidak menggagalkan apa pun', async () => {
  const f = siap(naskah(banyak(2)));
  const hasil = await makeVoice(f, 1, { jalankan: mesin().jalankan, onProgress: () => { throw new Error('tampilan rusak'); } });
  assert.deepEqual([hasil.selesai, hasil.kurang, hasil.sebab], [[id(1), id(2)], [], undefined]);
});

test('WAV lengkap yang belum diumumkan tetap dipakai, yang tanpa meta tidak', async () => {
  const f = siap(naskah(banyak(2)));
  const hasil = await makeVoice(f, 1, {
    jalankan: async (args) => {
      const [satu, dua] = JSON.parse(readFileSync(opsi(args, '--input'), 'utf8')).dialogues;
      buat(args, satu);
      rmSync(`${buat(args, dua)}.meta.json`);
      return { kode: 1, galat: 'ProviderError: putus' };
    },
  });
  assert.deepEqual([hasil.selesai, hasil.kurang], [[id(1)], [id(2)]]);
  assert.ok(hasil.sebab);
});

test('episode tertutup: tidak ada yang perlu direkam', () => {
  const f = siap(naskah(banyak(2)));
  writeFileSync(join(f, 'serial.json'), JSON.stringify({ ...openSeries(f), episode: [{ ep: 1 }] }));
  const rencana = planVoice(f, 1);
  assert.deepEqual([rencana.kurang, rencana.huruf, rencana.perPenyedia], [[], 0, {}]);
});

// proses Node mati sesudah mesin menyelesaikan `jadi` baris: tidak ada pengumuman, sapuan, maupun pembersihan
const matiDiTengah = async (f, jadi, rusak = () => {}) => {
  await assert.rejects(makeVoice(f, 1, {
    jalankan: async (args) => {
      const { dialogues } = JSON.parse(readFileSync(opsi(args, '--input'), 'utf8'));
      for (const d of dialogues.slice(0, jadi)) rusak(buat(args, d), d);
      throw new Error('proses mati');
    },
  }), /proses mati/);
};

test('proses mati di tengah: baris yang sudah jadi tidak dibayar lagi', async () => {
  const f = siap(naskah(banyak(5)));
  await matiDiTengah(f, 2);
  const rencana = planVoice(f, 1);
  assert.equal(rencana.kurang.length, 5);
  assert.equal(rencana.perPenyedia.elevenlabs.baris, 3);
  const { jalan, jalankan } = mesin();
  const hasil = await makeVoice(f, 1, { jalankan });
  assert.deepEqual(jalan.flatMap((j) => j.id), [id(3), id(4), id(5)]);
  assert.equal(hasil.selesai.length, 5);
  assert.deepEqual(sisa(f), [1, 2, 3, 4, 5].map((i) => `${id(i)}.wav`).concat('rekaman.json'));
});

test('sisa yang teksnya sudah diubah atau WAV-nya setengah tertulis dikirim ulang', async () => {
  const sb = naskah(banyak(5));
  const f = siap(sb);
  await matiDiTengah(f, 3, (dasar, d) => {
    if (d.turn_id === id(2)) writeFileSync(`${dasar}.wav`, readFileSync(`${dasar}.wav`).subarray(0, 1000));
  });
  const baru = structuredClone(sb);
  baru.adegan[0].shot[0].dialog.teks = 'Sudah diubah.';
  ganti(f, baru);
  const { jalan, jalankan } = mesin();
  await makeVoice(f, 1, { jalankan });
  assert.deepEqual(jalan.flatMap((j) => j.id), [id(1), id(2), id(4), id(5)]);
});

test('berkas sementara tidak menumpuk, dan rekaman baris yang dibuang disimpan', async () => {
  const sb = naskah(banyak(3));
  const f = siap(sb);
  await matiDiTengah(f, 3);
  writeFileSync(join(folderEpisode(f, 1), 'suara', 'rekaman.json.abc.tmp'), 'x');
  const baru = structuredClone(sb);
  baru.adegan[0].shot.pop();
  ganti(f, baru);
  await makeVoice(f, 1, { jalankan: mesin().jalankan });
  assert.deepEqual(sisa(f), [`${id(1)}.wav`, `${id(2)}.wav`, 'baru.wav', 'rekaman.json']);
});

test('gagal mengganti WAV lama lalu naskah dikembalikan: tidak membayar lagi', async () => {
  const { f, sb, lama } = await direkamLaluDiubah();
  const pulih = gagalGanti(`${id(1)}.wav`);
  await makeVoice(f, 1, { jalankan: mesin({ nilai: 0.5 }).jalankan }).finally(pulih);
  ganti(f, sb);
  assert.deepEqual(planVoice(f, 1).kurang, []);
  assert.ok(readFileSync(wav(f, id(1))).equals(lama));
});

test('ulang: baris yang tidak berubah direkam lagi, dan rekaman lama tetap berlaku sampai yang baru terpasang', async () => {
  const f = siap(naskah(banyak(2)));
  await makeVoice(f, 1, { jalankan: mesin().jalankan });
  const lama = readFileSync(wav(f, id(1))), ulang = [id(1)];
  assert.throws(() => planVoice(f, 1, { ulang: ['a09-s01'] }), /Baris "a09-s01" tidak ada.*a01-s02/);
  assert.deepEqual([planVoice(f, 1).kurang, planVoice(f, 1, { ulang }).kurang], [[], ulang]);
  assert.ok(planVoice(f, 1, { ulang }).huruf > 0);
  const gagal = await makeVoice(f, 1, { ulang, jalankan: mesin({ kuota: 0, galat: 'quota' }).jalankan });
  assert.deepEqual([gagal.selesai, gagal.kurang, planVoice(f, 1).kurang], [[], ulang, []]);
  assert.ok(readFileSync(wav(f, id(1))).equals(lama));
  // sudah dibayar tetapi tidak bisa dipasang: permintaan berikutnya tidak membayar lagi
  const pulih = gagalGanti(`${id(1)}.wav`);
  await makeVoice(f, 1, { ulang, jalankan: mesin({ nilai: 0.5 }).jalankan }).finally(pulih);
  assert.ok(readFileSync(wav(f, id(1))).equals(lama));
  assert.equal(planVoice(f, 1, { ulang }).huruf, 0);
  const { jalan, jalankan } = mesin();
  assert.deepEqual((await makeVoice(f, 1, { ulang, jalankan })).selesai, ulang);
  assert.equal(jalan.length, 0);
  assert.ok(!readFileSync(wav(f, id(1))).equals(lama));
  // terpasang: permintaan baru membayar lagi, dan hanya baris itu yang dikirim
  assert.ok(planVoice(f, 1, { ulang }).huruf > 0);
  await makeVoice(f, 1, { ulang, jalankan });
  assert.deepEqual(jalan.flatMap((j) => j.id), ulang);
});

test('ulang: sisa rekaman yang sama dengan yang terpasang tidak dianggap rekaman baru', async () => {
  const f = siap(naskah(banyak(1))), ulang = [id(1)], dir = join(folderEpisode(f, 1), 'suara');
  await makeVoice(f, 1, { jalankan: mesin().jalankan });
  const d = { turn_id: id(1), character_id: 'bimo', catatan: JSON.parse(readFileSync(join(dir, 'rekaman.json'), 'utf8'))[id(1)] };
  fs.mkdirSync(join(dir, '.mesin'));
  buat(['--output-dir', join(dir, '.mesin')], d);
  assert.ok(planVoice(f, 1, { ulang }).huruf > 0);
  const gagal = await makeVoice(f, 1, { ulang, jalankan: async () => ({ kode: 1, galat: 'quota' }) });
  assert.deepEqual([gagal.selesai, gagal.kurang], [[], ulang]);
});

// ---------- rekaman mengikuti isi ----------
const susunShot = (f, ubah) => {
  const sb = JSON.parse(readFileSync(join(folderEpisode(f, 1), 'storyboard.json'), 'utf8'));
  ubah(sb.adegan[0].shot, sb);
  ganti(f, sb);
};
const DIAM = { kamera: 'lebar', durasi: 2 };
const bicara = (teks, karakter = 'bimo') => ({ kamera: 'lebar', dialog: { karakter, teks } });
// isi WAV tiap baris menurut urutan naskah
const isiWav = (f) => planVoice(f, 1).baris.map((b) => readFileSync(wav(f, b.id)));
const direkam = async (...teks) => {
  const f = siap(naskah(teks.map((t) => ['bimo', t])));
  await makeVoice(f, 1, { jalankan: mesin().jalankan });
  return { f, asal: isiWav(f) };
};
// rencananya gratis, mesin tidak dipanggil, dan tiap baris berbunyi seperti yang diharapkan
const gratis = async (f, harap, pesan = '') => {
  const rencana = planVoice(f, 1);
  assert.deepEqual([rencana.huruf, rencana.perPenyedia], [0, {}], pesan);
  const { jalan, jalankan } = mesin({ nilai: 0.9 });
  const hasil = await makeVoice(f, 1, { jalankan });
  assert.deepEqual([jalan.length, hasil.kurang, hasil.sebab, planVoice(f, 1).kurang], [0, [], undefined, []], pesan);
  isiWav(f).forEach((w, i) => assert.ok(w.equals(harap[i]), `${pesan} baris ${i + 1} salah rekaman`));
};
const ulangi = (f, no, nilai) => makeVoice(f, 1, { ulang: [id(no)], jalankan: mesin({ nilai }).jalankan });

test('menyisipkan satu shot diam: tidak ada baris yang dibayar lagi', async () => {
  const { f, asal } = await direkam('Satu.', 'Dua dua.', 'Tiga tiga tiga.');
  const lama = new Date(Date.now() - 100_000);
  for (const i of [1, 2, 3]) utimesSync(wav(f, id(i)), lama, lama);
  susunShot(f, (shot) => shot.splice(1, 0, DIAM));
  const rencana = planVoice(f, 1);
  assert.deepEqual([rencana.kurang, rencana.huruf], [[id(3), id(4)], 0]);
  assert.ok(rencana.baris.slice(1).every((b) => b.gratis && /tanpa biaya/.test(b.sebab)));
  await gratis(f, asal);
  assert.ok(statSync(wav(f, id(3))).mtimeMs > lama.getTime() + 50_000, 'preview lama harus terlihat basi');
  assert.deepEqual(sisa(f), [`${id(1)}.wav`, `${id(3)}.wav`, `${id(4)}.wav`, 'rekaman.json']);
});

test('membuang, menukar, menggeser berantai, dan memindahkan adegan tidak memakan biaya', async () => {
  const { f, asal: [a, b, c] } = await direkam('Satu.', 'Dua dua.', 'Tiga tiga tiga.');
  susunShot(f, (shot) => shot.shift());
  await gratis(f, [b, c], 'buang');
  susunShot(f, (shot) => shot.unshift(bicara('Satu.')));
  await gratis(f, [a, b, c], 'kembalikan');
  susunShot(f, (shot) => shot.reverse());
  await gratis(f, [c, b, a], 'tukar');
  susunShot(f, (shot) => shot.push(shot.shift()));
  await gratis(f, [b, a, c], 'berantai');
  susunShot(f, (shot, sb) => sb.adegan.unshift({ ...sb.adegan[0], id: 'a02', shot: shot.splice(1) }));
  await gratis(f, [a, c, b], 'adegan');
  susunShot(f, (shot, sb) => sb.adegan.reverse());
  await gratis(f, [b, a, c], 'adegan ditukar');
});

test('hanya yang tidak dikirim ke mesin suara berubah: tidak ada yang perlu dibuat', async () => {
  const { f } = await direkam('Satu satu.');
  susunShot(f, ([shot], sb) => { shot.gerak_kamera = 'maju-pelan'; shot.dialog.tekanan = ['satu']; sb.judul = 'Lain'; });
  assert.deepEqual(planVoice(f, 1).kurang, []);
});

test('hanya baris yang isinya berubah yang dibayar, dan rencana menyebut sebabnya', async () => {
  const f = siap(naskah([['bimo', 'Satu.'], ['bimo', 'Dua dua.'], ['raka', 'Tiga.'], ['bimo', 'Empat.']]));
  await makeVoice(f, 1, { jalankan: mesin().jalankan });
  const [satu] = isiWav(f);
  susunShot(f, (shot) => { shot.unshift(DIAM, bicara('Kalimat baru.')); shot[3].dialog.emosi = 'sad'; });
  rmSync(wav(f, id(4)));
  setCast(f, [{ id: 'bimo' }, { id: 'raka', suara: 'abcdefghij0123456789' }]);
  approve(f, 'pemain');
  const rencana = planVoice(f, 1), sebab = Object.fromEntries(rencana.baris.map((b) => [b.id, b.sebab]));
  assert.match(sebab[id(2)], /teks/);
  assert.match(sebab[id(3)], /tanpa biaya/);
  assert.match(sebab[id(4)], /emosi/);
  assert.match(sebab[id(5)], /suara tokoh/);
  assert.match(sebab[id(6)], /hilang/);
  assert.equal(rencana.huruf, rencana.baris.filter((b) => !b.gratis).reduce((jumlah, b) => jumlah + b.huruf, 0));
  assert.match(planVoice(f, 1, { ulang: [id(3)] }).baris[1].sebab, /diminta/);
  const { jalan, jalankan } = mesin({ nilai: 0.9 });
  await makeVoice(f, 1, { jalankan });
  assert.deepEqual(jalan.flatMap((j) => j.id), [2, 4, 5, 6].map(id));
  assert.ok(readFileSync(wav(f, id(3))).equals(satu));
});

test('teks diubah lalu dikembalikan: rekaman pertama dipakai lagi', async () => {
  const { f, asal } = await direkam('Satu.', 'Dua dua.');
  susunShot(f, (shot) => { shot[0].dialog.teks = 'Lain.'; });
  await makeVoice(f, 1, { jalankan: mesin({ nilai: 0.5 }).jalankan });
  assert.ok(!isiWav(f)[0].equals(asal[0]));
  susunShot(f, (shot) => { shot[0].dialog.teks = 'Satu.'; });
  await gratis(f, asal);
});

test('kuota habis sesudah pergeseran: yang pindah tetap terpasang dan rencana berikutnya hanya berisi yang baru', async () => {
  const { f, asal } = await direkam('Satu.', 'Dua dua.', 'Tiga tiga tiga.');
  susunShot(f, (shot) => shot.unshift(bicara('Baru.')));
  const hasil = await makeVoice(f, 1, { jalankan: mesin({ kuota: 0, galat: 'quota' }).jalankan });
  assert.deepEqual([hasil.kurang, hasil.selesai], [[id(1)], [id(2), id(3), id(4)]]);
  assert.deepEqual(planVoice(f, 1).kurang, [id(1)]);
  await makeVoice(f, 1, { jalankan: mesin({ nilai: 0.9 }).jalankan });
  isiWav(f).slice(1).forEach((w, i) => assert.ok(w.equals(asal[i])));
});

test('dua baris sama persis memakai satu rekaman, dan ulang hanya mengganti satu baris di mana pun ia pindah', async () => {
  const { f, asal: [k, a] } = await direkam('Hah?', 'Ada apa.');
  susunShot(f, (shot) => shot.push(bicara('Hah?')));
  await gratis(f, [k, a, k], 'baris kembar baru');
  await ulangi(f, 1, 0.5);
  const [baru, , tetap] = isiWav(f);
  assert.ok(tetap.equals(k) && !baru.equals(k));
  susunShot(f, (shot) => shot.unshift(DIAM));
  await gratis(f, [baru, a, k], 'sisip');
  susunShot(f, (shot) => { shot.splice(0, 1); shot.splice(1, 1); });
  await gratis(f, [baru, k], 'kembar bersebelahan');
  // baris pertama pindah ke id yang tadinya milik kembarannya
  susunShot(f, (shot) => shot.unshift(DIAM));
  await gratis(f, [baru, k], 'kembar menimpa kembar');
  susunShot(f, (shot) => shot.splice(2, 0, bicara('Ada apa.')));
  await gratis(f, [baru, a, k], 'sisip kembali');
  susunShot(f, (shot) => shot.splice(1, 1));
  await gratis(f, [a, k], 'yang diulang dibuang');
});

test('rekaman yang diganti lewat ulang tidak muncul lagi sesudah pergeseran', async () => {
  const { f, asal: [, b] } = await direkam('Satu.', 'Dua dua.');
  await ulangi(f, 1, 0.5);
  const [lima] = isiWav(f);
  susunShot(f, (shot) => shot.unshift(DIAM));
  await gratis(f, [lima, b]);
  await ulangi(f, 2, 0.7);
  const [tujuh] = isiWav(f);
  assert.ok(!tujuh.equals(lima));
  susunShot(f, (shot) => shot.shift());
  await gratis(f, [tujuh, b]);
  susunShot(f, (shot) => shot.push(bicara('Satu.')));
  await gratis(f, [tujuh, b, tujuh]);
});

test('ulang bersama pergeseran: rekaman lama ikut pindah dan berlaku sampai yang baru jadi', async () => {
  const { f, asal } = await direkam('Satu.', 'Dua dua.');
  susunShot(f, (shot) => shot.unshift(DIAM));
  const ulang = [id(2)], rencana = planVoice(f, 1, { ulang });
  assert.equal(rencana.huruf, rencana.baris[0].huruf);
  const gagal = await makeVoice(f, 1, { ulang, jalankan: mesin({ kuota: 0, galat: 'quota' }).jalankan });
  assert.deepEqual([gagal.selesai, gagal.kurang], [[id(3)], ulang]);
  await gratis(f, asal);
});

test('sudah dibayar tetapi belum terpasang, lalu id-nya bergeser: tidak dibayar lagi', async () => {
  const f = siap(naskah(banyak(3)));
  await matiDiTengah(f, 2);
  susunShot(f, (shot) => shot.unshift(DIAM));
  const { jalan, jalankan } = mesin({ nilai: 0.9 });
  await makeVoice(f, 1, { jalankan });
  assert.deepEqual(jalan.flatMap((j) => j.id), [id(4)]);
  // hasil ulang yang belum terpasang juga tidak hilang
  const awal = isiWav(f), pulih = gagalGanti(`${id(2)}.wav`);
  await ulangi(f, 2, 0.5).finally(pulih);
  susunShot(f, (shot) => shot.unshift(DIAM));
  await gratis(f, awal, 'tanpa ulang, rekaman lama yang berlaku');
  const ulang = [id(3)];
  assert.equal(planVoice(f, 1, { ulang }).huruf, 0);
  const lagi = mesin({ nilai: 0.9 });
  assert.deepEqual((await makeVoice(f, 1, { ulang, jalankan: lagi.jalankan })).selesai, ulang);
  assert.equal(lagi.jalan.length, 0);
  assert.ok(!isiWav(f)[0].equals(awal[0]));
  assert.ok(planVoice(f, 1, { ulang }).huruf > 0, 'permintaan berikutnya dibayar');
});

// menyalin seluruh cerita tepat sebelum setiap perubahan file: keadaan bila proses mati di titik itu
const setiapTitik = async (f, jalan) => {
  const titik = [];
  let menyalin = false;
  for (const nama of ['renameSync', 'rmSync', 'copyFileSync']) {
    const asli = fs[nama];
    mock.method(fs, nama, (...a) => {
      if (!menyalin) {
        menyalin = true;
        titik.push(join(akar, `potret ${++n}`));
        cpSync(f, titik.at(-1), { recursive: true });
        menyalin = false;
      }
      return asli(...a);
    });
  }
  syncBuiltinESMExports();
  try { await jalan(); } finally { mock.restoreAll(); syncBuiltinESMExports(); }
  return titik;
};

test('mati di titik mana pun selama pemindahan: tidak ada rekaman yang hilang, tertukar, atau dibayar lagi', async () => {
  for (const [ubah, urutan] of [
    [(shot) => shot.unshift(DIAM), [0, 1, 2, 3, 4]],
    [(shot) => shot.splice(3, 2, shot[4], shot[3]), [0, 1, 2, 4, 3]],
  ]) {
    const { f } = await direkam('Hah?', 'Hah?', 'Hah?', 'Dua dua.', 'Tiga tiga tiga.');
    await ulangi(f, 1, 0.5);
    await ulangi(f, 3, 0.7);
    const asal = isiWav(f), harap = urutan.map((i) => asal[i]);
    susunShot(f, ubah);
    const titik = await setiapTitik(f, () => gratis(f, harap));
    assert.ok(titik.length > 10);
    for (const [i, t] of titik.entries()) {
      // naskah boleh bergeser lagi sebelum pekerjaan dilanjutkan
      if (i % 2) susunShot(t, (shot) => shot.unshift(DIAM));
      await gratis(t, harap, `titik ${i}:`);
    }
  }
});

test('file terkunci saat memindahkan: tidak ada yang dikirim, dan percobaan berikutnya selesai tanpa biaya', async () => {
  const { f, asal } = await direkam('Satu.', 'Dua dua.');
  susunShot(f, (shot) => { shot.reverse(); shot.push(bicara('Baru.')); });
  const pulih = gagalGanti(`${id(2)}.wav`), { jalan, jalankan } = mesin();
  const hasil = await makeVoice(f, 1, { jalankan }).finally(pulih);
  assert.match(hasil.sebab, /tidak bisa disimpan.*Tutup program/);
  assert.equal(jalan.length, 0);
  susunShot(f, (shot) => shot.pop());
  await gratis(f, asal.toReversed());
});

test('rekaman format lama: urutan catatan acak sesudah ulang, dan sisa baris yang sudah tidak ada', async () => {
  const { f } = await direkam('Hah?', 'Hah?', 'Tiga tiga tiga.');
  await ulangi(f, 1, 0.5);
  const asal = isiWav(f), file = join(folderEpisode(f, 1), 'suara', 'rekaman.json');
  const { [id(1)]: satu, ...lain } = JSON.parse(readFileSync(file, 'utf8'));
  // versi lama menaruh baris yang direkam terakhir di urutan akhir
  writeFileSync(file, JSON.stringify({ ...lain, [id(9)]: lain[id(3)], [id(1)]: satu }));
  fs.copyFileSync(wav(f, id(3)), wav(f, id(9)));
  assert.deepEqual(planVoice(f, 1).kurang, []);
  susunShot(f, (shot) => shot.unshift(DIAM));
  await gratis(f, asal);
});

test('baris kembar di adegan berbeda: menukar adegan atau urutan catatan lama tidak menukar rekamannya', async () => {
  const f = siap(naskah([['bimo', 'Hah?']], (sb) => sb.adegan.push({ ...sb.adegan[0], id: 'a02' })));
  await makeVoice(f, 1, { jalankan: mesin().jalankan });
  await ulangi(f, 1, 0.5);
  const [satu, dua] = isiWav(f), file = join(folderEpisode(f, 1), 'suara', 'rekaman.json');
  assert.ok(!satu.equals(dua));
  const { [id(1)]: awal, ...lain } = JSON.parse(readFileSync(file, 'utf8'));
  writeFileSync(file, JSON.stringify({ ...lain, [id(1)]: awal }));
  assert.deepEqual(planVoice(f, 1).kurang, [], 'catatan versi lama');
  susunShot(f, (shot, sb) => sb.adegan.reverse());
  assert.deepEqual(planVoice(f, 1).kurang, []);
  await gratis(f, [dua, satu]);
});

test('rencana ulang tidak berlaku lagi bila id-nya sudah berisi kalimat lain yang sama panjang', async () => {
  const { f } = await direkam('Satu.', 'Enam.'), ulang = [id(1)], rencana = planVoice(f, 1, { ulang });
  catatRencana(f, 1, rencana);
  assert.ok(rencanaAda(f, 1, planVoice(f, 1, { ulang })));
  susunShot(f, (shot) => shot.reverse());
  await makeVoice(f, 1, { jalankan: mesin().jalankan });
  const lain = planVoice(f, 1, { ulang });
  assert.deepEqual([lain.huruf, lain.kurang], [rencana.huruf, rencana.kurang]);
  assert.ok(!rencanaAda(f, 1, lain));
});

test('baris yang tidak pindah tetap memakai rekamannya sendiri walau kembarannya dibuang', async () => {
  const { f, asal: [k, a] } = await direkam('Hah?', 'Iya.', 'Hah?', 'Iya.', 'Hah?', 'Dua dua.', 'Tiga tiga tiga.');
  await ulangi(f, 3, 0.5);
  const [, , baru, , , dua, tiga] = isiWav(f);
  // hanya dua baris terakhir yang pindah
  susunShot(f, (shot) => shot.splice(3, 2));
  assert.deepEqual(planVoice(f, 1).kurang, [id(4), id(5)]);
  await gratis(f, [k, a, baru, dua, tiga], 'dua baris di tengah dibuang');
  susunShot(f, (shot) => shot.push(shot.splice(3, 1)[0]));
  await gratis(f, [k, a, baru, tiga, dua], 'dua baris terakhir bertukar');
});

test('episode format lama yang lengkap tetap lengkap walau ada sisa catatan baris kembar', async () => {
  const { f } = await direkam('Hah?', 'Iya.', 'Hah?', 'Iya.', 'Hah?');
  await ulangi(f, 3, 0.5);
  const asal = isiWav(f);
  // versi lama tidak membuang catatan dan WAV baris yang sudah tidak ada
  susunShot(f, (shot) => shot.splice(3));
  assert.deepEqual(planVoice(f, 1).kurang, []);
  await gratis(f, asal.slice(0, 3));
});

test('mati saat memasang hasil ulang: rekaman baru yang sudah dibayar didahulukan dari rekaman baris kembar', async () => {
  const { f, asal: [k] } = await direkam('Hah?', 'Iya.', 'Hah?');
  const titik = await setiapTitik(f, () => ulangi(f, 1, 0.5)), baru = isiWav(f)[0];
  let terpasang = 0;
  for (const t of titik) {
    const { kurang, huruf } = planVoice(t, 1);
    if (!kurang.length) continue;
    terpasang += 1;
    assert.equal(huruf, 0);
    await makeVoice(t, 1, { jalankan: mesin({ nilai: 0.9 }).jalankan });
    assert.ok(isiWav(t)[0].equals(baru) && isiWav(t)[2].equals(k));
  }
  assert.ok(terpasang > 0);
});
