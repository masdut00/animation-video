# AI Animation Studio

Studio untuk membuat serial animasi pendek (video tegak 1080x1920, lebih dari 50 detik) dengan mengobrol bersama AI: **Antigravity CLI (agy)** atau **Claude Code**. Anda bercerita dan menyetujui, AI menulis naskah, membuat suara, dan merender video di komputer Anda.

Aturan terpenting: **satu folder hasil unduhan (clone) = satu cerita**.

## Pasang

Yang perlu ada di komputer lebih dulu:

- [Node.js](https://nodejs.org) 22.12 atau lebih baru (pilih versi LTS)
- [Python](https://www.python.org/downloads/) 3.10 atau lebih baru
- [Git](https://git-scm.com)
- agy atau Claude Code
- akun [ElevenLabs](https://elevenlabs.io) untuk suara

Lalu buka terminal (di Windows: PowerShell) dan jalankan, dengan `<alamat-repo>` diganti alamat repo GitHub ini:

```powershell
git clone <alamat-repo> cerita-pertama
cd cerita-pertama
node install.mjs
```

Pemasangan pertama mengunduh beberapa ratus MB, jadi tunggu sampai selesai. Anda juga boleh menyuruh agy: "clone repo ini lalu ikuti INSTALL.md".

Pemasang hanya mengubah isi folder ini. Pengaturan agy dan Claude Code di komputer Anda tidak disentuh. Aman dijalankan berkali-kali.

## Kunci API

Buka file `.env` di folder ini dengan Notepad, lalu isi setelah tanda `=`:

```
ELEVENLABS_API_KEY=kunci_anda
```

Saat membuat kunci di situs ElevenLabs, beri izin **Text to Speech** dan **Voices: Read**. Izin **Voices: Write** hanya perlu bila ingin menambah suara dari Voice Library ke akun Anda.

Jangan pernah menempelkan kunci ke chat, dan jangan mengirim file `.env` ke siapa pun. `GEMINI_API_KEY` boleh tetap kosong.

## Pakai

1. Buka agy atau Claude Code **di dalam folder cerita** (`cd cerita-pertama`, lalu `agy` atau `claude`).
2. Percayai (trust) folder itu bila ditanya. Claude Code juga akan bertanya apakah server `studio-animasi` boleh dipakai: jawab ya.
3. Ketik salah satu perintah:

| Perintah | Gunanya | Kapan |
|---|---|---|
| `/ide-cerita` | Wawancara, 3 pilihan premis, garis besar semua episode | Sekali per cerita |
| `/pilih-gaya` | Warna dan ukuran subtitle, suasana cahaya | Sekali per cerita |
| `/pilih-pemain` | Tokoh dan suaranya | Sekali per cerita |
| `/buat-episode` | Naskah, suara, preview, video jadi | Per episode |
| `/lanjut` | Melanjutkan ke episode berikutnya | Harian |
| `/tambah-aset` | Latar, barang, gerakan, atau tokoh baru | Bila perlu |

## Cara persetujuan

AI tidak boleh jalan terus tanpa izin Anda. Ia berhenti dan bertanya, dan Anda cukup menjawab di chat, misalnya "setuju" atau "ganti bagian ini".

- **Sekali per cerita:** konsep dan garis besar, gaya, pemain.
- **Setiap episode:** naskah (sebelum kuota suara terpakai) dan preview (sebelum render video jadi).

Kalau sesuatu yang sudah disetujui diubah, persetujuannya gugur dan Anda ditanya lagi. Mengganti suara tokoh yang sudah pernah terdengar juga perlu persetujuan.

## Di mana videonya

- Preview (kecil): `cerita/episodes/EP001/preview.mp4`
- Video jadi: `cerita/episodes/EP001/<judul-episode>.mp4`

Jangan menjalankan `npx remotion studio` atau server pratinjau lain di folder ini: file `.env` yang berisi kunci API bisa dibaca dari jaringan yang sama. Preview cukup lewat AI.

Episode 2 ada di `EP002`, dan seterusnya. Folder `cerita/` **tidak ikut diunggah ke GitHub**, jadi salin sendiri folder itu bila ingin cadangan.

## Biaya

Suara dihitung per huruf: 1 huruf = 1 kredit ElevenLabs. Satu episode memakai sekitar **900 sampai 1.200 kredit** (tanda emosi untuk suara ikut dihitung). Paket Creator berisi 121.000 kredit per bulan. Rekaman mengikuti dialognya: memindah, menyisipkan, atau menghapus shot tidak memakai kredit. Yang direkam lagi hanya baris yang teks, emosi, gaya, atau suaranya berubah. Sebelum membuat suara, AI memberi tahu jumlah hurufnya dan menunggu izin Anda. Setiap rekam ulang juga memakai kredit dan ditanyakan lagi.

Gambar dan video dibuat di komputer Anda sendiri, tanpa biaya API.

## Cerita baru

Buat clone baru di folder lain, lalu pasang lagi:

```powershell
git clone <alamat-repo> cerita-kedua
cd cerita-kedua
node install.mjs
```

Isi `.env` di folder baru (boleh salin file `.env` dari folder lama).

## Memperbarui

Tutup agy dan Claude Code dulu, lalu di dalam folder cerita:

```powershell
git pull
node install.mjs
```

Cerita Anda di `cerita/` dan file `.env` tidak tersentuh. Setiap pembaruan mengunduh ulang paket dan browser render, jadi perlu internet.

## Berbagi aset baru antar cerita

Latar, barang, dan gerakan baru yang Anda setujui masuk ke folder `library/`. Agar dipakai cerita lain:

1. Di folder tempat aset dibuat, minta AI: "tarik dulu perubahan (git pull), lalu commit dan push aset baru ke GitHub".
2. Di folder cerita lain: `git pull`, lalu `node install.mjs`.

Ini perlu repo GitHub milik Anda sendiri (yang boleh Anda push).

## Untuk yang ingin tahu lebih jauh

- [INSTALL.md](INSTALL.md): petunjuk pemasangan untuk AI, termasuk masalah umum
- [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md): tujuan dan status proyek
- [docs/VOICE_GENERATION_GUIDE.md](docs/VOICE_GENERATION_GUIDE.md): suara
- [docs/SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) dan [docs/PRODUCTION_WORKFLOW.md](docs/PRODUCTION_WORKFLOW.md): rancangan awal
