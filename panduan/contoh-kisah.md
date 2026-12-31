# Contoh naskah kisah hidup dengan kilas balik

Baca ini sebelum menulis cerita hidup, cerita nyata, atau adegan kenangan: satu naskah lengkap episode 2 yang lolos pemeriksaan, dengan alasan tiap bagian.

Tiru **susunannya**, jangan ceritanya. Harunya datang dari perbuatan kecil, bukan dari kata "sedih".

## Yang sudah terjadi di episode 1

Ini jawaban `ingat_cerita` sebelum episode 2 ditulis:

- Adegan `a02`, tempat `gang-siang`: Nek Ipah memberi Bimo kunci rumah sebelum Bimo merantau. Tokohnya `bimo` dan `nek-ipah`.
- Pertanyaan terbuka `g1`: "Apakah Bimo berani pulang?"

## Ceritanya

Tiga tahun kemudian Bimo pulang dengan dompet kosong dan kunci itu. Ia takut kuncinya tidak cocok lagi. Kuncinya masih cocok, tetapi rumahnya sudah dijual.

## Mengapa berhasil

| Bagian | Yang dilakukan | Shot |
|---|---|---|
| Pancingan | Angka yang menyakitkan dan dompet kosong | a01 shot 1 |
| Menjawab yang lama | `g1` terjawab: Bimo pulang | a01 |
| Benda membuka kenangan | Kunci di tangan, lalu masuk ke kilas balik | a01 shot 5 |
| Kilas balik sungguhan | Menunjuk episode 1 adegan `a02`, dengan tempat dan tokoh yang sama | a02 |
| Janji yang gagal | "Pulang kalau sudah sukses" menjelaskan rasa malunya | a02 shot 3 |
| Jeda sebelum kabar buruk | Raka diam 1.5 detik | a03 shot 3 |
| Kabar buruk, lalu kasih sayang | Rumah dijual, tetapi kuncinya tidak boleh diganti | a03 shot 5-8 |
| Menggantung | Pertanyaan baru: di mana Nenek sekarang? | a03 shot 10-11 |

## Naskah lengkap

```json
{
  "episode": 2, "judul": "Kunci yang Tidak Pernah Diganti", "latar_default": "gang-malam",
  "adegan": [
    {
      "id": "a01", "latar": "gang-malam", "suasana": "malam", "cuaca": "gerimis", "musik": "sedih",
      "pemain": [{ "karakter": "bimo", "posisi": "kiri" }],
      "shot": [
        { "kamera": "detail:dompet", "gerak_kamera": "maju-pelan",
          "dialog": { "karakter": "narrator", "teks": "Tiga tahun di kota. Sisa uangnya cukup untuk satu gorengan.", "emosi": "disappointed", "gaya": "cinematic_narration", "tekanan": ["satu gorengan"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "diam", "ekspresi": "sedih", "properti": "dompet" }],
          "sfx": [{ "id": "plop" }] },
        { "kamera": "dekat:bimo",
          "dialog": { "karakter": "bimo", "teks": "Pulang bawa apa, Bim? Bawa malu.", "emosi": "embarrassed", "gaya": "serious", "tekanan": ["malu"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "garuk-kepala", "ekspresi": "malu" }] },
        { "kamera": "lebar", "gerak_kamera": "mundur-pelan",
          "dialog": { "karakter": "narrator", "teks": "Rumah Nenek tinggal sepuluh langkah. Kakinya baru berani tiga.", "emosi": "sad", "gaya": "cinematic_narration", "tekanan": ["tiga"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "jalan", "ekspresi": "sedih", "ke": "tengah" }] },
        { "kamera": "rendah", "durasi": 1.5,
          "aksi": [{ "karakter": "bimo", "gerakan": "diam", "ekspresi": "takut" }] },
        { "kamera": "detail:kunci", "gerak_kamera": "maju-pelan",
          "dialog": { "karakter": "bimo", "teks": "Tapi Nenek pernah kasih gue ini.", "emosi": "curious", "gaya": "relaxed", "tekanan": ["ini"] },
          "aksi": [{ "karakter": "bimo", "ekspresi": "sedih", "properti": "kunci" }] }
      ]
    },
    {
      "id": "a02", "latar": "gang-siang", "suasana": "senja", "cuaca": "berangin", "musik": "sedih",
      "kilas_balik": { "episode": 1, "adegan": "a02" },
      "pemain": [{ "karakter": "bimo", "posisi": "kiri" }, { "karakter": "nek-ipah", "posisi": "tengah" }],
      "shot": [
        { "kamera": "berdua",
          "dialog": { "karakter": "nek-ipah", "teks": "Kalau kota galak sama kamu, pulang, ya.", "emosi": "happy", "gaya": "relaxed", "tekanan": ["pulang"] },
          "aksi": [{ "karakter": "nek-ipah", "gerakan": "bicara", "ekspresi": "senang" }, { "karakter": "bimo", "ekspresi": "malu", "pada": "akhir" }] },
        { "kamera": "dekat:nek-ipah", "gerak_kamera": "maju-pelan",
          "dialog": { "karakter": "nek-ipah", "teks": "Pintu Nenek tidak akan pernah ganti kunci.", "emosi": "confident", "gaya": "serious", "tekanan": ["tidak akan pernah"] },
          "aksi": [{ "karakter": "nek-ipah", "ekspresi": "senang", "properti": "kunci" }] },
        { "kamera": "bahu:nek-ipah",
          "dialog": { "karakter": "bimo", "teks": "Bimo pulangnya kalau sudah sukses, Nek!", "emosi": "excited", "gaya": "energetic", "tekanan": ["sudah sukses"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "menunjuk", "ekspresi": "senang" }] }
      ]
    },
    {
      "id": "a03", "latar": "gang-malam", "suasana": "malam", "cuaca": "gerimis", "musik": "sedih",
      "pemain": [{ "karakter": "bimo", "posisi": "tengah" }, { "karakter": "raka", "posisi": "tiang" }],
      "shot": [
        { "kamera": "lebar",
          "dialog": { "karakter": "raka", "teks": "Bim? Itu beneran lu?", "emosi": "surprised", "gaya": "energetic", "tekanan": ["beneran"] },
          "aksi": [{ "karakter": "raka", "gerakan": "jalan", "ekspresi": "senang", "ke": "kiri" }, { "karakter": "bimo", "gerakan": "kaget", "ekspresi": "malu" }] },
        { "kamera": "dekat:bimo",
          "dialog": { "karakter": "bimo", "teks": "Kuncinya masih cocok nggak, Rak?", "emosi": "nervous", "gaya": "whispering", "tekanan": ["masih cocok"] },
          "aksi": [{ "karakter": "bimo", "ekspresi": "takut", "properti": "kunci" }] },
        { "kamera": "berdua", "durasi": 1.5,
          "aksi": [{ "karakter": "raka", "gerakan": "garuk-kepala", "ekspresi": "sedih" }, { "karakter": "bimo", "ekspresi": "takut" }] },
        { "kamera": "bahu:bimo",
          "dialog": { "karakter": "raka", "teks": "Nenek nunggu lu tiap magrib, Bim. Dua tahun.", "emosi": "sad", "gaya": "serious", "tekanan": ["tiap magrib"] },
          "aksi": [{ "karakter": "raka", "gerakan": "bicara", "ekspresi": "sedih" }] },
        { "kamera": "dekat:raka",
          "dialog": { "karakter": "raka", "teks": "Rumah itu sudah dijual. Setahun lalu.", "emosi": "disappointed", "gaya": "serious", "tekanan": ["dijual"] },
          "aksi": [{ "karakter": "raka", "ekspresi": "sedih" }, { "karakter": "bimo", "gerakan": "kaget", "ekspresi": "panik", "pada": "kata:dijual" }],
          "sfx": [{ "id": "deg", "pada": "kata:dijual" }] },
        { "kamera": "sangat-dekat:bimo",
          "dialog": { "karakter": "bimo", "teks": "Dijual? Terus kunci ini buat apa?", "emosi": "scared", "gaya": "crying", "tekanan": ["buat apa"] },
          "aksi": [{ "karakter": "bimo", "ekspresi": "sedih" }] },
        { "kamera": "berdua",
          "dialog": { "karakter": "raka", "teks": "Nenek cuma minta satu syarat ke pembelinya.", "emosi": "confident", "gaya": "serious", "tekanan": ["satu syarat"] },
          "aksi": [{ "karakter": "raka", "gerakan": "menunjuk", "ekspresi": "datar" }, { "karakter": "bimo", "gerakan": "diam", "ekspresi": "sedih" }] },
        { "kamera": "dekat:raka", "gerak_kamera": "maju-pelan",
          "dialog": { "karakter": "raka", "teks": "Kuncinya jangan diganti. Cucu saya belum pulang.", "emosi": "sad", "gaya": "dramatic", "tekanan": ["belum pulang"] },
          "aksi": [{ "karakter": "raka", "ekspresi": "sedih" }] },
        { "kamera": "atas", "durasi": 2,
          "aksi": [{ "karakter": "bimo", "gerakan": "bersandar", "ekspresi": "sedih" }] },
        { "kamera": "bahu:raka",
          "dialog": { "karakter": "bimo", "teks": "Terus... sekarang Nenek tinggal di mana?", "emosi": "scared", "gaya": "crying", "tekanan": ["di mana"] },
          "aksi": [{ "karakter": "bimo", "ekspresi": "takut" }] },
        { "kamera": "sangat-dekat:raka", "durasi": 1.5,
          "aksi": [{ "karakter": "raka", "gerakan": "diam", "ekspresi": "sedih" }] }
      ]
    }
  ],
  "akhir": { "jenis": "pertanyaan", "teks": "BERSAMBUNG" }
}
```

## Bila kisahnya nyata

Ganti nama orang, tempat, dan pekerjaan. Jangan menuduh orang sungguhan. Tanyakan pemilik: "Bagian mana yang harus disamarkan?"

## Yang disampaikan ke pemilik

Tunjukkan dialognya saja, bukan JSON. Sebutkan bahwa adegan a02 adalah kenangan dari episode 1.

Berikutnya: panduan `periksa-naskah`.
