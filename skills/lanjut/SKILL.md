---
name: lanjut
description: Pakai saat pemilik berkata lanjut, teruskan, episode berikutnya, atau sampai mana kemarin. Membaca keadaan serial, mengingatkan kejadian terakhir, lalu melanjutkan langkah yang belum selesai.
---

# Lanjut

1. Panggil `status_serial` dengan isi `{}`.
2. Belum ada cerita? Pakai skill `ide-cerita`.
3. Panggil `ingat_cerita` dengan isi `{}` bila sudah ada episode yang selesai.
4. Ingatkan pemilik dalam **2 kalimat**: apa yang terjadi terakhir, dan pertanyaan apa yang belum terjawab.
5. Sebutkan langkah berikutnya dengan kalimat biasa, lalu kerjakan `langkah_berikutnya`. Bila `tanya_pemilik` ada isinya, tanyakan dan **tunggu**.
   Episode tersisa hanya pembuka musim berikutnya? Tanyakan dulu apakah pemilik mau memulai musim itu.
6. Ada tugas yang sedang berjalan? Pantau dengan `cek_tugas`. Jangan memulainya lagi.
7. Untuk menulis episode, ikuti skill `buat-episode`. Baca dulu panduan `kilas-balik`. Panggil `panduan`:

```json
{ "topik": "kilas-balik" }
```

Persetujuan lama tidak berlaku untuk episode baru. `catat_persetujuan` hanya setelah pemilik setuju di chat. Jangan pernah meminta kunci API lewat chat.
