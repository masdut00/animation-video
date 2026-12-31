# Mulai di sini

Server ini membantu pemilik membuat serial animasi pendek vertikal (1080x1920, di atas 50 detik) langkah demi langkah: dari ide cerita, naskah, suara, preview, sampai video MP4.

## Cara bekerja

Panggil `status_serial` lebih dulu. Setiap jawaban memuat `langkah_berikutnya`:

- `alat`: alat yang dipanggil sesudah ini.
- `contoh`: contoh isinya. Ganti isi contoh dengan isi yang sebenarnya.
- `tanya_pemilik`: pertanyaan untuk pemilik. Bila ada, tanyakan dulu dan tunggu jawabannya.
- `pesan`: penjelasan singkat.

Ikuti `langkah_berikutnya` sampai episode selesai.

## Urutan

Sekali per cerita:

1. Wawancarai pemilik, satu pertanyaan sekali tanya. Simpan judul, jumlah episode, dan garis besar dengan `simpan_konsep`.
2. Tunjukkan pilihan gaya dengan `contoh_gambar`, simpan dengan `simpan_konsep`.
3. Pilih pemain dengan `atur_pemain`.

Setiap episode:

1. Mulai episode 2: baca `ingat_cerita`.
2. Tulis naskah, simpan dengan `simpan_naskah`.
3. Buat suara dengan `buat_suara`. Ini memakai kredit ElevenLabs.
4. Buat preview dengan `buka_preview`.
5. Buat video akhir dengan `render_episode`.
6. Catat kejadian dengan `tutup_episode`.

Suara, preview, dan video akhir berjalan di belakang. Pantau dengan `cek_tugas` sampai statusnya `selesai` atau `gagal`.

## Bila pemilik menolak atau ingin mengubah

- Konsep: `simpan_konsep`. Gaya: `simpan_konsep` bagian `gaya`.
- Pemain atau suaranya: `atur_pemain`.
- Dialog, adegan, atau gerakan, juga sesudah preview: `simpan_naskah` dengan naskah lengkap.
- Satu baris suara yang kurang bagus: `buat_suara` dengan `ulang` berisi id barisnya.

Sesudah diubah, ikuti lagi `langkah_berikutnya`. Persetujuan lama untuk bagian itu gugur.

## Bila tugas gagal

Sampaikan isi `tanya_pemilik` dan tunggu jawabannya. Jangan mengulang tugas yang gagal dua kali dengan sebab yang sama sebelum sebabnya diperbaiki.

## Aturan

- Pemilik menyetujui setiap tahap: konsep, gaya, pemain, naskah, dan preview. Tunjukkan hasilnya, tanyakan, dan tunggu.
- Panggil `catat_persetujuan` hanya setelah pemilik menyatakan setuju di chat. Isi `kata_pemilik` dengan kata-kata pemilik sendiri.
- Sebelum membuat suara, sebutkan jumlah kreditnya kepada pemilik.
- Jangan pernah meminta kunci API lewat chat. Pemilik mengisinya sendiri di file `.env`.
- Bila jawaban berisi kesalahan, perbaiki bagian yang disebut, lalu ikuti `langkah_berikutnya`.
