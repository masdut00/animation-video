# Masalah Suara

| Gejala | Tindakan |
|---|---|
| `Missing ELEVENLABS_API_KEY` | Isi kunci di `.env` pada folder cerita ini. |
| Kunci ditolak atau `permission` | Buat kunci dengan izin Text to Speech dan Voices: Read. |
| `voice not found` | `voice_id` di profil tokoh belum ada di akun Anda. Tambahkan suaranya di ElevenLabs, atau pilih suara lain lewat `/pilih-pemain`. |
| Kredit habis / `quota` | Suara yang sudah jadi tetap tersimpan. Tunggu kredit terisi lagi atau naikkan paket, lalu minta AI melanjutkan: hanya baris yang kurang yang dibuat. |
| `Session request limit exceeded` | Batas 10 permintaan per jalan. Jalankan lagi untuk sisanya. |
| Suara datar, emosi seperti berbisik atau tertawa tidak terdengar | Tag emosi hanya ditambahkan untuk model `eleven_v4` dan `eleven_v3`. Isi `ELEVENLABS_MODEL_ID=eleven_v4` di `.env`. |
| Pengaturan `.env` seolah diabaikan | Variabel lingkungan komputer dengan nama sama mengalahkan `.env`. |
| Suara nyaris hening atau rusak | Buat ulang baris itu saja: `generate_voice.py --turn <turn_id> --no-cache --input <file>`. |
