---
name: tambah-aset
description: Pakai saat pemilik ingin latar, benda, gerakan, atau tokoh baru yang belum ada di pustaka. Menulis draf, memeriksanya, menunjukkan gambar contoh, dan memasangnya setelah disetujui.
---

# Tambah aset

1. Cari dulu yang mirip dengan `daftar_pustaka`. Ada? Tawarkan itu.
2. Tidak ada? Tanyakan apakah pemilik mau dibuatkan. **Tunggu jawabannya.**
3. Baca aturan file dan contohnya. Panggil `panduan`:

```json
{ "topik": "aset-baru" }
```

4. Tulis draf **hanya** di `library/drafts/`. Mulai dari contoh yang sejenis di panduan itu.
5. Ajukan. Panggil `ajukan_aset`:

```json
{ "jenis": "properti", "id": "bola-kaki" }
```

6. Pantau dengan `cek_tugas`. Gagal? Perbaiki semua isi `kesalahan`, lalu ajukan lagi.
7. Lihat gambarnya sendiri. Aneh? Perbaiki dulu.
8. Tunjukkan gambar terbaru ke pemilik. **Berhenti dan tunggu.**
9. Hanya setelah pemilik setuju di chat: `catat_persetujuan` jenis `aset`, dengan kata-kata pemilik.

Jangan pernah meminta kunci API lewat chat.
