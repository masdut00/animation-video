---
name: pilih-gaya
description: Pakai setelah konsep cerita disetujui, atau saat pemilik ingin mengganti warna subtitle, ukuran subtitle, atau suasana. Menunjukkan gambar contoh dan pilihan bernomor.
---

# Pilih gaya

1. Baca panduannya. Panggil `panduan`:

```json
{ "topik": "gaya" }
```

2. Buat minimal dua gambar yang cocok dengan genrenya. Panggil `contoh_gambar`:

```json
{ "jenis": "gaya", "gaya": { "subtitle_warna": "kuning", "subtitle_ukuran": "sedang", "suasana": "siang" } }
```

3. Tunjukkan gambarnya dengan nomor 1 dan 2. Sebutkan saranmu. **Berhenti dan tunggu.**
4. Simpan pilihannya dengan `simpan_konsep` bagian `gaya`. Pemilik berkata "bawaan" atau "terserah"? Tetap simpan, dengan pilihan di panduan untuk genrenya.
5. Tanyakan persetujuan. Hanya setelah pemilik setuju di chat: `catat_persetujuan` jenis `gaya`, dengan kata-kata pemilik.

Jangan pernah meminta kunci API lewat chat.

Berikutnya: skill `pilih-pemain`.
