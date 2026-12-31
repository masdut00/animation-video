# Panduan Membuat Suara

Dalam pemakaian biasa Anda tidak perlu perintah di bawah: AI membuat suara setelah naskah disetujui. Panduan ini untuk memeriksa mesin suara secara manual, dari folder repo, setelah `node install.mjs`.

## Pengaturan `.env`

```
ELEVENLABS_API_KEY=
ELEVENLABS_MODEL_ID=eleven_v4
DEFAULT_TTS_PROVIDER=elevenlabs
FREE_TIER_ONLY=false
```

Izin kunci: **Text to Speech** dan **Voices: Read** (**Voices: Write** hanya untuk menambah suara dari Voice Library). Jangan membagikan kunci.

## Perintah (Windows PowerShell)

```powershell
# pengaturan saat ini (kunci disamarkan)
.\.venv\Scripts\python.exe engines/audio/scripts/inspect_provider.py --provider elevenlabs

# daftar tokoh dan suaranya
.\.venv\Scripts\python.exe engines/audio/scripts/list_characters.py --provider elevenlabs

# lihat teks dan tag yang akan dikirim, tanpa memakai kredit
.\.venv\Scripts\python.exe engines/audio/scripts/generate_voice.py --dry-run --input production/audio_tests/sample_dialogue.json

# buat suara sungguhan (memakai kredit)
.\.venv\Scripts\python.exe engines/audio/scripts/generate_voice.py --input production/audio_tests/sample_dialogue.json
```

Di macOS atau Linux, ganti awalan dengan `.venv/bin/python`.

Hasil perintah manual ada di `output/audio/elevenlabs/<scene_id>/`.

## Biaya

1 huruf = 1 kredit. Satu episode sekitar 800 sampai 1.000 kredit.
