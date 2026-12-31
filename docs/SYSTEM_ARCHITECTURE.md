# System Architecture — AI Animation Studio

## 1. Prinsip Desain Arsitektur

Arsitektur **AI Animation Studio** dibangun di atas lima prinsip utama:

1. **Modularitas Ketat**: Setiap komponen (kreatif, aset, animasi, audio, rendering, orkestrasi) berdiri sendiri dan berkomunikasi melalui file kontrak data (JSON/Markdown) yang jelas.
2. **Separation of Concerns**:
   - `production/` menyimpan *apa yang ingin diceritakan* (dokumen kreatif, storyboard, manifest episode).
   - `assets/` menyimpan *bahan baku* (gambar karakter, background, file suara, musik).
   - `engines/` menyimpan *cara memproses* (kode animasi, audio, rendering).
   - `scripts/` menyimpan *otomasi CLI* yang menghubungkan semuanya.
   - `config/` menyimpan *parameter global* (resolusi, FPS, path, preset).
   - `output/` menyimpan *hasil akhir* (preview dan final render).
3. **CLI-First Execution**: Semua proses produksi harus dapat dipicu, dipantau, dan di-debug melalui perintah CLI tanpa ketergantungan pada GUI manual.
4. **Asset & Character Consistency**: Karakter dan latar direferensikan melalui ID unik yang terikat pada `character-bible/` dan `world-building/`, bukan path file ad-hoc.
5. **Reproducibility**: Setiap episode menyimpan manifest dan dokumentasinya sendiri di `production/episodes/` sehingga dapat di-render ulang kapan saja dengan hasil yang konsisten.

## 2. Diagram Arsitektur Sistem

```text
+-----------------------------------------------------------------------+
|                        ANTIGRAVITY CLI (Orchestrator)                 |
|             Custom Skills (.agents/skills/) + Gemini Reasoning        |
+-----------------------------------+-----------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|                      AUTOMATION LAYER (scripts/)                      |
|         Python CLI Scripts: Scaffold, Validate, Build, Render         |
+---------+-------------------------+-------------------------+---------+
          |                         |                         |
          v                         v                         v
+-------------------+     +-------------------+     +-------------------+
|  PRODUCTION DATA  |     |   ASSET LIBRARY   |     |   CONFIGURATION   |
|   (production/)   |     |     (assets/)     |     |     (config/)     |
| - story-bible     |     | - characters      |     | - studio.json     |
| - character-bible |     | - backgrounds     |     | - render presets  |
| - world-building  |     | - audio / music   |     | - voice profiles  |
| - storyboards     |     | - references      |     |                   |
| - episodes/EPxxx  |     |                   |     |                   |
+---------+---------+     +---------+---------+     +---------+---------+
          |                         |                         |
          +-------------------------+-------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|                         PROCESSING ENGINES (engines/)                 |
|                                                                       |
|  +------------------+   +------------------+   +-------------------+  |
|  | engines/audio/   |   |engines/animation/|   |engines/rendering/ |  |
|  | - TTS Engine     |-->| - Remotion (2D/  |-->| - FFmpeg Compositor| |
|  | - Subtitle Gen   |   |   2.5D Scenes)   |   | - Audio Mixing    |  |
|  | - Audio Normalize|   | - Rig & Camera   |   | - Encode Preview/ |  |
|  +------------------+   +------------------+   |   Final           |  |
|                                                +---------+---------+  |
+----------------------------------------------------------|------------+
                                                           v
                                             +---------------------------+
                                             |      OUTPUT (output/)     |
                                             | - previews/               |
                                             | - final/                  |
                                             +---------------------------+
```

## 3. Tanggung Jawab Setiap Direktori

| Direktori | Tanggung Jawab | Boleh Berisi | Tidak Boleh Berisi |
| :--- | :--- | :--- | :--- |
| `.agents/skills/` | Skill khusus Antigravity CLI untuk otomasi studio | File definisi skill (`SKILL.md`, helper lokal skill) | Aset video mentah atau hasil render |
| `docs/` | Dokumentasi sistem dan SOP | Markdown dokumentasi arsitektur, workflow, panduan | Kode eksekusi |
| `production/` | Data kreatif dan perencanaan produksi | Bible, naskah, storyboard, metadata per episode | Binary video/audio besar atau kode engine |
| `assets/` | Pustaka aset reusable dan per-episode | Sprite karakter, rig layer, background, SFX, BGM, referensi | Script Python/JS atau hasil render final |
| `engines/` | Implementasi teknis pemrosesan media | Proyek Remotion, wrapper TTS, script FFmpeg | Aset mentah atau dokumen cerita |
| `scripts/` | Orkestrasi pipeline berbasis Python CLI | Script CLI untuk validasi, build, batch render | Kode React/Remotion atau aset gambar |
| `config/` | Pengaturan terpusat | Preset resolusi, FPS, mapping suara karakter, path config | Rahasia/API key (jangan commit credential) |
| `output/` | Artefak keluaran | Video `.mp4` preview dan final, log render | File sumber yang diedit manual |

## 4. Kontrak Data Antar Modul (Rencana)

Agar setiap engine dapat dikembangkan dan diganti secara independen, komunikasi antar tahap menggunakan kontrak data berbasis file:

1. **Character Definition (`production/character-bible/<char_id>.json` / `.md`)**
   - Menyimpan `character_id`, deskripsi visual, palet warna, daftar ekspresi/pose yang tersedia di `assets/characters/<char_id>/`, dan profil suara untuk TTS.
2. **Episode Manifest (`production/episodes/<ep_id>/manifest.json`)**
   - Titik masuk utama untuk satu episode: merujuk ke naskah, daftar karakter yang terlibat, file storyboard, target format output (mis. `shorts_9x16` atau `landscape_16x9`), dan status QC.
3. **Storyboard / Scene Spec (`production/episodes/<ep_id>/storyboard.json`)**
   - Array berurutan dari `scenes[]`, di mana tiap scene mendefinisikan `scene_id`, `background_id`, `camera` (pan/zoom), `characters[]` (posisi, pose, ekspresi), `dialogues[]` (teks, `character_id`, emosi), serta `sfx[]` dan `bgm`.
4. **Audio & Timing Output (`assets/audio/<ep_id>/` + `timing.json`)**
   - Menghasilkan file audio per baris dialog dan file timing/subtitle agar `engines/animation/` mengetahui durasi eksak tiap scene sebelum melakukan animasi dan lip-sync.

## 5. Isolasi Engine & Manajemen Dependency

- **Python (`scripts/`)** bertindak sebagai *glue layer* yang ringan.
- **Audio Engine (`engines/audio/`)** diisolasi agar pergantian TTS engine (misalnya dari engine lokal ke engine lain) tidak mengubah format `timing.json` yang dibaca oleh engine animasi.
- **Animation Engine (`engines/animation/`)** berdiri sebagai paket Node/Remotion terpisah dengan `package.json` sendiri di dalam `engines/animation/`.
- **Rendering Engine (`engines/rendering/`)** menggunakan FFmpeg CLI yang dipanggil dari Python untuk menggabungkan video, menormalkan audio (loudness), menempelkan subtitle jika diperlukan, dan mengekspor ke `output/previews/` atau `output/final/`.
