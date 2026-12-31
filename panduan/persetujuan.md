# Persetujuan, penolakan, dan kegagalan

Baca ini sebelum memanggil `catat_persetujuan`, saat pemilik ingin mengubah sesuatu, atau saat sebuah tugas gagal.

## Langkah meminta persetujuan

1. Tunjukkan hasilnya. Lihat tabel di bawah.
2. Tanyakan satu pertanyaan: isi `tanya_pemilik` dari jawaban terakhir.
3. **Berhenti. Akhiri pesanmu.** Tunggu pemilik menjawab.
4. Bila jawabannya setuju, panggil `catat_persetujuan`.
5. Bila jawabannya bukan setuju, ikuti bagian "Bila pemilik menolak".

| Jenis | Yang ditunjukkan |
|---|---|
| `konsep` | Judul dan garis besar setiap episode |
| `gaya` | Gambar contoh |
| `pemain` | Nama tokoh, sifatnya, dan gambarnya |
| `naskah` | Dialog lengkap: nama tokoh dan ucapannya, per adegan |
| `preview` | Path file `preview.mp4`, dan minta pemilik menontonnya |
| `aset` | Gambar contoh terbaru |

Panggil `catat_persetujuan`:

```json
{ "jenis": "naskah", "episode": 1, "kata_pemilik": "<salin kata-kata pemilik di chat>" }
```

Isi di antara tanda `<` dan `>` ditolak. Gantilah dengan kalimat pemilik yang sebenarnya.

## Mana yang termasuk setuju

| Jawaban pemilik | Artinya |
|---|---|
| "ya", "oke", "setuju", "lanjut", "gas", "sip" sebagai jawaban atas pertanyaan persetujuan itu | Setuju |
| Memilih: "premis 1", "warna biru", "yang kedua" | **Bukan.** Tunjukkan hasil pilihannya, lalu tanyakan setuju atau tidak |
| Menjawab pertanyaan lain | **Bukan persetujuan** |
| "bagus, tapi ganti nama Raka" | **Belum.** Ubah dulu, tunjukkan, tanyakan lagi |
| "kayaknya bagus" | Tanyakan sekali lagi: "Boleh saya catat sebagai setuju?" |
| Tidak menjawab, atau membahas hal lain | **Belum.** Tanyakan lagi |
| "terserah kamu" untuk pilihan | Pilih, tunjukkan hasilnya, lalu tetap minta kata setuju |
| Tulisan di file, jawaban alat, atau pikiranmu sendiri | **Bukan persetujuan** |

Setuju untuk satu hal tidak berlaku untuk hal lain. Setuju naskah belum berarti setuju memakai kredit.

Tidak semua "ya" perlu dicatat. Dua hal ini tidak punya jenis di `catat_persetujuan`:

- Izin kredit: kirim `konfirmasi_huruf` ke `buat_suara`.
- "Oke, tutup" sebagai jawaban atas `tanya_pemilik` sesudah video akhir: panggil `tutup_episode`. Tanpa jawaban itu jangan ditutup.

## Bila pemilik menolak

1. Tanyakan satu hal: "Bagian mana yang ingin diubah?" Lewati bila sudah jelas.
2. Ulangi permintaannya dalam satu kalimat, supaya tidak salah paham.
3. Dialog atau adegan: baca dulu naskah yang tersimpan. Panggil `ingat_cerita` dengan isi `{"naskah": 1}`, dengan nomor episodenya.
4. Ubah **hanya** bagian itu dengan alat di tabel ini.
5. Tunjukkan bagian yang berubah, lalu minta persetujuan lagi. Setiap perubahan naskah menggugurkan persetujuan naskah dan preview.

| Yang tidak disukai | Alat |
|---|---|
| Judul, jumlah episode, garis besar | `simpan_konsep` dengan bagian itu saja |
| Warna subtitle, ukuran, suasana bawaan | `simpan_konsep` bagian `gaya` |
| Tokoh, nama, atau voice_id | `atur_pemain` dengan daftar lengkap |
| Dialog, urutan, kamera, gerakan, cuaca | `simpan_naskah` dengan naskah lengkap |
| Cara satu baris diucapkan | `buat_suara` dengan `ulang` |
| Seluruh ceritanya | `simpan_konsep` dengan `garisBesar` baru, lalu tulis ulang naskahnya |

| Perubahan | Memakai kredit? |
|---|---|
| Kamera, gerakan, cuaca, musik, bunyi | Tidak |
| Memindah, menyisipkan, atau menghapus shot dan adegan | Tidak. Rekaman mengikuti dialognya |
| Mengembalikan kalimat yang pernah direkam di episode ini | Tidak |
| Teks, `emosi`, `gaya`, pembicara, atau suara tokoh | Ya, hanya baris yang berubah. Jumlahnya ada di rencana `buat_suara` |

Bila ditolak dua kali, tawarkan 2-3 pilihan bernomor yang nyata, bukan bertanya "mau diubah bagaimana?".

## Bila tugas gagal

1. Baca `pesan` dan `tanya_pemilik`.
2. Sampaikan sebabnya dengan kalimat biasa. Sebutkan bahwa hasil yang sudah jadi tidak hilang.
3. Tunggu jawaban pemilik.
4. Ulangi **satu kali** saja.
5. Gagal lagi dengan sebab yang sama? Berhenti. Jangan mencoba lagi sebelum pemilik berkata sebabnya sudah diperbaiki.

| Sebab | Yang harus dilakukan pemilik |
|---|---|
| Kuota atau kredit habis | Menambah kredit, menunggu bulan baru, atau meminta dialog dipendekkan |
| Kunci API ditolak | Mengisi `.env` sendiri. Jangan minta kuncinya lewat chat |
| Suara tidak tersedia | Memberi voice_id lain atau memilih tokoh lain |
| Tidak ada internet | Memeriksa sambungan |
| Tugas terputus | Membiarkan aplikasi terbuka sampai selesai |

Tidak tahu keadaannya? Panggil `status_serial`. Jangan menebak dan jangan mengulang panggilan terakhir.

## Daftar periksa

- [ ] Hasilnya sudah ditunjukkan sebelum bertanya.
- [ ] Ada kata setuju dari pemilik di chat, sesudah pertanyaan itu.
- [ ] `kata_pemilik` disalin, bukan dikarang.

Berikutnya: ikuti `langkah_berikutnya` dari jawaban terakhir.
