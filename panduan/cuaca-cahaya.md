# Memilih cuaca, cahaya, musik, dan bunyi

Baca ini saat mengisi `cuaca`, `suasana`, `musik`, `sfx`, dan `efek`: apa yang mendukung cerita, dan seberapa gelap horor boleh dibuat.

## Jika adegan begini, isi begini

| Adegan | `suasana` | `cuaca` | `musik` |
|---|---|---|---|
| Lucu, obrolan sehari-hari | `siang` | `cerah` | `santai` |
| Kenangan hangat, perpisahan | `senja` | `berangin` | `sedih` |
| Pulang dengan malu, kehilangan | `malam` | `gerimis` | `sedih` |
| Mencari sesuatu, dikejar waktu | `siang` atau `malam` | `cerah` | `tegang` |
| Ada yang tidak beres | `malam` | `berkabut` | `tegang` |
| Terkurung, tidak bisa keluar | `malam` | `hujan` | `horor` |
| Puncak horor | `mencekam` | `petir` | `horor` |

Setiap latar hanya punya sebagian `suasana`. Periksa dengan `daftar_pustaka` isi `{"jenis": "latar"}`.

## Cuaca harus punya alasan

Pakai cuaca selain `cerah` hanya bila mengubah cerita: tokoh terjebak hujan, suara tertutup guntur, atau jejak hilang. Hujan tanpa alasan hanya mengganggu.

- Dalam satu malam yang sama, cuaca di dalam dan di luar rumah harus sama.
- Dalam satu malam, cuaca hanya boleh memburuk: `gerimis`, lalu `hujan`, lalu `petir`. Jangan bolak-balik di adegan berikutnya.

**Bunyi hujan, angin, dan guntur otomatis dari `cuaca`. Jangan menulisnya di `sfx`.**

**Benar:** `"cuaca": "hujan"` tanpa sfx hujan.
**Salah:** `"cuaca": "cerah"` dengan `"sfx": [{"id": "hujan"}]`.

Satu kilat tepat pada kejutan: `"efek": ["petir"]` di shot itu.

## Seberapa gelap horor

Wajah tokoh harus selalu terlihat. Penonton menonton di ponsel, sering di tempat terang.

| Boleh | Jangan |
|---|---|
| `malam` untuk sebagian besar adegan | `mencekam` di seluruh episode |
| `mencekam` saat keadaan memburuk | efek `gelap` lebih dari 2 kali |
| Satu adegan terang sebelum teror | `gelap` dan `kabut` bersama-sama di shot berdialog |
| Kamera `dekat` di tempat gelap | Darah, luka, atau mayat |

## Musik

- Isi `musik` per adegan. Musik mengecil sendiri saat tokoh bicara.
- Ganti musik saat keadaan berubah, bukan di setiap adegan.
- **Hening adalah alat terkuat.** Untuk adegan paling menegangkan, jangan tulis `musik` sama sekali.

## Bunyi: 3-6 per episode

| Kejadian | `sfx` |
|---|---|
| Kabar buruk, sadar akan sesuatu | `deg` |
| Tokoh bergerak cepat atau kabur | `wus` |
| Benda muncul, ide datang | `plop` |
| Ada tamu | `ketuk-pintu` |
| Lampu berkedip | `listrik` |
| Canggung sesudah lelucon, malam sepi | `jangkrik` |

Tepatkan dengan `pada`, misalnya `{ "id": "deg", "pada": "kata:hilang" }`.

**Salah:** `deg` di setiap baris. Setelah tiga kali, tidak ada yang kaget lagi.

## Efek layar: 1-4 per episode

| `efek` | Kapan |
|---|---|
| `garis-kejut` | Kaget yang lucu atau besar |
| `getar` | Benturan atau teriakan |
| `gelap` | Tepat sebelum potong, atau lampu mati |
| `kabut` | Tempat asing |
| `petir` | Satu kilat pada kejutan, di luar atau dekat jendela |

Contoh shot kejutan horor yang lengkap:

```json
{
  "kamera": "sangat-dekat:bimo", "gerak_kamera": "maju-pelan", "durasi": 2,
  "aksi": [{ "karakter": "bimo", "gerakan": "kaget", "ekspresi": "panik" }],
  "efek": ["petir"], "sfx": [{ "id": "deg" }]
}
```

## Daftar periksa

- [ ] Setiap adegan punya `suasana` yang tersedia di latarnya.
- [ ] Cuaca selain `cerah` punya alasan cerita.
- [ ] Tidak ada sfx hujan, angin, atau guntur bila cuacanya sudah diisi.
- [ ] Wajah tokoh terlihat di setiap dialog.
- [ ] Ada 3-6 bunyi, tepat pada kejadian.

Berikutnya: panduan `suara`.
