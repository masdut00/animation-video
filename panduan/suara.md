# Menulis untuk suara dan merekamnya

Baca ini saat mengisi `emosi` dan `gaya`, dan sebelum memanggil `buat_suara`: cara menulis angka, singkatan, tawa, jeda, dan cara memakai kredit dengan izin pemilik.

## Bagian 1: menulis dialog

### Emosi dan gaya

`emosi` = apa yang dirasakan. `gaya` = cara mengucapkannya. Isi keduanya di setiap baris.

| Keadaan | `emosi` | `gaya` |
|---|---|---|
| Panik lucu | `nervous` | `cartoon_exaggerated` |
| Menyindir datar | `sarcastic` | `relaxed` |
| Mengaku salah | `embarrassed` | `funny` |
| Bisik takut | `scared` | `whispering` |
| Memanggil dari jauh | `nervous` | `shouting` |
| Marah tertahan | `frustrated` | `serious` |
| Menangis | `sad` | `crying` |
| Orang tua yang hangat | `happy` | `relaxed` |
| Membuka rahasia | `mischievous` | `dramatic` |
| Narator | `curious` atau `sad` | `cinematic_narration` |
| Menjelaskan (edukasi) | `confident` | `playful` |

- Pakai minimal 4 emosi berbeda dalam satu episode.
- Ganti emosi saat keadaan berubah, bukan bergantian tanpa alasan.
- Jangan menulis tanda seperti `[tertawa]` atau `(berbisik)` di `teks`. Itu akan tampil di subtitle. Pakai `gaya`.

### Angka, singkatan, dan bunyi

| Hal | Salah | Benar |
|---|---|---|
| Angka | "Rp50.000" | "lima puluh ribu" |
| Jam | "Jam 19.30" | "jam setengah delapan malam" |
| Tahun | "Th. 1998" | "tahun sembilan delapan" |
| Singkatan | "dgn", "yg", "tdk" | "dengan", "yang", "nggak" |
| Huruf dieja | "KTP" | "ka-te-pe" bila terbaca salah, selain itu "KTP" |
| Tawa | "wkwkwk", "[tertawa]" | "Hahaha!" dengan `"gaya": "laughing"` |
| Tangis | "hiks hiks" | kalimat biasa dengan `"gaya": "crying"` |
| Ragu | "hmmmmmmm" | "Hmm..." |
| Teriak | "TOLONGGGG" | "Tolong!" dengan `"gaya": "shouting"` |

### Jeda

- Titik dan koma memberi jeda pendek: "Sepedanya hilang. Lagi."
- Tiga titik memberi ragu: "Itu... bukan gue."
- Jeda lebih dari satu detik: jangan ditulis di teks. Buat shot tanpa dialog dengan `"durasi": 1.5`.

### Tekanan

`tekanan` memberi warna pada subtitle. Pilih satu kata atau frasa pendek yang **persis sama** dengan yang ada di `teks`.

```json
{
  "kamera": "dekat:raka",
  "dialog": { "karakter": "raka", "teks": "Itu... bukan suara gue, Bim.", "emosi": "scared", "gaya": "whispering", "tekanan": ["bukan suara gue"] },
  "aksi": [{ "karakter": "raka", "gerakan": "diam", "ekspresi": "takut" }, { "karakter": "bimo", "ekspresi": "takut", "pada": "akhir" }]
}
```

## Bagian 2: merekam

Suara memakai kredit ElevenLabs milik pemilik. **Pemilik harus tahu jumlahnya sebelum rekaman dimulai.**

1. Pastikan naskah sudah disetujui.
2. Minta rencana. Ini belum memakai kredit. Panggil `buat_suara`:

```json
{ "episode": 1 }
```

3. Baca `huruf` di jawabannya. Jangan menghitung sendiri, karena tanda emosi ikut dihitung. Satu huruf sama dengan satu kredit.
4. Katakan kepada pemilik: "Suara episode 1 ada 15 baris dan memakai sekitar 950 kredit ElevenLabs. Boleh dibuat sekarang?" Pakai angka dari jawaban.
5. **Berhenti dan tunggu jawabannya.** Persetujuan naskah bukan izin memakai kredit.
6. Setelah pemilik setuju, panggil `buat_suara` dengan angka yang sama:

```json
{ "episode": 1, "konfirmasi_huruf": 950 }
```

7. Jawabannya berisi `tugas`? Rekaman sudah dimulai. Tidak ada `tugas`? Belum ada yang direkam: baca `pesan`.
8. Panggil `cek_tugas` sampai `status` berisi `selesai` atau `gagal`.

### Satu konfirmasi, satu rekaman

| Panggilan `buat_suara` | Yang terjadi |
|---|---|
| Tanpa `konfirmasi_huruf` | Hanya rencana dan jumlah huruf. Tidak merekam |
| Dengan `konfirmasi_huruf` | Merekam satu kali |

- Jangan pernah mengulang panggilan `buat_suara` yang sudah berisi `konfirmasi_huruf`.
- Tidak tahu apakah rekaman sudah jalan? Panggil `status_serial`.
- Jawaban "Konfirmasi rekam ulang ini sudah terpakai" bukan kegagalan. Rekaman barunya biasanya sudah ada. Jangan langsung meminta rencana baru: tanyakan dulu apakah pemilik masih ingin merekam lagi.
- Setiap rekaman berikutnya butuh rencana baru, pertanyaan baru, dan jawaban baru dari pemilik.

### Bila satu baris kurang bagus

1. Tanyakan baris mana dan apa yang kurang: terlalu cepat, terlalu datar, atau salah ucap.
2. Salah ucap: ubah teksnya dengan `simpan_naskah`, misalnya ejaannya. Emosi kurang: ubah `emosi` atau `gaya`.
3. Teks dan emosi sudah benar, hanya ingin pengambilan lain? Panggil `buat_suara`:

```json
{ "episode": 1, "ulang": ["a01-s02"] }
```

4. Jawabannya berisi biaya baru. Tanyakan lagi ke pemilik dan **tunggu**. Setelah setuju, kirim panggilan yang sama ditambah `konfirmasi_huruf` dengan angka itu, satu kali.
5. Mau pengambilan lain lagi? Mulai lagi dari nomor 3: rencana baru, pertanyaan baru, jawaban baru.

`a01-s02` berarti adegan `a01`, shot ke-2. Naskahnya baru diubah? Panggil `buat_suara` tanpa `ulang` dulu untuk melihat id yang sekarang. Rekaman lama tetap dipakai sampai yang baru jadi.

### Bila pemilik keberatan dengan biayanya

Pendekkan dialog dengan `simpan_naskah`. Hanya baris yang teks, `emosi`, `gaya`, atau suaranya berubah yang direkam lagi. Memindah, menyisipkan, atau menghapus shot tidak memakai kredit, begitu juga mengembalikan kalimat yang pernah direkam di episode ini.

## Daftar periksa

- [ ] Setiap baris punya `emosi` dan `gaya`.
- [ ] Tidak ada angka, simbol, atau singkatan yang sulit dibaca.
- [ ] Tidak ada tanda kurung di `teks`.
- [ ] Setiap `tekanan` ada di teksnya.
- [ ] Pemilik tahu jumlah kredit dan sudah menjawab boleh.
- [ ] Panggilan dengan `konfirmasi_huruf` hanya dikirim satu kali.

Berikutnya: sebelum menyimpan naskah, panduan `periksa-naskah`. Sesudah suara jadi, panggil `buka_preview`.
