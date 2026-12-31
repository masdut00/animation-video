# Production Workflow — AI Animation Studio

Dokumen ini menjelaskan alur kerja standar (*end-to-end*) untuk memproduksi satu episode animasi pendek dari ide awal hingga siap rilis, dengan seluruh proses dikelola melalui Antigravity CLI dan script otomasi.

## Ringkasan Alur Produksi

```text
[1. Story & Script] -> [2. Character & World Check] -> [3. Storyboard]
         |
         v
[4. Asset Prep] -> [5. Voice & Subtitle] -> [6. Scene & Animation]
         |
         v
[7. Audio Mix & Render] -> [8. Quality Control (QC)] -> [Final Output]
```

---

## Tahap 1: Story Development & Script Writing

- **Lokasi**: `production/story-bible/` dan `production/episodes/<EP_ID>/`
- **Aktivitas**:
  - Menentukan premis, konflik komedi/cerita, dan punchline untuk format pendek.
  - Menulis naskah episode (`script.md`) dengan pembagian adegan yang jelas dan dialog yang ringkas.
  - Mendokumentasikan ringkasan dan tujuan episode di file dokumentasi episode (`production/episodes/<EP_ID>/README.md`).
- **Output**: `script.md` dan `README.md` di folder episode.

## Tahap 2: Character & World Consistency Check

- **Lokasi**: `production/character-bible/` dan `production/world-building/`
- **Aktivitas**:
  - Memastikan seluruh karakter yang muncul di naskah sudah terdaftar di `character-bible/` dengan ID resmi dan referensi visual konsisten.
  - Memastikan seluruh lokasi sudah terdaftar di `world-building/`.
  - Jika ada karakter atau lokasi baru, buat dokumentasi profilnya terlebih dahulu sebelum masuk ke produksi aset.
- **Output**: Referensi `character_id` dan `location_id` yang valid.

## Tahap 3: Storyboard Generation

- **Lokasi**: `production/storyboards/` dan `production/episodes/<EP_ID>/storyboard.json`
- **Aktivitas**:
  - Memecah `script.md` menjadi daftar scene dan shot berurutan.
  - Menentukan komposisi kamera (wide, medium, close-up, pan/zoom), aksi karakter, ekspresi, serta penanda SFX/BGM.
- **Output**: `storyboard.json` yang tervalidasi.

## Tahap 4: Scene & Asset Preparation

- **Lokasi**: `assets/characters/`, `assets/backgrounds/`, `assets/references/`
- **Aktivitas**:
  - Memeriksa kelengkapan aset visual (layer karakter: badan, mata, mulut/ekspresi; layer background: foreground, midground, sky).
  - Menyiapkan aset yang belum ada sesuai panduan gaya 2D/2.5D di `assets/references/`.
- **Output**: Seluruh aset yang direferensikan oleh `storyboard.json` tersedia di `assets/`.

## Tahap 5: Voice Generation & Subtitle Generation

- **Lokasi**: `engines/audio/` dan `assets/audio/<EP_ID>/`
- **Aktivitas**:
  - Menjalankan TTS engine melalui CLI berdasarkan daftar dialog di `storyboard.json` dan profil suara karakter di `config/`.
  - Menghasilkan file audio per dialog dan menghitung durasi aktual tiap kalimat.
  - Menghasilkan file subtitle (`.srt` / data word-timing JSON) untuk sinkronisasi animasi dan teks layar.
- **Output**: File audio dialog + `timing.json` + file subtitle.

## Tahap 6: Character Animation & Scene Composition

- **Lokasi**: `engines/animation/`
- **Aktivitas**:
  - Memasukkan `storyboard.json` dan `timing.json` ke engine animasi programatik (Remotion).
  - Merender animasi 2D/2.5D: pergerakan kamera, transisi antar scene, animasi karakter (idle, gerak, ekspresi, lip-sync berbasis timing), dan overlay teks/komedi.
  - Menghasilkan video draft/preview ke `output/previews/` untuk pengecekan cepat (resolusi/FPS lebih ringan).
- **Output**: Video animasi mentah / preview di `output/previews/`.

## Tahap 7: Audio Production, Video Editing & Rendering

- **Lokasi**: `engines/rendering/` dan `output/final/`
- **Aktivitas**:
  - Menggabungkan video animasi dengan track dialog, SFX (`assets/audio/`), dan musik latar (`assets/music/`).
  - Melakukan normalisasi volume (mis. *ducking* BGM saat karakter berbicara).
  - Menempelkan subtitle (jika format membutuhkan *burned-in captions*) dan mengekspor video final sesuai preset di `config/`.
- **Output**: Video final di `output/final/<EP_ID>.mp4`.

## Tahap 8: Quality Control (QC)

- **Lokasi**: `production/episodes/<EP_ID>/qc_report.md` (atau log QC)
- **Checklist QC Wajib**:
  1. **Konsistensi Visual**: Karakter sesuai *character-bible*, tidak ada aset yang hilang atau salah proporsi.
  2. **Sinkronisasi Audio-Visual**: Lip-sync, pergantian ekspresi, dan kemunculan SFX tepat waktu terhadap dialog.
  3. **Keterbacaan Subtitle**: Teks tidak terpotong batas aman layar (*safe area*) dan sinkron dengan ucapan.
  4. **Kualitas Teknis**: Resolusi, FPS, dan level loudness audio sesuai standar preset di `config/`.
  5. **Dokumentasi Episode**: `README.md`, `script.md`, `storyboard.json`, dan laporan QC episode lengkap.

Jika QC gagal, perbaikan dilakukan pada tahap sumbernya (naskah, timing audio, atau parameter animasi) lalu di-render ulang—bukan dengan mengedit file hasil di `output/` secara manual.
