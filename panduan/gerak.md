# Memilih gerakan dan ekspresi

Baca ini saat mengisi `aksi`: gerakan dan wajah yang cocok untuk setiap emosi, reaksi pendengar, berjalan, duduk, dan memegang benda.

Daftar gerakan bisa bertambah. Panggil `daftar_pustaka` dengan isi `{"jenis": "gerakan"}` dan baca `keterangan` tiap gerakan.

## Jika perasaannya begini, isi begini

| Keadaan tokoh | `ekspresi` | `gerakan` | `emosi` di dialog |
|---|---|---|---|
| Kaget kabar buruk | `panik` | `kaget` | `surprised` atau `nervous` |
| Malu, ketahuan | `malu` | `garuk-kepala` | `embarrassed` |
| Tidak percaya, menyindir | `sinis` | `lipat-tangan` | `sarcastic` |
| Menuduh | `marah` | `menunjuk` | `angry` atau `frustrated` |
| Menemukan petunjuk | `datar` | `menunjuk` | `curious` |
| Senang, berhasil | `senang` | `tepuk-tangan` atau `tertawa` | `happy` atau `excited` |
| Menangis | `sedih` | `menangis` | `sad`, dengan `"gaya": "crying"` |
| Menyesal, hormat, kalah | `sedih` atau `malu` | `menunduk` | `embarrassed` atau `sad` |
| Lemas, menyerah | `sedih` | `bersandar` | `disappointed` atau `sad` |
| Takut, bersembunyi | `takut` | `mengintip` | `scared` |
| Gemetar, kedinginan | `takut` | `gemetar` | `scared` |
| Curiga ada orang di belakang | `takut` | `menoleh` | tanpa dialog |
| Terpeleset | `panik` | `jatuh` | `surprised` |
| Terpaku ketakutan | `takut` | `diam` | tanpa dialog |
| Bicara biasa | menurut isinya | `bicara` | menurut isinya |

Wajah dan suara harus searah. **Salah:** `"emosi": "sad"` dengan `"ekspresi": "senang"`.

## Pendengar juga bermain

Beri reaksi di separuh dialog atau lebih, dengan kamera yang memperlihatkan pendengar: `berdua`, `lebar`, atau `rendah`. Reaksi di balik `dekat` tidak terlihat, jadi tulis di shot sesudahnya:

```json
{
  "kamera": "berdua",
  "dialog": { "karakter": "raka", "teks": "Yang makan kerupuk tadi itu lu, kan?", "emosi": "sarcastic", "gaya": "relaxed", "tekanan": ["lu"] },
  "aksi": [
    { "karakter": "raka", "gerakan": "menunjuk", "ekspresi": "sinis" },
    { "karakter": "bimo", "gerakan": "garuk-kepala", "ekspresi": "malu", "pada": "kata:lu" }
  ]
}
```

| Yang didengar | Reaksi pendengar |
|---|---|
| Tuduhan | `kaget` dengan `panik`, atau `garuk-kepala` dengan `malu` |
| Kebohongan | `lipat-tangan` dengan `sinis` |
| Kabar sedih | `ekspresi` `sedih` saja, tanpa gerakan |
| Rahasia menakutkan | `takut`, lalu shot tanpa dialog |
| Lelucon | wajah `datar`. Lebih lucu daripada tertawa |

## Kapan aksinya terjadi: `pada`

| Isi `pada` | Artinya |
|---|---|
| tidak diisi, atau `awal` | Saat shot dimulai |
| `kata:hilang` | Tepat saat kata "hilang" diucapkan. Kata itu harus ada di dialog shot ini |
| `akhir` | Tepat sebelum shot berakhir. Bagus untuk reaksi terlambat |

`kata:` hanya berisi **satu** kata, dan hanya di shot yang punya dialog.

## Gerakan yang punya syarat

| Gerakan | Syarat |
|---|---|
| `jalan`, `lari` | Wajib `"ke"`: posisi kosong di latar itu |
| `duduk` | Posisi yang punya tempat duduk, misalnya `sofa-kiri`. Bertahan sampai `berdiri`, `jalan`, atau `lari` |
| `mengintip` | Posisi di balik benda, misalnya `tiang` atau `balik-pintu` |
| `memeluk` | Keduanya sudah berdiri dan satu orang di `tengah`. Salin contoh di panduan `sutradara`, bagian "Berpelukan" |
| `mengetuk` | Pintu atau dinding ada di samping tokoh |
| `menelepon`, `memegang-payung`, `naik-motor` | Bendanya harus ada di `daftar_pustaka`. Baca `keterangan` gerakannya |

Nama posisi hanya dari `posisi` latar itu. Panggil `daftar_pustaka` dengan isi `{"jenis": "latar"}`. **Salah:** `"ke": "gang"`. **Benar:** `"ke": "tiang"`.

Sesudah berjalan, tokoh tetap di posisi baru sampai adegan selesai. Pakai kamera `lebar`:

```json
{ "kamera": "lebar", "durasi": 2, "aksi": [{ "karakter": "raka", "gerakan": "jalan", "ekspresi": "panik", "ke": "tengah" }], "sfx": [{ "id": "wus" }] }
```

## Memegang benda

Tulis `"properti": "surat"` di aksi tokoh itu. Benda itu tetap di tangannya sampai adegan selesai atau diambil tokoh lain.

## Aturan

1. Satu tokoh, satu aksi per shot.
2. Pakai minimal 4 gerakan berbeda per episode, selain `diam` dan `bicara`.
3. Jangan mengulang gerakan yang sama di dua shot berturut-turut.
4. Tidak perlu meminta gerak halus seperti berkedip, bernapas, atau rambut bergoyang. Itu otomatis.

## Daftar periksa

- [ ] Setiap pembicara punya `ekspresi` yang searah dengan `emosi`.
- [ ] Separuh dialog atau lebih ditanggapi pendengar yang ada di gambar.
- [ ] Setiap `jalan` dan `lari` punya `ke` dengan posisi dari latar itu.
- [ ] `duduk` dan `mengintip` di posisi yang tepat.
- [ ] Setiap `kata:` ada di dialognya.

Berikutnya: panduan `cuaca-cahaya`.
