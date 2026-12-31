# AI Animation Studio

Sistem produksi animasi pendek berbasis **Antigravity CLI** untuk menghasilkan serial animasi secara berkelanjutan dengan gaya visual **2D/2.5D Cartoon Storytelling** dan **Animated Comedy Shorts**.

## Tujuan Utama

Proyek ini dirancang untuk mengelola seluruh siklus produksi animasi secara modular dan CLI-first:

1. **Story Development & Script Writing** — Penyusunan premis, naskah, dan struktur episode.
2. **Character Creation & Consistency** — Pengelolaan profil, desain visual, dan referensi karakter agar konsisten lintas episode.
3. **World Building** — Dokumentasi latar tempat, aturan dunia, dan palet visual.
4. **Storyboard Generation** — Pemecahan naskah menjadi daftar adegan (scene), shot, dan timing.
5. **Scene Generation** — Penyusunan komposisi latar, karakter, dan properti per adegan.
6. **Character Animation** — Animasi programatik (2D/2.5D rig, ekspresi, lip-sync, kamera).
7. **Voice Generation & Audio Production** — Pembuatan dialog TTS, efek suara (SFX), dan mixing musik latar.
8. **Subtitle Generation** — Pembuatan subtitle sinkron per segmen dialog.
9. **Video Editing & Rendering** — Penggabungan scene, audio, dan subtitle menjadi video preview dan final.
10. **Quality Control** — Validasi konsistensi karakter, sinkronisasi audio-visual, dan kelayakan teknis output.

## Struktur Direktori

```text
AI-ANIMATION-STUDIO/
├── .agents/
│   └── skills/          # Custom Antigravity skills untuk otomasi studio
├── docs/                # Dokumentasi proyek, arsitektur, dan workflow
│   ├── PROJECT_OVERVIEW.md
│   ├── SYSTEM_ARCHITECTURE.md
│   └── PRODUCTION_WORKFLOW.md
├── production/          # Dokumen kreatif dan data produksi per serial/episode
│   ├── story-bible/
│   ├── character-bible/
│   ├── world-building/
│   ├── storyboards/
│   └── episodes/        # Dokumentasi, naskah, dan manifest per episode
├── assets/              # Aset mentah dan referensi visual/audio (terpisah dari kode)
│   ├── characters/
│   ├── backgrounds/
│   ├── audio/
│   ├── music/
│   └── references/
├── engines/             # Modul engine produksi (terpisah berdasarkan domain)
│   ├── animation/       # Engine animasi programatik (rencana: Remotion)
│   ├── audio/           # Engine TTS & pemrosesan audio
│   └── rendering/       # Engine compositing & rendering (rencana: FFmpeg)
├── scripts/             # Script otomasi CLI (Python) untuk orkestrasi pipeline
├── output/              # Hasil render (tidak dicampur dengan aset sumber)
│   ├── previews/
│   └── final/
├── config/              # Konfigurasi global, preset resolusi, dan profil engine
└── README.md
```

## Prinsip & Aturan Proyek

- **Modular**: Setiap tahap produksi (story, aset, animasi, audio, rendering, QC) terisolasi dalam modul dan direktori masing-masing.
- **Dokumentasi Per Episode**: Setiap episode memiliki folder dan dokumentasi tersendiri di `production/episodes/`.
- **Konsistensi Karakter**: Identitas visual karakter dikunci di `production/character-bible/` dan `assets/characters/`.
- **Pemisahan Ketat**: Aset (`assets/`), skrip otomasi (`scripts/`), konfigurasi (`config/`), dan hasil render (`output/`) dipisahkan secara tegas.
- **Minimal Dependency & Zero Unapproved Paid API**: Tidak memasang dependency sebelum dibutuhkan, dan tidak menggunakan API berbayar tanpa persetujuan eksplisit.
- **Tanpa Asumsi Google Flow API**: Tidak mengasumsikan ketersediaan Google Flow melalui API; pipeline bergantung pada komponen yang dapat dikontrol secara lokal/CLI.
- **CLI-First**: Seluruh orkestrasi dan eksekusi pipeline dirancang agar dapat dijalankan melalui terminal/Antigravity CLI.

## Dokumentasi Lanjutan

- [PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) — Visi proyek, evaluasi teknologi, daftar dependency masa depan, dan roadmap pengembangan.
- [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) — Desain arsitektur modular, kontrak data antar modul, dan pemisahan layer.
- [PRODUCTION_WORKFLOW.md](docs/PRODUCTION_WORKFLOW.md) — Alur kerja produksi dari ide cerita hingga Quality Control (QC).

## Status Saat Ini

**Tahap 1 — Fondasi Proyek (Selesai):**
Struktur direktori, dokumentasi arsitektur awal, workflow produksi, evaluasi teknologi/dependency, dan roadmap pengembangan telah disiapkan. Belum ada dependency eksternal yang diinstal atau kode engine animasi yang diimplementasikan.
