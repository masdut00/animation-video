# Rancangan: Studio Animasi Serial (MCP + Skill + Template)

Tanggal: 2026-12-31. Status: disetujui dengan perubahan dari pemilik (suara campuran, pemasangan lewat GitHub, MCP jadi lebih dulu).

Tanda **[usulan]** berarti keputusan perancang yang belum dikatakan pemilik, dan boleh dikoreksi.

## 1. Tujuan

Pemilik ingin memproduksi serial animasi pendek untuk pemakaian pribadi, 1-2 episode per hari, cukup dengan memanggil skill dari **agy** (Antigravity CLI), sesekali dari Claude Code. Sistem mewawancarai pemilik soal cerita, menyediakan karakter dan suara siap pakai, lalu menghasilkan video. Episode saling terhubung dan berakhir menggantung.

**Berhasil jika:** dari folder kosong, pemilik memasang paket, menjawab wawancara satu kali, lalu setiap hari cukup menjalankan `/lanjut`, memberi dua persetujuan, dan mendapat MP4.

## 2. Batasan yang sudah pasti

- Video potret 1080x1920, 30 fps, durasi di atas 50 detik.
- Genre: edukasi, storytelling, cerita hidup, horor. Komedi adalah nada yang bisa dipakai di semua genre **[usulan]**.
- Gaya A: karakter 2D garis tebal di dalam latar 3D. Karakter, gerakan, dan latar contoh sudah disetujui. Acuannya ada di `docs/referensi-gaya-a/` (kode contoh dan `sheet.png`).
- Karakter harus orisinal, bukan tiruan karakter dari video referensi.
- Mesin suara di `engines/audio/` tidak diubah, kecuali untuk memakai ElevenLabs sepenuhnya: penyedia bawaan, model, dan tanda emosi yang lengkap. Gemini tetap ada di mesin, tetapi tidak dipakai karakter mana pun.
- Seluruh project disimpan di folder ini, diunggah pemilik ke GitHub, lalu dipasang oleh agy dari sana.
- Tidak memakai API berbayar tanpa persetujuan pemilik. Tidak memakai AI video.
- Tidak memakai Blender. Render memakai Remotion dan Three.js di komputer pemilik (Windows 11, Node 24). Lisensi Remotion gratis untuk perorangan.
- Bahasa antarmuka, naskah, dan subtitle: Indonesia.

## 3. Bukan tujuan

- Gaya B (kartun detail) dan C (figur putih malam). Struktur harus memungkinkan gaya lain ditambahkan, tetapi tidak dibangun sekarang.
- Unggah otomatis ke media sosial.
- Lip-sync per huruf. Mulut mengikuti kekerasan suara, seperti contoh.
- Tampilan web sendiri. Preview berupa video kecil. Remotion Studio tidak dipakai, karena server-nya bisa membocorkan `.env` ke jaringan lokal.

**Gagal walau secara teknis jalan:** karakter berubah bentuk antar episode, setiap episode terasa sama, atau pemilik harus menjawab belasan pertanyaan setiap hari.

## 4. Pendekatan yang dipertimbangkan

**Cara menggambar:** (1) rangka karakter dari kode, (2) file Rive/Lottie siap pakai, (3) gerakan Mixamo. **Dipilih 1**, karena satu rangka dipakai semua karakter. File siap pakai berbeda-beda rangka dan gaya.

**Cara agent membuat episode:** (1) menulis kode baru tiap episode, (2) hanya mengisi storyboard, (3) storyboard plus boleh menambah pustaka. **Dipilih 3**, karena hasil konsisten dari agy maupun Claude, dan pustaka tetap bisa tumbuh.

**Pemasangan:** (1) MCP dan skill disalin ke tiap folder serial, (2) plugin Claude saja, (3) repo GitHub yang dipasang satu kali dan berlaku di semua folder. **Dipilih 3**, karena pemilik ingin agy memasangnya sendiri dari GitHub dan memakainya dari folder mana pun.

## 5. Bentuk sistem

```
AI-ANIMATION-STUDIO/            repo GitHub, dipasang satu kali
  INSTALL.md                    petunjuk pemasangan untuk agent
  install.mjs                   pemasang
  engines/audio/                sudah ada, memakai ElevenLabs
  engines/animation/            Remotion: rangka, latar, pemutar storyboard
  library/                      karakter, latar, gerakan, properti, musik, efek suara
  library/drafts/               aset baru yang belum disetujui
  mcp/                          server MCP (Node)
  skills/                       skill untuk agy dan Claude Code

folder-serial-saya/             satu folder per serial, boleh di mana saja
  serial.json                   ingatan serial
  episodes/EP001/               naskah, storyboard, suara, MP4
```

- Pemilik cukup berkata ke agy: "pasang MCP dari <alamat GitHub>". agy mengunduh repo, membaca `INSTALL.md`, dan menjalankan `node install.mjs`.
- Pemasang memeriksa Node dan Python, memasang dependensi, mendaftarkan MCP lewat `agy mcp add` (dan `claude mcp add` bila ada), lalu menyalin skill ke folder skill global. Pemasang aman dijalankan ulang, dan itu juga cara memperbarui setelah `git pull`.
- Setiap alat MCP menerima `folder_serial`, yang diisi skill dengan folder kerja saat ini. Jadi satu pemasangan melayani semua serial.
- Repo tidak memuat path komputer pemilik, isi `.env`, catatan pemakaian kuota, suara, atau video hasil. Kunci API diisi pemilik di `.env` setelah pemasangan, dan agent tidak memintanya lewat chat.
- MCP ditulis dengan Node karena Remotion juga Node **[usulan]**. Suara dipanggil lewat Python di `.venv`.

## 6. Pengalaman pemakai

| Skill | Yang terjadi | Kapan |
|---|---|---|
| `/ide-cerita` | Wawancara, 3 pilihan premis, lalu garis besar semua episode | Sekali per serial |
| `/pilih-gaya` | Contoh gambar latar, palet warna, dan gaya subtitle | Sekali per serial |
| `/pilih-pemain` | Karakter dan suara dari template, bisa diganti nama, baju, warna, rambut, suara | Sekali per serial |
| `/buat-episode` | Naskah, suara, preview, MP4 | Per episode |
| `/lanjut` | Membaca ingatan serial, lalu menjalankan `/buat-episode` untuk nomor berikutnya | Harian |
| `/tambah-aset` | Membuat latar, properti, atau gerakan baru untuk pustaka | Bila perlu |

### Wawancara

Aturan: satu pertanyaan sekali tanya, 3-4 pilihan bernomor dengan satu rekomendasi, dan selalu boleh jawab bebas. Jawaban yang sudah tersirat tidak ditanyakan lagi. Pemilik boleh berkata "kamu saja yang pilih".

1. Cerita seperti apa yang ingin dibuat? (genre dan nada)
2. Siapa penontonnya?
3. Apa yang harus dirasakan atau dipelajari penonton di akhir?
4. Pertanyaan khusus genre:
   - Edukasi: topik, tingkat kesulitan, sumber fakta.
   - Cerita hidup: kisah nyata atau rekaan, dan hal yang harus disamarkan.
   - Horor: seberapa seram, hantu atau manusia, dan batas yang tidak boleh dilewati.
   - Storytelling: tokoh ingin apa, dan apa penghalangnya.
5. Berapa episode? (1, 3, 5, 10, atau angka lain)
6. Bagaimana setiap episode berakhir? (terpotong sebelum terungkap, rahasia baru, pilihan sulit, atau pertanyaan)
7. Dibawakan narator, dialog, atau campuran?
8. Tempat utama cerita?
9. Hal yang tidak boleh muncul?

Setelah itu agent menawarkan 3 premis yang benar-benar berbeda. Setelah satu dipilih, agent menulis garis besar semua episode untuk disetujui.

### Ending menggantung

- `serial.json` mencatat ringkasan tiap episode, keadaan tokoh, **pertanyaan yang masih menggantung**, dan rencana kapan dijawab.
- Setiap episode selain yang terakhir harus menjawab atau memajukan satu pertanyaan lama dan meninggalkan minimal satu pertanyaan baru.
- Episode terakhir menutup semua pertanyaan. Serial 1 episode ditutup tuntas.
- Edukasi menggantung pada pertanyaan yang dijawab episode berikutnya, tanpa menyembunyikan fakta penting untuk keselamatan.

### Titik persetujuan

Sekali per serial: garis besar, gaya, dan pemain. Per episode: **naskah** (sebelum kuota suara terpakai) dan **preview** (sebelum render akhir). MCP menolak langkah berikutnya jika persetujuan belum dicatat. Skill hanya boleh mencatat persetujuan setelah pemilik mengatakannya.

## 7. Storyboard

Satu file JSON per episode, divalidasi dengan skema. Contoh bentuknya:

```json
{
  "episode": 4, "judul": "Kunci Nomor 4", "latar_default": "gang-malam",
  "adegan": [{
    "id": "a01", "latar": "gang-malam", "suasana": "malam",
    "pemain": [{ "karakter": "bimo", "posisi": "kiri" }, { "karakter": "raka", "posisi": "kanan" }],
    "shot": [{
      "kamera": "dekat:bimo", "gerak_kamera": "maju-pelan",
      "dialog": { "karakter": "bimo", "teks": "Waduh! Gawat!", "emosi": "nervous", "gaya": "cartoon_exaggerated", "tekanan": ["Waduh"] },
      "aksi": [{ "karakter": "bimo", "gerakan": "kaget", "ekspresi": "panik", "pada": "awal" },
               { "karakter": "raka", "gerakan": "lipat-tangan", "ekspresi": "datar", "pada": "kata:Gawat" }],
      "efek": ["garis-kejut"], "sfx": ["deg"]
    }]
  }],
  "akhir": { "jenis": "terpotong", "teks": "BERSAMBUNG" }
}
```

- Agent memakai nama dari pustaka, bukan angka koordinat atau detik. Durasi dihitung dari suara yang sudah jadi. Shot tanpa dialog menyebut durasi sendiri.
- Emosi dan gaya suara memakai daftar yang sudah ada di mesin suara (16 emosi, 15 gaya). Emosi juga menentukan ekspresi bawaan karakter.
- `tekanan` menandai kata yang diberi warna di subtitle. Kolom ini tidak mengubah suara.
- **Waktu per kata adalah perkiraan [usulan]:** mesin suara hanya mencatat durasi per baris, jadi posisi kata dihitung dari panjang teks dan jeda hening di file suara. Subtitle tampil per frasa, bukan per kata. Jika di tahap 1 terasa meleset, baru dipertimbangkan alat penyelaras suara lokal.
- Nama yang tidak dikenal ditolak dengan saran nama terdekat.
- Pemeriksaan otomatis: durasi di atas 50 detik (target 60-75 **[usulan]**), tidak ada shot lebih dari 6 detik tanpa perubahan kamera atau aksi, subtitle muat di area aman, dan ending sesuai jenis serial.
- Semua gerak dihitung dari waktu, tanpa angka acak, sehingga render ulang hasilnya sama.

### Karakter di dalam ruang 3D **[usulan]**

- Karakter harus bisa duduk di kursi, bersandar, mengintip dari balik benda, dan tertutup kabut. Contoh yang ada selalu menempel di depan latar, jadi ini harus dibangun sejak tahap 1.
- Tiap latar punya titik bernama, misalnya `kursi-kiri`, `balik-pintu`, dan `tiang`, yang dipakai di kolom `posisi`.
- Rangka mendukung perbedaan tinggi, lebar badan, ukuran kepala, rambut, baju, dan aksesori, supaya anak-anak, orang tua, perempuan berhijab, dan hantu memakai gerakan yang sama.

### Kecepatan **[usulan]**

- Episode 60 detik selesai dirender maksimal 15 menit di komputer pemilik. Pengukuran awal pada contoh: 60 frame dalam 11 detik, atau perkiraan 5-6 menit per episode.
- Preview tersedia sebagai video kecil 540x960 yang lancar ditonton. Persetujuan preview memakai video kecil ini.

## 8. Pustaka awal **[usulan jumlah]**

- **12 karakter berwujud**, 3 per genre, masing-masing dengan profil suara, mencakup anak, dewasa, orang tua, laki-laki, perempuan, dan minimal satu hantu. Bimo dan Raka masuk hitungan. Narator hanya suara dan di luar hitungan. **Ini sasaran jangka panjang**, bukan syarat versi pertama.
- **8 latar 3D**: gang malam (sudah ada contohnya), gang siang, ruang tamu, kamar, kelas, warung, rumah kosong, jalan desa berkabut. Tiap latar punya variasi siang, senja, malam, dan mencekam bila masuk akal.
- **30 gerakan**, antara lain diam, bicara, jalan, lari, duduk, menunjuk, kaget, mengintip, jatuh, menangis, tertawa, tepuk tangan, bersandar.
- **12 ekspresi**, sekitar **25 properti**, **8 jenis kamera**, dan efek layar (garis kejut, keringat, gelap mendadak, kabut).
- **Musik dan efek suara**: hanya yang lisensinya jelas membolehkan pemakaian komersial tanpa atribusi wajib, dengan sumber dan lisensi dicatat per file. Daftarnya ditunjukkan ke pemilik sebelum diunduh. Volume musik turun saat ada dialog.

### Menambah aset

1. Agent menulis aset baru ke `library/drafts/`.
2. Pemeriksaan otomatis: bisa dirender, tidak memakai angka acak atau jaringan, ukuran cocok dengan karakter, dan waktu render wajar.
3. MCP membuat gambar contoh. Pemilik menyetujui, lalu aset masuk pustaka dan bisa dipakai semua serial.

Aset lama tidak pernah diubah diam-diam. Perubahan membuat versi baru, supaya episode lama tetap bisa dirender sama.

## 9. Alat MCP

| Alat | Fungsi |
|---|---|
| `status_serial` | Ingatan serial, episode terakhir, langkah berikutnya |
| `simpan_konsep` | Menyimpan hasil wawancara dan garis besar |
| `daftar_pustaka` | Karakter, latar, gerakan, dan lainnya, dengan pencarian |
| `contoh_gambar` | Gambar contoh karakter, latar, atau satu shot |
| `atur_pemain` | Memilih dan mengubah tampilan karakter |
| `simpan_naskah` | Menyimpan dan memeriksa storyboard |
| `catat_persetujuan` | Mencatat persetujuan konsep, naskah, preview, atau aset |
| `buat_suara` | Menjalankan mesin suara per adegan |
| `buka_preview` | Membuat video preview kecil |
| `render_episode` | Memulai render di latar belakang dan mengembalikan nomor tugas |
| `cek_tugas` | Kemajuan render atau suara |
| `tutup_episode` | Memperbarui ringkasan dan pertanyaan menggantung |
| `ajukan_aset` | Memeriksa aset draft dan membuat gambar contohnya |

Pengetahuan bercerita ada di skill. Pekerjaan mesin dan aturan yang tidak boleh dilanggar ada di MCP.

## 10. Suara

- **Semua karakter memakai ElevenLabs** (keputusan pemilik, paket Creator). Cartesia tidak dipakai. Gemini tetap ada di mesin, tetapi bukan suara bawaan karakter mana pun.
- **Satu karakter terkunci ke satu suara** selama serial berjalan, supaya suaranya tidak berubah.
- Suara dibuat per adegan, maksimal 10 baris sekali jalan, karena batas 10 permintaan di mesin suara berlaku per satu kali jalan.
- `scene_id` memuat nama serial, nomor episode, dan adegan, supaya cache tidak tertukar antar serial.
- Hanya baris yang berubah yang dibuat ulang, memakai cache yang sudah ada.
- Jika kuota habis, MCP berhenti, menyimpan yang sudah jadi, dan menawarkan pilihan. Pindah penyedia hanya jika pemilik setuju.
- **Emosi:** model `eleven_v4` diarahkan dengan tanda suara seperti `[whispers]` dan `[sighs]`. Semua 16 emosi dan 15 gaya di mesin suara dipetakan ke tanda ini.
- **Kuota:** paket Creator berisi 121.000 kredit per bulan, 1 kredit per huruf. Satu episode sekitar 800-1.000 huruf, jadi 2 episode sehari memakai sekitar 60.000 kredit. MCP menampilkan jumlah huruf sebelum membuat suara.
- Suara tiap karakter didengar dan dipilih pemilik sebelum dipakai di episode.

## 11. Bila terjadi masalah

- Setiap langkah bisa dilanjutkan setelah gagal atau setelah komputer mati. Yang sudah selesai tidak diulang.
- Pesan kesalahan dalam bahasa Indonesia, menyebut penyebab dan langkah berikutnya.
- Isi `.env` tidak pernah ditampilkan atau dicatat.
- Preview dibatasi ke komputer sendiri bila Remotion memungkinkan. Jika tidak, pemilik diberi tahu bahwa halaman itu terlihat di jaringan lokal.

## 12. Urutan pembangunan

1. **Versi 1: MCP yang benar-benar bisa dipakai.** Mesin animasi, MCP, enam skill, pemasang, dan suara ElevenLabs, dengan pustaka kecil: Bimo, Raka, satu tokoh baru dengan bentuk tubuh berbeda, Narator, 3 latar (gang malam, gang siang, ruang tamu), sekitar 12 gerakan termasuk jalan dan duduk, 8 ekspresi, serta musik dan efek suara dasar. *Selesai jika* agy memasangnya dari salinan repo yang bersih, lalu membuat serial 2 episode yang menyambung sampai jadi MP4.
2. **Uji coba.** Pemilik membuat beberapa episode sungguhan lewat agy dan mencatat kekurangannya.
3. **Perbaikan dan penambahan pustaka** sambil berjalan, menuju sasaran di bagian 8, lewat `/tambah-aset`.

Pengujian: skema dan aturan serial diuji otomatis. Tiap karakter, latar, dan gerakan punya gambar acuan untuk mendeteksi perubahan tampilan. Alur lengkap diuji tanpa memanggil API suara, memakai `--dry-run` atau suara contoh.

## 13. Yang diserahkan ke pembangun

Struktur kode di dalam tiap folder, pustaka validasi skema, format internal gerakan, cara menyimpan status tugas, dan rincian visual selama setara dengan acuan gaya A.

## 14. Perluasan dari pemilik (menang atas bagian lain bila berbeda)

**Satu clone untuk satu cerita.** Tiap cerita baru memakai clone repo sendiri. Cerita disimpan di `cerita/` di dalam clone itu dan diabaikan git, jadi `git pull` tidak pernah bentrok. MCP didaftarkan per folder (`.agents/mcp_config.json` untuk agy, `.mcp.json` untuk Claude), bukan global, supaya beberapa cerita tidak saling tertukar. Alat MCP tidak lagi meminta `folder_serial`.

**Satu dunia untuk semua cerita.** Rumah, gang, warung, motor, dan tokoh sama di semua cerita, karena berasal dari pustaka repo. `library/dunia.json` mencatat tempat, letaknya, pemiliknya, dan barang tetapnya. Aset baru yang disetujui di satu cerita masuk ke cerita lain setelah di-push ke GitHub dan di-pull.

**Nama tokoh bebas.** Id tokoh tetap, nama hanya nama awal. Tiap cerita boleh menulis `nama` sendiri untuk seorang tokoh, dan itu sah tanpa mengubah karakternya. Tokoh tambahan, misalnya anak ketiga, dibuat dari tokoh dasar dengan mengganti nama, baju, rambut, dan warna (`pemain_khusus`), tanpa menggambar baru.

**Ingatan dan kilas balik.** Setiap episode yang ditutup mencatat kejadian penting, fakta tokoh, tempat, dan barang. Agent wajib membacanya sebelum menulis episode baru. Adegan boleh menunjuk adegan lama sebagai `kilas_balik`, yang memakai latar dan tokoh yang sama dengan warna kenangan.

**Kualitas gerak bawaan, tanpa diminta:** antisipasi, perpindahan berat badan, siklus jalan, gerak susulan (rambut, kerudung, rok, lengan), easing, dan pose tahan. Kain tokoh digerakkan pegas yang dihitung dari waktu, bukan simulasi fisika penuh, karena Remotion merender frame tidak berurutan. Kain di latar (gorden, jemuran, spanduk) bergerak menurut angin.

**Cuaca dan cahaya:** `cuaca` per adegan (`cerah berangin berkabut gerimis hujan petir`). Hujan otomatis membawa permukaan basah, genangan dengan pantulan dan riak, percikan, tetes dari atap, langit gelap, dan petir dengan guntur. Enam teknik gambar dipakai di mana pun cocok: instancing, tekstur PBR, pantulan datar, bloom, cahaya volumetrik, dan color grading. Semua buatan kode, tanpa aset pihak ketiga, dan tetap setia pada gaya A.

**Bisa dipakai AI apa saja.** Panduan tidak hanya ada di skill. Server MCP memberi `instructions`, MCP prompts, alat `panduan`, dan `langkah_berikutnya` di setiap jawaban, sehingga AI yang lebih lemah tetap dituntun langkah demi langkah. Naskah yang datar atau melanggar aturan ditolak dengan contoh perbaikan.

**Cerita nyata:** skill mengingatkan untuk menyamarkan nama dan identitas orang sungguhan.
