# Project Overview — AI Animation Studio

## 1. Latar Belakang & Visi

**AI Animation Studio** adalah kerangka kerja produksi animasi pendek berbasis **Antigravity CLI** yang dirancang untuk memproduksi serial animasi secara berkelanjutan. Fokus gaya visualnya adalah **2D/2.5D Cartoon Storytelling** dan **Animated Comedy Shorts**—format yang mengutamakan ekspresi karakter yang kuat, komedi timing yang presisi, serta efisiensi produksi berulang (reusable character rigs, backgrounds, dan audio presets).

## 2. Ruang Lingkup Fungsional

Sistem ini mencakup 10 pilar proses produksi:

1. **Story Development & Script Writing**: Pengembangan premis serial, logline, struktur tiga babak untuk durasi pendek (30 detik – 3 menit), serta dialog komedi.
2. **Character Creation & Consistency**: Definisi *Character Bible* (proporsi, palet warna, ekspresi, gaya bicara) dan aset karakter modular agar konsisten di semua episode.
3. **World Building**: Pengelolaan *World Bible* yang berisi lokasi berulang, aturan fisika/komedi dunia, pencahayaan, dan gaya latar.
4. **Storyboard Generation**: Penerjemahan naskah menjadi daftar adegan terstruktur (*scene-by-scene breakdown*) lengkap dengan tipe kamera, aksi, dan estimasi durasi.
5. **Scene Generation**: Perakitan komposisi adegan dari aset latar, karakter, dan properti sesuai spesifikasi storyboard.
6. **Character Animation**: Penggerakan karakter secara programatik (2D/2.5D layering, squash & stretch, lip-sync berbasis audio, pergerakan kamera).
7. **Voice Generation & Audio Production**: Pembuatan suara dialog melalui TTS engine, penambahan SFX, serta penyeimbangan musik latar.
8. **Subtitle Generation**: Pembuatan file subtitle (`.srt` / `.vtt` atau burned-in captions) yang tersinkronisasi dengan audio dialog.
9. **Video Editing & Rendering**: Penggabungan seluruh scene, audio track, dan subtitle menjadi video preview maupun master final.
10. **Quality Control (QC)**: Pemeriksaan otomatis dan manual terhadap durasi, sinkronisasi audio-visual, konsistensi aset, dan kelengkapan metadata episode.

## 3. Evaluasi Teknologi & Kompatibilitas

Sesuai rencana teknologi awal, berikut evaluasi kebutuhan dan kompatibilitasnya sebelum instalasi dilakukan:

| Teknologi | Peran dalam Sistem | Evaluasi Kebutuhan & Kompatibilitas | Catatan Penting |
| :--- | :--- | :--- | :--- |
| **Antigravity CLI** | Orchestrator utama & antarmuka kerja | Sudah tersedia sebagai lingkungan kerja. Mendukung `.agents/skills/` untuk membungkus alur kerja studio menjadi skill yang dapat dipanggil ulang. | Menjadi pusat kendali untuk reasoning, pembuatan dokumen kreatif, dan pemanggilan script CLI. |
| **Gemini** | AI reasoning & story generation | Digunakan melalui Antigravity CLI untuk ideasi cerita, penulisan naskah, breakdown storyboard, dan review QC. | Tidak perlu SDK tambahan di tahap awal; hindari pemanggilan API berbayar di luar izin pengguna. |
| **Python** | Automation & pipeline scripting | Sangat kompatibel di Windows/Linux/macOS untuk manipulasi JSON/YAML, validasi struktur episode, pemanggilan subprocess FFmpeg/TTS, dan orkestrasi CLI. | Direkomendasikan Python 3.10+. Gunakan standard library terlebih dahulu sebelum menambah package pihak ketiga. |
| **Remotion** | Programmatic animation (2D/2.5D) | Berbasis React/TypeScript (memerlukan Node.js & Chromium/headless browser saat render). Sangat kuat untuk animasi 2D/2.5D berbasis data JSON (scene manifest, timing, subtitle dinamis). | Perlu Node.js LTS. Karena cukup berat, pastikan arsitektur memisahkan `engines/animation/` agar bisa dikembangkan dan diuji terisolasi. |
| **FFmpeg** | Video rendering, audio mixing, & transcoding | Standar industri berbasis CLI, ringan, tanpa biaya lisensi API, dan sangat kompatibel dengan Python subprocess maupun output Remotion. | Wajib tersedia di `PATH` sistem pada tahap implementasi rendering. |
| **TTS Engine** | Voice generation | Banyak pilihan mulai dari engine lokal/gratis (mis. Piper TTS, Coqui/Kokoro, Edge-TTS non-resmi) hingga API berbayar. | Evaluasi engine lokal/gratis terlebih dahulu agar sesuai aturan *tanpa API berbayar tanpa persetujuan*. |

### Catatan Khusus Mengenai Google Flow
- Sistem **tidak mengasumsikan** Google Flow tersedia melalui API.
- Jika suatu saat aset visual/video dibuat secara manual atau eksternal, aset tersebut cukup dimasukkan ke `assets/references/` atau `assets/characters/` mengikuti standar penamaan dan manifest lokal, sehingga pipeline tetap berjalan 100% melalui CLI.

## 4. Identifikasi Dependency yang Nantinya Diperlukan

Dependency berikut **belum dipasang** pada Tahap 1, dan baru akan dipasang secara bertahap sesuai fase implementasi:

### Runtime & System Tools
- **Python (>= 3.10)**: Untuk script orkestrasi di `scripts/` dan validasi skema.
- **Node.js (LTS, >= 18/20) & npm/pnpm**: Hanya diperlukan saat mengaktifkan `engines/animation/` berbasis Remotion.
- **FFmpeg & FFprobe**: Untuk inspeksi media, penggabungan audio/video, subtitle burn-in, dan encoding output di `engines/rendering/`.

### Python Packages (Opsional / Bertahap)
- `pyyaml` atau `jsonschema`: Untuk membaca konfigurasi di `config/` dan memvalidasi manifest episode/storyboard (dapat ditunda jika cukup menggunakan `json` bawaan Python di awal).
- `edge-tts` / `piper-tts` / wrapper TTS lokal: Bergantung pada pilihan TTS engine yang disetujui pada fase audio.

### Node.js Packages (Khusus `engines/animation/`)
- `remotion`, `@remotion/cli`, `@remotion/renderer`, `react`, `react-dom`: Dipasang terisolasi di dalam `engines/animation/` agar tidak mencemari root proyek.

## 5. Tahapan Pengembangan Berikutnya (Roadmap)

Berikut daftar tahapan pengembangan setelah fondasi Tahap 1 selesai:

- **Tahap 2 — Skema Data & Konfigurasi Dasar**:
  - Menetapkan format standar (JSON/YAML/Markdown) untuk `story-bible`, `character-bible`, `world-building`, `storyboard`, dan `episode manifest`.
  - Membuat konfigurasi default di `config/` (resolusi 1080x1920 untuk Shorts atau 1920x1080 untuk landscape, FPS, codec).
- **Tahap 3 — Episode Scaffolding & Story Pipeline (CLI)**:
  - Membuat script Python di `scripts/` untuk inisialisasi folder episode baru secara otomatis (`production/episodes/EP001-...`).
  - Membuat custom skill di `.agents/skills/` untuk membantu penulisan naskah dan pembuatan storyboard terstruktur.
- **Tahap 4 — Audio & Voice Pipeline (`engines/audio/`)**:
  - Memilih dan menguji TTS engine (prioritas lokal/gratis) serta membuat generator subtitle sinkron (`.srt`/`.json` word/line timestamps).
- **Tahap 5 — Animation Engine (`engines/animation/`)**:
  - Menginisialisasi proyek Remotion terisolasi yang membaca `storyboard.json` dan aset dari `assets/` untuk menghasilkan animasi 2D/2.5D.
- **Tahap 6 — Rendering & Compositing (`engines/rendering/`)**:
  - Mengintegrasikan FFmpeg untuk menggabungkan hasil render animasi, track suara (dialog + SFX + BGM), dan subtitle ke `output/previews/` dan `output/final/`.
- **Tahap 7 — Quality Control (QC) & Continuous Production**:
  - Membuat checklist dan script validasi otomatis (cek durasi, audio clipping, missing assets, konsistensi karakter) sebelum episode dinyatakan final.
