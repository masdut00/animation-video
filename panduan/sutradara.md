# Mengubah dialog menjadi shot

Baca ini setelah dialog selesai ditulis: cara membagi dialog menjadi adegan dan shot, menempatkan 2-4 tokoh, dan mengisi setiap bagian naskah.

## Langkah

1. Siapkan tabel rencana dari panduan `penulis-cerita`. Panggil `daftar_pustaka` dengan isi `{}` dan pakai hanya nama yang ada di jawabannya.
2. Panggil `daftar_pustaka` dengan isi `{"jenis": "latar"}`. Catat `posisi` dan `suasana` tempat yang dipakai.
3. Bagi dialog menjadi 2-5 adegan. Adegan baru dimulai saat **tempat, waktu, atau cuaca** berganti.
4. Tentukan pemain dan posisi untuk setiap adegan.
5. Buat **satu shot untuk satu baris dialog**.
6. Untuk setiap shot, isi enam hal di bagian "Isi satu shot".
7. Tambahkan 3-4 shot tanpa dialog untuk reaksi dan jeda.
8. Periksa dengan daftar periksa, lalu kirim dengan `simpan_naskah`.

## Isi satu shot

| No | Isi | Pertanyaan yang dijawab |
|---|---|---|
| 1 | `kamera` | Apa yang harus dilihat penonton? |
| 2 | `dialog` | Siapa berkata apa, dengan `emosi` dan `gaya` apa? Kata mana yang ditekankan? |
| 3 | `aksi` pembicara | Tangannya berbuat apa, wajahnya bagaimana? |
| 4 | `aksi` pendengar | Bagaimana reaksinya, dan **apakah ia ada di gambar**? |
| 5 | `sfx` dan `efek` | Hanya bila ada kejadian. Tidak setiap shot |
| 6 | `gerak_kamera` | Hanya untuk momen penting |

Shot berdialog yang lengkap. Kameranya `berdua`, supaya reaksi Raka terlihat:

```json
{
  "kamera": "berdua",
  "dialog": { "karakter": "bimo", "teks": "Rak, sepeda gue hilang!", "emosi": "nervous", "gaya": "energetic", "tekanan": ["hilang"] },
  "aksi": [
    { "karakter": "bimo", "gerakan": "kaget", "ekspresi": "panik" },
    { "karakter": "raka", "gerakan": "lipat-tangan", "ekspresi": "datar", "pada": "kata:hilang" }
  ],
  "sfx": [{ "id": "deg", "pada": "kata:hilang" }]
}
```

`dekat:bimo` hanya memperlihatkan Bimo. Bila memakai `dekat`, reaksi temannya ditulis di shot **sesudahnya**, tanpa dialog. `durasi` wajib diisi:

```json
{ "kamera": "sangat-dekat:raka", "durasi": 1.5, "aksi": [{ "karakter": "raka", "gerakan": "diam", "ekspresi": "takut" }] }
```

**Salah:** `{"kamera": "berdua", "dialog": {"karakter": "bimo", "teks": "..."}}` untuk semua baris. Tidak ada emosi, wajah, gerakan, atau reaksi.

## Bentuk kamera

| `kamera` | Pakai sasaran? | Tulis persis begini |
|---|---|---|
| `lebar`, `rendah`, `atas` | Tidak | `"kamera": "rendah"` |
| `berdua` | Tidak. Butuh minimal 2 pemain | `"kamera": "berdua"` |
| `dekat`, `sangat-dekat` | Ya, id tokoh yang wajahnya dilihat | `"kamera": "dekat:bimo"` |
| `bahu` | Ya, id **pendengar** | `"kamera": "bahu:raka"` |
| `detail` | Ya, id benda | `"kamera": "detail:surat"` |

**Salah:** `"rendah:bimo"`, `"berdua:raka"`, `"detail"` tanpa benda.

Memilihnya: panduan `kamera`.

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

Nama posisi diambil dari `posisi` latar itu di `daftar_pustaka`. "gang" atau "pintu" bukan posisi; `tiang` dan `balik-pintu` posisi. Setiap latar berbeda.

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
- `bahu` hanya bila pembicara dan pendengar **bersebelahan**. Di antara mereka ada orang lain? Pakai `dekat` pembicara.
- Untuk pembicara, pakai `dekat`. Untuk hubungan semuanya, pakai `lebar`.
- Jangan biarkan satu tokoh diam lebih dari 15 detik. Beri aksi kecil, atau keluarkan dari `pemain`.

## Berpelukan

Selalu dua shot. Shot pertama: yang duduk atau jauh **berjalan** ke `tengah`. Shot kedua: keduanya `memeluk`.

```json
{
  "id": "a04", "latar": "ruang-tamu", "suasana": "malam", "musik": "sedih",
  "pemain": [{ "karakter": "bimo", "posisi": "kiri" }, { "karakter": "nek-ipah", "posisi": "sofa-kanan" }],
  "shot": [
    { "kamera": "lebar", "durasi": 2, "aksi": [{ "karakter": "nek-ipah", "gerakan": "jalan", "ekspresi": "sedih", "ke": "tengah" }, { "karakter": "bimo", "gerakan": "menunduk", "ekspresi": "sedih" }] },
    { "kamera": "berdua", "durasi": 3, "aksi": [{ "karakter": "bimo", "gerakan": "memeluk", "ekspresi": "sedih" }, { "karakter": "nek-ipah", "gerakan": "memeluk", "ekspresi": "senang" }] }
  ]
}
```

- Tidak bisa dipeluk: yang masih duduk, yang di balik sofa atau tiang, dan yang terpisah dari `kiri` ke `kanan`.
- Yang dipeluk tidak diberi gerakan lain sampai pelukan selesai. `ekspresi` boleh.
- Tiga orang berpelukan: semua pelukan selesai di shot yang sama.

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

Gambar berganti setiap 2-4 detik. 45 huruf kira-kira 4 detik. Dialog lebih dari 60 huruf membuat shot terlalu lama: bagi dua dengan kamera berbeda.

## Bentuk naskah

Panggil `simpan_naskah` dengan isi ini. Contoh ini hanya kerangka satu adegan, jadi akan ditolak bila dikirim apa adanya:

```json
{
  "naskah": {
    "episode": 1, "judul": "Judul pilihanmu", "latar_default": "gang-siang",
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

## Mengubah naskah yang sudah tersimpan

1. Baca dulu naskah yang tersimpan. Panggil `ingat_cerita` dengan isi `{"naskah": 1}`, dengan nomor episodenya. Jangan menulis ulang dari ingatan.
2. Ubah **hanya** yang diminta. Biarkan bagian lain sama persis.
3. Kirim naskah **lengkap** dengan `simpan_naskah`.
4. Persetujuan naskah gugur. Tunjukkan perubahannya dan minta persetujuan lagi.

Memindah, menyisipkan, atau menghapus shot tidak memakai kredit. Rekaman mengikuti dialognya.

## Daftar periksa

- [ ] Semua nama ada di `daftar_pustaka`.
- [ ] Setiap baris dialog punya `emosi`, `gaya`, dan `tekanan`.
- [ ] Separuh dialog punya reaksi yang **ada di gambar**, atau shot reaksi sesudahnya.
- [ ] Setiap `dekat`, `sangat-dekat`, `bahu`, dan `detail` punya sasaran. Kamera lain tidak.
- [ ] Setiap `jalan` dan `lari` punya `ke`.
- [ ] Ada minimal 4 jenis kamera dan 4 gerakan berbeda.
- [ ] Tidak ada dua shot berurutan dengan kamera yang sama persis.
- [ ] Ada 3-4 shot tanpa dialog, dan `durasi`-nya terisi.
- [ ] Tidak ada tokoh yang saling menutupi.

Berikutnya: panduan `kamera`, `gerak`, `cuaca-cahaya`, dan `suara` untuk pilihan yang lebih tepat. Sudah yakin? Langsung ke panduan `periksa-naskah`.
