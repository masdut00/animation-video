# Panduan Profil Suara

Setiap tokoh bersuara punya satu file di `engines/audio/voice_profiles/characters/<id>.json`. Menambah tokoh suara tidak perlu mengubah kode.

## Membuat profil

1. Salin `bimo.json` menjadi `<id>.json`.
2. `character_id` harus unik: huruf kecil, angka, `_` atau `-`, dan sama dengan yang dipakai di dialog.
3. Isi `provider_voice_id` dan `provider_overrides.elevenlabs.voice_id` dengan suara yang ada di akun ElevenLabs Anda, dan `"provider": "elevenlabs"`.
4. Isi kolom wajib lain menurut `engines/audio/voice_profiles/schema/character_profile.schema.json`.
5. Periksa: `.\.venv\Scripts\python.exe engines/audio/scripts/list_characters.py`

## Satu tokoh, satu suara

Setelah tokoh dipakai, jangan ubah `voice_id` dan pengaturan suaranya tanpa sengaja: suaranya akan berubah dan baris terkait dibuat ulang (memakai kredit). Dua tokoh sebaiknya tidak memakai suara yang sama dalam satu adegan.

## Tips gaya bicara Indonesia

- Tulis dialog seperti orang bicara (`gue`, `banget`, `udah`), bukan gaya pembaca berita.
- `default_emotion` dan `default_delivery` adalah watak dasar tokoh; tiap baris boleh menggantinya.
