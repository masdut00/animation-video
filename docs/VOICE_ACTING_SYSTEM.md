# Sistem Suara

Semua suara dibuat dengan **ElevenLabs**, model **`eleven_v4`**. Mesinnya ada di `engines/audio/voice_engine/`.

## Aturan

- **Satu tokoh, satu suara.** Suara dikunci per cerita. Mengganti suara yang sudah terdengar perlu persetujuan pemilik.
- Teks dialog tidak pernah diubah. Emosi dan gaya disampaikan lewat tanda suara (tag) di depan kalimat.
- Maksimal 10 permintaan suara per satu kali jalan.
- Baris yang tidak berubah diambil dari cache, tidak dibuat ulang.
- Pindah penyedia hanya atas persetujuan pemilik. Tidak ada peralihan otomatis.

## Tag suara

Setiap baris mendapat paling banyak dua tag: satu untuk gaya (`delivery`) dan satu untuk emosi (`emotion`). Contoh:

```
[whispers] [scared] Jangan nengok ke belakang.
```

Tag ditulis dalam bahasa Inggris dan hanya menggambarkan bunyi. Daftar lengkapnya ada di `engines/audio/voice_engine/voice_director.py`. Tag hanya dikirim ke `eleven_v4` dan `eleven_v3`, karena model lain membacanya sebagai kata. Gaya `relaxed` boleh tanpa tag.

## Komponen

| Modul | Tugas |
|---|---|
| `character_registry.py` | Membaca dan memeriksa profil tokoh |
| `emotion_controller.py` | 16 emosi, 15 gaya, intensitas 0 sampai 1 |
| `voice_director.py` | Menyusun tag dan arahan akting |
| `dialogue_manager.py` | Memproses dialog per baris, satu WAV per baris, cache |
| `providers/elevenlabs_provider.py` | Memanggil ElevenLabs |
| `audio_quality.py` | Memeriksa WAV: durasi, puncak, hening |
| `config_manager.py` | Membaca `config/voice_config.yaml` dan `.env`, membatasi jumlah permintaan |

Mesin ini masih memuat penyedia Gemini, tetapi tidak dipakai tokoh mana pun.
