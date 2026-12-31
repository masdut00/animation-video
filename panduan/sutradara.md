# Mengubah dialog menjadi shot

Baca ini setelah dialog selesai ditulis: cara membagi dialog menjadi adegan dan shot, menempatkan 2-4 tokoh, dan mengisi setiap bagian naskah.

## Langkah

1. Panggil `daftar_pustaka` dengan isi `{}`. Pakai hanya nama yang ada di jawabannya.
2. Panggil `daftar_pustaka` dengan isi `{"jenis": "latar"}`. Catat `posisi` dan `suasana` tempat yang dipakai.
3. Bagi dialog menjadi 2-5 adegan. Adegan baru dimulai saat **tempat, waktu, atau cuaca** berganti.
4. Tentukan pemain dan posisi untuk setiap adegan.
5. Buat **satu shot untuk satu baris dialog**.
6. Untuk setiap shot, isi enam hal di bagian "Isi satu shot".
7. Tambahkan 2-4 shot tanpa dialog untuk reaksi dan jeda.
8. Periksa dengan daftar periksa, lalu kirim dengan `simpan_naskah`.

## Isi satu shot

| No | Isi | Pertanyaan yang dijawab |
|---|---|---|
| 1 | `kamera` | Apa yang harus dilihat penonton? |
| 2 | `dialog` | Siapa berkata apa, dengan `emosi` dan `gaya` apa? Kata mana yang ditekankan? |
| 3 | `aksi` pembicara | Tangannya berbuat apa, wajahnya bagaimana? |
| 4 | `aksi` pendengar | Bagaimana reaksinya? |
| 5 | `sfx` dan `efek` | Hanya bila ada kejadian. Tidak setiap shot |
| 6 | `gerak_kamera` | Hanya untuk momen penting |

Shot berdialog yang lengkap:

```json
{
  "kamera": "dekat:bimo",
  "dialog": { "karakter": "bimo", "teks": "Rak, kunci Nenek hilang!", "emosi": "nervous", "gaya": "energetic", "tekanan": ["hilang"] },
  "aksi": [
    { "karakter": "bimo", "gerakan": "kaget", "ekspresi": "panik" },
    { "karakter": "raka", "gerakan": "lipat-tangan", "ekspresi": "datar", "pada": "kata:hilang" }
  ],
  "sfx": [{ "id": "deg", "pada": "kata:hilang" }]
}
```

Shot reaksi tanpa dialog. `durasi` wajib diisi:

```json
{ "kamera": "sangat-dekat:raka", "durasi": 1.5, "aksi": [{ "karakter": "raka", "gerakan": "diam", "ekspresi": "takut" }] }
```

**Salah:** `{"kamera": "berdua", "dialog": {"karakter": "bimo", "teks": "..."}}` untuk semua baris. Tidak ada emosi, wajah, gerakan, atau reaksi.

## Isi satu adegan

```json
{
  "id": "a01", "latar": "gang-siang", "suasana": "senja", "cuaca": "berangin", "musik": "santai",
  "pemain": [{ "karakter": "bimo", "posisi": "kiri" }, { "karakter": "raka", "posisi": "kanan" }],
  "shot": [
    { "kamera": "lebar", "durasi": 1.5, "aksi": [{ "karakter": "bimo", "gerakan": "garuk-kepala", "ekspresi": "panik" }] }
  ]
}
```

- `id`: `a01`, `a02`, `a03`, dan seterusnya.
- `pemain`: **semua** yang tampak atau bicara di adegan itu. Tokoh `hanya_suara` tidak ditulis di sini, tetapi boleh bicara.
- Shot, kamera, dan aksi hanya boleh menyebut tokoh yang ada di `pemain`.
- Kalimat pembuka tempat tidak perlu ditulis sebagai teks. Kamera `lebar` sudah cukup.

## Menempatkan tokoh

Dua tokoh tidak boleh berada di posisi yang sama. Sebagian posisi menutupi posisi lain. Bila bentrok, jawaban `simpan_naskah` menyebut posisi yang kosong.

| Jumlah | Susunan yang aman | Catatan |
|---|---|---|
| 1 | `tengah` | Pakai `lebar`, `dekat`, `rendah`. Jangan `berdua` |
| 2 | `kiri` dan `kanan` | Paling aman. Wajah keduanya terlihat |
| 2, duduk | dua kursi yang bersebelahan | Beri gerakan `duduk` di shot pertama adegan |
| 3 | `kiri`, `kanan`, dan satu di kursi atau di balik benda | Yang di kursi berada di tengah gambar |
| 4 | `kiri`, `tengah`, `kanan`, dan satu di balik benda | Biarkan satu tokoh hanya mengintip atau masuk belakangan |

Contoh di `ruang-tamu`: `kiri` menutupi `sofa-kiri`, dan `tengah` menutupi `sofa-kanan`. Jadi susunan tiga tokoh yang benar adalah `kiri`, `sofa-kanan`, dan `kanan`.

Dengan 3-4 tokoh:

- Kamera `berdua` menampilkan pembicara dan orang terdekatnya. Yang lain bisa tidak terlihat.
- Untuk pembicara, pakai `dekat`. Untuk hubungan semuanya, pakai `lebar`.
- Jangan biarkan satu tokoh diam lebih dari 15 detik. Beri aksi kecil, atau keluarkan dari `pemain`.

## Berpelukan

Pakai gerakan `memeluk`. Beri kedua tokoh gerakan itu di shot yang sama supaya saling memeluk.

1. Keduanya berdiri dan berdekatan. Satu orang di `tengah`. Dari `kiri` ke `kanan` terlalu jauh.
2. Selain `memeluk`, yang dipeluk tidak diberi gerakan lain sampai pelukan selesai. `ekspresi` boleh.
3. Tiga orang berpelukan: semua pelukan selesai di shot yang sama.
4. Ditolak? Ikuti perbaikan di `pesan`.

```json
{
  "id": "a04", "latar": "ruang-tamu", "suasana": "malam", "musik": "sedih",
  "pemain": [{ "karakter": "bimo", "posisi": "kiri" }, { "karakter": "nek-ipah", "posisi": "tengah" }],
  "shot": [
    { "kamera": "berdua", "durasi": 3, "aksi": [{ "karakter": "bimo", "gerakan": "memeluk", "ekspresi": "sedih" }, { "karakter": "nek-ipah", "gerakan": "memeluk", "ekspresi": "senang" }] }
  ]
}
```

## Mengatur ritme

| Bagian cerita | Yang dilakukan |
|---|---|
| Buka adegan baru | `lebar`, atau `detail` pada benda yang penting |
| Obrolan | Ganti kamera setiap baris: `dekat`, `bahu`, `berdua` |
| Tegang | Kamera makin dekat dari shot ke shot |
| Tepat sebelum kejutan | Shot tanpa dialog 1.5-2 detik, tanpa `sfx` |
| Kejutan | `sangat-dekat`, `kaget`, bunyi `deg`, dan satu efek |
| Sesudah lelucon | Shot tanpa dialog 1.5 detik dengan wajah `datar` |
| Akhir episode | Pertanyaan, lalu shot reaksi 1.5-2 detik |

Satu shot sebaiknya 2-5 detik. Dialog lebih dari 60 huruf membuat shot terlalu lama: bagi dua dengan kamera berbeda.

## Bentuk naskah

Panggil `simpan_naskah` dengan isi ini. Contoh ini hanya kerangka satu adegan, jadi akan ditolak bila dikirim apa adanya:

```json
{
  "naskah": {
    "episode": 1, "judul": "Kunci Nenek", "latar_default": "gang-siang",
    "adegan": [{
      "id": "a01", "suasana": "siang", "cuaca": "cerah", "musik": "santai",
      "pemain": [{ "karakter": "bimo", "posisi": "kiri" }, { "karakter": "raka", "posisi": "kanan" }],
      "shot": [{ "kamera": "lebar", "durasi": 1.5, "aksi": [{ "karakter": "bimo", "gerakan": "garuk-kepala", "ekspresi": "panik" }] }]
    }],
    "akhir": { "jenis": "pertanyaan", "teks": "BERSAMBUNG" }
  }
}
```

- `akhir.jenis` untuk episode biasa: `terpotong`, `rahasia`, `pilihan`, atau `pertanyaan`. Episode terakhir: `tuntas`.
- `akhir.teks` tampil di kartu penutup. Pakai kata pendek: "BERSAMBUNG" atau "TAMAT".
- Selalu kirim naskah **lengkap**, juga saat hanya satu baris yang berubah.

## Daftar periksa

- [ ] Semua nama ada di `daftar_pustaka`.
- [ ] Setiap baris dialog punya `emosi`, `gaya`, dan `tekanan`.
- [ ] Minimal separuh shot berdialog punya aksi pendengar.
- [ ] Ada minimal 4 jenis kamera dan 4 gerakan berbeda.
- [ ] Tidak ada dua shot berurutan dengan kamera yang sama persis.
- [ ] Ada 2-4 shot tanpa dialog, dan `durasi`-nya terisi.
- [ ] Tidak ada tokoh yang saling menutupi.

Berikutnya: panduan `kamera`, `gerak`, `cuaca-cahaya`, dan `suara` untuk pilihan yang lebih tepat. Sudah yakin? Langsung ke panduan `periksa-naskah`.
