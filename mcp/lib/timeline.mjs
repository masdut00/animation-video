import { TRANSISI } from '../../engines/animation/src/musik.js';
import { rangka, sisiKepala } from '../../engines/animation/src/rig/pose.js';
import { CUACA, jadwalPetir } from '../../engines/animation/src/stage/langit.js';
import { susunBenda, tempatTokoh } from './benda.mjs';
import { normalKata } from './storyboard.mjs';

const FPS = 30;
const JEDA = 0.35;
const KARTU = 1.6;
const MAKS_FRASA = 42;
const VOLUME_BUNYI = 0.8;
// pilihan pemilik di serial.gaya; yang pertama adalah bawaan
export const WARNA_SUBTITLE = { kuning: '#ffc93c', jingga: '#ff9f43', hijau: '#8be36a', biru: '#5fd0ff', 'merah-muda': '#ff8fc0' };
export const UKURAN_SUBTITLE = { sedang: 78, kecil: 66, besar: 92 };
// di dalam rumah cuaca terdengar dari balik dinding
const VOLUME_GUNTUR = 0.7, DALAM = 0.35;
// guntur sekeras itu menyamai suara tokoh, jadi mengecil selama ada yang bicara; 4.5 = panjang bunyinya
const GUNTUR_DIALOG = 0.5, LAMA_GUNTUR = 4.5;

// indeks mulai dari 0, nomor di nama file mulai dari 1
export const idBaris = (adeganId, shotIndex) => `${adeganId}-s${String(shotIndex + 1).padStart(2, '0')}`;

function potongKalimat(kata) {
  const hasil = [];
  let ini = [];
  for (const k of kata) {
    ini.push(k);
    if (!/[.,!?;:…]["'”’)\]]*$/.test(k.teks)) continue;
    if (ini.some((x) => normalKata(x.teks))) hasil.push(ini);
    else if (hasil.length) hasil.at(-1).push(...ini);
    else continue;
    ini = [];
  }
  if (ini.length) hasil.push(ini);
  return hasil;
}

// Waktu per kata (detik sejak suara mulai) diperkirakan dari jeda hening dan jumlah huruf.
function waktuKata(teks, { durasi, hening }) {
  const kata = teks.trim().split(/\s+/)
    .flatMap((k) => k.match(new RegExp(`.{1,${MAKS_FRASA}}`, 'gu')))
    .map((k) => ({ teks: k }));
  const kalimat = potongKalimat(kata);

  let awal = hening.find(([a]) => a <= 0.05)?.[1] ?? 0;
  let ujung = hening.find(([, b]) => b >= durasi - 0.05)?.[0] ?? durasi;
  if (ujung <= awal) [awal, ujung] = [0, durasi];
  const jeda = hening.filter(([a, b]) => a > awal && b < ujung && b - a >= 0.18 - 1e-9);
  const cocok = jeda.length === kalimat.length - 1;

  (cocok ? kalimat : [kata]).forEach((grup, i) => {
    let t = cocok && i ? jeda[i - 1][1] : awal;
    const sampai = cocok && i < jeda.length ? jeda[i][0] : ujung;
    const bobot = grup.map((k) => normalKata(k.teks).length || 1);
    const per = (sampai - t) / bobot.reduce((s, n) => s + n, 0);
    grup.forEach((k, j) => {
      k.dari = t;
      t += bobot[j] * per;
    });
  });
  return { kata, kalimat };
}

function subtitle({ kata, kalimat }, tekanan, dari, sampai) {
  const normal = kata.map((k) => normalKata(k.teks));
  for (const frasa of tekanan) {
    const cari = frasa.trim().split(/\s+/).map(normalKata);
    normal.forEach((_, i) => {
      if (cari.every((c, j) => normal[i + j] === c)) cari.forEach((__, j) => { kata[i + j].tekan = true; });
    });
  }
  const frasa = kalimat.flatMap((grup) => {
    const baris = [];
    let panjang = Infinity;
    for (const k of grup) {
      if (panjang + 1 + k.teks.length > MAKS_FRASA) {
        baris.push([]);
        panjang = -1;
      }
      baris.at(-1).push(k);
      panjang += 1 + k.teks.length;
    }
    return baris;
  });
  return frasa.map((f, i) => ({
    dari: i ? dari + f[0].dari : dari,
    sampai: i + 1 < frasa.length ? dari + frasa[i + 1][0].dari : sampai,
    bagian: f.map((k) => ({ teks: k.teks, tekan: !!k.tekan })),
  }));
}

// 1 = menghadap kanan layar (x positif), -1 = kiri
function arahHadap(p, i, semua) {
  const [lain] = semua
    .map((q, j) => ({ q, j, d: Math.hypot(q.x - p.x, q.z - p.z) }))
    .filter(({ j }) => j !== i)
    .sort((a, b) => a.d - b.d);
  if (!lain) return p.x > 0 ? -1 : 1;
  return Math.sign(lain.q.x - p.x) || (i < lain.j ? 1 : -1);
}

// Tokoh khusus bisa dihapus dari daftar pemain sesudah naskahnya disimpan
export function cekTokoh(storyboard, catalog) {
  const hilang = new Set(storyboard.adegan.flatMap((a) => [...a.pemain, ...a.shot.flatMap((s) => s.dialog ?? [])].map((p) => p.karakter)).filter((id) => !catalog.karakter.has(id)));
  if (hilang.size) throw Object.assign(new Error(`Tokoh ${[...hilang].map((id) => `"${id}"`).join(', ')} dipakai di naskah, tetapi tidak ada lagi di daftar pemain cerita ini. Masukkan lagi dengan atur_pemain, atau ganti tokohnya di naskah.`), { tokohHilang: true });
}

// gaya = serial.gaya: { subtitle_warna?, subtitle_ukuran?, suasana? }
export function buildTimeline(storyboard, suara, catalog, gaya) {
  cekTokoh(storyboard, catalog);
  const kurang = storyboard.adegan.flatMap((a) =>
    a.shot.flatMap((s, i) => (s.dialog && !suara.has(idBaris(a.id, i)) ? [idBaris(a.id, i)] : [])));
  if (kurang.length) throw new Error(`Suara belum ada untuk baris: ${kurang.join(', ')}.`);

  const shots = [];
  const baris = [];
  const aksi = [];
  const sub = [];
  const bunyi = [];
  const musik = [];
  const alam = [];
  const peringatan = [];
  let t = 0;

  for (const adegan of storyboard.adegan) {
    const idLatar = adegan.latar ?? storyboard.latar_default;
    const latar = catalog.latar.get(idLatar);
    const benda = susunBenda(adegan.benda ?? [], idLatar, catalog);
    const tempat = (posisi) => tempatTokoh(posisi, latar, benda, catalog.properti);
    const posisi = new Map(adegan.pemain.map((p) => [p.karakter, tempat(p.posisi)]));
    const mulaiAdegan = t;
    const cuaca = adegan.cuaca ?? 'cerah', kilat = [], redam = latar.luar === false ? DALAM : 1;

    adegan.shot.forEach((shot, indeks) => {
      const { dialog } = shot;
      const id = idBaris(adegan.id, indeks);
      const vo = dialog && suara.get(id);
      const lama = dialog ? vo.durasi + JEDA : shot.durasi;
      const dari = t;
      t += lama;
      const kata = dialog && waktuKata(dialog.teks, vo);
      const saat = (pada = 'awal') => {
        if (pada === 'akhir') return Math.max(dari, t - 0.4);
        if (pada === 'awal') return dari;
        const cari = normalKata(pada.slice(5));
        return dari + (kata.kata.find((k) => normalKata(k.teks) === cari)?.dari ?? 0);
      };

      const pindah = new Map();
      for (const a of shot.aksi ?? []) {
        const tujuan = catalog.gerakan.get(a.gerakan)?.butuhPosisi ? tempat(a.ke) : null;
        if (tujuan) pindah.set(a.karakter, tujuan);
        aksi.push({
          t: saat(a.pada),
          karakter: a.karakter,
          ...(a.gerakan && { gerakan: a.gerakan }),
          ...(a.ekspresi && { ekspresi: a.ekspresi }),
          ...(a.properti && { properti: a.properti }),
          ...(tujuan && { ke: { x: tujuan.x, z: tujuan.z, ...(tujuan.lewat && { lewat: tujuan.lewat }), ...(tujuan.hadap && { hadap: tujuan.hadap }) } }),
        });
      }

      if (dialog) {
        const karakter = catalog.karakter.get(dialog.karakter);
        const emosi = dialog.emosi ?? karakter.emosi;
        baris.push({ dari, sampai: dari + vo.durasi, karakter: dialog.karakter, file: vo.file, rms: vo.rms, emosi });
        sub.push(...subtitle(kata, dialog.tekanan ?? [], dari, dari + vo.durasi));
        if (!karakter.hanyaSuara && !shot.aksi?.some((a) => a.karakter === dialog.karakter && a.ekspresi)) {
          const ekspresi = [...catalog.ekspresi.values()].find((e) => e.emosi.includes(emosi))?.id;
          if (ekspresi) aksi.push({ t: dari, karakter: dialog.karakter, ekspresi });
        }
      }

      for (const s of shot.sfx ?? []) {
        const { id: sfx, pada } = typeof s === 'string' ? { id: s } : s;
        bunyi.push({ t: saat(pada), file: catalog.sfx.get(sfx).file, volume: VOLUME_BUNYI });
      }

      const [kamera, ...sasaran] = shot.kamera.split(':');
      const semua = [...posisi].map(([karakter, p]) => ({ karakter, ...p }));
      shots.push({
        dari,
        sampai: t,
        adegan: adegan.id,
        indeks,
        latar: idLatar,
        suasana: adegan.suasana ?? (latar.suasana.includes(gaya?.suasana) ? gaya.suasana : latar.suasana[0]),
        cuaca,
        kilat,
        kilasBalik: !!adegan.kilas_balik,
        kamera,
        sasaran: sasaran.join(':') || null,
        gerakKamera: shot.gerak_kamera ?? 'tetap',
        pembicara: dialog?.karakter ?? null,
        pemain: semua.map((p, i) => {
          const look = catalog.karakter.get(p.karakter);
          return {
            ...p,
            hadap: p.hadap ?? arahHadap(p, i, semua),
            // ukuran yang perlu diketahui lawannya saat menunjuk dan memeluk
            tinggi: look.badan.tinggi, kepala: rangka(look).kepalaRX, sisi: sisiKepala(look),
            ...(pindah.has(p.karakter) && { posisiBerikut: pindah.get(p.karakter) }),
          };
        }),
        efek: [...(shot.efek ?? [])],
        ...(benda.length && { benda }),
      });
      for (const [karakter, tujuan] of pindah) posisi.set(karakter, tujuan);

      if (lama > 6 && !shot.aksi?.length) peringatan.push(`Shot ${id} lebih dari 6 detik tanpa aksi.`);
    });

    const petir = jadwalPetir({ id: adegan.id, dari: mulaiAdegan, sampai: t, cuaca, shot: shots.filter((s) => s.dari >= mulaiAdegan) });
    kilat.push(...petir.map((p) => p.t));
    bunyi.push(...petir.map((p) => ({ t: p.guntur, file: catalog.sfx.get('guntur').file, volume: VOLUME_GUNTUR * redam })));
    for (const [id, kuat] of [['hujan', CUACA[cuaca].hujan && 0.3 + 0.6 * CUACA[cuaca].hujan], ['angin', CUACA[cuaca].angin]]) {
      if (!kuat) continue;
      const { file } = catalog.sfx.get(id), volume = kuat * redam, lalu = alam.findLast((a) => a.file === file);
      if (lalu?.sampai === mulaiAdegan && lalu.volume === volume) lalu.sampai = t;
      else if (lalu?.sampai === mulaiAdegan) {
        // volume berubah: keduanya bertumpuk selama satu transisi, supaya hujan tidak hilang sejenak di sambungan
        lalu.sampai += TRANSISI / 2;
        alam.push({ dari: mulaiAdegan - TRANSISI / 2, sampai: t, file, volume });
      } else alam.push({ dari: mulaiAdegan, sampai: t, file, volume });
    }

    if (adegan.musik) {
      const { file } = catalog.musik.get(adegan.musik);
      const lalu = musik.at(-1);
      if (lalu?.file === file && lalu.sampai === mulaiAdegan) lalu.sampai = t;
      else musik.push({ dari: mulaiAdegan, sampai: t, file });
    }
  }

  const { jenis, teks } = storyboard.akhir;
  const akhir = { dari: t, sampai: t + KARTU, teks: teks ?? (jenis === 'tuntas' ? 'TAMAT' : 'BERSAMBUNG'), jenis };
  for (const g of bunyi) if (g.file === catalog.sfx.get('guntur')?.file && baris.some((b) => b.dari < g.t + LAMA_GUNTUR && b.sampai > g.t)) g.volume *= GUNTUR_DIALOG;
  // musik dan suara cuaca adegan terakhir ikut mengiringi kartu penutup
  for (const m of [...musik, ...alam]) if (m.sampai === t) m.sampai = akhir.sampai;

  const total = akhir.sampai;
  const frames = Math.round(total * FPS);
  if (frames <= 50 * FPS) throw new Error(`Durasi ${Number(total.toFixed(2))} detik, minimal di atas 50 detik`);
  if (total > 90) peringatan.push(`Durasi ${Number(total.toFixed(2))} detik, lebih dari 90 detik.`);

  // tokoh khusus cerita ini tidak ada di pustaka, jadi bentuknya ikut dibawa
  const khusus = [...new Set(storyboard.adegan.flatMap((a) => a.pemain.map((p) => p.karakter)))].map((id) => catalog.karakter.get(id)).filter((k) => k.dasar);

  const urut = (a, b) => a.t - b.t;
  return {
    fps: FPS,
    frames,
    judul: storyboard.judul,
    episode: storyboard.episode,
    shots,
    baris,
    aksi: aksi.sort(urut),
    sub,
    bunyi: bunyi.sort(urut),
    musik,
    alam,
    akhir,
    gaya: { aksen: WARNA_SUBTITLE[gaya?.subtitle_warna] ?? WARNA_SUBTITLE.kuning, ukuran: UKURAN_SUBTITLE[gaya?.subtitle_ukuran] ?? UKURAN_SUBTITLE.sedang },
    peringatan,
    ...(khusus.length && { looks: Object.fromEntries(khusus.map((k) => [k.id, k])) }),
  };
}
