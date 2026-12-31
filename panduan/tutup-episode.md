# Menutup episode

Baca ini setelah video akhir selesai: cara mencatat kejadian supaya episode berikutnya menyambung.

Catatan ini adalah satu-satunya ingatan cerita. Yang tidak dicatat akan terlupakan. Episode yang sudah ditutup tidak bisa diubah lagi.

## Langkah

1. Beri tahu pemilik letak video akhirnya.
2. Baca lagi naskah episode ini, adegan demi adegan.
3. Isi catatan menurut tabel.
4. Panggil `tutup_episode`.

| Isi | Cara mengisi | Contoh |
|---|---|---|
| `ringkasan` | Dua kalimat: masalahnya, dan bagaimana berakhir | "Bimo pulang dengan kunci lama. Rumahnya ternyata sudah dijual." |
| `kejadian` | Satu isi per kejadian penting. `adegan` diambil dari naskah | adegan `a02`, tokoh `bimo` dan `nek-ipah`, barang "kunci" |
| `faktaTokoh` | Hal baru yang tetap benar selamanya | "takut gelap" |
| `keadaanTokoh` | Keadaan di detik terakhir | "berdiri di gang, memegang kunci" |
| `dijawab` | Id pertanyaan lama yang jawabannya sudah muncul | `["g1"]` |
| `memajukan` | Id pertanyaan lama yang baru terjawab sebagian | id dan kemajuannya |
| `gantungBaru` | Pertanyaan baru di akhir episode | id baru, pertanyaan, episode yang akan menjawab |

Id pertanyaan lama ada di jawaban `status_serial`, bagian `pertanyaan_menggantung`.

Panggil `tutup_episode`:

```json
{
  "episode": 2,
  "ringkasan": "Bimo pulang membawa kunci rumah Nek Ipah. Rumah itu ternyata sudah dijual, tetapi kuncinya tidak boleh diganti.",
  "kejadian": [
    { "adegan": "a01", "isi": "Bimo pulang dengan dompet kosong setelah tiga tahun", "tokoh": ["bimo"], "barang": ["dompet", "kunci"] },
    { "adegan": "a03", "isi": "Raka memberi tahu bahwa rumah Nek Ipah sudah dijual setahun lalu", "tokoh": ["bimo", "raka"], "barang": ["kunci"] }
  ],
  "faktaTokoh": [{ "id": "bimo", "isi": ["merantau tiga tahun", "menyimpan kunci rumah Nek Ipah"] }],
  "keadaanTokoh": [{ "id": "bimo", "isi": "menangis di gang, belum tahu di mana Nek Ipah" }],
  "dijawab": ["g1"],
  "gantungBaru": [{ "id": "g2", "pertanyaan": "Di mana Nek Ipah tinggal sekarang?", "rencanaEpisode": 3 }]
}
```

## Aturan yang ditolak bila dilanggar

- Bukan episode terakhir: `gantungBaru` wajib berisi minimal satu pertanyaan.
- Episode terakhir: `gantungBaru` harus kosong, dan semua pertanyaan lama masuk `dijawab`.
- Ada pertanyaan lama: isi `dijawab` atau `memajukan` minimal satu.
- Id pertanyaan baru belum pernah dipakai: `g1`, `g2`, `g3`, dan seterusnya.

**Salah:** "Episode berjalan lancar." Itu bukan kejadian.
**Benar:** "Raka menyembunyikan surat Nek Ipah di saku kemejanya." Episode berikutnya bisa memakainya.

## Daftar periksa

- [ ] Setiap adegan penting punya satu kejadian.
- [ ] Tokoh dan barang di kejadian itu tertulis.
- [ ] Pertanyaan yang sudah terjawab masuk `dijawab`.
- [ ] Pertanyaan di akhir video masuk `gantungBaru`.

Berikutnya: panduan `kilas-balik` untuk episode selanjutnya.
