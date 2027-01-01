import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { CUACA } from '../../engines/animation/src/stage/langit.js';
import jalan, { lamaJalan } from '../../library/gestures/jalan.js';
import { JANGKAUAN } from '../../library/gestures/memeluk.js';
import { bertabrakan, susunBenda, taruh, tempatTokoh, terlintas } from './benda.mjs';

const py = readFileSync(new URL('../../engines/audio/voice_engine/emotion_controller.py', import.meta.url), 'utf8');
const daftarPy = (nama) => {
  const blok = py.match(new RegExp(`^${nama}\\b[^{]*\\{([\\s\\S]*?)^\\}`, 'm'))?.[1] ?? '';
  const hasil = [...blok.matchAll(/^\s+"(\w+)":/gm)].map((m) => m[1]);
  if (!hasil.length) throw new Error(`${nama} tidak ditemukan di emotion_controller.py`);
  return hasil;
};
export const EMOSI = daftarPy('SUPPORTED_EMOTIONS');
export const GAYA = daftarPy('SUPPORTED_DELIVERIES');
export const EFEK = ['garis-kejut', 'getar', 'gelap', 'kabut', 'petir'];
const GANTUNG = ['terpotong', 'rahasia', 'pilihan', 'pertanyaan'];
const MAKS_HURUF = 90;

// dipakai juga oleh penyusun timeline supaya "kata:" dicocokkan dengan cara yang sama
export const normalKata = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

const nama = z.string().min(1);
export const bentuk = z.strictObject({
  episode: z.int().positive(),
  judul: nama,
  latar_default: nama.optional(),
  adegan: z.array(z.strictObject({
    // id dipakai sebagai nama file suara
    id: z.string().regex(/^[a-z0-9-]+$/, { error: 'Id adegan hanya boleh huruf kecil, angka, dan "-"' }).describe('Huruf kecil, angka, dan "-", misalnya a01'),
    latar: nama.optional(),
    suasana: nama.optional(),
    cuaca: nama.optional().describe(`Bawaan cerah. Pilihan: ${Object.keys(CUACA).join(', ')}`),
    kilas_balik: z.strictObject({ episode: z.int().positive(), adegan: nama }).optional()
      .describe('Hanya untuk adegan yang mengenang adegan lama, misalnya {"episode": 1, "adegan": "a02"}. Pakai latar dan tokoh yang sama; warnanya menjadi warna kenangan'),
    musik: nama.optional(),
    pemain: z.array(z.strictObject({ karakter: nama, posisi: nama })),
    benda: z.array(z.strictObject({ properti: nama, posisi: nama })).optional()
      .describe('Benda besar yang ditaruh di adegan ini, misalnya {"properti": "motor", "posisi": "kiri"}. Tokoh di posisi itu memakai gerakan "duduk" di kursi dan "naik-motor" di motor atau sepeda'),
    shot: z.array(z.strictObject({
      kamera: nama,
      gerak_kamera: nama.optional(),
      durasi: z.number().min(0.5).max(6).optional(),
      dialog: z.strictObject({
        karakter: nama,
        teks: z.string().trim().min(1),
        emosi: nama.optional(),
        gaya: nama.optional(),
        tekanan: z.array(nama).optional(),
      }).optional(),
      aksi: z.array(z.strictObject({
        karakter: nama,
        gerakan: nama.optional(),
        ekspresi: nama.optional(),
        pada: nama.optional(),
        ke: nama.optional(),
        properti: nama.optional(),
      })).optional(),
      efek: z.array(nama).optional(),
      sfx: z.array(z.union([nama, z.strictObject({ id: nama, pada: nama.optional() })], {
        error: 'Isi dengan nama efek suara, atau { "id": ..., "pada": ... }',
      })).optional(),
    })).min(1),
  })).min(1),
  akhir: z.strictObject({ jenis: nama, teks: z.string().optional() }),
});
const bahasa = z.locales.id().localeError;

const jalur = (path) => path.reduce((s, k) => (typeof k === 'number' ? `${s}[${k}]` : s ? `${s}.${k}` : k), '') || 'storyboard';

function jarak(a, b) {
  let baris = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const baru = [i];
    for (let j = 1; j <= b.length; j++) baru[j] = Math.min(baru[j - 1] + 1, baris[j] + 1, baris[j - 1] + (a[i - 1] !== b[j - 1]));
    baris = baru;
  }
  return baris[b.length];
}

// Memeluk butuh lawan yang terjangkau dan berdiri diam, dan lawan itu tidak pergi atau duduk selama dipeluk; aturannya
// sama dengan tempatPeluk di rig/pose.js. gerak = aksi bergerakan seadegan: { t, sampai, siapa, gerakan, ke, lokasi }, waktu dalam detik.
// terisi(posisi) dan tembus(asal, tujuan) = halangan benda besar, supaya sarannya tidak ditolak pemeriksa benda.
function cekPeluk(gerak, pemain, latar, katalog, salah, { terisi, tembus }) {
  const { titik } = latar, pisah = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  if ([...pemain.map((p) => p.posisi), ...gerak.flatMap((g) => g.ke ?? [])].some((p) => !Object.hasOwn(titik, p))) return;
  const orang = new Map(pemain.map((p) => [p.karakter, { di: p.posisi, tiba: 0 }]));
  const depan = (p) => titik[p].lapisan === 'tengah', dekat = (p, q) => pisah(titik[p], titik[q]) <= JANGKAUAN;
  const bentrok = (p, q) => p === q || titik[p].menutupi?.includes(q) || titik[q].menutupi?.includes(p);
  const urut = gerak.filter((g) => orang.has(g.siapa)).sort((a, b) => a.t - b.t);

  const bangun = (k) => `Beri "${k}" gerakan "berdiri" dulu.`;
  // satu langkah yang membuat a dan b saling terjangkau, tanpa menempati atau menutupi posisi orang lain;
  // yang sedang duduk didahulukan, karena berjalan sekaligus mengakhiri duduknya
  const saran = (a, b) => {
    for (const [siapa, diam] of orang.get(b).postur && !orang.get(a).postur ? [[b, a], [a, b]] : [[a, b], [b, a]]) {
      if (terisi(orang.get(diam).di)) continue;
      const p = orang.get(diam).di, lain = [...orang].filter(([k]) => k !== siapa).map(([, o]) => o.di);
      const ke = depan(p) && Object.keys(titik).filter((q) => depan(q) && dekat(p, q) && !terisi(q) && !tembus(orang.get(siapa).di, q) && !lain.some((r) => bentrok(q, r)));
      if (ke?.length) return `Jalankan "${siapa}" dulu ke posisi ${ke.map((q) => `"${q}"`).join(' atau ')}, lalu mulai memeluk di shot berikutnya.${orang.get(diam).postur ? ` ${bangun(diam)}` : ''}`;
    }
    const lain = [...orang].filter(([k]) => k !== a && k !== b).map(([, o]) => o.di), [dariA, dariB] = [a, b].map((k) => orang.get(k).di);
    const tujuan = (dari) => Object.keys(titik).filter((q) => depan(q) && !terisi(q) && !tembus(dari, q) && !lain.some((r) => bentrok(q, r)));
    const jauh = ([p, q]) => pisah(titik[dariA], titik[p]) + pisah(titik[dariB], titik[q]);
    const [pasangan] = tujuan(dariA).flatMap((p) => tujuan(dariB).filter((q) => dekat(p, q) && !bentrok(p, q)).map((q) => [p, q])).sort((x, y) => jauh(x) - jauh(y));
    if (!pasangan) return 'Tidak ada dua posisi bersebelahan yang kosong dan bisa dicapai. Taruh bendanya di posisi lain atau kurangi pemain di adegan ini.';
    return `Jalankan "${a}" ke posisi "${pasangan[0]}" dan "${b}" ke posisi "${pasangan[1]}" dulu, lalu mulai memeluk di shot berikutnya.`;
  };
  const halangan = (a, b, t) => {
    const p = orang.get(a), q = orang.get(b);
    for (const [k, o] of [[a, p], [b, q]]) if (!depan(o.di)) return `"${k}" berada di balik benda, di posisi "${o.di}". ${saran(a, b)}`;
    if (!dekat(p.di, q.di)) return `"${a}" di "${p.di}" terlalu jauh dari "${b}" di "${q.di}". ${saran(a, b)}`;
    for (const [k, o] of [[a, p], [b, q]]) {
      if (o.postur) return `"${k}" masih dalam gerakan "${o.postur}". ${terisi(o.di) ? saran(a, b) : bangun(k)}`;
      if (o.tiba > t) return `"${k}" masih berjalan. Mulai memeluk di shot berikutnya, sesudah "${k}" sampai.`;
    }
    return null;
  };

  for (const g of urut) {
    const o = orang.get(g.siapa), info = katalog.get(g.gerakan);
    if (g.gerakan === 'memeluk') {
      const ikut = (k) => orang.get(k).lawan === g.siapa || urut.some((x) => x.siapa === k && x.gerakan === 'memeluk' && x.t >= g.t && x.t < g.t + 1);
      const calon = [...orang.keys()].filter((k) => k !== g.siapa).map((k) => ({ k, kendala: halangan(g.siapa, k, g.t), ikut: ikut(k), jauh: pisah(titik[orang.get(k).di], titik[o.di]) }))
        .sort((x, y) => !!x.kendala - !!y.kendala || y.ikut - x.ikut || x.jauh - y.jauh);
      if (!calon.length) salah(g.lokasi, 'Tidak ada tokoh lain di adegan ini untuk dipeluk.');
      else if (calon[0].kendala) salah(g.lokasi, `Belum bisa memeluk: ${calon[0].kendala}`);
      o.lawan = calon[0]?.kendala ? null : calon[0]?.k;
      continue;
    }
    o.lawan = null;
    if (info.postur) o.postur = g.gerakan;
    else if (info.butuhPosisi || g.gerakan === 'berdiri') o.postur = null;
    const pindah = info.butuhPosisi && g.ke;
    if (!pindah && !info.postur) continue;
    const pemeluk = [...orang].find(([k, x]) => x.lawan === g.siapa && !urut.some((y) => y.siapa === k && y.t === g.t && y.gerakan !== 'memeluk'));
    if (pemeluk) {
      salah(g.lokasi, `"${g.siapa}" ${pindah ? 'pergi' : `memakai gerakan "${g.gerakan}"`} selagi masih dipeluk "${pemeluk[0]}". Beri "${pemeluk[0]}" gerakan lain paling lambat pada saat yang sama, misalnya "diam".`);
      pemeluk[1].lawan = null;
    }
    if (!pindah) continue;
    const rute = [titik[o.di], titik[o.di].lewat, titik[g.ke].lewat, titik[g.ke]].filter(Boolean);
    // shortcut: lari dihitung selambat jalan, jadi pelukan di shot yang sama bisa ditolak padahal pelarinya sudah sampai
    o.tiba = g.t + lamaJalan(rute.slice(1).reduce((n, p, i) => n + pisah(p, rute[i]), 0), g.sampai - g.t, jalan.pindah);
    o.di = g.ke;
  }
}

// Nama asli tokoh yang diganti di cerita ini: kata terakhir tanpa "Pak" atau "Mbak", dengan akhiran ("Bimonya") atau dipanjangkan
// ("Bimooo"), dan panggilan pendeknya ("Bim"). Panggilan pendek hanya dikenali bila berhuruf besar.
const BUKAN_NAMA = new Set(['adik', 'sosok', 'horor', 'narator', 'dan', 'rak', 'jok']);
// nama yang juga kata biasa ("salim dulu", "sari buah") pun hanya dikenali dengan huruf besar
const JUGA_KATA = new Set(['salim', 'sari', 'slamet', 'laras']);
function namaDiganti(catalog) {
  const tokoh = [...catalog.karakter.values()], pendek = (n) => (/^\p{L}{3,}[aiueo]$/u.test(n) ? n.slice(0, -1) : n), akhir = (n) => n.split(' ').at(-1);
  const dipakai = new Set([...BUKAN_NAMA, ...tokoh.flatMap((k) => k.nama.split(' ')).flatMap((n) => [n.toLowerCase(), pendek(n).toLowerCase()])]);
  const huruf = (n) => [...n].map((h) => `[${h.toLowerCase()}${h.toUpperCase()}]`).join('');
  return tokoh.filter((k) => k.namaAsli).flatMap((k) => {
    const lama = akhir(k.namaAsli), bentuk = [...(dipakai.has(lama.toLowerCase()) ? [] : [JUGA_KATA.has(lama.toLowerCase()) ? `${lama}|${lama.toUpperCase()}` : `${huruf(lama)}${huruf(lama.at(-1))}*`]), ...(dipakai.has(pendek(lama).toLowerCase()) ? [] : [pendek(lama)])];
    return bentuk.length ? [{ lama, nama: k.nama, panggilan: akhir(k.nama), pola: new RegExp(`(?<![\\p{L}\\p{N}])(?:${bentuk.join('|')})(?=(?:nya|ku|mu|lah|kah|pun)?(?![\\p{L}\\p{N}]))`, 'gu') }] : [];
  });
}
// Naskah yang sama dengan nama baru di dialog, "tekanan", dan "pada", untuk ditawarkan sebagai perbaikan
export function perbaikiNama(naskah, catalog) {
  const daftar = namaDiganti(catalog), ganti = (teks) => daftar.reduce((t, { pola, panggilan }) => t.replace(pola, panggilan), teks);
  return JSON.parse(JSON.stringify(naskah), (k, v) => (k === 'teks' || (k === 'pada' && String(v).startsWith('kata:')) ? ganti(v) : k === 'tekanan' ? v.map(ganti) : v));
}

// adeganLama = [{ episode, adegan }] dari episode yang sudah ditutup; tanpa itu kilas_balik ke episode lama tidak diperiksa
export function validateStoryboard(json, catalog, { episodeTerakhir, adeganLama }) {
  const kesalahan = [];
  const peringatan = [];
  const hasil = () => ({ ok: !kesalahan.length, kesalahan, peringatan });
  const salah = (lokasi, pesan) => { kesalahan.push({ lokasi, pesan }); };
  const ingat = (lokasi, pesan) => { peringatan.push({ lokasi, pesan }); };

  const parsed = bentuk.safeParse(json, { error: bahasa });
  if (!parsed.success) {
    for (const i of parsed.error.issues) salah(jalur(i.path), i.message);
    return hasil();
  }
  const sb = parsed.data;

  const kenal = (lokasi, jenis, id, pilihan) => {
    const semua = [...pilihan];
    if (semua.includes(id)) return true;
    const [dekat] = semua.map((p) => [jarak(id, p), p]).sort((x, y) => x[0] - y[0]);
    const saran = dekat && dekat[0] <= 3 ? ` Maksudmu "${dekat[1]}"?` : ` Pilihan: ${semua.join(', ')}.`;
    salah(lokasi, `${jenis} "${id}" tidak dikenal.${saran}`);
    return false;
  };
  const cekPada = (lokasi, pada, teks) => {
    if (pada === undefined || pada === 'awal' || pada === 'akhir') return;
    if (!pada.startsWith('kata:')) return salah(lokasi, `"pada" berisi "awal", "akhir", atau "kata:<kata>", bukan "${pada}".`);
    const kata = normalKata(pada.slice(5));
    if (!teks) return salah(lokasi, '"kata:" hanya bisa dipakai di shot yang punya dialog.');
    if (!kata || !teks.split(/\s+/).some((k) => normalKata(k) === kata)) salah(lokasi, `Kata "${pada.slice(5)}" tidak ada di dialog shot ini.`);
  };

  const namaLama = namaDiganti(catalog);

  if (sb.latar_default !== undefined) kenal('latar_default', 'Latar', sb.latar_default, catalog.latar.keys());

  const idAdegan = new Set();
  sb.adegan.forEach((adegan, a) => {
    const di = `adegan[${a}]`;
    if (adegan.kilas_balik) {
      const { episode, adegan: tujuan } = adegan.kilas_balik, lok = `${di}.kilas_balik`;
      const ada = episode === sb.episode ? [...idAdegan] : adeganLama?.filter((l) => l.episode === episode).map((l) => l.adegan);
      if (episode > sb.episode) salah(`${lok}.episode`, `Kilas balik ke episode ${episode} tidak bisa: episode itu belum terjadi.`);
      else if (ada && !ada.length) salah(`${lok}.adegan`, `Kilas balik tidak bisa: di episode ${episode} tidak ada adegan sebelum adegan ini.`);
      else if (ada) kenal(`${lok}.adegan`, `Adegan episode ${episode}`, tujuan, ada);
    }
    if (idAdegan.has(adegan.id)) salah(`${di}.id`, `Id adegan "${adegan.id}" dipakai dua kali.`);
    idAdegan.add(adegan.id);

    const idLatar = adegan.latar ?? sb.latar_default;
    if (idLatar === undefined) salah(`${di}.latar`, 'Isi "latar" di adegan ini atau "latar_default".');
    else if (adegan.latar !== undefined) kenal(`${di}.latar`, 'Latar', idLatar, catalog.latar.keys());
    const latar = catalog.latar.get(idLatar);
    if (latar && adegan.suasana !== undefined) kenal(`${di}.suasana`, 'Suasana', adegan.suasana, latar.suasana ?? []);
    if (adegan.cuaca !== undefined) kenal(`${di}.cuaca`, 'Cuaca', adegan.cuaca, Object.keys(CUACA));
    if (adegan.musik !== undefined) kenal(`${di}.musik`, 'Musik', adegan.musik, catalog.musik.keys());
    const titik = (lokasi, id) => { if (latar) kenal(lokasi, 'Posisi', id, Object.keys(latar.titik ?? {})); };

    const besar = (id) => catalog.properti.get(id)?.besar, ditaruh = [...catalog.properti.keys()].filter(besar);
    const terpakai = new Map(); // posisi -> properti
    adegan.benda?.forEach(({ properti, posisi }, i) => {
      const lok = `${di}.benda[${i}]`, p = catalog.properti.get(properti);
      titik(`${lok}.posisi`, posisi);
      if (latar?.titik?.[posisi]?.lapisan === 'belakang-benda') {
        salah(`${lok}.posisi`, `Posisi "${posisi}" bukan tempat menaruh benda. Pilihan: ${Object.keys(latar.titik).filter((n) => latar.titik[n].lapisan !== 'belakang-benda').join(', ')}.`);
      }
      else if (p?.posisi && latar?.titik?.[posisi] && !p.posisi.includes(posisi)) salah(`${lok}.posisi`, `"${properti}" tidak muat di posisi "${posisi}". Pilihan: ${p.posisi.join(', ')}.`);
      if (terpakai.has(posisi)) salah(`${lok}.posisi`, `Posisi "${posisi}" sudah dipakai "${terpakai.get(posisi)}".`);
      if (!p) return void kenal(`${lok}.properti`, 'Properti', properti, ditaruh);
      if (!p.besar) salah(`${lok}.properti`, `"${properti}" benda kecil, berikan ke tokoh lewat "properti" di aksi. Yang bisa ditaruh: ${ditaruh.join(', ')}.`);
      if (p.latar && latar && !p.latar.includes(idLatar)) salah(`${lok}.properti`, `"${properti}" tidak muat di latar "${idLatar}". Pilihan latar: ${p.latar.join(', ')}.`);
      if ([...terpakai.values()].includes(properti)) salah(`${lok}.properti`, `"${properti}" sudah ditaruh di adegan ini.`);
      terpakai.set(posisi, properti);
    });

    // benda besar di adegan ini, termasuk barang tetap latarnya
    const sah = (adegan.benda ?? []).filter((b) => latar?.titik?.[b.posisi] && besar(b.properti));
    const padat = latar?.titik ? susunBenda(sah, idLatar, catalog).filter((b) => b.ukuran) : [];
    const sebut = (b) => `"${b.properti}" ${b.posisi ? `di posisi "${b.posisi}"` : 'yang selalu ada di latar ini'}`;
    padat.forEach((b, i) => {
      const lain = padat.filter((c) => c !== b), kena = padat.slice(0, i).find((c) => c.posisi !== b.posisi && bertabrakan(b, c));
      if (!kena) return;
      const { posisi: boleh } = catalog.properti.get(b.properti);
      const muat = Object.keys(latar.titik).filter((n) => latar.titik[n].lapisan !== 'belakang-benda' && (boleh?.includes(n) ?? true) && !lain.some((c) => c.posisi === n || bertabrakan(taruh({ ...b, posisi: n }, latar, catalog.properti), c)));
      salah(`${di}.benda[${adegan.benda.findIndex((c) => c.properti === b.properti)}].posisi`, `${sebut(b)} menabrak ${sebut(kena)}. ${muat.length ? `Pilihan: ${muat.join(', ')}.` : 'Tidak ada posisi yang muat, hapus salah satunya.'}`);
    });
    // benda yang menempati titik itu, atau yang menutupinya dari depan
    const didalam = (n) => padat.find((b) => terlintas(b, latar.titik[n]));
    const penutup = (n) => padat.find((b) => b.posisi && latar.titik[b.posisi].menutupi?.includes(n) && terlintas(b, latar.titik[b.posisi]));

    const pemain = new Set();
    const tempat = new Map(); // karakter -> posisi saat ini
    const menutupi = (p, q) => latar.titik[p]?.menutupi?.includes(q);
    const asal = new Map(); // karakter -> titik awal jalannya; kosong di awal adegan, saat posisi masih bebas dipilih
    const bebas = (siapa, dari = asal.get(siapa)) => Object.keys(latar.titik).filter((n) => !didalam(n) && !penutup(n) && [...tempat].every(([k, r]) => k === siapa || (r !== n && !menutupi(n, r) && !menutupi(r, n))) && (!dari || n === dari || !tembus(dari, n)));
    const saran = (siapa, pilihan = bebas(siapa)) => (pilihan.length ? `pindahkan "${siapa}" ke posisi yang kosong: ${pilihan.join(', ')}.` : 'taruh bendanya di posisi lain.');
    const sikap = new Map(); // karakter -> gerakan postur yang sedang berlaku
    const sudahDisebut = new Set();
    // di akhir tiap shot: yang berada di tempat kendaraan harus menaikinya, dan tidak ada yang tersembunyi di baliknya
    const cekBenda = (lokasi) => {
      for (const [siapa, p] of tempat) {
        if (!latar?.titik?.[p] || sudahDisebut.has(`${siapa} ${p}`)) continue;
        const b = didalam(p), tutup = penutup(p), { duduk, menyamping } = b ? catalog.properti.get(b.properti) : {};
        if (tutup) salah(lokasi(siapa), `${sebut(tutup)} menutupi "${siapa}" di posisi "${p}". Sebaiknya ${saran(siapa)}`);
        else if (b && !(duduk && b.posisi === p)) salah(lokasi(siapa), `"${siapa}" di posisi "${p}" menembus ${sebut(b)}. Sebaiknya ${saran(siapa)}`);
        else if (menyamping && sikap.get(siapa) !== 'naik-motor') salah(lokasi(siapa), `"${siapa}" berdiri menembus ${sebut(b)}. Beri gerakan "naik-motor" di shot ini, atau ${saran(siapa)}`);
        else continue;
        sudahDisebut.add(`${siapa} ${p}`);
      }
    };
    const tembus = (dari, n, isi = padat) => {
      const [a, b] = [dari, n].map((i) => tempatTokoh(i, latar, padat, catalog.properti)), rute = [a, a.lewat, b.lewat, b].filter(Boolean);
      return isi.find((c) => (!c.posisi || ![dari, n].includes(c.posisi)) && rute.slice(1).some((q, i) => terlintas(c, rute[i], q)));
    };
    const cekJalan = (lokasi, siapa, dari, tujuan) => {
      if (!latar?.titik?.[dari] || !latar.titik[tujuan] || dari === tujuan) return;
      const kena = tembus(dari, tujuan);
      if (!kena) return;
      const lain = bebas(siapa, dari).filter((n) => n !== dari);
      salah(lokasi, `"${siapa}" berjalan menembus ${sebut(kena)}. ${lain.length ? `Pilih tujuan lain: ${lain.join(', ')}, atau taruh` : 'Taruh'} bendanya di posisi lain.`);
    };
    // naik-motor hanya di motor atau sepeda yang ditaruh lewat "benda"
    const cekNaik = (lokasi, siapa, p) => {
      const kendaraan = [...catalog.properti.values()].filter((k) => k.menyamping && k.duduk), jenis = kendaraan.map((k) => k.id);
      if (!latar?.titik?.[p] || jenis.includes(terpakai.get(p)) || sudahDisebut.has(`naik ${siapa} ${p}`)) return;
      sudahDisebut.add(`naik ${siapa} ${p}`);
      // semua posisi yang ditempati tiap orang selama adegan ini, karena bendanya ada di situ sejak awal
      const rute = adegan.pemain.map((q) => [q.karakter, [q.posisi, ...adegan.shot.flatMap((s) => s.aksi ?? []).filter((x) => x.karakter === q.karakter && x.ke).map((x) => x.ke)].filter((n) => latar.titik[n])]);
      const muat = (k, n) => {
        if ([...terpakai.values()].includes(k.id) || terpakai.has(n) || latar.titik[n].lapisan === 'belakang-benda' || !(k.latar ?? [idLatar]).includes(idLatar) || !(k.posisi ?? [n]).includes(n)) return false;
        const b = taruh({ properti: k.id, posisi: n }, latar, catalog.properti);
        return !padat.some((c) => c.properti !== k.id && bertabrakan(b, c))
          && rute.every(([o, r]) => r.every((q, i) => (o === siapa && (q === n || q === p)) || (q !== n && !menutupi(n, q) && !terlintas(b, latar.titik[q]) && !(i && q !== r[i - 1] && tembus(r[i - 1], q, [b])))));
      };
      const dari = asal.get(siapa), ke = (n) => !rute.some(([o, r]) => o !== siapa && r.some((q) => q === n || menutupi(n, q) || menutupi(q, n))) && (!dari || (n !== dari && !tembus(dari, n)));
      const ada = [...terpakai].find(([n, id]) => jenis.includes(id) && ke(n)), pilihan = [p, ...Object.keys(latar.titik).filter((n) => n !== p && ke(n))].flatMap((n) => kendaraan.filter((k) => muat(k, n)).map((k) => [k.id, n]))[0];
      const cara = [
        ada && `pindahkan "${siapa}" ke posisi "${ada[0]}", tempat "${ada[1]}" berada`,
        pilihan && (!ada || pilihan[1] === p) && `tambahkan ${JSON.stringify({ properti: pilihan[0], posisi: pilihan[1] })} ke "benda" adegan ini${pilihan[1] === p ? '' : ` dan pindahkan "${siapa}" ke posisi "${pilihan[1]}"`}`,
      ].filter(Boolean).join(', atau ') || 'ganti gerakannya, tidak ada tempat untuk motor atau sepeda di sini';
      const pajangan = padat.find((b) => !b.posisi && jenis.includes(b.properti));
      salah(lokasi, `"${siapa}" memakai "naik-motor" di posisi "${p}", tetapi tidak ada motor atau sepeda di posisi itu. ${cara[0].toUpperCase()}${cara.slice(1)}.${pajangan ? ` "${pajangan.properti}" yang selalu ada di latar ini hanya pajangan, tidak bisa dinaiki.` : ''}`);
    };
    // datang = karakter -> lokasi kesalahan, untuk yang baru menempati posisinya
    const cekTertutup = (datang) => {
      if (!latar?.titik) return;
      const sudah = new Set();
      for (const [siapa, lokasi] of datang) {
        sudah.add(siapa);
        const lain = [...tempat].filter(([k]) => k !== siapa), p = tempat.get(siapa);
        for (const [k, q] of lain) {
          if ((datang.has(k) && !sudah.has(k)) || !(p === q || menutupi(p, q) || menutupi(q, p))) continue;
          const [depan, belakang] = menutupi(p, q) ? [siapa, k] : [k, siapa];
          const kosong = bebas(siapa);
          const bentrok = p === q ? `"${k}" dan "${siapa}" sama-sama di posisi "${p}".` : `"${depan}" di posisi "${tempat.get(depan)}" menutupi "${belakang}" di posisi "${tempat.get(belakang)}".`;
          salah(lokasi, `${bentrok} ${kosong.length ? `Pindahkan "${siapa}" ke posisi yang kosong: ${kosong.join(', ')}.` : `Tidak ada posisi kosong${asal.has(siapa) ? ' yang bisa dicapai' : ''}, kurangi pemain di adegan ini.`}`);
        }
      }
    };
    adegan.pemain.forEach((p, i) => {
      const lok = `${di}.pemain[${i}]`;
      titik(`${lok}.posisi`, p.posisi);
      if (!kenal(`${lok}.karakter`, 'Karakter', p.karakter, catalog.karakter.keys())) return;
      if (catalog.karakter.get(p.karakter).hanyaSuara) salah(`${lok}.karakter`, `"${p.karakter}" hanya suara, tidak bisa tampil sebagai pemain.`);
      if (pemain.has(p.karakter)) salah(`${lok}.karakter`, `"${p.karakter}" tercantum dua kali di adegan ini.`);
      pemain.add(p.karakter);
      tempat.set(p.karakter, p.posisi);
    });
    cekTertutup(new Map(adegan.pemain.map((p, i) => [p.karakter, `${di}.pemain[${i}].posisi`])));
    const hadir = (lokasi, id) => {
      if (!kenal(lokasi, 'Karakter', id, catalog.karakter.keys())) return;
      if (!pemain.has(id)) salah(lokasi, `"${id}" tidak ada di "pemain" adegan ini.`);
    };

    const gerak = []; // untuk cekPeluk
    let detik = 0;
    adegan.shot.forEach((shot, s) => {
      const lok = `${di}.shot[${s}]`;
      const { dialog } = shot;
      // panjang suara belum diketahui; 18 huruf per detik sengaja terlalu cepat, supaya yang masih berjalan tidak dianggap sudah sampai
      const dari = detik, sampai = dari + (dialog ? dialog.teks.length / 18 + 0.35 : shot.durasi ?? 0);
      const saat = (pada = 'awal') => {
        if (pada === 'awal') return dari;
        if (pada === 'akhir') return Math.max(dari, sampai - 0.4);
        const kata = dialog?.teks.split(/\s+/).map(normalKata) ?? [];
        return dari + Math.max(0, kata.indexOf(normalKata(pada.slice(5)))) / Math.max(1, kata.length) * (sampai - dari);
      };
      detik = sampai;

      const [dasar, ...sisa] = shot.kamera.split(':');
      const sasaran = sisa.join(':');
      if (kenal(`${lok}.kamera`, 'Kamera', dasar, catalog.kamera.keys())) {
        const { target } = catalog.kamera.get(dasar);
        if (!target) {
          if (sisa.length) salah(`${lok}.kamera`, `Kamera "${dasar}" tidak memakai sasaran.`);
          else if (dasar === 'berdua' && pemain.size < 2) salah(`${lok}.kamera`, 'Kamera "berdua" butuh minimal 2 pemain di adegan ini.');
        } else if (!sasaran) salah(`${lok}.kamera`, `Kamera "${dasar}" butuh sasaran: "${dasar}:<${target}>".`);
        else if (target === 'karakter') hadir(`${lok}.kamera`, sasaran);
        else if (kenal(`${lok}.kamera`, 'Properti', sasaran, catalog.properti.keys()) && besar(sasaran)) {
          salah(`${lok}.kamera`, `"${sasaran}" terlalu besar untuk kamera "${dasar}". Pakai "lebar", "rendah", atau "atas".`);
        }
      }
      if (shot.gerak_kamera !== undefined) kenal(`${lok}.gerak_kamera`, 'Gerak kamera', shot.gerak_kamera, catalog.gerakKamera.keys());

      if (!dialog && shot.durasi === undefined) salah(lok, 'Shot tanpa dialog wajib punya "durasi" (0.5-6 detik).');
      if (dialog && shot.durasi !== undefined) ingat(`${lok}.durasi`, '"durasi" diabaikan karena shot punya dialog.');
      if (dialog) {
        if (kenal(`${lok}.dialog.karakter`, 'Karakter', dialog.karakter, catalog.karakter.keys())
          && !pemain.has(dialog.karakter) && !catalog.karakter.get(dialog.karakter).hanyaSuara) {
          salah(`${lok}.dialog.karakter`, `"${dialog.karakter}" tidak ada di "pemain" adegan ini.`);
        }
        if (dialog.emosi !== undefined) kenal(`${lok}.dialog.emosi`, 'Emosi', dialog.emosi, EMOSI);
        if (dialog.gaya !== undefined) kenal(`${lok}.dialog.gaya`, 'Gaya', dialog.gaya, GAYA);
        if (dialog.teks.length > MAKS_HURUF) ingat(`${lok}.dialog.teks`, `Dialog ${dialog.teks.length} huruf, sebaiknya maksimal ${MAKS_HURUF}.`);
        for (const { pola, nama } of namaLama) {
          const [sebut] = dialog.teks.match(pola) ?? [];
          if (sebut) peringatan.push({ lokasi: `${lok}.dialog.teks`, pesan: `Dialog menyebut "${sebut}", padahal di cerita ini namanya "${nama}".`, nama: true });
        }
        const teks = dialog.teks.split(/\s+/).map(normalKata).join(' ');
        dialog.tekanan?.forEach((t, i) => {
          if (!` ${teks} `.includes(` ${t.split(/\s+/).map(normalKata).join(' ')} `)) ingat(`${lok}.dialog.tekanan[${i}]`, `"${t}" tidak ada di dialog.`);
        });
      }

      const datang = new Map(), kini = new Map(tempat); // kini = posisi saat tiap aksi berlangsung
      asal.clear();
      if (s) tempat.forEach((p, k) => asal.set(k, p));
      shot.aksi?.forEach((aksi, i) => {
        const la = `${lok}.aksi[${i}]`;
        hadir(`${la}.karakter`, aksi.karakter);
        if (aksi.gerakan === undefined && aksi.ekspresi === undefined && aksi.properti === undefined) salah(la, 'Aksi butuh "gerakan", "ekspresi", atau "properti".');
        if (aksi.ekspresi !== undefined) kenal(`${la}.ekspresi`, 'Ekspresi', aksi.ekspresi, catalog.ekspresi.keys());
        if (aksi.properti !== undefined && kenal(`${la}.properti`, 'Properti', aksi.properti, catalog.properti.keys()) && besar(aksi.properti)) {
          salah(`${la}.properti`, `"${aksi.properti}" terlalu besar untuk dipegang. Taruh lewat "benda" di adegan ini.`);
        }
        if (aksi.ke !== undefined) titik(`${la}.ke`, aksi.ke);
        if (aksi.gerakan === undefined || kenal(`${la}.gerakan`, 'Gerakan', aksi.gerakan, catalog.gerakan.keys())) {
          if (aksi.gerakan) gerak.push({ t: saat(aksi.pada), sampai, siapa: aksi.karakter, gerakan: aksi.gerakan, ke: aksi.ke, lokasi: `${la}.gerakan` });
          const pindah = catalog.gerakan.get(aksi.gerakan)?.butuhPosisi;
          if (pindah && aksi.ke === undefined) salah(`${la}.ke`, `Gerakan "${aksi.gerakan}" butuh "ke" (posisi tujuan).`);
          if (!pindah && aksi.ke !== undefined) salah(`${la}.ke`, '"ke" hanya untuk gerakan yang berpindah, misalnya "jalan".');
          if (pindah && aksi.ke !== undefined && tempat.has(aksi.karakter)) {
            cekJalan(`${la}.ke`, aksi.karakter, tempat.get(aksi.karakter), aksi.ke);
            asal.set(aksi.karakter, tempat.get(aksi.karakter));
            tempat.set(aksi.karakter, aksi.ke);
            datang.set(aksi.karakter, `${la}.ke`);
          }
        }
        cekPada(`${la}.pada`, aksi.pada, dialog?.teks);
      });
      cekTertutup(datang);
      const urutan = { awal: 0, akhir: 2 };
      for (const { karakter, gerakan, ke, i } of (shot.aksi ?? []).map((x, i) => ({ ...x, i })).toSorted((p, q) => (urutan[p.pada ?? 'awal'] ?? 1) - (urutan[q.pada ?? 'awal'] ?? 1))) {
        const info = catalog.gerakan.get(gerakan);
        if (info?.postur) sikap.set(karakter, gerakan);
        else if (info?.butuhPosisi || gerakan === 'berdiri') sikap.delete(karakter);
        if (info?.butuhPosisi && ke) kini.set(karakter, ke);
        if (gerakan === 'naik-motor') cekNaik(`${lok}.aksi[${i}].gerakan`, karakter, kini.get(karakter));
      }
      cekBenda((siapa) => datang.get(siapa) ?? (s ? `${lok}.aksi` : `${di}.pemain[${adegan.pemain.findIndex((p) => p.karakter === siapa)}].posisi`));
      shot.efek?.forEach((efek, i) => kenal(`${lok}.efek[${i}]`, 'Efek', efek, EFEK));
      shot.sfx?.forEach((sfx, i) => {
        const bunyi = typeof sfx === 'string' ? { id: sfx } : sfx;
        kenal(`${lok}.sfx[${i}]`, 'Efek suara', bunyi.id, catalog.sfx.keys());
        cekPada(`${lok}.sfx[${i}].pada`, bunyi.pada, dialog?.teks);
      });
    });
    if (latar?.titik) cekPeluk(gerak, adegan.pemain, latar, catalog.gerakan, salah, { terisi: (n) => didalam(n) || penutup(n), tembus });
  });

  if (episodeTerakhir) {
    if (sb.akhir.jenis !== 'tuntas') salah('akhir.jenis', 'Episode terakhir harus ditutup dengan jenis "tuntas".');
  } else if (!GANTUNG.includes(sb.akhir.jenis)) {
    salah('akhir.jenis', `Episode ini belum yang terakhir, akhirnya harus menggantung: ${GANTUNG.join(', ')}.`);
  }
  return hasil();
}
