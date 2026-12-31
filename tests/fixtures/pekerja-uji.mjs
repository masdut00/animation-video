// Pekerja tiruan: suara buatan sendiri, render palsu. File `lambat` di folder cerita membuat render menunggu,
// `kuota` berisi jumlah baris suara yang masih bisa dibuat, `galat` berisi keluaran galat mesin suara.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { setTimeout as jeda } from 'node:timers/promises';
import { pekerja } from '../../mcp/lib/jobs.mjs';
import { makeVoice } from '../../mcp/lib/voice.mjs';
import { tulisWav } from '../../mcp/lib/wav.mjs';

console.log('sampah dari pustaka lain');
process.stdout.write('Downloading Chrome Headless Shell - 10 Mb/100 Mb\n');

const cerita = process.env.STUDIO_CERITA, opsi = (args, nama) => args[args.indexOf(nama) + 1];
const jalankan = async (args, { onLine }) => {
  if (existsSync(join(cerita, 'galat'))) return { kode: 1, galat: readFileSync(join(cerita, 'galat'), 'utf8') };
  const { dialogues } = JSON.parse(readFileSync(opsi(args, '--input'), 'utf8'));
  for (const d of dialogues) {
    const kuota = join(cerita, 'kuota'), sisa = existsSync(kuota) ? Number(readFileSync(kuota, 'utf8')) : Infinity;
    if (sisa <= 0) return { kode: 1, galat: 'ApiError: quota_exceeded' };
    if (sisa < Infinity) writeFileSync(kuota, String(sisa - 1));
    const dasar = join(opsi(args, '--output-dir'), `${d.turn_id}_${d.character_id}`);
    tulisWav(`${dasar}.wav`, new Float64Array(Math.round(24000 * d.text.length / 13)).fill(0.2), 24000);
    writeFileSync(`${dasar}.meta.json`, JSON.stringify({ catatan: d.catatan, audio_sha256: createHash('sha256').update(readFileSync(`${dasar}.wav`)).digest('hex') }));
    onLine(`@@SELESAI ${d.turn_id}`);
  }
  return { kode: 0, galat: '' };
};
const tulis = (out, isi) => { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, isi); };

await pekerja({
  makeVoice: (folder, ep, o) => makeVoice(folder, ep, { ...o, jalankan }),
  renderEpisode: async ({ timeline, out, mutu, onProgress, signal }) => {
    // sengaja mundur: persen yang dilaporkan tidak boleh ikut turun
    for (const p of [0.5, 0.3]) { onProgress(p); await jeda(20); }
    if (existsSync(join(cerita, 'rusak'))) throw new Error('Browser crashed.\n  at chrome');
    while (existsSync(join(cerita, 'lambat'))) {
      if (signal.aborted) throw new Error('Render dibatalkan.');
      await jeda(20);
    }
    tulis(out, `${mutu} ${JSON.stringify(timeline.gaya)}`);
    return { file: out, detik: timeline.frames / timeline.fps };
  },
  renderStill: async ({ timeline, detik, out }) => {
    tulis(out, JSON.stringify({ timeline, detik }));
    return { file: out };
  },
  aset: async () => ({
    submitAsset: async ({ jenis, id }) => {
      if (id === 'rusak') return { ok: false, kesalahan: [{ lokasi: 'index.jsx:3', pesan: '"Date" tidak boleh.' }], contoh: null };
      const contoh = join(cerita, `${jenis}-${id}.png`);
      tulis(contoh, 'png');
      return { ok: true, kesalahan: [], contoh };
    },
    approveAsset: ({ id }) => `${id}@2`,
  }),
});
