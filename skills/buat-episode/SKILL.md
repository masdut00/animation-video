---
name: buat-episode
description: Pakai untuk membuat satu episode animasi dari awal sampai video MP4, atau mengubah dialog, adegan, suara, dan preview episode itu. Menulis naskah, meminta izin, membuat suara, preview, lalu video akhir.
---

# Buat episode

Pemilik harus menyetujui **naskah**, **biaya suara**, dan **preview**. Setiap kali: tunjukkan, tanyakan, berhenti, tunggu.

## 1. Naskah

1. Panggil `status_serial` dengan isi `{}`. Ikuti `langkah_berikutnya` bila konsep, gaya, atau pemain belum selesai.
2. Episode 2 dan seterusnya: panggil `ingat_cerita` dengan isi `{}`, lalu baca panduan `kilas-balik`.
3. Baca panduan `penulis-cerita`, lalu satu contoh yang genrenya sama: `contoh-lucu`, `contoh-horor`, atau `contoh-kisah`. Panggil `panduan`:

```json
{ "topik": "penulis-cerita" }
```

4. Isi **tabel rencana** dari panduan itu lebih dulu: satu kejadian yang terlihat (bukan tanya jawab), 62 detik atau lebih, 4 emosi, 4 kamera. Baru tulis 13-15 baris pendek.
5. Baca panduan `sutradara`, lalu ubah dialog menjadi shot. Gambar berganti setiap 2-4 detik.
6. Baca panduan `periksa-naskah`, periksa, lalu kirim dengan `simpan_naskah`. Ditolak? Perbaiki semua isi `kesalahan`, kirim lagi naskah lengkap.
   Mengubah naskah yang sudah tersimpan: baca dulu dengan `ingat_cerita` isi `{"naskah": 1}`, lalu ubah hanya yang diminta. Persetujuan naskah gugur.
7. Tunjukkan dialognya sebagai daftar biasa. **Berhenti dan tunggu.**
8. Hanya setelah pemilik setuju di chat: `catat_persetujuan` jenis `naskah`, dengan kata-kata pemilik.

## 2. Suara

1. Baca panduan `suara`. Minta rencana, belum memakai kredit. Panggil `buat_suara`:

```json
{ "episode": 1 }
```

2. Jawabannya berisi `tugas` dan `"kredit": 0`? Semua rekaman sudah ada: langsung ke nomor 4. Selain itu, sebutkan jumlah `huruf` kepada pemilik. 1 huruf = 1 kredit ElevenLabs. Tanyakan "Boleh dibuat sekarang?" **Berhenti dan tunggu.**
3. Setelah pemilik setuju, panggil lagi dengan `konfirmasi_huruf` dari jawaban tadi, **satu kali saja**. Jangan mengulang panggilan itu. Bila ragu, panggil `status_serial`.
4. Pantau dengan `cek_tugas`.

## 3. Preview dan video

1. Panggil `buka_preview`, lalu pantau dengan `cek_tugas`. Jangan menjalankan server pratinjau sendiri.
2. Beri pemilik letak `preview.mp4`. Tanyakan pendapatnya. **Berhenti dan tunggu.**
3. Ada yang diubah? Baca panduan `persetujuan`, bagian "Bila pemilik menolak".
4. Setuju? `catat_persetujuan` jenis `preview`, lalu `render_episode`, lalu pantau dengan `cek_tugas`.
5. Sampaikan isi `tanya_pemilik`: letak videonya, sudah cocok atau belum, dan boleh ditutup atau tidak. **Berhenti dan tunggu.**
6. Pemilik menjawab boleh? Baca panduan `tutup-episode`, lalu catat kejadiannya dengan `tutup_episode`. Jawaban itu tidak perlu `catat_persetujuan`.

Jangan pernah meminta kunci API lewat chat.

Berikutnya: skill `lanjut` untuk episode selanjutnya.
