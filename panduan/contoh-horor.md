# Contoh naskah horor saat hujan

Baca ini sebelum menulis episode horor: satu naskah lengkap episode 1 yang lolos pemeriksaan, dengan alasan tiap bagian.

Tiru **susunannya**, jangan ceritanya. Takutnya datang dari sesuatu yang tidak cocok, bukan dari darah atau jeritan.

## Ceritanya

Malam hujan. Bimo menemukan dompet Raka di depan pintu, basah kuyup. Raka duduk di sebelahnya, tetapi bajunya kering. Lalu terdengar ketukan, dan yang berdiri di luar juga Raka.

## Mengapa berhasil

| Bagian | Yang dilakukan | Shot |
|---|---|---|
| Pancingan | Dua hal yang tidak cocok: dompet basah, baju kering | a01 shot 1 |
| Alasan yang masuk akal | Raka di dalam menjawab terlalu tenang | a01 shot 2 |
| Kebiasaan kecil | "Selalu tiga kali" membuat kita percaya Raka ada di luar | a01 shot 5 |
| Bukti dengan gambar | Kita melihat Raka kedua, tidak hanya diceritakan | a02 |
| Hening sebelum kejut | Adegan a03 tanpa musik, dimulai dengan 2 detik tanpa dialog | a03 shot 1 |
| Tokoh yang bertindak | Bimo sendiri yang membuat ujian. Yang palsu justru menghalangi | a03 shot 4-6 |
| Kejutan terakhir | Benda di awal kembali dengan arti baru: yang basah dan yang kering | a05 shot 3 |
| Menggantung | Bimo terjebak, dan kita tidak tahu siapa yang duduk di situ | a05 shot 4 |

Perhatikan juga:

- Semua terjadi dalam satu malam, jadi cuacanya hanya memburuk: `hujan`, lalu `petir`. Tidak bolak-balik.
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
        { "kamera": "detail:dompet", "gerak_kamera": "maju-pelan",
          "dialog": { "karakter": "bimo", "teks": "Dompet lu basah, Rak. Kok baju lu kering?", "emosi": "scared", "gaya": "whispering", "tekanan": ["kering"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "duduk", "ekspresi": "takut", "properti": "dompet" }, { "karakter": "raka", "gerakan": "duduk", "ekspresi": "datar" }],
          "sfx": [{ "id": "deg", "pada": "kata:kering" }] },
        { "kamera": "berdua",
          "dialog": { "karakter": "raka", "teks": "Mungkin jatuh tadi sore. Nggak usah dipikirin, Bim.", "emosi": "confident", "gaya": "relaxed", "tekanan": ["Nggak usah dipikirin"] },
          "aksi": [{ "karakter": "raka", "gerakan": "diam", "ekspresi": "datar" }, { "karakter": "bimo", "gerakan": "menoleh", "ekspresi": "takut", "pada": "akhir" }] },
        { "kamera": "dekat:bimo",
          "dialog": { "karakter": "bimo", "teks": "Tadi sore kita berdua di rumah terus.", "emosi": "nervous", "gaya": "serious", "tekanan": ["di rumah terus"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "bicara", "ekspresi": "takut" }] },
        { "kamera": "lebar", "durasi": 1.5,
          "aksi": [{ "karakter": "bimo", "gerakan": "kaget", "ekspresi": "panik" }, { "karakter": "raka", "gerakan": "diam", "ekspresi": "datar" }],
          "sfx": [{ "id": "ketuk-pintu" }] },
        { "kamera": "sangat-dekat:bimo",
          "dialog": { "karakter": "bimo", "teks": "Tiga kali. Raka kalau ngetuk selalu tiga kali.", "emosi": "scared", "gaya": "whispering", "tekanan": ["selalu tiga kali"] },
          "aksi": [{ "karakter": "bimo", "ekspresi": "takut" }] }
      ]
    },
    {
      "id": "a02", "latar": "gang-malam", "suasana": "malam", "cuaca": "hujan", "musik": "horor",
      "pemain": [{ "karakter": "raka", "posisi": "tengah" }],
      "shot": [
        { "kamera": "rendah", "gerak_kamera": "maju-pelan",
          "dialog": { "karakter": "raka", "teks": "Bim, buka! Dompet gue jatuh di depan pintu lu!", "emosi": "nervous", "gaya": "shouting", "tekanan": ["Dompet gue"] },
          "aksi": [{ "karakter": "raka", "gerakan": "gemetar", "ekspresi": "panik" }] }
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
        { "kamera": "berdua",
          "dialog": { "karakter": "bimo", "teks": "Suara bisa ditiru, Rak. Kenangan nggak bisa.", "emosi": "nervous", "gaya": "serious", "tekanan": ["Kenangan"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "berdiri", "ekspresi": "takut" }, { "karakter": "raka", "ekspresi": "sinis", "pada": "kata:Kenangan" }] },
        { "kamera": "dekat:raka",
          "dialog": { "karakter": "raka", "teks": "Buat apa ditanya? Gue kan sudah di sini.", "emosi": "sarcastic", "gaya": "whispering", "tekanan": ["sudah di sini"] },
          "aksi": [{ "karakter": "raka", "gerakan": "menunjuk", "ekspresi": "sinis" }] },
        { "kamera": "rendah",
          "dialog": { "karakter": "bimo", "teks": "Raka! Waktu kelas tiga, apa yang gue curi?", "emosi": "nervous", "gaya": "shouting", "tekanan": ["gue curi"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "bicara", "ekspresi": "panik" }, { "karakter": "raka", "ekspresi": "marah", "pada": "akhir" }] }
      ]
    },
    {
      "id": "a04", "latar": "gang-malam", "suasana": "malam", "cuaca": "petir", "musik": "tegang",
      "pemain": [{ "karakter": "raka", "posisi": "tengah" }],
      "shot": [
        { "kamera": "dekat:raka",
          "dialog": { "karakter": "raka", "teks": "Mangga Pak RT! Lu nangis tiga hari!", "emosi": "frustrated", "gaya": "shouting", "tekanan": ["Mangga"] },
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
        { "kamera": "detail:dompet",
          "dialog": { "karakter": "bimo", "teks": "Raka yang asli basah kuyup. Terus... yang kering ini siapa?", "emosi": "scared", "gaya": "whispering", "tekanan": ["yang kering"] },
          "aksi": [{ "karakter": "bimo", "ekspresi": "takut", "properti": "dompet" }] },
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
