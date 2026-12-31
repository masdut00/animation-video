# Memilih gaya

Baca ini setelah konsep disetujui: cara menunjukkan contoh warna subtitle, ukuran subtitle, dan suasana, lalu menyimpan pilihan pemilik.

## Langkah

1. Tentukan dua pilihan yang cocok dengan genre. Lihat tabel di bawah.
2. Buat gambar untuk pilihan pertama, lalu untuk pilihan kedua.
3. Tunjukkan kedua gambar. Bila gambar tidak tampil di chat, sebutkan path di `file`.
4. Tanyakan: "Mau nomor 1, nomor 2, atau campuran?" Lalu berhenti dan tunggu.
5. Simpan pilihan pemilik.
6. Tanyakan persetujuan, lalu catat.

| Genre | `subtitle_warna` | `suasana` |
|---|---|---|
| Lucu atau edukasi anak | `kuning` atau `hijau` | `siang` |
| Kisah hidup | `jingga` | `senja` |
| Horor | `biru` atau `merah-muda` | `mencekam` atau `malam` |

`subtitle_ukuran`: `sedang` untuk kebanyakan cerita, `besar` untuk anak kecil atau orang tua, `kecil` bila pemilik ingin gambar lebih lapang.

## Panggilan lengkap

Untuk melihat contoh, panggil `contoh_gambar`:

```json
{ "jenis": "gaya", "gaya": { "subtitle_warna": "kuning", "subtitle_ukuran": "sedang", "suasana": "siang" } }
```

Untuk menyimpan pilihan pemilik, panggil `simpan_konsep`:

```json
{ "gaya": { "subtitle_warna": "kuning", "subtitle_ukuran": "sedang", "suasana": "siang" } }
```

## Yang perlu diketahui

- `suasana` di sini hanya bawaan. Setiap adegan di naskah boleh menulis `suasana` sendiri.
- Bila jawaban `contoh_gambar` berkata "masih disiapkan", panggil lagi dengan isi yang sama.
- Mengganti gaya nanti membuat preview harus dibuat ulang, tetapi suara tidak.

**Salah:** menyimpan gaya tanpa menunjukkan gambar. **Salah:** menulis warna yang tidak ada di pilihan, misalnya "merah".

## Daftar periksa

- [ ] Pemilik melihat minimal dua gambar.
- [ ] Pilihan yang disimpan sama dengan jawaban pemilik.
- [ ] Persetujuan dicatat dengan kata-kata pemilik.

Berikutnya: panduan `dunia-tokoh`.
