// Menilai naskah yang sudah lolos validateStoryboard: hanya hal yang bisa dihitung dari isinya, bukan bagus tidaknya cerita.
import { CUACA } from '../../engines/animation/src/stage/langit.js';

export const LULUS = 75;

const FATAL = 30; // satu cacat besar saja sudah cukup untuk menolak naskah
const TEGANG = ['sad', 'angry', 'surprised', 'nervous', 'scared', 'embarrassed', 'disappointed', 'frustrated'];
const WAJAH_TEGANG = ['panik', 'sedih', 'marah', 'takut', 'malu'];
const EFEK_KEJUT = ['garis-kejut', 'getar', 'gelap', 'petir'], BUNYI_KEJUT = ['deg', 'guntur', 'listrik', 'ketuk-pintu'];
// emosi suara yang bertolak belakang dengan wajah; pasangan yang hanya kurang tepat dibiarkan
const LAWAN = {
  senang: ['sad', 'angry', 'scared', 'disappointed', 'frustrated'],
  sedih: ['happy', 'excited', 'relieved'], marah: ['happy', 'excited', 'relieved'], takut: ['happy', 'excited', 'relieved'],
};
// basa-basi dan kabar cuaca sama saja dengan sapaan: belum ada yang terjadi
const SAPAAN = /^(halo|hai)\b(?!\s*\?)|^(selamat )?(pagi|siang|sore|malam)\s*[,!.]|^(selamat datang|perkenalkan|kenalkan|nama (saya|aku|gue|ku)|namaku|pada suatu|suatu (hari|ketika)|apa kabar|(hari ini )?cuaca(nya)?)\b/i;
const BERES = /\b((sudah|udah) beres|(semua|semuanya)( sudah| udah)? (beres|selesai|aman)|akhirnya (ketemu|selesai|beres)|ayo (kita )?pulang|sampai jumpa|tamat)\b/i;
const KOSONG = /\bapa yang (akan )?terjadi (selanjutnya|berikutnya|nanti)|\bnantikan\b|\bepisode (berikutnya|selanjutnya|depan)\b|\bbagaimana (kelanjutan|kisah)/i;
const MIMPI = /\b(cuma|hanya|cuman|ternyata|itu) mimpi\b/i;
const TUA = '(?:nek|nenek|kek|kakek|mbah|pak|bapak|bu|ibu|ustaz)';
// hanya sapaan langsung ("Nek, ..." atau "..., Pak Joko."), bukan cerita tentang orang itu
const KE_TUA = new RegExp(`(?:^|[,.!?…]\\s*)${TUA}(?:\\s+\\p{Lu}\\p{L}*)?\\s*(?:[,.!?…]|$)`, 'iu');
const GUE = /\b(gue|gua|gw|lu|elu|lo)\b/i;
// gerakan yang bisa dilakukan sambil mengobrol; yang lain mengubah keadaan di layar
const DI_TEMPAT = ['diam', 'bicara', 'kaget', 'menunjuk', 'lipat-tangan', 'tepuk-tangan', 'garuk-kepala', 'duduk', 'berdiri', 'bersandar', 'tertawa', 'menoleh', 'menunduk', 'menangis', 'gemetar'];
const GELAR = /^(pak|bu|nek|kek|mbah|mas|mbak|bang|mang|bli|kang|teh|ustaz|narrator|narator|horor|adik|sosok)$/i;
const KAKU = /\b(adalah|merupakan|tersebut|sehingga|namun|apabila|dikarenakan|sangatlah|mengapa|hendak)\b/i;
const HUJAN = /\b(hujan|kehujanan|gerimis|hujannya)\b/i;

// pembuka dan penutup menurut rasa ceritanya, supaya semua cerita tidak dibuka dengan panik yang sama
const CONTOH_RASA = {
  horor: [['Jangan jawab kalau ada yang memanggil namamu.', 'scared', 'menoleh', 'takut'], 'Kalau Nenek di sini... yang di dapur siapa?'],
  sedih: [['Kursi Bapak masih menghadap ke pintu.', 'sad', 'menunduk', 'sedih'], 'Dia menitipkan ini. Katanya, jangan dibuka sebelum lebaran.'],
  tegang: [['Siapa yang masuk ke rumah ini tadi malam?', 'nervous', 'menunjuk', 'panik'], 'Kalau bukan kamu, siapa yang mengirimnya?'],
  santai: [['Siapa yang menghabiskan kue untuk tamu?', 'angry', 'menunjuk', 'marah'], 'Sebentar... yang kita makan tadi punya siapa?'],
};
const kata = (teks) => new Set(teks.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
const mirip = (a, b) => { const sama = [...a].filter((x) => b.has(x)).length; return Math.min(a.size, b.size) > 3 && sama / (a.size + b.size - sama) >= 0.7; };

const lamaShot = ({ dialog, durasi }) => (dialog ? 0.65 + dialog.teks.length / 14 : durasi);
const idBunyi = (s) => (typeof s === 'string' ? s : s.id);
const beda = (daftar) => [...new Set(daftar)];
function terbanyak(daftar) {
  const [isi, n] = Object.entries(Object.groupBy(daftar, (x) => x)).map(([k, v]) => [k, v.length]).sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  return { isi, n, bagian: n / (daftar.length || 1) };
}

// -> { nilai 0-100, masalah: [{ lokasi, pesan, perbaikan, potong }], saran: [{ lokasi, pesan, perbaikan }] }; saran tidak mengurangi nilai.
// nama = { id: nama tokoh di cerita ini } untuk tokoh yang diganti namanya
export function nilaiNaskah(sb, catalog, nama = {}) {
  const masalah = [], saran = [];
  const lapor = (potong, lokasi, pesan, perbaikan) => masalah.push({ lokasi, pesan, perbaikan, potong });
  const usul = (lokasi, pesan, perbaikan) => saran.push({ lokasi, pesan, perbaikan });

  let t = 0;
  const shots = sb.adegan.flatMap((adegan, a) => {
    const titik = catalog.latar.get(adegan.latar ?? sb.latar_default)?.titik ?? {}, di = new Map(adegan.pemain.map((p) => [p.karakter, p.posisi]));
    return adegan.shot.map((shot, s) => {
      const [dasar, sasaran] = shot.kamera.split(':'), dari = t, letak = new Map([...di].map(([id, p]) => [id, titik[p] ?? { x: 0, z: 0 }]));
      t += lamaShot(shot);
      for (const x of shot.aksi ?? []) if (x.ke) di.set(x.karakter, x.ke);
      return { ...shot, adegan, lok: `adegan[${a}].shot[${s}]`, dasar, sasaran, letak, dari, lama: t - dari, aksi: shot.aksi ?? [], efek: shot.efek ?? [], sfx: (shot.sfx ?? []).map(idBunyi) };
    });
  });
  const bicara = shots.filter((s) => s.dialog), senyap = shots.filter((s) => !s.dialog), detik = t + 1.6;
  const tegang = (s) => TEGANG.includes(s.dialog?.emosi) || s.aksi.some((x) => WAJAH_TEGANG.includes(x.ekspresi) || x.gerakan === 'kaget')
    || s.efek.some((x) => EFEK_KEJUT.includes(x)) || s.sfx.some((x) => BUNYI_KEJUT.includes(x));
  const lainDari = (s, id) => s.adegan.pemain.find((p) => p.karakter !== id)?.karakter;

  // sama dengan pilihan kamera "berdua" dan "bahu" di panggung: yang terlihat adalah tokoh terdekat
  const terdekat = (s, id) => {
    const a = s.letak.get(id), jarak = ([, b]) => Math.hypot(a.x - b.x, a.z - b.z);
    return a && [...s.letak].filter(([x]) => x !== id).sort((p, q) => jarak(p) - jarak(q))[0]?.[0];
  };
  const terlihat = (s) => {
    const semua = [...s.letak.keys()], sp = s.dialog?.karakter;
    if (['dekat', 'sangat-dekat'].includes(s.dasar)) return [s.sasaran];
    if (s.dasar === 'detail') return [];
    if (s.dasar === 'bahu') return [terdekat(s, s.sasaran) ?? s.sasaran];
    return s.dasar === 'berdua' ? (s.letak.has(sp) ? [sp, terdekat(s, sp)] : semua.slice(0, 2)) : semua;
  };
  // kamera yang pasti memperlihatkan wajah pembicara
  const keWajah = (s) => {
    const id = s.dialog.karakter, dengar = [...s.letak.keys()].find((x) => x !== id && terdekat(s, x) === id);
    return !dengar || (s.dasar === 'bahu' && s.sasaran !== id) ? `dekat:${id}` : `bahu:${dengar}`;
  };
  const daftarkan = (list) => list.slice(0, 6).join(', ') + (list.length > 6 ? `, dan ${list.length - 6} lagi` : '');
  const adaMusik = (m) => sb.adegan.some((a) => a.musik === m || (m === 'horor' && a.suasana === 'mencekam'));
  const [bukaan, tutupan] = CONTOH_RASA[['horor', 'sedih', 'santai'].find(adaMusik) ?? 'tegang'];
  const contohTokoh = shots.flatMap((s) => s.adegan.pemain)[0]?.karakter ?? 'bimo', contohBenda = [...catalog.properti.keys()][0];

  // ---------- pancingan ----------
  const awal = shots.filter((s) => s.dari < 3), pertama = awal.find((s) => s.dialog), sapa = pertama && SAPAAN.test(pertama.dialog.teks.trim());
  if (sapa || !awal.some((s) => tegang(s) || s.dialog?.teks.includes('?'))) {
    const [isi, emosi, gerakan, ekspresi] = bukaan, siapa = (pertama ?? shots[0]).adegan.pemain[0]?.karakter ?? contohTokoh;
    lapor(sapa && !awal.some(tegang) ? FATAL : sapa ? 10 : 12, (sapa ? pertama : shots[0]).lok, sapa ? `Naskah dibuka dengan sapaan, basa-basi, atau perkenalan ("${pertama.dialog.teks}"). Penonton pergi sebelum masalahnya terlihat.` : 'Belum ada pancingan yang terlihat dalam 3 detik pertama: tidak ada pertanyaan, reaksi, atau emosi kuat.',
      `${sapa ? 'Buka' : 'Bila kalimatnya sudah aneh atau mengganggu, cukup beri reaksi di wajah. Bila belum, buka'} dengan masalahnya. Contoh yang cocok dengan rasa cerita ini: "${isi}" dengan "emosi": "${emosi}" dan "aksi": [{"karakter": "${siapa}", "gerakan": "${gerakan}", "ekspresi": "${ekspresi}"}]. Tulis masalah ceritamu sendiri, jangan salin contohnya.`);
  }
  if (!shots[0].dialog && shots[0].lama > 2.5) lapor(5, `${shots[0].lok}.durasi`, `Naskah dibuka dengan ${shots[0].durasi} detik tanpa suara tokoh.`, 'Isi "durasi": 1.5 atau kurang, atau mulai dengan dialog.');

  // ---------- panjang ----------
  const lama = Math.round(detik);
  if (bicara.length < 11) lapor(bicara.length < 8 ? FATAL : 10, 'adegan', `Hanya ada ${bicara.length} baris dialog, perlu 11-16.`, `Tambah ${11 - bicara.length} shot berdialog: tokoh lain membantah, bertanya, atau menemukan hal baru. Jangan mengulang isi yang sama.`);
  else if (bicara.length > 18) lapor(bicara.length > 22 ? 26 : 10, 'adegan', `Ada ${bicara.length} baris dialog, sebaiknya 11-16.`, 'Hapus baris yang tidak mengubah keadaan, atau pindahkan ke episode berikutnya.');
  if (detik <= 52) lapor(26, 'adegan', `Perkiraan durasi ${lama} detik. Video 50 detik atau kurang ditolak, padahal suaranya sudah dibayar.`, `Tambah sekitar ${Math.ceil((62 - detik) / 4)} shot berdialog 40-50 huruf. Sasaran 62-75 detik.`);
  else if (detik < 57) lapor(5, 'adegan', `Perkiraan durasi ${lama} detik, sasaran 62-75.`, 'Tambah satu atau dua shot berdialog 40-50 huruf.');
  else if (detik > 82) lapor(detik > 95 ? 26 : 8, 'adegan', `Perkiraan durasi ${lama} detik, sasaran 62-75.`, 'Pendekkan dialog yang panjang atau hapus shot yang tidak mengubah keadaan.');
  const panjang = bicara.filter((s) => s.dialog.teks.length > 90);
  if (panjang.length) lapor(Math.min(15, 4 * panjang.length), `${panjang[0].lok}.dialog.teks`, `${panjang.length} dialog lebih dari 90 huruf. Yang pertama ${panjang[0].dialog.teks.length} huruf.`, 'Bagi menjadi dua shot dengan kamera berbeda, masing-masing 25-50 huruf.');
  const sudah = new Set(), kembar = bicara.filter((s) => {
    const isi = s.dialog.teks.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), ada = sudah.has(isi);
    sudah.add(isi);
    return ada && isi.length > 15;
  });
  if (kembar.length) lapor(Math.min(FATAL, 10 * kembar.length), `${kembar[0].lok}.dialog.teks`, `${kembar.length} dialog sama persis dengan dialog sebelumnya.`, `Ganti "${kembar[0].dialog.teks}" dengan kalimat yang memberi hal baru.`);

  const isiKata = bicara.map((s) => kata(s.dialog.teks)), hampir = bicara.flatMap((s, i) => {
    const j = isiKata.findIndex((x, k) => k < i && mirip(x, isiKata[i]));
    return j < 0 || kembar.includes(s) ? [] : [[s, bicara[j]]];
  });
  if (hampir.length) lapor(Math.min(15, 5 * hampir.length), `${hampir[0][0].lok}.dialog.teks`, `${hampir.length} dialog hampir sama dengan dialog lain: "${hampir[0][0].dialog.teks}" dan "${hampir[0][1].dialog.teks}".`, 'Ganti dengan kalimat yang memberi hal baru: fakta, tuduhan, atau keputusan.');

  // ---------- peristiwa ----------
  const latarAwal = catalog.latar.get(shots[0].adegan.latar ?? sb.latar_default)?.titik ?? {};
  const tidakAda = [
    [sb.adegan.length > 1, 'semuanya di satu tempat dan satu waktu'],
    [shots.some((s) => s.aksi.some((x) => x.gerakan && !DI_TEMPAT.includes(x.gerakan))), 'tokohnya hanya berdiri atau duduk sambil bicara'],
    [shots.some((s) => s.dasar === 'detail' || s.aksi.some((x) => x.properti)) || sb.adegan.some((a) => a.benda?.length), 'tidak ada benda yang dipegang atau dipakai'],
    [shots.some((s) => s.aksi.some((x) => x.ke)) || beda(sb.adegan.map((a) => a.pemain.map((p) => p.karakter).sort().join())).length > 1, 'tidak ada yang datang atau pergi'],
  ].filter(([ada]) => !ada).map(([, isi]) => isi);
  const contohKe = Object.keys(latarAwal).filter((k) => !shots[0].adegan.pemain.some((p) => p.posisi === k)).at(-1) ?? 'tengah';
  const ajar = `Ubah penjelasan menjadi kejadian. 1. ${contohTokoh} ingin sesuatu, lalu melakukannya di layar walau dilarang. 2. Akibatnya terlihat sebelum pertengahan, dan ia rugi, malu, atau sakit. 3. Faktanya cukup satu kalimat, sesudah akibat itu. Salah: tokoh bertanya, lalu dijawab. Benar: ia makan kue diam-diam dengan tangan kotor, malamnya ia memegangi perut. Yang bisa ditambahkan: adegan kedua di tempat atau waktu lain; tokoh yang pergi, {"karakter": "${contohTokoh}", "gerakan": "jalan", "ke": "${contohKe}"}; benda di tangan, {"karakter": "${contohTokoh}", "gerakan": "bicara", "properti": "${contohBenda}"}. Baca panduan penulis-cerita, bagian Peristiwa.`;
  if (tidakAda.length > 2) lapor(tidakAda.length > 3 ? FATAL : 15, 'adegan', `Tidak ada peristiwa, hanya obrolan: ${tidakAda.join(', ')}.`, ajar);
  else if (tidakAda.length > 1) usul('adegan', `Peristiwanya masih tipis: ${tidakAda.join(', ')}.`, 'Tambah satu perbuatan yang terlihat dan mengubah keadaan, misalnya tokoh merebut benda, pergi, atau datang.');

  // ---------- kamera ----------
  const kamera = terbanyak(shots.map((s) => s.dasar)), ragam = beda(shots.map((s) => s.dasar)).length;
  if (shots.length > 4 && (kamera.bagian > 0.6 || ragam < 4)) {
    const n = Math.max(kamera.n - Math.floor(0.6 * shots.length), 4 - ragam), sama = shots.filter((s) => s.dasar === kamera.isi), dipakai = new Set(shots.map((s) => s.dasar));
    // shot berselang-seling, supaya yang tersisa tidak berderet
    const pilih = [...sama.filter((_, i) => i % 2), ...sama.filter((_, i) => !(i % 2))].slice(0, n);
    const ganti = pilih.slice(0, 4).map((s) => {
      const id = s.letak.has(s.dialog?.karakter) ? s.dialog.karakter : [...s.letak.keys()][0];
      const bisa = [...(id ? [`dekat:${id}`, ...(s.dialog && s.dialog.karakter === id && keWajah(s).startsWith('bahu') ? [keWajah(s)] : []), `sangat-dekat:${id}`] : []), 'lebar', 'rendah'].filter((k) => k.split(':')[0] !== kamera.isi);
      const k = bisa.find((x) => !dipakai.has(x.split(':')[0])) ?? bisa[0];
      dipakai.add(k.split(':')[0]);
      return `${s.lok} menjadi "${k}"`;
    });
    lapor(kamera.bagian > 0.6 || ragam < 3 ? FATAL : 10, `${pilih[0].lok}.kamera`, `Kamera monoton: ${kamera.n} dari ${shots.length} shot memakai "${kamera.isi}", dan hanya ${ragam} jenis kamera dipakai.`,
      `Ubah minimal ${n} shot, sampai ada 4 jenis kamera dan tidak ada satu jenis yang lebih dari 60%. Misalnya ${ganti.join(', ')}.`);
  }
  const ulang = shots.filter((s, i) => shots[i - 1]?.adegan === s.adegan && shots[i - 1].kamera === s.kamera);
  if (ulang.length) lapor(Math.min(12, 4 * ulang.length), `${ulang[0].lok}.kamera`, `${ulang.length} kali kamera sama persis dengan shot sebelumnya, jadi gambarnya terasa tidak berganti.`, `Ganti "${ulang[0].kamera}" di ${ulang[0].lok} dengan kamera lain, misalnya "${ulang[0].dasar === 'berdua' || ulang[0].adegan.pemain.length < 2 ? 'lebar' : 'berdua'}".`);
  const punggung = bicara.filter((s) => s.dasar === 'bahu' && s.letak.size > 1 && s.letak.has(s.dialog.karakter) && terlihat(s)[0] !== s.dialog.karakter);
  if (punggung.length) {
    const [s] = punggung;
    lapor(Math.min(8, 4 * punggung.length), `${s.lok}.kamera`, `"${s.kamera}" memperlihatkan wajah ${terlihat(s)[0]}, padahal ${s.dialog.karakter} yang bicara.`, `Isi dengan "${keWajah(s)}". Kamera "bahu" hanya untuk pendengar yang bersebelahan dengan pembicara.`);
  }

  // ---------- emosi dan ekspresi ----------
  const emosi = bicara.map((s) => s.dialog.emosi ?? '(kosong)'), rata = terbanyak(emosi), nEmosi = beda(emosi.filter((e) => e !== '(kosong)')).length;
  if (bicara.length > 4 && (rata.bagian > 0.6 || nEmosi < 4)) {
    const n = Math.max(rata.n - Math.floor(0.6 * bicara.length), 4 - nEmosi), sama = bicara.filter((x) => (x.dialog.emosi ?? '(kosong)') === rata.isi);
    const pilih = [...sama.filter((_, i) => i % 2), ...sama.filter((_, i) => !(i % 2))].slice(0, n);
    lapor(rata.bagian > 0.6 || nEmosi < 3 ? FATAL : 10, `${pilih[0].lok}.dialog.emosi`, `Emosi datar: ${rata.n} dari ${bicara.length} dialog memakai emosi ${rata.isi}, dan hanya ${nEmosi} emosi berbeda.`,
      `Ubah minimal ${n} dialog, sampai ada 4 emosi berbeda dan tidak ada satu emosi yang lebih dari 60%. Mulai dari ${daftarkan(pilih.map((x) => x.lok))}. Isi "emosi" menurut keadaan tokoh saat itu: masalah muncul "nervous", teman menyindir "sarcastic", fakta baru "surprised", rahasia "scared", lega "relieved".`);
  }
  const bentrok = bicara.flatMap((s) => s.aksi.map((x, i) => ({ s, x, i }))).filter(({ s, x }) => x.karakter === s.dialog.karakter && LAWAN[x.ekspresi]?.includes(s.dialog.emosi));
  if (bentrok.length) {
    const { s, x, i } = bentrok[0], cocok = [...catalog.ekspresi.values()].find((e) => e.emosi.includes(s.dialog.emosi))?.id;
    lapor(Math.min(12, 4 * bentrok.length), `${s.lok}.aksi[${i}].ekspresi`, `Wajah tidak cocok dengan suara: ekspresi "${x.ekspresi}" dengan emosi "${s.dialog.emosi}" (${bentrok.length} kali).`, `Isi "ekspresi": "${cocok}", atau ganti emosinya.`);
  }

  // ---------- gerakan dan reaksi ----------
  const gerak = shots.flatMap((s) => s.aksi.map((x) => x.gerakan)).filter((g) => g && !['diam', 'bicara'].includes(g)), sering = terbanyak(gerak), nGerak = beda(gerak).length;
  if (nGerak < 4) lapor(nGerak < 2 ? FATAL : 10, `${shots[0].lok}.aksi`, `Tokoh kurang bergerak: hanya ${nGerak} gerakan berbeda selain "diam" dan "bicara".`, 'Pakai minimal 4 gerakan yang sesuai isi, misalnya "kaget" saat berita buruk, "garuk-kepala" saat malu, "lipat-tangan" saat tidak percaya, "menunjuk" saat menuduh.');
  else if (gerak.length > 5 && sering.bagian > 0.5) lapor(8, 'adegan', `Gerakan "${sering.isi}" dipakai ${sering.n} dari ${gerak.length} kali.`, 'Ganti sebagian dengan gerakan lain dari daftar_pustaka {"jenis": "gerakan"}.');

  // reaksi hanya berarti bila wajahnya ada di gambar
  const berteman = bicara.filter((s) => lainDari(s, s.dialog.karakter)), olehLain = (s, siapa) => s.aksi.some((x) => x.karakter !== siapa && terlihat(s).includes(x.karakter));
  const sepi = berteman.filter((s) => {
    const lanjut = shots[shots.indexOf(s) + 1];
    return !olehLain(s, s.dialog.karakter) && !(lanjut && !lanjut.dialog && lanjut.adegan === s.adegan && olehLain(lanjut, s.dialog.karakter));
  });
  const ditanggapi = berteman.length - sepi.length, luar = sepi.filter((s) => s.aksi.some((x) => x.karakter !== s.dialog.karakter));
  if (berteman.length > 3 && ditanggapi / berteman.length < 0.35) {
    const [s] = luar.length ? luar : sepi, siapa = lainDari(s, s.dialog.karakter);
    lapor(ditanggapi ? 8 : 12, `${s.lok}.${luar.length ? 'kamera' : 'aksi'}`, `Lawan bicara seperti patung: hanya ${ditanggapi} dari ${berteman.length} dialog yang ditanggapi tokoh lain.${luar.length ? ` ${luar.length} reaksi ditulis, tetapi tokohnya di luar gambar, misalnya di ${luar[0].lok} yang memakai "${luar[0].kamera}".` : ''}`,
      `Ubah minimal ${Math.ceil(0.35 * berteman.length) - ditanggapi} dialog: pakai kamera "berdua" atau "lebar" dan beri pendengar aksi, misalnya {"karakter": "${siapa}", "ekspresi": "malu", "pada": "akhir"}. Atau tambah shot sesudahnya: {"kamera": "dekat:${siapa}", "durasi": 1.5, "aksi": [{"karakter": "${siapa}", "gerakan": "menoleh", "ekspresi": "takut"}]}.`);
  }
  if (!senyap.length) lapor(6, 'adegan', 'Tidak ada satu pun shot tanpa dialog, jadi kejutan dan lelucon tidak punya jeda.', `Tambah shot tepat sebelum atau sesudah kejutan: {"kamera": "sangat-dekat:${contohTokoh}", "durasi": 1.5, "aksi": [{"karakter": "${contohTokoh}", "gerakan": "kaget", "ekspresi": "panik"}]}.`);

  let patung = 0;
  sb.adegan.forEach((adegan, a) => {
    const titik = catalog.latar.get(adegan.latar ?? sb.latar_default)?.titik ?? {};
    const isi = shots.filter((s) => s.adegan === adegan), mulai = isi[0].dari, habis = isi.at(-1).dari + isi.at(-1).lama;
    adegan.pemain.forEach(({ karakter, posisi }, i) => {
      const tampil = isi.filter((s) => s.dialog?.karakter === karakter || s.aksi.some((x) => x.karakter === karakter)).map((s) => s.dari);
      // yang menunggu di balik pintu belum terlihat, jadi boleh masuk belakangan
      const waktu = [...(titik[posisi]?.lewat && tampil.length ? [] : [mulai]), ...tampil, habis];
      const diam = Math.max(...waktu.slice(1).map((w, j) => w - waktu[j]));
      if (diam > 18 && patung++ < 3) lapor(5, `adegan[${a}].pemain[${i}]`, `"${karakter}" sekitar ${Math.round(diam)} detik tidak bicara dan tidak bergerak.`, `Beri "aksi" di tengah adegan, misalnya {"karakter": "${karakter}", "gerakan": "lipat-tangan", "ekspresi": "datar"}, atau hapus dari "pemain".`);
    });

    // posisi dilacak karena duduk dan mengintip hanya masuk akal di titik tertentu
    const di = new Map(adegan.pemain.map((p) => [p.karakter, p.posisi]));
    const sembunyi = Object.keys(titik).filter((k) => titik[k].lapisan === 'belakang-benda');
    for (const s of isi) {
      s.aksi.forEach((x, i) => {
        if (x.ke) di.set(x.karakter, x.ke);
        const p = di.get(x.karakter), lok = `${s.lok}.aksi[${i}].gerakan`;
        if (x.gerakan === 'duduk' && !sembunyi.includes(p) && titik[p]?.dudukan === undefined && !adegan.benda?.some((b) => b.posisi === p)) lapor(4, lok, `"${x.karakter}" duduk di posisi "${p}" yang tidak punya tempat duduk.`, 'Pindahkan ke posisi kursi atau sofa, atau ganti gerakannya.');
        if (x.gerakan === 'mengintip' && !sembunyi.includes(p)) lapor(4, lok, `"${x.karakter}" mengintip di posisi "${p}" yang tidak punya tempat bersembunyi.`, sembunyi.length ? `Pakai posisi di balik benda: ${sembunyi.join(', ')}.` : 'Latar ini tidak punya tempat bersembunyi, jadi ganti gerakannya.');
      });
    }

    // ---------- cuaca dan bunyi ----------
    const { hujan = 0, angin = 0 } = CUACA[adegan.cuaca ?? 'cerah'] ?? {}, cari = (id) => isi.find((s) => s.sfx.includes(id));
    const basah = cari('hujan') ?? isi.find((s) => s.sfx.includes('guntur') && !s.efek.includes('petir')), dobel = cari('hujan') ?? cari('guntur');
    if (basah && !hujan) lapor(6, `adegan[${a}].cuaca`, `Ada bunyi hujan atau guntur, tetapi cuaca adegan ini "${adegan.cuaca ?? 'cerah'}".`, `Isi adegan[${a}].cuaca dengan "hujan" atau "petir", lalu hapus sfx itu karena bunyinya otomatis.`);
    if (hujan && dobel) usul(`${dobel.lok}.sfx`, 'Bunyi hujan dan guntur sudah otomatis dari "cuaca".', 'Hapus sfx itu supaya tidak terdengar dua kali. Kilat yang disengaja: "efek": ["petir"].');
    if (angin && cari('angin')) usul(`${cari('angin').lok}.sfx`, 'Bunyi angin sudah otomatis dari "cuaca".', 'Hapus sfx itu.');
    if (hujan === 1 && cari('jangkrik')) lapor(4, `${cari('jangkrik').lok}.sfx`, 'Jangkrik tidak terdengar saat hujan deras.', 'Hapus sfx "jangkrik" atau ganti cuacanya.');
    const sebut = !hujan && !adegan.kilas_balik && isi.find((s) => HUJAN.test(s.dialog?.teks ?? ''));
    if (sebut) usul(`adegan[${a}].cuaca`, `Dialog menyebut hujan ("${sebut.dialog.teks}"), tetapi cuaca adegan ini tidak hujan.`, 'Bila hujannya sedang turun, isi "cuaca": "hujan" atau "gerimis".');
    if (adegan.musik === 'horor' && ['siang', 'senja'].includes(adegan.suasana)) usul(`adegan[${a}].suasana`, 'Musik horor dengan cahaya terang.', 'Pakai suasana "malam" atau "mencekam", atau musik "tegang".');
  });
  if (!sb.adegan.some((a) => a.musik)) lapor(6, 'adegan[0].musik', 'Tidak ada musik di seluruh episode.', 'Isi "musik" tiap adegan: "santai", "tegang", "sedih", atau "horor".');
  if (!shots.some((s) => s.sfx.length)) lapor(6, `${shots[0].lok}.sfx`, 'Tidak ada efek suara di seluruh episode.', 'Beri 3-6 bunyi pada kejadian penting, misalnya "sfx": [{"id": "deg", "pada": "akhir"}].');

  // ---------- akhir ----------
  const ujung = shots.at(-1), duaAkhir = bicara.slice(-2);
  const terbuka = duaAkhir.some((s) => /\?|(\.\.\.|…|-)["'”’]?$/.test(s.dialog.teks.trim())) || tegang(ujung) || (duaAkhir.length > 0 && tegang(duaAkhir.at(-1)));
  if (sb.akhir.jenis === 'tuntas') {
    if (bicara.at(-1)?.dialog.teks.trim().endsWith('?')) usul(`${bicara.at(-1).lok}.dialog.teks`, 'Episode terakhir berakhir dengan pertanyaan.', 'Pastikan semua pertanyaan cerita sudah terjawab.');
  } else if (!terbuka) {
    const beres = duaAkhir.find((s) => BERES.test(s.dialog.teks));
    lapor(beres ? FATAL : 12, `${(duaAkhir.at(-1) ?? ujung).lok}.dialog.teks`, beres ? `Episode ini harus menggantung, tetapi akhirnya selesai begitu saja ("${beres.dialog.teks}").` : 'Episode ini harus menggantung, tetapi tidak ada pertanyaan, kejutan, atau reaksi yang jelas di dua dialog terakhir dan shot terakhir.',
      `Akhiri dengan hal baru yang belum terjawab. Contoh yang cocok dengan rasa cerita ini: "${tutupan}". Lalu beri shot reaksi tanpa dialog 1.5-2 detik. Jawabannya baru muncul di episode berikutnya.`);
  }
  const hampa = duaAkhir.find((s) => KOSONG.test(s.dialog.teks));
  if (hampa || KOSONG.test(sb.akhir.teks ?? '')) lapor(12, hampa ? `${hampa.lok}.dialog.teks` : 'akhir.teks', `Pertanyaan kosong: "${hampa?.dialog.teks ?? sb.akhir.teks}". Kalimat ini bisa dipakai di cerita mana pun.`, `Tanyakan satu hal dari cerita ini, dengan nama, benda, atau tempatnya. Contoh: "${tutupan}".`);
  const mimpi = bicara.slice(-4).find((s) => MIMPI.test(s.dialog.teks));
  if (mimpi) lapor(15, `${mimpi.lok}.dialog.teks`, `Akhir "cuma mimpi" membatalkan semua kejadian: "${mimpi.dialog.teks}".`, 'Biarkan kejadiannya nyata, lalu beri akibat atau pertanyaan baru.');

  // ---------- bahasa dan sisa ----------
  const narasi = bicara.filter((s) => catalog.karakter.get(s.dialog.karakter)?.hanyaSuara);
  if (narasi.length > bicara.length / 2) lapor(10, `${narasi[0].lok}.dialog`, `${narasi.length} dari ${bicara.length} dialog diucapkan narator. Cerita diterangkan, bukan diperlihatkan.`, 'Ubah sebagian narasi menjadi dialog atau aksi tokoh.');
  const kepadaTua = bicara.filter((s) => GUE.test(s.dialog.teks) && KE_TUA.test(s.dialog.teks) && !/\bgue\b/i.test(catalog.karakter.get(s.dialog.karakter)?.gaya_bicara ?? ''));
  if (kepadaTua.length) {
    const [{ lok, dialog }] = kepadaTua;
    lapor(Math.min(12, 4 * kepadaTua.length), `${lok}.dialog.teks`, `${dialog.karakter} memakai "${dialog.teks.match(GUE)[0].toLowerCase()}" kepada orang yang lebih tua (${kepadaTua.length} dialog): "${dialog.teks}".`, 'Kepada orang tua, pakai "aku" atau "saya", dan panggil "Nek", "Pak", atau "Bu". "gue" dan "lu" hanya untuk teman sebaya.');
  }
  // nama asli pustaka masih tertulis padahal pemilik sudah menggantinya
  const baru = (id) => nama[id] ?? catalog.karakter.get(id)?.nama, milik = new Set([...new Set([...catalog.karakter.keys(), ...Object.keys(nama)])].flatMap((id) => (baru(id) ?? '').split(' ')));
  const tertulis = [['judul', sb.judul], ...bicara.map((s) => [`${s.lok}.dialog.teks`, s.dialog.teks]), ['akhir.teks', sb.akhir.teks]].filter(([, isi]) => isi);
  for (const [id, k] of catalog.karakter) {
    const asli = k.namaAsli ?? k.nama;
    if (!asli || asli === baru(id)) continue;
    const kena = tertulis.flatMap(([lokasi, isi]) => asli.split(' ').filter((x) => !GELAR.test(x) && !milik.has(x)).flatMap((x) => {
      // panggilan pendek ("Bim") hanya dihitung bila dipakai memanggil, karena "Rak buku" bukan nama
      const pendek = beda([x.replace(/[aiueo]$/, ''), x.slice(0, 3)]).filter((y) => y.length > 2 && y !== x && y !== 'Dan');
      const m = isi.match(new RegExp(`\\b${x}\\b`)) ?? isi.match(new RegExp(`\\b(${pendek.join('|') || x})(?=\\s*([,.!?…]|$))`));
      return m ? [{ lokasi, salah: m[0] }] : [];
    }));
    if (kena.length) lapor(26, kena[0].lokasi, `${kena.length} teks masih memakai nama "${kena[0].salah}", padahal di cerita ini namanya "${baru(id)}".`, `Pakai "${baru(id)}" di ${daftarkan(kena.map((x) => x.lokasi))}. Ganti juga di "tekanan" dan "pada": "kata:...".`);
  }
  const kaku = bicara.find((s) => !narasi.includes(s) && KAKU.test(s.dialog.teks));
  if (kaku) usul(`${kaku.lok}.dialog.teks`, `Kata "${kaku.dialog.teks.match(KAKU)[0]}" terdengar seperti tulisan, bukan ucapan.`, 'Tulis seperti orang mengobrol, misalnya "itu", "makanya", "tapi", "kalau", "kenapa".');
  const polos = bicara.filter((s) => !s.dialog.tekanan?.length);
  if (polos.length > bicara.length / 2) usul(`${polos[0].lok}.dialog.tekanan`, `${polos.length} dialog tanpa "tekanan", jadi subtitlenya polos.`, 'Pilih satu kata penting per dialog, misalnya "tekanan": ["hilang"].');
  if (shots.filter((s) => s.dasar === 'sangat-dekat').length > 3) usul('adegan', '"sangat-dekat" lebih dari 3 kali kehilangan dayanya.', 'Simpan untuk 1-3 momen paling kuat.');

  masalah.sort((a, b) => b.potong - a.potong);
  return { nilai: Math.max(0, 100 - masalah.reduce((n, m) => n + m.potong, 0)), masalah, saran };
}
