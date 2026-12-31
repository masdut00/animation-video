# Contoh naskah horor saat hujan

Baca ini sebelum menulis episode horor: satu naskah lengkap episode 1 yang lolos pemeriksaan, dengan alasan tiap bagian.

Tiru **susunannya**, jangan ceritanya. Takutnya datang dari sesuatu yang tidak cocok, bukan dari darah atau jeritan.

## Ceritanya

Malam hujan. Bimo menemukan surat dengan tulisan tangannya sendiri: "Jangan buka pintu." Raka duduk di sebelahnya. Lalu terdengar ketukan, dan yang berdiri di luar juga Raka.

## Mengapa berhasil

| Bagian | Yang dilakukan | Shot |
|---|---|---|
| Pancingan | Larangan yang aneh di detik pertama | a01 shot 1 |
| Hal yang tidak cocok | Raka di dalam terlalu tenang. Wajahnya selalu datar | a01 shot 3 |
| Bukti dengan gambar | Kita melihat Raka kedua di luar, tidak hanya diceritakan | a02 |
| Hening sebelum kejut | Adegan a03 tanpa musik, dimulai dengan 2 detik tanpa dialog | a03 shot 1 |
| Aturan makhluk | "Suka meniru suara" memberi alasan untuk ragu | a03 shot 3 |
| Ujian | Rahasia masa kecil membuktikan siapa yang asli | a03 shot 6, a04 |
| Kejutan terakhir | Baris di balik surat | a05 shot 3 |
| Menggantung | Bimo terjebak, dan kita tidak tahu siapa yang duduk di situ | a05 shot 4 |

Perhatikan juga:

- Bunyi hujan dan guntur tidak ditulis di `sfx`. Bunyinya otomatis dari `cuaca`.
- Tokoh yang sama tidak bisa tampil dua kali dalam satu adegan. Karena itu Raka kedua punya adegan sendiri di luar.
- Efek `gelap` hanya dipakai satu kali, di akhir. Wajah harus tetap terlihat.

## Naskah lengkap

```json
{
  "episode": 1, "judul": "Raka yang Mana?", "latar_default": "ruang-tamu",
  "adegan": [
    {
      "id": "a01", "latar": "ruang-tamu", "suasana": "malam", "cuaca": "hujan", "musik": "horor",
      "pemain": [{ "karakter": "bimo", "posisi": "sofa-kiri" }, { "karakter": "raka", "posisi": "sofa-kanan" }],
      "shot": [
        { "kamera": "detail:surat", "gerak_kamera": "maju-pelan",
          "dialog": { "karakter": "bimo", "teks": "Kalau hujan turun, jangan buka pintu.", "emosi": "scared", "gaya": "whispering", "tekanan": ["jangan buka pintu"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "duduk", "ekspresi": "takut", "properti": "surat" }, { "karakter": "raka", "gerakan": "duduk", "ekspresi": "datar" }],
          "sfx": [{ "id": "deg", "pada": "akhir" }] },
        { "kamera": "dekat:bimo",
          "dialog": { "karakter": "bimo", "teks": "Rak, ini tulisan tangan gue. Tapi gue nggak pernah nulis ini.", "emosi": "nervous", "gaya": "whispering", "tekanan": ["nggak pernah"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "bicara", "ekspresi": "takut" }] },
        { "kamera": "dekat:raka",
          "dialog": { "karakter": "raka", "teks": "Hujannya sudah dari tadi, Bim. Duduk saja.", "emosi": "confident", "gaya": "relaxed", "tekanan": ["Duduk saja"] },
          "aksi": [{ "karakter": "raka", "gerakan": "diam", "ekspresi": "datar" }, { "karakter": "bimo", "ekspresi": "takut", "pada": "akhir" }] },
        { "kamera": "lebar", "durasi": 1.5,
          "aksi": [{ "karakter": "bimo", "gerakan": "kaget", "ekspresi": "panik" }, { "karakter": "raka", "gerakan": "diam", "ekspresi": "datar" }],
          "sfx": [{ "id": "ketuk-pintu" }] },
        { "kamera": "sangat-dekat:bimo",
          "dialog": { "karakter": "bimo", "teks": "Siapa malam-malam begini?", "emosi": "scared", "gaya": "whispering", "tekanan": ["Siapa"] },
          "aksi": [{ "karakter": "bimo", "ekspresi": "takut" }] }
      ]
    },
    {
      "id": "a02", "latar": "gang-malam", "suasana": "malam", "cuaca": "petir", "musik": "horor",
      "pemain": [{ "karakter": "raka", "posisi": "tengah" }],
      "shot": [
        { "kamera": "rendah", "gerak_kamera": "maju-pelan",
          "dialog": { "karakter": "raka", "teks": "Bim, buka! Ini gue, Raka! Gue kehujanan!", "emosi": "nervous", "gaya": "shouting", "tekanan": ["Raka"] },
          "aksi": [{ "karakter": "raka", "gerakan": "bicara", "ekspresi": "panik" }],
          "efek": ["petir"] }
      ]
    },
    {
      "id": "a03", "latar": "ruang-tamu", "suasana": "mencekam", "cuaca": "hujan",
      "pemain": [{ "karakter": "bimo", "posisi": "sofa-kiri" }, { "karakter": "raka", "posisi": "sofa-kanan" }],
      "shot": [
        { "kamera": "berdua", "gerak_kamera": "maju-pelan", "durasi": 2,
          "aksi": [{ "karakter": "bimo", "gerakan": "duduk", "ekspresi": "takut" }, { "karakter": "raka", "gerakan": "duduk", "ekspresi": "datar" }] },
        { "kamera": "sangat-dekat:raka",
          "dialog": { "karakter": "raka", "teks": "Jangan dibuka, Bim. Itu bukan gue.", "emosi": "confident", "gaya": "whispering", "tekanan": ["bukan gue"] },
          "aksi": [{ "karakter": "raka", "ekspresi": "datar" }],
          "sfx": [{ "id": "deg", "pada": "kata:bukan" }] },
        { "kamera": "bahu:bimo",
          "dialog": { "karakter": "raka", "teks": "Kata Nek Ipah, yang datang saat hujan suka meniru suara.", "emosi": "curious", "gaya": "serious", "tekanan": ["meniru suara"] },
          "aksi": [{ "karakter": "raka", "gerakan": "bicara", "ekspresi": "datar" }] },
        { "kamera": "dekat:bimo",
          "dialog": { "karakter": "bimo", "teks": "Kalau itu bukan lu, kenapa suaranya persis?", "emosi": "scared", "gaya": "nervous", "tekanan": ["persis"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "bersandar", "ekspresi": "takut" }, { "karakter": "raka", "ekspresi": "sinis", "pada": "akhir" }] },
        { "kamera": "dekat:raka",
          "dialog": { "karakter": "raka", "teks": "Coba tanya rahasia. Yang asli pasti tahu.", "emosi": "mischievous", "gaya": "whispering", "tekanan": ["Yang asli"] },
          "aksi": [{ "karakter": "raka", "gerakan": "menunjuk", "ekspresi": "sinis" }] },
        { "kamera": "rendah",
          "dialog": { "karakter": "bimo", "teks": "Rak! Waktu kelas tiga, apa yang gue curi?", "emosi": "nervous", "gaya": "shouting", "tekanan": ["gue curi"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "bicara", "ekspresi": "panik" }, { "karakter": "raka", "ekspresi": "datar" }] }
      ]
    },
    {
      "id": "a04", "latar": "gang-malam", "suasana": "malam", "cuaca": "petir", "musik": "tegang",
      "pemain": [{ "karakter": "raka", "posisi": "tengah" }],
      "shot": [
        { "kamera": "dekat:raka",
          "dialog": { "karakter": "raka", "teks": "Kunci rumah Nenek! Lu nangis tiga hari!", "emosi": "frustrated", "gaya": "shouting", "tekanan": ["Kunci"] },
          "aksi": [{ "karakter": "raka", "gerakan": "menunjuk", "ekspresi": "marah" }] },
        { "kamera": "lebar", "gerak_kamera": "maju-pelan",
          "dialog": { "karakter": "raka", "teks": "Bim... siapa yang duduk di sebelah lu?", "emosi": "scared", "gaya": "whispering", "tekanan": ["siapa"] },
          "aksi": [{ "karakter": "raka", "gerakan": "kaget", "ekspresi": "takut", "pada": "kata:siapa" }] }
      ]
    },
    {
      "id": "a05", "latar": "ruang-tamu", "suasana": "mencekam", "cuaca": "petir", "musik": "horor",
      "pemain": [{ "karakter": "bimo", "posisi": "sofa-kiri" }, { "karakter": "raka", "posisi": "sofa-kanan" }],
      "shot": [
        { "kamera": "dekat:bimo",
          "dialog": { "karakter": "bimo", "teks": "Rak... tadi lu masuk lewat mana?", "emosi": "scared", "gaya": "nervous", "tekanan": ["lewat mana"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "duduk", "ekspresi": "takut" }, { "karakter": "raka", "gerakan": "duduk", "ekspresi": "datar" }] },
        { "kamera": "bahu:bimo", "gerak_kamera": "maju-pelan",
          "dialog": { "karakter": "raka", "teks": "Gue nggak masuk, Bim. Gue sudah di sini sebelum lu pulang.", "emosi": "mischievous", "gaya": "whispering", "tekanan": ["sudah di sini"] },
          "aksi": [{ "karakter": "raka", "ekspresi": "sinis" }] },
        { "kamera": "detail:surat",
          "dialog": { "karakter": "bimo", "teks": "Yang duduk di sebelahmu... bukan Raka.", "emosi": "scared", "gaya": "whispering", "tekanan": ["bukan Raka"] },
          "aksi": [{ "karakter": "bimo", "ekspresi": "takut", "properti": "surat" }] },
        { "kamera": "berdua", "durasi": 2,
          "aksi": [{ "karakter": "bimo", "gerakan": "kaget", "ekspresi": "panik" }, { "karakter": "raka", "gerakan": "diam", "ekspresi": "senang" }],
          "efek": ["petir", "gelap"], "sfx": [{ "id": "deg" }] }
      ]
    }
  ],
  "akhir": { "jenis": "terpotong", "teks": "BERSAMBUNG" }
}
```

## Yang disampaikan ke pemilik

Tunjukkan dialognya saja, bukan JSON. Tanyakan juga: "Apakah seramnya sudah pas, atau terlalu seram?"

Berikutnya: panduan `periksa-naskah`.
