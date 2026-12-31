---
name: pilih-pemain
description: Pakai saat memilih tokoh cerita, mengganti nama tokoh, mengganti suara tokoh, atau menambah anak dan kerabat. Menunjukkan gambar tokoh dan pilihan bernomor.
---

# Pilih pemain

1. Baca panduannya. Panggil `panduan`:

```json
{ "topik": "dunia-tokoh" }
```

2. Panggil `daftar_pustaka`:

```json
{ "jenis": "karakter" }
```

3. Pilih 2-4 tokoh yang sifatnya berlawanan dan cocok dengan garis besar.
4. Tunjukkan gambar setiap tokoh. Panggil `contoh_gambar`:

```json
{ "jenis": "karakter", "id": "bimo" }
```

5. Tawarkan susunan bernomor dan saranmu. Tanyakan juga apakah ada nama yang ingin diganti. **Berhenti dan tunggu.**
6. Simpan daftar **lengkap** dengan `atur_pemain`. Nama boleh berubah, id tidak boleh. Nama lama dan panggilan pendeknya tidak dipakai lagi di dialog mana pun.
7. Tanyakan persetujuan. Hanya setelah pemilik setuju di chat: `catat_persetujuan` jenis `pemain`, dengan kata-kata pemilik.

Jangan pernah meminta kunci API lewat chat.

Berikutnya: skill `buat-episode`.
