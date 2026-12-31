# Memilih kamera

Baca ini saat mengisi `kamera` dan `gerak_kamera`: shot mana untuk tujuan apa, dan kapan menggantinya.

## Bentuk yang benar

| `kamera` | Pakai sasaran? | Tulis persis begini |
|---|---|---|
| `lebar`, `rendah`, `atas` | Tidak | `"kamera": "rendah"` |
| `berdua` | Tidak. Butuh minimal 2 pemain | `"kamera": "berdua"` |
| `dekat`, `sangat-dekat` | Ya, id tokoh yang wajahnya dilihat | `"kamera": "dekat:bimo"` |
| `bahu` | Ya, id **pendengar** | `"kamera": "bahu:raka"` |
| `detail` | Ya, id benda | `"kamera": "detail:surat"` |

**Salah:** `"rendah:bimo"`, `"berdua:raka"`, `"detail"` tanpa benda.

## Jika adegan begini, pakai ini

| Yang ingin dirasakan penonton | `kamera` |
|---|---|
| Di mana kita, siapa saja yang ada | `lebar` |
| Seseorang berjalan atau pergi | `lebar` |
| Mendengar kalimat penting | `dekat:bimo` (yang bicara) |
| Melihat reaksi pendengar | `dekat:raka` (yang mendengar), tanpa dialog |
| Dua orang berhadapan, akrab atau canggung | `berdua` |
| Mengobrol dari sudut pandang pendengar | `bahu:raka` saat **Bimo** yang bicara |
| Benda yang menjadi kunci cerita | `detail:surat` |
| Kejutan terbesar | `sangat-dekat:bimo` |
| Tokoh terlihat mengancam atau gagah | `rendah` |
| Tokoh terlihat kecil, kalah, atau terjebak | `atas` |

`bimo`, `raka`, dan `surat` hanya contoh. Ganti dengan tokoh dan benda di adeganmu.

## Aturan

1. Ganti kamera di **setiap** shot. Jangan memakai kamera yang sama persis dua kali berturut-turut.
2. Pakai minimal 4 jenis kamera dalam satu episode.
3. Satu jenis paling banyak separuh dari semua shot.
4. `sangat-dekat` hanya 1-3 kali per episode. Simpan untuk momen terkuat.
5. `detail` dipakai saat benda **pertama kali** penting. Beri benda itu ke tangan tokoh lewat `"properti"` di shot yang sama.
6. `bahu` menampilkan punggung pendengar, dan wajah orang yang **paling dekat** dengannya. Pakai hanya bila pembicara dan pendengar bersebelahan.
7. Tiga tokoh atau lebih: ragu siapa yang terlihat? Pakai `dekat` pembicara, atau `lebar`.
8. Reaksi hanya berarti bila tokohnya ada di gambar. `dekat:bimo` tidak memperlihatkan Raka.

**Benar:** Bimo bicara, kamera dari balik bahu Raka:

```json
{ "kamera": "bahu:raka", "dialog": { "karakter": "bimo", "teks": "Bukan gue yang ngambil!", "emosi": "frustrated", "gaya": "energetic", "tekanan": ["Bukan"] }, "aksi": [{ "karakter": "bimo", "gerakan": "menunjuk", "ekspresi": "marah" }] }
```

**Salah:** `"kamera": "bahu:bimo"` saat Bimo yang bicara. Wajahnya tidak terlihat.

Tiga tokoh, dari kiri ke kanan Bimo, Nek Ipah, Raka:

| Yang bicara | Pendengar | Kamera |
|---|---|---|
| Nek Ipah | Raka | `bahu:raka` boleh, karena bersebelahan |
| Bimo | Raka | `dekat:bimo`. Dengan `bahu:raka` yang terlihat adalah Nek Ipah |
| Bimo | semua | `lebar` |

## Urutan yang selalu berhasil

| Keadaan | Urutan shot |
|---|---|
| Buka adegan | `detail` benda, lalu `dekat` tokoh, lalu `berdua` |
| Obrolan 4 baris | `dekat` A, `bahu` A (B bicara), `berdua`, `dekat` B |
| Kejutan | `berdua`, `dekat`, tanpa dialog 1.5 detik, `sangat-dekat` |
| Kabar buruk | `dekat` pembawa kabar, `sangat-dekat` penerima, `atas` |
| Akhir menggantung | `detail` bukti, `sangat-dekat` wajah, `lebar` tanpa dialog |

## Gerak kamera

Bawaannya `tetap`. Pakai gerak di 3-5 shot saja.

| `gerak_kamera` | Kapan |
|---|---|
| `maju-pelan` | Rahasia dibuka, rasa takut naik, ucapan paling penting |
| `mundur-pelan` | Tokoh ditinggal sendirian, akhir yang sepi |
| `geser-kiri`, `geser-kanan` | Memperlihatkan tempat |
| `memutar` | Pusing, bingung, ada yang tidak beres |

**Salah:** `maju-pelan` di semua shot. Bila semuanya ditekankan, tidak ada yang penting.

## Melihat hasilnya

Setelah naskah tersimpan, panggil `contoh_gambar`:

```json
{ "jenis": "shot", "adegan": "a01", "shot": 1 }
```

Periksa shot yang memakai 3 tokoh atau lebih.

## Daftar periksa

- [ ] Tidak ada kamera sama persis berturut-turut.
- [ ] Ada minimal 4 jenis kamera.
- [ ] Wajah pembicara terlihat di setiap kalimat penting.
- [ ] `bahu` diisi nama pendengar yang bersebelahan dengan pembicara.
- [ ] `lebar`, `rendah`, `atas`, dan `berdua` tanpa sasaran.
- [ ] `sangat-dekat` paling banyak 3 kali.

Berikutnya: panduan `gerak`.
