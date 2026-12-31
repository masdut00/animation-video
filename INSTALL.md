# Pemasangan (untuk AI agent)

Kerjakan di dalam folder clone. Satu clone = satu cerita. Jangan mendaftarkan server secara global (jangan pakai `agy mcp add` atau `claude mcp add`), dan jangan meminta atau menampilkan kunci API.

## 1. Periksa prasyarat

```
node --version      # v22.12.0 atau lebih baru
git --version
py -3 --version     # Windows. macOS/Linux: python3 --version  (3.10 atau lebih baru)
```

Belum ada? Windows: `winget install OpenJS.NodeJS.LTS`, `winget install Python.Python.3.12`, `winget install Git.Git`. Minta izin pemilik dulu, lalu buka terminal baru.

## 2. Pasang

Sudah berada di dalam folder clone (ada `install.mjs` di sini)? Lewati `git clone` dan `cd`, langsung jalankan `node install.mjs`.

```
git clone <alamat-repo> <nama-folder-cerita>
cd <nama-folder-cerita>
node install.mjs
```

Pilihan: `--dry-run` (hanya menampilkan rencana), `--tanpa-agy`, `--tanpa-claude`.

Yang dilakukan: `npm ci`, membuat `.venv` dan memasang `requirements.txt`, mengunduh browser Remotion, membuat `.env` bila belum ada, menulis `.agents/mcp_config.json` dan `.mcp.json` (path mutlak, diabaikan git), menyalin `skills/` ke `.agents/skills/` dan `.claude/skills/`, lalu menguji server.

## 3. Hasil yang diharapkan

Kode keluar 0, dengan baris seperti:

```
== Memasang paket Node (npm ci) ==
== Membuat .venv ==
== Memasang paket Python ==
== Mengunduh browser Remotion ==
Membuat .env dari .env.example
Mendaftarkan studio-animasi di ...
Skill dipasang: ...
Pemeriksaan diri: server menjawab dengan <jumlah> alat.
Langkah berikutnya:
```

Kode keluar 1 berarti belum lengkap: baca baris `GAGAL`.

Setelah itu minta pemilik mengisi `ELEVENLABS_API_KEY` di `.env` sendiri (izin kunci: Text to Speech dan Voices: Read; Voices: Write hanya untuk menambah suara dari Voice Library). Lalu agy atau Claude Code dibuka **di folder clone**, folder itu dipercaya (trust), dan server `studio-animasi` disetujui bila ditanya.

Jangan pernah menjalankan `npx remotion studio` atau server pratinjau Remotion lain: isi `.env` bisa dibaca dari jaringan. Preview hanya lewat alat `buka_preview`.

## 4. Memperbarui

Tutup agy dan Claude Code yang membuka folder ini, lalu `git pull` dan `node install.mjs`. `npm ci` menghapus `node_modules`, termasuk browser Remotion, jadi keduanya diunduh ulang.

Saat berbagi aset: `git pull` dulu, baru push. Bila `library/*/index.js` konflik (file itu dibuat otomatis), pertahankan kedua aset lalu jalankan `node library/registri.mjs`.

## 5. Masalah umum

| Gejala | Sebab dan tindakan |
|---|---|
| `Node ... terlalu lama` | Pasang Node LTS, buka terminal baru. |
| `Python 3.10 atau lebih baru tidak ditemukan` | Di Windows, perintah `python` sering hanya membuka Microsoft Store. Pasang Python, buka terminal baru. |
| `GAGAL: Memasang paket Node` dengan `EPERM` atau `EBUSY` | File masih dipakai. Tutup agy, Claude Code, dan render yang berjalan, lalu ulangi. |
| `GAGAL` saat unduh paket atau browser | Periksa internet, ulangi `node install.mjs`. |
| `... rusak (bukan JSON yang benar)` | Pemasang tidak mengubah file itu. Perbaiki, atau minta izin pemilik untuk menghapusnya, lalu ulangi. |
| `PERINGATAN: ... sudah ada dengan isi lain` | Skill itu dibuat atau diubah pengguna. Jangan dihapus tanpa izin. Ganti nama foldernya lalu ulangi. |
| `server.mjs belum ada` | Clone belum lengkap atau lama. `git pull`, ulangi. |
| `Ubah satu baris di .env menjadi: ...` | Pemasang tidak mengedit `.env`. Minta pemilik mengubah baris itu sendiri. |
| Alat `studio-animasi` tidak muncul | Pastikan agent dibuka di folder clone dan folder sudah dipercaya (agy memblokir `.agents/mcp_config.json` dalam Restricted Mode). Folder dipindah atau Node diganti: jalankan lagi `node install.mjs`, lalu mulai ulang agent. |
| Suara gagal padahal `.env` sudah benar | Variabel lingkungan Windows dengan nama sama mengalahkan isi `.env`. Periksa izin kunci dan sisa kredit. |
