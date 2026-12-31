# Menyambung cerita dan kilas balik

Baca ini sebelum menulis episode 2 dan seterusnya, atau saat ingin memperlihatkan kenangan.

## Langkah sebelum menulis episode baru

1. Panggil `ingat_cerita` dengan isi `{}`. Tanpa ini naskah ditolak.
2. Baca empat bagian jawabannya:

| Bagian | Dipakai untuk |
|---|---|
| `gantungTerbuka` | Pertanyaan yang **harus** dijawab atau dimajukan |
| `keadaanTokoh` | Keadaan tokoh di detik pertama episode ini |
| `faktaTokoh` | Hal yang tidak boleh dibantah |
| `garis_besar_berikutnya` | Isi episode ini yang sudah disetujui |

3. Ingatkan pemilik dalam 2 kalimat tentang akhir episode lalu.
4. Tulis satu kalimat: "Episode ini menjawab [pertanyaan] dengan [jawaban], lalu membuka [pertanyaan baru]."
5. Jawab pertanyaan lama dalam 30 detik pertama.

Mencari satu hal di episode lama, panggil `ingat_cerita`:

```json
{ "cari": "kunci" }
```

## Supaya tidak bertentangan

| Yang diperiksa | Contoh kesalahan |
|---|---|
| Barang | Dompet yang hilang di episode 1 dipegang lagi tanpa penjelasan |
| Tempat | Rumah Nek Ipah berpindah |
| Pengetahuan | Raka tahu rahasia yang hanya didengar Bimo |
| Sebutan | Bimo memanggil "Nek" lalu tiba-tiba "Bu" |
| Nama | Tokoh yang diganti namanya dipanggil dengan nama lama |
| Waktu | Episode lalu malam hujan, episode ini langsung siang tanpa keterangan |

Tidak cocok dengan garis besar? Jangan diam-diam mengubahnya. Tanyakan pemilik.

## Kapan memakai kilas balik

| Keadaan | Pakai `kilas_balik`? |
|---|---|
| Memperlihatkan lagi kejadian yang **pernah tampil** di episode atau adegan sebelumnya | Ya |
| Masa lalu yang **belum pernah** diperlihatkan | Tidak. Buat adegan biasa, dan narator berkata "Sepuluh tahun sebelumnya..." |
| Mimpi atau khayalan | Tidak |
| Mengisi waktu | Tidak. Hapus saja |

Kilas balik harus **mengubah arti** kejadian sekarang. Paling banyak satu per episode, 2-4 shot.

## Cara menulisnya

1. Cari adegan aslinya dengan `ingat_cerita`. Catat nomor episode dan id adegannya. Lalu baca naskah aslinya: panggil `ingat_cerita` dengan isi `{"naskah": 1}`, dengan nomor episode itu.
2. Di adegan sekarang, beri pemicu: benda, bunyi, atau kalimat. Tokoh memegang kunci, lalu masuk ke kenangan.
3. Buat adegan baru dengan `kilas_balik` yang menunjuk adegan asli.
4. Pakai latar, tokoh, posisi, dan dialog yang **sama** dengan naskah asli. Jangan menulisnya dari ingatan.
5. Kembali ke masa sekarang dengan adegan baru. Tokoh harus berubah karena kenangan itu.

```json
{
  "id": "a02", "latar": "gang-siang", "suasana": "senja", "musik": "sedih",
  "kilas_balik": { "episode": 1, "adegan": "a02" },
  "pemain": [{ "karakter": "bimo", "posisi": "kiri" }, { "karakter": "nek-ipah", "posisi": "tengah" }],
  "shot": [
    { "kamera": "dekat:nek-ipah", "dialog": { "karakter": "nek-ipah", "teks": "Pintu Nenek tidak akan pernah ganti kunci.", "emosi": "confident", "gaya": "serious", "tekanan": ["tidak akan pernah"] }, "aksi": [{ "karakter": "nek-ipah", "ekspresi": "senang", "properti": "kunci" }, { "karakter": "bimo", "ekspresi": "malu", "pada": "akhir" }] }
  ]
}
```

Warna kenangan muncul otomatis.

**Salah:** `"kilas_balik": {"episode": 1, "adegan": "a09"}` padahal adegan itu tidak ada. Naskah ditolak dan jawabannya menyebut adegan yang ada.

**Salah:** menulis `kilas_balik` di setiap naskah karena melihatnya di contoh.

## Daftar periksa

- [ ] `ingat_cerita` sudah dipanggil untuk episode ini.
- [ ] Minimal satu pertanyaan lama dijawab atau dimajukan.
- [ ] Tidak ada fakta lama yang dibantah.
- [ ] Kilas balik menunjuk adegan yang sungguh ada.
- [ ] Sesudah kilas balik, sesuatu berubah.

Berikutnya: panduan `penulis-cerita`.
