# Memilih tokoh dan tempat

Baca ini sebelum memanggil `atur_pemain`: cara memilih tokoh, mengganti nama, menambah anak atau kerabat, dan memakai rumah yang sama di semua cerita.

## Yang boleh dan tidak boleh berubah

| Hal | Boleh berubah? |
|---|---|
| Nama tokoh | Ya, bebas untuk setiap cerita |
| Id tokoh, misalnya `bimo` | Tidak. Naskah selalu memakai id |
| Rumah, gang, kendaraan, dan pemiliknya | Tidak. Semua cerita memakai dunia yang sama |
| Suara tokoh | Sekali dipilih, tetap sampai cerita tamat |

## Langkah

1. Panggil `daftar_pustaka` dengan isi `{"jenis": "karakter"}`. Baca `sifat` setiap tokoh, juga `gaya_bicara` dan `contoh_dialog` bila ada: di situ logat dan panggilannya.
2. Panggil `daftar_pustaka` dengan isi `{}`. Lihat daftar latar. Bila ada bagian `dunia`, di situ tertulis pemilik tiap rumah dan tetangganya.
3. Pilih 2-4 tokoh. Setiap tokoh harus punya tugas dalam cerita. Lihat tabel di bawah.
4. Tunjukkan gambar tokoh kepada pemilik dengan `contoh_gambar`, satu per satu.
5. Tawarkan susunan bernomor dan sebutkan saranmu. Tanyakan juga: "Ada nama yang ingin diganti?" Lalu tunggu.
6. Simpan dengan `atur_pemain`, lalu minta persetujuan.

| Tugas dalam cerita | Pilih tokoh yang sifatnya |
|---|---|
| Yang punya masalah | mudah panik, ceroboh, atau terlalu berani |
| Yang membantah atau menyindir | tenang, cerdas, atau curiga |
| Yang tahu rahasia | tua, ramah, jeli, atau pendiam |
| Yang bercerita di awal | tokoh bertanda `hanya_suara` |

Dua tokoh dengan sifat yang sama membuat dialog datar. Pilih yang berlawanan. 

Jangan selalu memakai Bimo, Raka, dan Nek Ipah. Bila ada di jawaban `daftar_pustaka`, pertimbangkan juga:

| Cerita tentang | Tokoh yang cocok |
|---|---|
| Keluarga di rumah | Pak Hadi (ayah), Bu Ratih (ibu), Mbah Karto (kakek), Sari dan Dimas (anak SD), Adik (balita) |
| Kampung dan tetangga | Pak Joko (ketua RT), Bu Yuyun, Mbak Wati, Pak Slamet (penjaga malam), Ustaz Salim |
| Warung, jalan, kos | Mang Ujang (Sunda), Bang Jali (ojek, Betawi), Mas Danu (Jawa), Bli Wayan (Bali) |
| Remaja | Laras, Bimo, Raka |
| Horor | Sosok, Narator Horor |

Ini nama, bukan id. Ambil id-nya dari `daftar_pustaka`. Nama yang tidak ada di jawabannya tidak bisa dipakai.

## Panggilan lengkap

Melihat satu tokoh, panggil `contoh_gambar`:

```json
{ "jenis": "karakter", "id": "bimo" }
```

Menyimpan pemain, panggil `atur_pemain`:

```json
{ "pemain": [{ "id": "bimo", "nama": "Joko" }, { "id": "raka" }, { "id": "nek-ipah", "nama": "Mbah Sri" }, { "id": "narrator" }] }
```

- Kirim **daftar lengkap** setiap kali. Tokoh yang tidak ditulis akan hilang dari daftar.
- `nama` hanya diisi bila pemilik ingin menggantinya.
- `suara` hanya diisi bila pemilik memberi voice_id dari akun ElevenLabs miliknya. Jangan mengarang voice_id.
- Sertakan narator bila akan dipakai.

**Benar:** nama diganti menjadi "Joko", naskah tetap menulis `"karakter": "bimo"`, dan dialog menyebut "Joko".

**Salah:** naskah menulis `"karakter": "joko"`. Id itu tidak ada, jadi naskah ditolak.

**Salah:** Raka tetap memanggil "Bim". Nama lama dan panggilan pendeknya harus hilang dari dialog, `tekanan`, judul, dan `akhir.teks`. Server tidak selalu menangkapnya, jadi cari sendiri di naskahmu sebelum mengirim.

### Mengganti pemain belakangan

- Tokoh atau suara berubah: persetujuan `pemain` gugur. Minta lagi.
- Nama berubah: ganti juga di naskah yang sudah tersimpan. Naskahnya berubah, jadi persetujuan `naskah` gugur juga.
- Tidak menulis `pemain_khusus` berarti tokoh tambahan yang lama **tetap ada**. Untuk menghapus semuanya, kirim `"pemain_khusus": []`.

## Tokoh tambahan

Butuh anak ketiga, paman, atau tetangga yang belum ada? Pakai `pemain_khusus`. Tokoh ini meniru satu tokoh dasar, lalu nama, warna, dan tingginya diganti.

Panggil `atur_pemain`:

```json
{
  "pemain": [{ "id": "bimo" }, { "id": "raka" }],
  "pemain_khusus": [{ "id": "adik-bimo", "dasar": "bimo", "nama": "Tono", "ubah": { "tinggi": 0.75, "warna": [{ "id": "baju", "isi": "#3366cc" }] } }]
}
```

- `id` adalah id baru: huruf kecil, angka, dan "-".
- `dasar` adalah id dari `daftar_pustaka`. Tokoh baru itu lalu dipakai di naskah dengan `id`-nya sendiri, seperti tokoh biasa.
- Isi `ubah` yang salah ditolak, dan jawabannya menyebut pilihan yang boleh.
- Ganti minimal warna baju **dan** tinggi atau rambut, supaya penonton tidak tertukar.
- Beri `suara` yang berbeda dari tokoh dasar bila keduanya muncul dalam satu adegan. Tanyakan voice_id-nya ke pemilik.
- Untuk tokoh yang sama sekali berbeda bentuknya, pakai panduan `aset-baru`.

## Tempat

- Pakai tempat yang sama untuk hal yang sama. Bila rumah Nek Ipah ada di satu latar, jangan pindahkan ke latar lain di episode berikutnya.
- Sebelum memakai rumah orang lain, periksa pemiliknya di `daftar_pustaka`.
- Satu episode cukup 1-3 tempat.

## Daftar periksa

- [ ] Semua id diambil dari `daftar_pustaka`.
- [ ] Ada 2-4 tokoh dengan sifat berbeda.
- [ ] Pemilik melihat gambarnya dan ditanya soal nama.
- [ ] Nama lama tidak dipakai lagi di dialog mana pun.
- [ ] Daftar yang dikirim lengkap, termasuk narator bila dipakai.
- [ ] Persetujuan dicatat dengan kata-kata pemilik.

Berikutnya: panduan `penulis-cerita`.
