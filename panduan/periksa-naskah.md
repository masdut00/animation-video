# Memeriksa dan memperbaiki naskah

Baca ini sebelum memanggil `simpan_naskah`, dan setiap kali naskah ditolak: daftar periksa lengkap dan cara memperbaiki tiap kesalahan.

Setiap naskah dinilai 0-100. Nilai di bawah 75 ditolak dan tidak disimpan. Nilai itu hanya menghitung hal yang bisa dihitung. Cerita yang membosankan bisa saja lolos, jadi tetap periksa ceritanya sendiri.

## Sebelum mengirim: periksa cerita

Jawab dengan jujur. Bila ada satu "tidak", perbaiki dulu.

1. Bila penonton hanya melihat 3 detik pertama, apakah ia ingin tahu lanjutannya?
2. Bisakah masalahnya diceritakan dalam satu kalimat?
3. Bila nama tokoh dihapus dari dialog, apakah masih jelas siapa yang bicara?
4. Apakah ada yang **berubah** di setiap adegan?
5. Apakah kejutannya sudah punya petunjuk di awal?
6. Apakah baris terakhir membuat penonton menebak-nebak?

## Sebelum mengirim: periksa isian

- [ ] 13-15 baris dialog, 30-60 huruf per baris, tidak ada yang lebih dari 90.
- [ ] Baris pertama bukan sapaan.
- [ ] Setiap dialog punya `emosi`, `gaya`, dan `tekanan`.
- [ ] Minimal 4 emosi, 4 jenis kamera, dan 4 gerakan berbeda.
- [ ] Tidak ada kamera sama persis berturut-turut.
- [ ] Separuh dialog ditanggapi pendengar.
- [ ] Ada 2-4 shot tanpa dialog dengan `durasi`.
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
- `potong`, hanya di macam kedua: berapa nilai yang hilang. Perbaiki yang terbesar dulu.

Langkah:

1. Perbaiki **semua** isi `kesalahan` sekaligus, bukan hanya yang pertama.
2. Jangan mengacak-acak bagian yang sudah benar.
3. Kirim lagi naskah **lengkap**.
4. Ditolak tiga kali? Baca panduan `contoh-lucu`, `contoh-horor`, atau `contoh-kisah`, lalu susun ulang.

## Cara memperbaiki yang benar

Memperbaiki angka saja tidak memperbaiki cerita.

| Pesan | Perbaikan asal-asalan (salah) | Perbaikan sungguhan (benar) |
|---|---|---|
| Tidak ada pancingan | Menambah bunyi `deg` pada sapaan | Buang sapaan. Mulai dari baris yang berisi masalah |
| Kamera monoton | Mengganti kamera secara acak | Tanyakan "apa yang harus dilihat penonton di sini?" untuk tiap shot |
| Emosi datar | Memberi emosi bergiliran | Cari titik perubahan: tenang, lalu curiga, lalu takut |
| Tokoh kurang bergerak | Memberi `kaget` di semua shot | Beri gerakan yang menjawab isi dialog |
| Lawan bicara seperti patung | Menambah ekspresi `datar` | Bayangkan kamu yang mendengar kalimat itu. Wajahmu bagaimana? |
| Kurang baris dialog | Mengulang kalimat yang sama | Tambah satu halangan baru |
| Terlalu lama | Menghapus shot reaksi | Hapus baris yang tidak mengubah keadaan |
| Harus menggantung | Menambah "Apa yang terjadi selanjutnya?" | Buka satu fakta baru yang menimbulkan pertanyaan tertentu |
| Wajah tidak cocok dengan suara | Menghapus `ekspresi` | Tentukan perasaannya, lalu samakan keduanya |
| Bunyi hujan tanpa cuaca | Menghapus dialog hujan | Isi `cuaca`, dan hapus `sfx` hujan |
| Tidak dikenal, dengan saran nama | Mengarang nama lain | Pakai nama yang disarankan, atau lihat `daftar_pustaka` |

## Bila naskah diterima

1. Lihat `nilai` dan `boleh_diperbaiki`. Bila ada isinya dan perbaikannya mudah, perbaiki dan kirim lagi satu kali.
2. Lihat `perkiraan_detik`. Sasarannya 60-75.
3. Tunjukkan dialognya kepada pemilik seperti ini, **bukan** JSON:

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

4. Tanyakan: "Apakah naskah ini sudah setuju, atau ada dialog yang diubah?"
5. Berhenti dan tunggu.

Berikutnya: panduan `persetujuan`.
