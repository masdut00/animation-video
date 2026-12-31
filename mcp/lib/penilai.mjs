// Menilai naskah yang sudah lolos validateStoryboard: hanya hal yang bisa dihitung dari isinya, bukan bagus tidaknya cerita.
import { CUACA } from '../../engines/animation/src/stage/langit.js';

export const LULUS = 75;

const FATAL = 30; // satu cacat besar saja sudah cukup untuk menolak naskah
const TEGANG = ['sad', 'angry', 'surprised', 'nervous', 'scared', 'embarrassed', 'disappointed', 'frustrated'];
// belum tentu datar: rahasia dan teka-teki sering diucapkan begini, jadi potongannya kecil
const SAMAR = ['curious', 'mischievous', 'sarcastic', 'confused'];
const WAJAH_TEGANG = ['panik', 'sedih', 'marah', 'takut', 'malu'];
const EFEK_KEJUT = ['garis-kejut', 'getar', 'gelap', 'petir'], BUNYI_KEJUT = ['deg', 'guntur', 'listrik', 'ketuk-pintu'];
// emosi suara yang bertolak belakang dengan wajah; pasangan yang hanya kurang tepat dibiarkan
const LAWAN = {
  senang: ['sad', 'angry', 'scared', 'disappointed', 'frustrated'],
  sedih: ['happy', 'excited', 'relieved'], marah: ['happy', 'excited', 'relieved'], takut: ['happy', 'excited', 'relieved'],
};
const SAPAAN = /^(halo|hai)\b(?!\s*\?)|^(selamat )?(pagi|siang|sore|malam)\s*[,!.]|^(selamat datang|perkenalkan|kenalkan|nama (saya|aku|gue|ku)|namaku|pada suatu|suatu (hari|ketika)|apa kabar)\b/i;
const KAKU = /\b(adalah|merupakan|tersebut|sehingga|namun|apabila|dikarenakan|sangatlah|mengapa|hendak)\b/i;
const HUJAN = /\b(hujan|kehujanan|gerimis|hujannya)\b/i;

const lamaShot = ({ dialog, durasi }) => (dialog ? 0.65 + dialog.teks.length / 14 : durasi);
const idBunyi = (s) => (typeof s === 'string' ? s : s.id);
const beda = (daftar) => [...new Set(daftar)];
function terbanyak(daftar) {
  const [isi, n] = Object.entries(Object.groupBy(daftar, (x) => x)).map(([k, v]) => [k, v.length]).sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  return { isi, n, bagian: n / (daftar.length || 1) };
}

// -> { nilai 0-100, masalah: [{ lokasi, pesan, perbaikan, potong }], saran: [{ lokasi, pesan, perbaikan }] }; saran tidak mengurangi nilai
export function nilaiNaskah(sb, catalog) {
  const masalah = [], saran = [];
  const lapor = (potong, lokasi, pesan, perbaikan) => masalah.push({ lokasi, pesan, perbaikan, potong });
  const usul = (lokasi, pesan, perbaikan) => saran.push({ lokasi, pesan, perbaikan });

  let t = 0;
  const shots = sb.adegan.flatMap((adegan, a) => adegan.shot.map((shot, s) => {
    const [dasar, sasaran] = shot.kamera.split(':'), dari = t;
    t += lamaShot(shot);
    return { ...shot, adegan, lok: `adegan[${a}].shot[${s}]`, dasar, sasaran, dari, lama: t - dari, aksi: shot.aksi ?? [], efek: shot.efek ?? [], sfx: (shot.sfx ?? []).map(idBunyi) };
  }));
  const bicara = shots.filter((s) => s.dialog), senyap = shots.filter((s) => !s.dialog), detik = t + 1.6;
  const tegang = (s) => TEGANG.includes(s.dialog?.emosi) || s.aksi.some((x) => WAJAH_TEGANG.includes(x.ekspresi) || x.gerakan === 'kaget')
    || s.efek.some((x) => EFEK_KEJUT.includes(x)) || s.sfx.some((x) => BUNYI_KEJUT.includes(x));
  const lainDari = (s, id) => s.adegan.pemain.find((p) => p.karakter !== id)?.karakter;

  const samar = (s) => SAMAR.includes(s.dialog?.emosi) || /\.\.\.|…/.test(s.dialog?.teks ?? '');
  const contohTokoh = shots.flatMap((s) => s.adegan.pemain)[0]?.karakter ?? 'bimo', contohBenda = [...catalog.properti.keys()][0];

  // ---------- pancingan ----------
  const awal = shots.filter((s) => s.dari < 3), pertama = awal.find((s) => s.dialog), sapa = pertama && SAPAAN.test(pertama.dialog.teks.trim());
  if (sapa || !awal.some((s) => tegang(s) || s.dialog?.teks.includes('?'))) {
    lapor((sapa ? awal.some(tegang) : awal.some(samar)) ? 10 : FATAL, (sapa ? pertama : shots[0]).lok, sapa ? `Naskah dibuka dengan sapaan atau perkenalan ("${pertama.dialog.teks}"). Penonton pergi sebelum masalahnya terlihat.` : 'Tidak ada pancingan dalam 3 detik pertama: belum ada masalah, pertanyaan, atau reaksi kuat.',
      `Buka dengan masalahnya, misalnya dialog "Kuncinya hilang!" dengan "emosi": "nervous", "aksi": [{"karakter": "${(pertama ?? shots[0]).adegan.pemain[0]?.karakter ?? contohTokoh}", "gerakan": "kaget", "ekspresi": "panik"}], dan "sfx": [{"id": "deg"}].`);
  }
  if (!shots[0].dialog && shots[0].lama > 2.5) lapor(5, `${shots[0].lok}.durasi`, `Naskah dibuka dengan ${shots[0].durasi} detik tanpa suara tokoh.`, 'Isi "durasi": 1.5 atau kurang, atau mulai dengan dialog.');

  // ---------- panjang ----------
  const lama = Math.round(detik);
  if (bicara.length < 11) lapor(bicara.length < 8 ? FATAL : 10, 'adegan', `Hanya ada ${bicara.length} baris dialog, perlu 11-16.`, `Tambah ${11 - bicara.length} shot berdialog: tokoh lain membantah, bertanya, atau menemukan hal baru. Jangan mengulang isi yang sama.`);
  else if (bicara.length > 18) lapor(bicara.length > 22 ? 26 : 10, 'adegan', `Ada ${bicara.length} baris dialog, sebaiknya 11-16.`, 'Hapus baris yang tidak mengubah keadaan, atau pindahkan ke episode berikutnya.');
  if (detik <= 52) lapor(26, 'adegan', `Perkiraan durasi ${lama} detik. Video 50 detik atau kurang ditolak, padahal suaranya sudah dibayar.`, `Tambah sekitar ${Math.ceil((62 - detik) / 4)} shot berdialog 40-55 huruf. Sasaran 60-75 detik.`);
  else if (detik < 57) lapor(5, 'adegan', `Perkiraan durasi ${lama} detik, sasaran 60-75.`, 'Tambah satu atau dua shot berdialog 40-55 huruf.');
  else if (detik > 82) lapor(detik > 95 ? 26 : 8, 'adegan', `Perkiraan durasi ${lama} detik, sasaran 60-75.`, 'Pendekkan dialog yang panjang atau hapus shot yang tidak mengubah keadaan.');
  const panjang = bicara.filter((s) => s.dialog.teks.length > 90);
  if (panjang.length) lapor(Math.min(15, 4 * panjang.length), `${panjang[0].lok}.dialog.teks`, `${panjang.length} dialog lebih dari 90 huruf. Yang pertama ${panjang[0].dialog.teks.length} huruf.`, 'Bagi menjadi dua shot dengan kamera berbeda, masing-masing 30-60 huruf.');
  const sudah = new Set(), kembar = bicara.filter((s) => {
    const isi = s.dialog.teks.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), ada = sudah.has(isi);
    sudah.add(isi);
    return ada && isi.length > 15;
  });
  if (kembar.length) lapor(Math.min(FATAL, 10 * kembar.length), `${kembar[0].lok}.dialog.teks`, `${kembar.length} dialog sama persis dengan dialog sebelumnya.`, `Ganti "${kembar[0].dialog.teks}" dengan kalimat yang memberi hal baru.`);

  // ---------- kamera ----------
  const kamera = terbanyak(shots.map((s) => s.dasar)), ragam = beda(shots.map((s) => s.dasar)).length;
  if (shots.length > 4 && (kamera.bagian > 0.6 || ragam < 4)) {
    const sama = shots.filter((s) => s.dasar === kamera.isi), s = sama.find((x) => x.dialog) ?? sama[0], siapa = s.dialog?.karakter;
    const tampil = s.adegan.pemain.some((p) => p.karakter === siapa), lain = lainDari(s, siapa);
    const ganti = !tampil ? 'lebar' : kamera.isi !== 'dekat' ? `dekat:${siapa}` : lain ? `bahu:${lain}` : 'rendah';
    lapor(kamera.bagian > 0.6 || ragam < 3 ? FATAL : 10, `${s.lok}.kamera`, `Kamera monoton: ${kamera.n} dari ${shots.length} shot memakai "${kamera.isi}", dan hanya ${ragam} jenis kamera dipakai.`,
      `Pakai minimal 4 jenis di seluruh episode. Misalnya isi ${s.lok}.kamera dengan "${ganti}". Buka tempat dengan "lebar", ucapan penting dengan "dekat:${contohTokoh}", kejutan dengan "sangat-dekat:${contohTokoh}", benda dengan "detail:${contohBenda}".`);
  }
  const ulang = shots.filter((s, i) => shots[i - 1]?.adegan === s.adegan && shots[i - 1].kamera === s.kamera);
  if (ulang.length) lapor(Math.min(12, 4 * ulang.length), `${ulang[0].lok}.kamera`, `${ulang.length} kali kamera sama persis dengan shot sebelumnya, jadi gambarnya terasa tidak berganti.`, `Ganti "${ulang[0].kamera}" di ${ulang[0].lok} dengan kamera lain, misalnya "${ulang[0].dasar === 'berdua' || ulang[0].adegan.pemain.length < 2 ? 'lebar' : 'berdua'}".`);
  const punggung = bicara.find((s) => s.dasar === 'bahu' && s.sasaran === s.dialog.karakter && lainDari(s, s.sasaran));
  if (punggung) lapor(4, `${punggung.lok}.kamera`, `"bahu:${punggung.sasaran}" memperlihatkan punggung ${punggung.sasaran}, padahal ${punggung.sasaran} yang bicara.`, `Isi nama pendengarnya: "bahu:${lainDari(punggung, punggung.sasaran)}".`);

  // ---------- emosi dan ekspresi ----------
  const emosi = bicara.map((s) => s.dialog.emosi ?? '(kosong)'), rata = terbanyak(emosi), nEmosi = beda(emosi.filter((e) => e !== '(kosong)')).length;
  if (bicara.length > 4 && (rata.bagian > 0.6 || nEmosi < 4)) {
    const s = bicara.find((x) => (x.dialog.emosi ?? '(kosong)') === rata.isi);
    lapor(rata.bagian > 0.6 || nEmosi < 3 ? FATAL : 10, `${s.lok}.dialog.emosi`, `Emosi datar: ${rata.n} dari ${bicara.length} dialog memakai emosi ${rata.isi}, dan hanya ${nEmosi} emosi berbeda.`,
      'Isi "emosi" setiap dialog menurut keadaan tokoh saat itu, minimal 4 yang berbeda di seluruh episode. Misalnya masalah muncul "nervous", teman menyindir "sarcastic", fakta baru "surprised", rahasia "scared".');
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

  const berteman = bicara.filter((s) => lainDari(s, s.dialog.karakter));
  const sepi = berteman.filter((s) => {
    const lanjut = shots[shots.indexOf(s) + 1], olehLain = (x) => x.karakter !== s.dialog.karakter;
    return !s.aksi.some(olehLain) && !(lanjut && !lanjut.dialog && lanjut.adegan === s.adegan && lanjut.aksi.some(olehLain));
  });
  const ditanggapi = berteman.length - sepi.length;
  if (berteman.length > 3 && ditanggapi / berteman.length < 0.35) {
    lapor(ditanggapi ? 10 : 20, `${sepi[0].lok}.aksi`, `Lawan bicara seperti patung: hanya ${ditanggapi} dari ${berteman.length} dialog yang ditanggapi tokoh lain.`, `Tambah aksi pendengar, misalnya {"karakter": "${lainDari(sepi[0], sepi[0].dialog.karakter)}", "ekspresi": "malu", "pada": "akhir"}, atau shot reaksi tanpa dialog sesudahnya.`);
  }
  if (!senyap.length) lapor(6, 'adegan', 'Tidak ada satu pun shot tanpa dialog, jadi kejutan dan lelucon tidak punya jeda.', `Tambah shot tepat sebelum atau sesudah kejutan: {"kamera": "sangat-dekat:${contohTokoh}", "durasi": 1.5, "aksi": [{"karakter": "${contohTokoh}", "gerakan": "kaget", "ekspresi": "panik"}]}.`);

  let patung = 0;
  sb.adegan.forEach((adegan, a) => {
    const isi = shots.filter((s) => s.adegan === adegan), mulai = isi[0].dari, habis = isi.at(-1).dari + isi.at(-1).lama;
    adegan.pemain.forEach(({ karakter }, i) => {
      const waktu = [mulai, ...isi.filter((s) => s.dialog?.karakter === karakter || s.aksi.some((x) => x.karakter === karakter)).map((s) => s.dari), habis];
      const diam = Math.max(...waktu.slice(1).map((w, j) => w - waktu[j]));
      if (diam > 18 && patung++ < 3) lapor(5, `adegan[${a}].pemain[${i}]`, `"${karakter}" sekitar ${Math.round(diam)} detik tidak bicara dan tidak bergerak.`, `Beri "aksi" di tengah adegan, misalnya {"karakter": "${karakter}", "gerakan": "lipat-tangan", "ekspresi": "datar"}, atau hapus dari "pemain".`);
    });

    // posisi dilacak karena duduk dan mengintip hanya masuk akal di titik tertentu
    const titik = catalog.latar.get(adegan.latar ?? sb.latar_default)?.titik ?? {}, di = new Map(adegan.pemain.map((p) => [p.karakter, p.posisi]));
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
    lapor(duaAkhir.some(samar) ? 10 : FATAL, `${(duaAkhir.at(-1) ?? ujung).lok}.dialog.teks`, 'Episode ini harus menggantung, tetapi akhirnya selesai begitu saja: tidak ada pertanyaan atau kejutan yang jelas di dua dialog terakhir dan shot terakhir.',
      'Akhiri dengan hal baru yang belum terjawab, misalnya dialog "Kalau bukan kamu, siapa yang mengirimnya?", lalu shot reaksi tanpa dialog 1.5-2 detik. Jawabannya baru muncul di episode berikutnya.');
  }

  // ---------- bahasa dan sisa ----------
  const narasi = bicara.filter((s) => catalog.karakter.get(s.dialog.karakter)?.hanyaSuara);
  if (narasi.length > bicara.length / 2) lapor(10, `${narasi[0].lok}.dialog`, `${narasi.length} dari ${bicara.length} dialog diucapkan narator. Cerita diterangkan, bukan diperlihatkan.`, 'Ubah sebagian narasi menjadi dialog atau aksi tokoh.');
  const kaku = bicara.find((s) => !narasi.includes(s) && KAKU.test(s.dialog.teks));
  if (kaku) usul(`${kaku.lok}.dialog.teks`, `Kata "${kaku.dialog.teks.match(KAKU)[0]}" terdengar seperti tulisan, bukan ucapan.`, 'Tulis seperti orang mengobrol, misalnya "itu", "makanya", "tapi", "kalau", "kenapa".');
  const polos = bicara.filter((s) => !s.dialog.tekanan?.length);
  if (polos.length > bicara.length / 2) usul(`${polos[0].lok}.dialog.tekanan`, `${polos.length} dialog tanpa "tekanan", jadi subtitlenya polos.`, 'Pilih satu kata penting per dialog, misalnya "tekanan": ["hilang"].');
  if (shots.filter((s) => s.dasar === 'sangat-dekat').length > 3) usul('adegan', '"sangat-dekat" lebih dari 3 kali kehilangan dayanya.', 'Simpan untuk 1-3 momen paling kuat.');

  masalah.sort((a, b) => b.potong - a.potong);
  return { nilai: Math.max(0, 100 - masalah.reduce((n, m) => n + m.potong, 0)), masalah, saran };
}
