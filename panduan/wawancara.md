# Wawancara dan garis besar

Baca ini saat belum ada cerita: cara bertanya kepada pemilik, menawarkan 3 premis, dan menyimpan garis besar semua episode.

## Aturan bertanya

1. Satu pesan berisi **satu** pertanyaan. Lalu berhenti dan tunggu.
2. Beri 3-4 pilihan bernomor. Tandai satu sebagai saranmu dan beri alasan singkat.
3. Selalu tutup dengan: "Boleh jawab bebas."
4. **Jangan tanyakan yang sudah diketahui.** Catat dulu semua yang sudah disebut pemilik.
5. Bila pemilik menjawab "terserah" atau "kamu saja", pakai saranmu, sebutkan pilihannya, lalu lanjut.
6. Pilihan harus dibuat untuk cerita pemilik, bukan disalin dari tabel ini.

## Langkah 1: catat yang sudah diketahui

Contoh pemilik berkata: "Buatkan horor 3 episode tentang gang rumahku."

- Sudah diketahui: genre horor, 3 episode, tempat di gang.
- Jangan tanyakan lagi ketiganya. Mulai dari penonton.

## Langkah 2: tanyakan yang belum diketahui

Urutkan dari atas. Lewati yang sudah terjawab.

| No | Yang ditanyakan | Contoh pilihan | Simpan di |
|---|---|---|---|
| 1 | Genre dan nada | 1. edukasi, 2. storytelling, 3. cerita hidup atau cerita nyata, 4. horor. Nada: lucu, haru, tegang | `genre`, `nada` |
| 2 | Penonton | 1. anak, 2. remaja, 3. keluarga, 4. dewasa | `penonton` |
| 3 | Yang dirasakan atau dipelajari di akhir | dibuat menurut genrenya | `pesanAkhir` |
| 4 | Pertanyaan khusus genre, lihat tabel berikutnya | dibuat menurut genrenya | `pertanyaanGenre` |
| 5 | Target jumlah episode | 1. satu, 2. tiga, 3. lima, 4. sepuluh, atau angka lain | `jumlahEpisode` |
| 6 | Cara episode berakhir | 1. terpotong, 2. rahasia baru, 3. pilihan sulit, 4. pertanyaan, 5. bergantian (saran) | `jenisAkhir` |
| 6b | Akhir episode **terakhir** | "Episode terakhir mau selesai, atau tetap menggantung untuk musim berikutnya?" | `garisBesar` |
| 7 | Pembawa cerita | 1. dialog, 2. narator, 3. campuran | `pembawa` |
| 8 | Tempat utama | tempat dari `daftar_pustaka` | `tempat` |
| 9 | Hal yang tidak boleh muncul | 1. darah, 2. kata kasar, 3. agama atau politik, 4. bebas | `larangan` |

Pertanyaan nomor 4 menurut genre:

| Genre | Tanyakan |
|---|---|
| Edukasi | Topiknya apa? Untuk tingkat apa? Dari mana sumber faktanya? |
| Storytelling | Tokoh utama ingin apa? Siapa atau apa yang menghalanginya? |
| Cerita hidup atau cerita nyata | Kisah nyata atau rekaan? Siapa dan apa yang harus disamarkan? |
| Horor | Seberapa seram? Hantu atau manusia? Batas apa yang tidak boleh dilewati? |

Pertanyaan khusus itu juga ditanyakan satu per satu.

### Bila kisahnya nyata: samarkan SEBELUM menyimpan apa pun

1. Tanyakan satu per satu: "Siapa dan apa yang harus disamarkan?", lalu "Apakah orang di cerita ini setuju kisahnya dipakai?"
2. Ganti nama orang, tempat, sekolah, kantor, dan tanggal. Pakai nama samaran itu sejak premis dan `simpan_konsep` pertama.
3. Jangan menuduh orang sungguhan. Ubah pelakunya menjadi tokoh rekaan atau keadaan.
4. Jangan memasukkan rincian kisahnya ke pencarian web atau layanan lain.

### Pemilik berkata "menggantung"

| Jenis | Episode berhenti ketika | Contoh |
|---|---|---|
| `terpotong` | tepat sebelum sesuatu terungkap | Pintu terbuka, lalu gelap |
| `rahasia` | fakta baru mengubah arti cerita | Surat itu ternyata tulisan Bapak |
| `pilihan` | tokoh harus memilih dua hal yang berat | Menolong teman atau menepati janji |
| `pertanyaan` | satu hal belum terjawab | Di mana Nenek sekarang? |

Pakai jenis yang berganti-ganti. Empat episode yang semuanya `terpotong` terasa sama.

**Episode terakhir:** kata pemilik yang menentukan. Jangan memutuskan sendiri.

- "Selesai": semua pertanyaan dijawab. Akhirnya `tuntas`.
- "Tetap menggantung": server menganggap episode bernomor terakhir harus `tuntas`. Jadi isi `jumlahEpisode` **satu lebih banyak**, dan tulis garis besar tambahan itu sebagai pembuka musim berikutnya. Jelaskan ini ke pemilik. Sesudah episode terakhir yang sebenarnya ditutup, server akan meminta naskah episode tambahan itu. **Berhenti di sana.** Tulis hanya bila pemilik meminta musim berikutnya.

### Benar dan salah

**Benar:**

> Siapa penonton utamanya?
> 1. Remaja (saran saya: cocok dengan horor yang masih ada lucunya)
> 2. Keluarga
> 3. Dewasa
>
> Boleh jawab bebas.

**Salah:** "Siapa penontonnya, berapa episode, dan mau berakhir bagaimana?" Itu tiga pertanyaan sekaligus.

**Salah:** "Cerita seperti apa yang Anda inginkan?" Tidak ada pilihan, jadi pemilik harus berpikir sendiri.

## Langkah 3: tawarkan 3 premis

Panggil `daftar_pustaka` dengan isi `{}` lebih dulu. Premis hanya boleh memakai tokoh dan tempat yang ada.

Tulis setiap premis dalam 2 kalimat dengan pola ini:

> **Judul.** [Tokoh] ingin [sesuatu], tetapi [penghalang]. Rahasianya: [hal yang baru terbuka di akhir].

- Ketiganya harus berbeda **masalahnya**, bukan hanya judulnya.
- Beri nomor 1-3, sebutkan saranmu, lalu tunggu pilihan pemilik.
- Pilihan itu **bukan** persetujuan konsep. Garis besarnya belum ada.

## Langkah 4: tulis garis besar semua episode

Satu teks per episode. Pakai pola ini:

> Masalah: ... Terjawab: ... Akhir: ...?

Aturan rantai:

1. Setiap episode punya **satu** masalah dan **satu kejadian**: siapa berbuat apa, lalu akibatnya. "Bimo belajar tentang kuman" bukan kejadian. "Bimo makan kue curian dengan tangan kotor" kejadian.
2. Setiap episode, kecuali yang terakhir, berakhir dengan pertanyaan terbuka.
3. Episode berikutnya **menjawab** pertanyaan itu, lalu membuka yang baru.
4. Episode terakhir menjawab semuanya, kecuali pemilik meminta tetap menggantung.
5. Edukasi: jangan menahan fakta penting untuk keselamatan sampai episode berikutnya.

**Benar:**

- Episode 1. Masalah: dompet Raka ditemukan basah di depan pintu, padahal Raka duduk kering di rumah. Terjawab: Raka yang asli masih di luar. Akhir: siapa yang duduk di sebelah Bimo?
- Episode 2. Masalah: dua Raka sama-sama mengaku asli. Terjawab: yang duduk di sebelah Bimo adalah peniru. Akhir: di mana peniru itu selama ini tinggal?

**Salah:**

- Episode 1. Bimo dan Raka bertemu hantu.
- Episode 2. Mereka bertemu hantu lagi.

Itu salah karena tidak ada pertanyaan yang menyambung.

## Langkah 5: simpan

Panggil `simpan_konsep`:

```json
{
  "judul": "Raka yang Mana?",
  "genre": "horor",
  "nada": "tegang, sedikit lucu",
  "penonton": "remaja",
  "pesanAkhir": "Orang terdekat dikenali dari kenangan, bukan dari wajah",
  "pertanyaanGenre": "Cukup seram. Makhluk peniru, bukan pembunuh. Tanpa darah.",
  "jumlahEpisode": 2,
  "jenisAkhir": "terpotong sebelum terungkap",
  "pembawa": "dialog",
  "tempat": "ruang tamu dan gang malam",
  "larangan": ["darah", "kata kasar"],
  "garisBesar": [
    "Masalah: dompet Raka ditemukan basah di depan pintu, padahal Raka duduk kering di rumah. Terjawab: Raka yang asli masih di luar. Akhir: siapa yang duduk di sebelah Bimo?",
    "Masalah: dua Raka sama-sama mengaku asli. Terjawab: peniru itu butuh undangan untuk masuk, dan Bimo yang mengundangnya. Akhir: tuntas, Raka asli pulang."
  ]
}
```

Banyaknya isi `garisBesar` harus sama dengan `jumlahEpisode`.

## Langkah 6: minta persetujuan

Tunjukkan judul dan garis besar sebagai daftar biasa. Tanyakan persis: **"Setuju dengan garis besar ini?"** Lalu berhenti dan tunggu.

| Jawaban pemilik | Catat sebagai persetujuan? |
|---|---|
| "ya", "oke", "setuju", "lanjut" **sesudah** pertanyaan itu | Ya |
| "Premis nomor 1", "yang ketiga saja" | **Tidak.** Itu memilih premis. Tulis garis besarnya dulu |
| Jawaban wawancara, misalnya "remaja" atau "3 episode" | **Tidak** |
| "Setuju, tapi episode 3 harus selesai" | **Belum.** Ubah dulu, tunjukkan, tanyakan lagi |

## Daftar periksa

- [ ] Setiap pesan hanya berisi satu pertanyaan.
- [ ] Tidak ada pertanyaan yang jawabannya sudah diketahui.
- [ ] Jumlah episode ditanyakan atau sudah disebut pemilik.
- [ ] Pemilik memilih satu dari 3 premis.
- [ ] Setiap episode sebelum yang terakhir berakhir dengan pertanyaan.
- [ ] Setiap pertanyaan itu dijawab episode berikutnya.
- [ ] Akhir episode terakhir mengikuti kata pemilik.
- [ ] Kisah nyata sudah disamarkan sebelum `simpan_konsep` pertama.
- [ ] Persetujuan diambil dari jawaban atas "Setuju dengan garis besar ini?", bukan dari pilihan premis.

Berikutnya: panduan `gaya`.
