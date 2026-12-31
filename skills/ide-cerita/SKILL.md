---
name: ide-cerita
description: Pakai saat pemilik ingin membuat cerita atau serial animasi baru, punya ide mentah, atau ingin mengubah konsep. Mewawancarai pemilik, menawarkan 3 premis, lalu menyimpan garis besar semua episode.
---

# Ide cerita

Semua langkah memakai alat dari server MCP `studio-animasi`. Jangan membuat file cerita sendiri.

1. Panggil `status_serial` dengan isi `{}`. Sudah ada cerita? Tanyakan: melanjutkan (skill `lanjut`), atau mengubah konsepnya.
2. Baca panduannya. Panggil `panduan`:

```json
{ "topik": "wawancara" }
```

3. Catat yang sudah disebut pemilik. Jangan menanyakannya lagi.
4. Tanyakan sisanya **satu per satu**, dengan pilihan bernomor dan saranmu: genre dan nada, penonton, pesan akhir, pertanyaan khusus genre, jumlah episode, jenis akhir, pembawa cerita, tempat, larangan. Berhenti setelah setiap pertanyaan.
5. Kisah nyata? Samarkan nama, tempat, dan kantor **sebelum** `simpan_konsep` pertama. Rinciannya tidak boleh masuk ke pencarian web atau layanan lain.
6. Panggil `daftar_pustaka` dengan isi `{}`, lalu tawarkan 3 premis yang hanya memakai tokoh dan tempat yang ada.
7. Tanyakan: "Episode terakhir mau selesai, atau tetap menggantung untuk musim berikutnya?" Kata pemilik yang menentukan.
8. Tulis garis besar semua episode. Setiap episode berisi satu kejadian, dan pertanyaan di akhirnya dijawab episode berikutnya.
9. Simpan dengan `simpan_konsep`.
10. Tunjukkan garis besarnya, tanyakan "Setuju dengan garis besar ini?", lalu **berhenti dan tunggu**. Memilih premis atau menjawab pertanyaan lain bukan persetujuan.
11. Hanya setelah pemilik menyatakan setuju di chat: `catat_persetujuan` jenis `konsep`, dengan kata-kata pemilik.

Jangan pernah meminta kunci API lewat chat.

Berikutnya: skill `pilih-gaya`.
