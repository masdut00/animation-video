# Contoh naskah lucu

Baca ini sebelum menulis episode lucu: satu naskah lengkap episode 1 yang lolos pemeriksaan, dengan alasan tiap bagian.

Tiru **susunannya**, jangan ceritanya. Tokoh, benda, dan lelucon harus milik cerita pemilik.

## Ceritanya

Bimo menemukan surat ancaman: "Aku tahu kamu yang memakannya!" Ia panik dan mengaku kepada Nek Ipah. Setiap pengakuannya membuka dosa makan yang lebih besar. Ternyata surat itu bukan untuk Bimo.

## Mengapa berhasil

| Bagian | Yang dilakukan | Shot |
|---|---|---|
| Pancingan | Detik pertama sudah ada ancaman dan benda | a01 shot 1 |
| Satu masalah | Semua adegan hanya tentang siapa yang makan | semua |
| Bibit | Raka berkata "mungkin salah alamat". Terdengar biasa, tetapi itulah jawabannya | a01 shot 3 |
| Jeda lucu | Diam 1.5 detik dengan bunyi jangkrik sebelum pengakuan | a01 shot 6 |
| Makin parah | Kerupuk, lalu rendang, lalu puding arisan | a02 |
| Berbalik | Si penyindir yang tenang ternyata pelakunya | a02 shot 8 |
| Lelucon kembali | "Lu makan apa?" ditanyakan Raka di awal, lalu dibalas Bimo di akhir | a01 shot 5, a02 shot 10 |
| Menggantung | Raka kabur, dan kita belum tahu apa yang ia makan | a02 shot 11 |

## Naskah lengkap

```json
{
  "episode": 1, "judul": "Siapa yang Memakannya?", "latar_default": "gang-siang",
  "adegan": [
    {
      "id": "a01", "latar": "gang-siang", "suasana": "siang", "cuaca": "cerah", "musik": "santai",
      "pemain": [{ "karakter": "bimo", "posisi": "kiri" }, { "karakter": "raka", "posisi": "kanan" }],
      "shot": [
        { "kamera": "detail:surat", "gerak_kamera": "maju-pelan",
          "dialog": { "karakter": "bimo", "teks": "Aku tahu... kamu yang memakannya!", "emosi": "scared", "gaya": "dramatic", "tekanan": ["memakannya"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "bicara", "ekspresi": "takut", "properti": "surat" }],
          "sfx": [{ "id": "deg", "pada": "kata:memakannya" }] },
        { "kamera": "dekat:bimo",
          "dialog": { "karakter": "bimo", "teks": "Rak, gue diancam! Suratnya ditempel di tiang ini!", "emosi": "nervous", "gaya": "cartoon_exaggerated", "tekanan": ["diancam"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "kaget", "ekspresi": "panik" }, { "karakter": "raka", "gerakan": "lipat-tangan", "ekspresi": "datar" }],
          "efek": ["garis-kejut"] },
        { "kamera": "berdua",
          "dialog": { "karakter": "raka", "teks": "Tenang. Nggak ada namanya. Mungkin salah alamat.", "emosi": "confident", "gaya": "relaxed", "tekanan": ["salah alamat"] },
          "aksi": [{ "karakter": "raka", "gerakan": "menunjuk", "ekspresi": "datar" }, { "karakter": "bimo", "gerakan": "garuk-kepala", "ekspresi": "malu", "pada": "akhir" }] },
        { "kamera": "bahu:raka",
          "dialog": { "karakter": "bimo", "teks": "Nggak mungkin! Tukang makan di gang ini cuma gue!", "emosi": "frustrated", "gaya": "energetic", "tekanan": ["cuma gue"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "bicara", "ekspresi": "panik" }] },
        { "kamera": "dekat:raka",
          "dialog": { "karakter": "raka", "teks": "Iya juga. Emang lu makan apa?", "emosi": "sarcastic", "gaya": "relaxed", "tekanan": ["makan apa"] },
          "aksi": [{ "karakter": "raka", "gerakan": "lipat-tangan", "ekspresi": "sinis" }] },
        { "kamera": "berdua", "durasi": 1.5,
          "aksi": [{ "karakter": "bimo", "gerakan": "garuk-kepala", "ekspresi": "malu" }, { "karakter": "raka", "ekspresi": "datar" }],
          "sfx": [{ "id": "jangkrik" }] },
        { "kamera": "dekat:bimo",
          "dialog": { "karakter": "bimo", "teks": "Kerupuk Nek Ipah. Dua... eh, dua kaleng.", "emosi": "embarrassed", "gaya": "funny", "tekanan": ["dua kaleng"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "bicara", "ekspresi": "malu" }, { "karakter": "raka", "gerakan": "kaget", "ekspresi": "panik", "pada": "kata:kaleng" }] },
        { "kamera": "lebar",
          "dialog": { "karakter": "bimo", "teks": "Gue harus ngaku duluan, biar hukumannya ringan!", "emosi": "nervous", "gaya": "energetic", "tekanan": ["ngaku"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "jalan", "ekspresi": "panik", "ke": "tengah" }, { "karakter": "raka", "ekspresi": "sinis" }],
          "sfx": [{ "id": "wus" }] }
      ]
    },
    {
      "id": "a02", "latar": "ruang-tamu", "suasana": "siang", "cuaca": "cerah", "musik": "tegang",
      "pemain": [{ "karakter": "bimo", "posisi": "kiri" }, { "karakter": "nek-ipah", "posisi": "sofa-kanan" }, { "karakter": "raka", "posisi": "kanan" }],
      "shot": [
        { "kamera": "lebar", "gerak_kamera": "maju-pelan",
          "dialog": { "karakter": "bimo", "teks": "Nek, ampun! Kerupuk Nenek, Bimo yang habisin!", "emosi": "scared", "gaya": "cartoon_exaggerated", "tekanan": ["ampun"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "bicara", "ekspresi": "panik" }, { "karakter": "nek-ipah", "gerakan": "duduk", "ekspresi": "datar" }, { "karakter": "raka", "gerakan": "bersandar", "ekspresi": "datar" }] },
        { "kamera": "dekat:nek-ipah",
          "dialog": { "karakter": "nek-ipah", "teks": "Lho, kerupuk? Nenek kira dihabiskan tikus.", "emosi": "confused", "gaya": "playful", "tekanan": ["tikus"] },
          "aksi": [{ "karakter": "nek-ipah", "ekspresi": "datar" }, { "karakter": "bimo", "ekspresi": "malu", "pada": "akhir" }] },
        { "kamera": "sangat-dekat:bimo",
          "dialog": { "karakter": "bimo", "teks": "Rendang Lebaran juga, Nek. Sama... puding arisan.", "emosi": "embarrassed", "gaya": "whispering", "tekanan": ["puding arisan"] },
          "aksi": [{ "karakter": "bimo", "ekspresi": "malu" }, { "karakter": "nek-ipah", "ekspresi": "marah", "pada": "kata:puding" }] },
        { "kamera": "dekat:raka",
          "dialog": { "karakter": "raka", "teks": "Bim, berhenti. Itu pengakuan apa daftar menu?", "emosi": "sarcastic", "gaya": "sarcastic", "tekanan": ["daftar menu"] },
          "aksi": [{ "karakter": "raka", "gerakan": "lipat-tangan", "ekspresi": "sinis" }] },
        { "kamera": "detail:surat",
          "dialog": { "karakter": "nek-ipah", "teks": "Sebentar. Surat ini bukan tulisan Nenek.", "emosi": "curious", "gaya": "serious", "tekanan": ["bukan"] },
          "aksi": [{ "karakter": "nek-ipah", "ekspresi": "datar", "properti": "surat" }],
          "sfx": [{ "id": "plop" }] },
        { "kamera": "rendah", "gerak_kamera": "maju-pelan", "durasi": 1.5,
          "aksi": [{ "karakter": "bimo", "ekspresi": "takut" }, { "karakter": "raka", "gerakan": "diam", "ekspresi": "takut" }] },
        { "kamera": "dekat:nek-ipah", "gerak_kamera": "maju-pelan",
          "dialog": { "karakter": "nek-ipah", "teks": "Di baliknya ada nama. Untuk... Raka.", "emosi": "mischievous", "gaya": "dramatic", "tekanan": ["Raka"] },
          "aksi": [{ "karakter": "nek-ipah", "ekspresi": "sinis" }] },
        { "kamera": "sangat-dekat:raka", "durasi": 1.5,
          "aksi": [{ "karakter": "raka", "gerakan": "kaget", "ekspresi": "panik" }],
          "efek": ["garis-kejut"], "sfx": [{ "id": "deg" }] },
        { "kamera": "bahu:raka",
          "dialog": { "karakter": "nek-ipah", "teks": "Pantas dari tadi kamu paling tenang, Nak.", "emosi": "mischievous", "gaya": "playful", "tekanan": ["paling tenang"] },
          "aksi": [{ "karakter": "nek-ipah", "gerakan": "menunjuk", "ekspresi": "sinis" }, { "karakter": "bimo", "gerakan": "tepuk-tangan", "ekspresi": "senang", "pada": "akhir" }] },
        { "kamera": "berdua",
          "dialog": { "karakter": "bimo", "teks": "Rak... emang lu makan apa?", "emosi": "curious", "gaya": "serious", "tekanan": ["makan apa"] },
          "aksi": [{ "karakter": "bimo", "gerakan": "lipat-tangan", "ekspresi": "sinis" }, { "karakter": "raka", "ekspresi": "malu" }] },
        { "kamera": "lebar", "durasi": 2,
          "aksi": [{ "karakter": "raka", "gerakan": "jalan", "ekspresi": "panik", "ke": "balik-pintu" }, { "karakter": "bimo", "gerakan": "menunjuk", "ekspresi": "marah" }],
          "sfx": [{ "id": "wus" }] }
      ]
    }
  ],
  "akhir": { "jenis": "pertanyaan", "teks": "BERSAMBUNG" }
}
```

## Yang disampaikan ke pemilik

Tunjukkan dialognya saja, bukan JSON. Lalu tanyakan: "Apakah naskah ini sudah setuju, atau ada dialog yang diubah?"

Berikutnya: panduan `periksa-naskah`.
