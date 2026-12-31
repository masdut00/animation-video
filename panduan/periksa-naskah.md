# Memeriksa dan memperbaiki naskah

Baca ini sebelum memanggil `simpan_naskah`, dan setiap kali naskah ditolak: daftar periksa lengkap dan cara memperbaiki tiap kesalahan.

Setiap naskah dinilai 0-100. Nilai di bawah 75 ditolak dan tidak disimpan. Nilai hanya mengukur **bentuk**: panjang, kamera, emosi, gerakan. Nilai 100 bukan berarti ceritanya bagus. Ceramah yang membosankan pun bisa mendapat nilai tinggi, jadi tetap periksa ceritanya sendiri.

## Sebelum mengirim: periksa cerita

Jawab dengan jujur. Bila ada satu "tidak", perbaiki dulu.

1. Bila penonton hanya melihat 3 detik pertama, apakah ia ingin tahu lanjutannya?
2. Bisakah masalahnya diceritakan dalam satu kalimat?
3. Bila nama tokoh dihapus dari dialog, apakah masih jelas siapa yang bicara?
4. Apa yang **berbeda** di akhir dibanding di awal? Tidak ada? Itu obrolan, bukan cerita.
5. Apakah kejutannya sudah punya petunjuk di awal?
6. Apakah baris terakhir membuat penonton menebak-nebak?
7. Kisah nyata: apakah nama orang, tempat, sekolah, dan kantor sudah diganti?

## Sebelum mengirim: periksa isian

- [ ] 13-15 baris dialog, 25-50 huruf per baris, tidak ada yang lebih dari 90. Jumlahnya 62-75 detik.
- [ ] Ada perbuatan yang terlihat, dan akibatnya terlihat di shot atau adegan sesudahnya. Cerita tenang di satu tempat boleh, asal di akhir ada yang berubah.
- [ ] Tokoh yang diganti namanya selalu disebut dengan nama barunya.
- [ ] Tidak ada gue atau lu kepada orang yang lebih tua.
- [ ] Baris pertama bukan sapaan.
- [ ] Setiap dialog punya `emosi`, `gaya`, dan `tekanan`.
- [ ] Minimal 4 emosi, 4 jenis kamera, dan 4 gerakan berbeda.
- [ ] Tidak ada kamera sama persis berturut-turut.
- [ ] Separuh dialog ditanggapi pendengar yang ada di gambar.
- [ ] Ada 3-4 shot tanpa dialog dengan `durasi`.
- [ ] Setiap adegan punya `musik`, kecuali yang sengaja hening.
- [ ] Bunyi hujan, angin, dan guntur tidak ditulis di `sfx`.
- [ ] `akhir.jenis` sesuai: `tuntas` hanya untuk episode terakhir.

Semua sudah benar? Kirim dengan `simpan_naskah`.

## Bila naskah ditolak

Baca kalimat pertama di `pesan`. Ada dua macam penolakan:

| `pesan` | Artinya | Perbaiki dari |
|---|---|---|
| "Naskah ditolak" | Ada nama atau bentuk yang salah. Belum dinilai | `pesan` di setiap `kesalahan`: di situ ada nama yang benar |
| "Naskah belum disimpan: nilainya ..." | Bentuknya benar, tetapi nilainya kurang | `perbaikan` di setiap `kesalahan` |

Sesudah macam pertama beres, macam kedua bisa muncul. Itu biasa.

Isi `kesalahan`:

- `lokasi`: letaknya. `adegan[0].shot[2].kamera` berarti adegan **pertama**, shot **ketiga**, bagian `kamera`. Hitungan mulai dari 0.
- `pesan`: apa yang salah.
- `perbaikan`, hanya di macam kedua: apa yang harus diisi.
- `potong`, hanya di macam kedua: berapa nilai yang hilang. 26 atau 30 berarti kesalahan besar: perbaiki lebih dulu.

Langkah:

1. Perbaiki **semua** isi `kesalahan` sekaligus, bukan hanya yang pertama.
2. Jangan mengacak-acak bagian yang sudah benar.
3. Kirim lagi naskah **lengkap**. Naskah yang ditolak tidak tersimpan, jadi ubah naskah yang baru kamu kirim. `ingat_cerita` hanya memberi versi terakhir yang diterima.
4. Ditolak tiga kali? Baca panduan `contoh-lucu`, `contoh-horor`, atau `contoh-kisah`, lalu susun ulang.

### Pemilik menyukai naskah yang nilainya kurang

Nilai boleh dikalahkan pemilik. Bentuk yang salah ("Naskah ditolak") tidak.

1. Perbaiki dulu dan kirim lagi. Mengganti satu emosi belum dihitung perbaikan. Bila naskah yang sudah diperbaiki masih ditolak, `tanya_pemilik` berisi pertanyaannya.
2. Tunjukkan dialog naskah yang **terakhir ditolak**, sampaikan pertanyaan itu, lalu **berhenti dan tunggu**.
3. Pemilik menjawab "simpan apa adanya"? Kirim `simpan_naskah` lagi dengan naskah yang **sama persis**, ditambah `"kata_pemilik": "<salin kata-kata pemilik di chat>"`. Ada satu huruf saja yang berubah? Naskah itu belum dilihat pemilik, jadi tunjukkan dan tanyakan lagi.
4. Naskahnya tetap harus disetujui dengan `catat_persetujuan` jenis `naskah`.

Jangan menawarkannya untuk menghindari perbaikan.

## Cara memperbaiki yang benar

Memperbaiki angka saja tidak memperbaiki cerita.

| Pesan | Perbaikan asal-asalan (salah) | Perbaikan sungguhan (benar) |
|---|---|---|
| Belum terlihat peristiwa | Menambah dompet di tangan, atau menyuruh tokoh berjalan | Ubah penjelasan menjadi kejadian: tokoh berbuat, lalu menanggung akibatnya. Cerita yang memang tenang dan berubah di akhirnya boleh dibiarkan. Lihat bagian "Peristiwa" di panduan `penulis-cerita` |
| Tidak ada pancingan | Menambah bunyi `deg` pada sapaan | Buang sapaan. Mulai dari baris yang berisi masalah |
| Kamera monoton | Mengganti kamera secara acak | Ubah sebanyak yang disebut `perbaikan`. Tanyakan "apa yang harus dilihat penonton di sini?" |
| Emosi datar | Memberi emosi bergiliran | Cari titik perubahan: tenang, lalu curiga, lalu takut |
| Tokoh kurang bergerak | Memberi `kaget` di semua shot | Beri gerakan yang menjawab isi dialog |
| Lawan bicara seperti patung | Menambah reaksi di shot `dekat` pembicara, jadi tidak terlihat | Pakai `berdua` atau `lebar`, atau shot reaksi sesudahnya |
| Peringatan nama lama | Mengganti satu baris saja | Ganti di semua baris, juga panggilan pendek, `tekanan`, dan `akhir.teks` |
| gue atau lu kepada orang tua | Menghapus "Nek" | Ganti menjadi "aku" atau "saya" |
| Kurang baris dialog | Mengulang kalimat yang sama | Tambah satu halangan baru |
| Terlalu lama | Menghapus shot reaksi | Hapus baris yang tidak mengubah keadaan |
| Harus menggantung | Menambah "Apa yang terjadi selanjutnya?" | Buka satu fakta baru yang menimbulkan pertanyaan tertentu |
| Wajah tidak cocok dengan suara | Menghapus `ekspresi` | Tentukan perasaannya, lalu samakan keduanya |
| Bunyi hujan tanpa cuaca | Menghapus dialog hujan | Isi `cuaca`, dan hapus `sfx` hujan |
| Tidak dikenal, dengan saran nama | Mengarang nama lain | Pakai nama yang disarankan, atau lihat `daftar_pustaka` |

## Bila naskah diterima

1. Baca lagi ceritanya, bukan nilainya. Jawab tiga pertanyaan di `periksa_cerita`: siapa ingin apa, apa yang salah, dan apa yang berbeda di akhir. Ada yang tidak terjawab? Perbaiki ceritanya dulu.
2. Lihat dua daftar ini. Kirim perbaikannya **satu kali** saja, lalu lanjut:

| Isi jawaban | Artinya |
|---|---|
| `sebaiknya_diperbaiki` | Memotong nilai. Perbaiki semuanya, kecuali "Belum terlihat peristiwa" pada cerita yang memang tenang |
| `boleh_dibiarkan` | Saran tanpa potongan. Perbaiki bila cocok, boleh dibiarkan bila disengaja |

3. Lihat `perkiraan_detik`. Sasarannya 62-75.
4. Tunjukkan dialognya kepada pemilik seperti ini, **bukan** JSON:

> **Episode 1: Siapa yang Memakannya?**
>
> *Gang, siang*
> **Bimo** (membaca surat, takut): Aku tahu... kamu yang memakannya!
> **Bimo** (panik): Rak, gue diancam!
>
> *Ruang tamu, siang*
> ...
>
> Berakhir dengan: apa yang dimakan Raka?

5. Tanyakan: "Apakah naskah ini sudah setuju, atau ada dialog yang diubah?"
6. Berhenti dan tunggu.

Berikutnya: panduan `persetujuan`.
