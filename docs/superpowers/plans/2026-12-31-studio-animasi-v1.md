# Studio Animasi Serial v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Repo GitHub yang bisa dipasang sendiri oleh agy, lalu menghasilkan serial animasi potret yang episodenya saling menyambung, dari wawancara sampai MP4.

**Architecture:** Agent mengisi storyboard JSON memakai nama dari pustaka. Server MCP (Node) memvalidasi, membuat suara lewat mesin Python yang ada, menyusun `timeline.json`, lalu merender dengan Remotion. Karakter SVG berada di antara dua kanvas Three.js (belakang dan depan), supaya bisa duduk di kursi atau mengintip dari balik benda.

**Tech Stack:** Node >= 22.12 (ESM, `node --test`), Remotion 4.0.553, three 0.188, @react-three/fiber 9.8, React 19, @modelcontextprotocol/sdk, zod, Python >= 3.10 (mesin suara yang ada, pytest).

**Spec:** `docs/superpowers/specs/2026-12-31-animasi-serial-mcp-design.md`. Acuan visual yang disetujui: `docs/referensi-gaya-a/`.

## Global Constraints

- Video 1080x1920, 30 fps, durasi **di atas 50 detik**, target 60-75 detik.
- Naskah, subtitle, pesan kesalahan, dan skill berbahasa Indonesia.
- Mesin suara hanya diubah seperti di Task 15. Gemini tetap berfungsi, tetapi tidak dipakai karakter mana pun.
- Semua karakter memakai ElevenLabs. Satu karakter terkunci ke satu suara per serial. Pindah penyedia hanya atas persetujuan pemilik.
- Maksimal 10 permintaan suara per satu kali jalan `generate_voice.py`.
- Semua gerak adalah fungsi murni dari waktu. Tidak ada `Math.random`, `Date`, jaringan, atau animasi CSS di `engines/animation/` dan `library/`.
- Repo tidak memuat path komputer pemilik, isi `.env`, `config/usage_limits.json`, suara, atau video. Kunci API tidak pernah ditampilkan atau diminta lewat chat.
- Semua path di kode dibangun dari `import.meta.url` atau argumen, tidak ditulis tetap.
- Paket npm dipasang dengan versi persis. Semua paket `remotion` dan `@remotion/*` satu versi.
- Karakter orisinal, dengan gaya setara `docs/referensi-gaya-a/sheet.png`.
- Test otomatis tidak pernah memanggil API suara.

- Satu clone repo = satu cerita. Data cerita ada di `cerita/` (diabaikan git). Bagian 14 spec menang atas bagian lain bila berbeda.
- Render final <= 0,5 detik per frame rata-rata di komputer pemilik.

**Urutan pengerjaan:** 1, 3, 4, 5, 6, 15, 7, 8, 9, 11, 10, 16, 17, 18, 19, 12, 13, 14.

## Review Focus

1. **Folder serial berisi spasi atau huruf non-ASCII** (`C:\Video Saya\Kisah Éka`): semua alat tetap bekerja. Test di Task 8 dan 10.
2. **Kuota suara habis di tengah adegan:** baris yang sudah jadi disimpan, dan percobaan berikutnya hanya membuat sisanya. Test di Task 9.
3. **Naskah diubah setelah disetujui:** persetujuan lama gugur, dan suara tidak dibuat sebelum disetujui lagi. Test di Task 8.
4. **Dua clone dengan cerita berjudul sama:** suara tidak tertukar. Test di Task 8.
5. **Satu baris dialog sangat panjang:** subtitle dipecah jadi beberapa frasa yang muat, tidak keluar layar. Test di Task 4.

## Struktur File

```
package.json, INSTALL.md, install.mjs, README.md
engines/animation/src/   index.jsx  Episode.jsx  Subtitle.jsx  motion.js
                         rig/pose.js  rig/Character.jsx
                         stage/camera.js  stage/Stage.jsx  stage/parts.jsx
library/                 catalog.mjs
                         characters/*.json  expressions.json  cameras.json
                         gestures/*.js  sets/<id>/{meta.json,index.jsx}  props/<id>/{meta.json,index.jsx}
                         audio/{sfx,musik}/*.wav  audio/catalog.json  drafts/
mcp/server.mjs
mcp/lib/                 storyboard.mjs  timeline.mjs  wav.mjs  series.mjs
                         voice.mjs  render.mjs  jobs.mjs  assets.mjs
scripts/make-audio.mjs
skills/<nama>/SKILL.md   ide-cerita  pilih-gaya  pilih-pemain  buat-episode  lanjut  tambah-aset
tests/                   *.test.mjs  fixtures/
```

---

### Task 1: Fondasi repo

**Files:** Create `package.json`. Modify `.gitignore`, `engines/audio/tests/test_provider_factory.py:27-38`. Test: suite pytest yang ada.

**Interfaces:** Produces: `npm test` = `node --test tests/`; `npm run test:audio` = pytest lewat `.venv`.

- [ ] **Step 1:** `git init`, lalu tambahkan ke `.gitignore`: `node_modules/`, `output/`, `config/usage_limits.json`, `build/`, `engines/audio/voice_profiles/characters/*__*.json`, `library/drafts/*` (kecuali `.gitkeep`).
- [ ] **Step 2:** Perbaiki `test_missing_api_keys_handled_safely`: panggil `load_voice_config(...)` dulu, baru `monkeypatch.delenv` untuk semua kunci, karena pemuat config mengisi ulang kunci dari `.env`.
- [ ] **Step 3:** Jalankan `.venv/Scripts/python.exe -m pytest engines/audio/tests -q`. Expected: `17 passed`.
- [ ] **Step 4:** Buat `package.json` (`"type": "module"`, `"private": true`, `engines.node >= 20`) dan pasang dependensi dengan `--save-exact`. Commit `package-lock.json`.
- [ ] **Step 5:** `git add -A && git status --short`. Pastikan tidak ada `.env`, `usage_limits.json`, atau file `.wav` dari `output/`. Commit `chore: siapkan repo`.

### Task 2: Penyedia suara Cartesia (DIBATALKAN, digantikan Task 15)

**Files:** Create `engines/audio/voice_engine/providers/cartesia_provider.py`, `engines/audio/tests/test_cartesia_provider.py`. Modify `provider_factory.py:15`, `providers/__init__.py`, `character_registry.py` (`get_provider_voice_id`), schema profil (enum `provider`, `provider_overrides.cartesia.voice_id`), `config/voice_config.yaml`, `.env.example`, `scripts/compare_providers.py:63`, `scripts/inspect_provider.py:31`.

**Interfaces:** Produces: `CartesiaVoiceProvider(BaseVoiceProvider)` dengan `provider_name = "cartesia"`; `generate_voice.py --provider cartesia`; env `CARTESIA_API_KEY`, `CARTESIA_MODEL_ID`.

- [ ] **Step 1: Test gagal** (HTTP diganti `monkeypatch`):

```python
def test_request_shape(fake_post, provider, req):
    provider.generate(req)
    url, headers, body = fake_post.last
    assert url == "https://api.cartesia.ai/tts/bytes"
    assert body["language"] == "id"
    assert body["output_format"] == {"container": "wav", "encoding": "pcm_s16le", "sample_rate": 24000}
    assert "emotion" not in body.get("generation_config", {})   # tag emosi hanya untuk bahasa Inggris

def test_http_402_and_429_raise_quota_exhausted(...): ...  # pytest.raises(QuotaExhaustedError)
def test_http_401_raises_authentication_error_without_leaking_key(...): ...  # kunci tidak ada di str(exc)
def test_dry_run_never_calls_http(...): ...
def test_profile_without_cartesia_override_is_rejected(...): ...  # ProviderError menyebut character_id
```

- [ ] **Step 2:** Jalankan. Expected: FAIL `ModuleNotFoundError`.
- [ ] **Step 3:** Implementasikan dengan `httpx` (sudah terpasang, tambahkan ke `requirements.txt`). Baca https://docs.cartesia.ai/api-reference/tts/bytes.md untuk nilai `Cartesia-Version`, bentuk `voice`, dan model terbaru. Taruh nama model di `voice_config.yaml`, bukan di kode.
- [ ] **Step 4:** Jalankan semua pytest. Expected: PASS. Commit `feat(audio): tambah penyedia Cartesia`.
- [ ] **Step 5 (butuh pemilik):** Setelah pemilik mengisi `CARTESIA_API_KEY`, pilih suara Indonesia untuk Narator dan Raka, lalu buat `sample_dialogue.json` dengan Gemini dan Cartesia. Pemilik mendengar dan memutuskan penyedia tiap karakter. Jika kunci belum ada, lanjut ke task berikutnya dan kembali ke sini sebelum Task 14.

### Task 3: Katalog pustaka dan validasi storyboard

**Files:** Create `library/catalog.mjs`, `library/characters/{bimo,raka,nek-ipah,narrator}.json`, `library/expressions.json`, `library/cameras.json`, `mcp/lib/storyboard.mjs`, `tests/storyboard.test.mjs`, `tests/fixtures/episode-contoh.json`.

**Interfaces:** Produces:
- `loadCatalog({ includeDrafts = false }) -> { karakter, latar, gerakan, ekspresi, kamera, properti, sfx, musik }`, masing-masing `Map<id, meta>`. Meta latar memuat `titik: { [nama]: { x, z, lapisan: "tengah"|"belakang-benda" } }` dan `suasana: string[]`.
- `validateStoryboard(json, catalog, { episodeTerakhir: boolean }) -> { ok, kesalahan: [{ lokasi, pesan }], peringatan: [...] }`

Bentuk storyboard mengikuti contoh di bagian 7 spec. Tambahan: `dialog` boleh kosong jika shot punya `durasi` (0.5-6 detik), `musik` di tingkat adegan, dan `properti` di `aksi`.

Isi v1: 12 gerakan (`diam bicara kaget menunjuk lipat-tangan tepuk-tangan garuk-kepala jalan duduk bersandar mengintip tertawa`), 8 ekspresi (`datar senang panik sedih marah takut sinis malu`), kamera (`lebar berdua rendah atas dekat:<karakter> sangat-dekat:<karakter> bahu:<karakter> detail:<properti>`), gerak kamera (`tetap maju-pelan mundur-pelan geser-kiri geser-kanan memutar`), properti (`dompet kunci surat`).

- [ ] **Step 1: Test gagal:**

```js
test('episode contoh lolos', ...)                      // ok === true
test('gerakan salah ketik diberi saran', ...)          // pesan memuat 'Maksudmu "tepuk-tangan"?'
test('posisi harus ada di latar', ...)                 // lokasi === 'adegan[0].pemain[1].posisi'
test('narator tidak boleh jadi pemain di layar', ...)
test('emosi di luar daftar mesin suara ditolak', ...)
test('bukan episode terakhir wajib punya akhir menggantung', ...)   // jenis: terpotong|rahasia|pilihan|pertanyaan
test('episode terakhir wajib akhir.jenis === "tuntas"', ...)
test('shot tanpa dialog dan tanpa durasi ditolak', ...)
```

- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implementasikan dengan zod untuk bentuk dan pemeriksaan katalog terpisah. Saran nama memakai jarak Levenshtein <= 3. Daftar emosi dan gaya dibaca dari `emotion_controller.py` dengan regex, supaya tidak ada dua sumber.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: katalog pustaka dan validasi storyboard`.

### Task 4: Penyusun timeline

**Files:** Create `mcp/lib/wav.mjs`, `mcp/lib/timeline.mjs`, `tests/timeline.test.mjs`.

**Interfaces:** Consumes: storyboard valid (Task 3). Produces:
- `readWav(path) -> { durasi, rms: number[] /* per frame 30 fps, 0-1 */, hening: [mulai, akhir][] }`
- `buildTimeline(storyboard, suara: Map<idBaris, { file, durasi, rms, hening }>, catalog) -> Timeline`
- `Timeline = { fps: 30, frames, shots: [{ dari, sampai, latar, suasana, kamera, gerakKamera, pemain, efek }], baris: [{ dari, sampai, karakter, file, rms, emosi }], aksi: [{ t, karakter, gerakan, ekspresi, properti? }], sub: [{ dari, sampai, bagian: [{ teks, tekan }] }], bunyi: [{ t, file, volume }], musik: [{ dari, sampai, file }], akhir }`. Semua waktu dalam detik.
- `idBaris(adeganId, shotIndex) -> "a01-s03"`

- [ ] **Step 1: Test gagal:**

```js
test('durasi shot = suara + jeda 0.35 detik', ...)
test('aksi pada "kata:Gawat" jatuh setelah jeda hening yang tepat', ...)   // selisih <= 0.25 dari fixture dompet
test('baris 180 huruf dipecah, tiap frasa <= 42 huruf', ...)
test('kata di "tekanan" ditandai tekan:true', ...)
test('total <= 50 detik melempar "Durasi 47 detik, minimal di atas 50 detik"', ...)
test('shot > 6 detik tanpa aksi menghasilkan peringatan', ...)
test('masukan sama menghasilkan timeline identik', ...)
```

- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implementasikan. Posisi kata: bagi teks di tanda baca, pasangkan dengan `hening` >= 0.18 detik bila jumlahnya cocok, selain itu bagi rata menurut jumlah huruf. RMS memakai cara di `docs/referensi-gaya-a/rms.mjs`.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: penyusun timeline`.

### Task 5: Rangka karakter

**Files:** Create `engines/animation/src/motion.js`, `rig/pose.js`, `rig/Character.jsx`, `library/gestures/*.js` (12), `tests/pose.test.mjs`. Port dari `docs/referensi-gaya-a/rig.jsx`.

**Interfaces:** Consumes: `Timeline.aksi`, `Timeline.baris`. Produces:
- `motion.js`: `clamp lerp ease spr(dt, w, z) tr(t, keys, w, z) blink(t, seed)`
- Gerakan: `export default { id, durasi: number | null, pose(u, ctx) -> Partial<Pose> }`, dengan `ctx = { t, badan, posisi, posisiBerikut, energi }`
- `poseAt(timeline, karakterId, t, look) -> Pose`. Kunci `Pose`: `udara tekan pinggulX miring kepala toleh lihatX lihatY mata alis alisMiring senyum mulut tanganL tanganR kakiL kakiR keringat duduk`
- `<Character look pose skala mataSaja />`
- Look (JSON karakter): `badan: { tinggi, lebar, kepala }, warna: {...}, rambut, baju, aksesori[]`

- [ ] **Step 1: Test gagal:**

```js
test('pose murni: dua panggilan sama hasilnya sama', ...)
test('perpindahan gerakan tidak melompat', ...)     // tiap kunci berubah < 25% rentangnya dalam 1 frame
test('tangan tidak pernah melebihi panjang lengan, semua gerakan x semua karakter', ...)
test('hanya karakter yang bicara membuka mulut', ...)
test('jalan memindahkan karakter dari posisi ke posisiBerikut', ...)
```

- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implementasikan. Pertahankan sifat yang disetujui: napas dan ayunan terus-menerus, pegas dengan overshoot, rambut tertinggal gerak kepala. Hapus semua cabang `who === 'bimo'`; semua perbedaan datang dari `look`. `nek-ipah`: lansia pendek dan lebar, berkerudung, `tinggi` 0.78, `lebar` 1.2.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: rangka karakter dan 12 gerakan`.

### Task 6: Panggung 3D

**Files:** Create `engines/animation/src/stage/{camera.js,Stage.jsx,parts.jsx}`, `library/sets/{gang-malam,gang-siang,ruang-tamu}/`, `library/props/{dompet,kunci,surat}/`, `tests/camera.test.mjs`. Port dari `docs/referensi-gaya-a/scene3d.jsx`.

**Interfaces:** Produces:
- `shotCamera(shot, u, posisiPemain) -> { x, y, zoom, yaw, pitch }`, `project(cam, x, z) -> { x, y, s }`
- Latar: `export function Belakang({ t, suasana }) / Depan({ t, suasana })`. `Depan` memuat benda yang menutupi karakter dan boleh `null`.
- `<Stage shot cam t pemain>` menggambar urut: kanvas belakang, karakter urut `z`, kanvas depan (hanya jika latar punya `Depan`).

- [ ] **Step 1: Test gagal:**

```js
test('kamera dekat:<k> menaruh kepala k di 25-45% tinggi layar, untuk semua tinggi badan', ...)
test('kamera berdua memuat kedua kepala utuh di layar', ...)
test('kaki semua pemain di atas area subtitle pada kamera lebar', ...)   // y < 1500
test('setiap latar punya titik kiri, kanan, tengah, dan minimal satu titik di balik benda', ...)
```

- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implementasikan. `gang-siang` memakai geometri gang yang sama dengan cahaya, langit, dan lampu berbeda. `ruang-tamu`: sofa (titik `sofa-kiri`, `sofa-kanan`, bagian lengan sofa di `Depan`), pintu (`balik-pintu`), meja, jendela, foto. Cahaya lampu hangat, bukan kehijauan.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: panggung 3D dan 3 latar`.

### Task 7: Episode, bunyi, dan render

**Files:** Create `engines/animation/src/{index,Episode,Subtitle}.jsx`, `scripts/make-audio.mjs`, `library/audio/**`, `mcp/lib/render.mjs`, `tests/render.test.mjs`, `tests/fixtures/suara/` (WAV sintetis, bukan suara API).

**Interfaces:** Consumes: Task 4-6. Produces:
- Composition `episode`, `inputProps: { timeline }`, `calculateMetadata` memakai `timeline.frames`.
- `renderEpisode({ timeline, mediaDir, out, mutu: "preview" | "final", onProgress }) -> { file, detik }`; preview 540x960.
- `renderStill({ timeline, mediaDir, detik, out, skala })`

- [ ] **Step 1:** Tulis `make-audio.mjs` yang mensintesis semua bunyi dari kode, jadi tidak ada lisensi pihak ketiga: `deg wus plop tepuk listrik ketuk-pintu jangkrik`, dan musik berulang `santai tegang sedih horor`. Jalankan. Expected: 11 WAV 44.1 kHz, puncak <= -3 dBFS, dan `catalog.json`.
- [ ] **Step 2: Test gagal:** `preview 2 detik menghasilkan mp4 540x960 dengan video h264 dan audio aac`; `dua still pada detik yang sama identik`; `subtitle terpanjang yang diizinkan tidak keluar dari 90-990 px` (periksa piksel).
- [ ] **Step 3:** Implementasikan dengan `@remotion/bundler` dan `@remotion/renderer`, `gl: "angle"`. Musik 22% saat ada dialog, 55% saat tidak, dengan transisi 0.3 detik. Font Baloo 2 disimpan lokal di repo (lisensi OFL disertakan), supaya render tidak perlu internet.
- [ ] **Step 4:** Render `episode-contoh.json` penuh dengan suara sintetis. Expected: di atas 50 detik dan selesai < 15 menit. Buat lembar contoh satu gambar per shot, lalu bandingkan dengan `docs/referensi-gaya-a/sheet.png`: sendi tersambung, wajah tidak tertutup subtitle, benda depan menutupi karakter dengan benar.
- [ ] **Step 5:** `npm test`. Expected: PASS. Commit `feat: render episode lengkap`.

### Task 8: Ingatan serial dan persetujuan

**Files:** Create `mcp/lib/series.mjs`, `tests/series.test.mjs`.

**Perubahan (bagian 14 spec):** folder cerita = `<repo>/cerita`, tetapi fungsi tetap menerima `folder` supaya bisa dites. Test tambahan: `ingatan memuat kejadian, fakta tokoh, tempat, dan barang dari semua episode yang ditutup`; `closeEpisode tanpa kejadian ditolak`; `cariIngatan("kunci") menemukan episode dan adegannya`.

**Interfaces:** Produces: `ingatan(folder) -> { episode: [{ ep, judul, ringkasan, kejadian: [{ adegan, isi, tokoh[], tempat, barang[] }] }], faktaTokoh, gantungTerbuka }`, `cariIngatan(folder, kata)`, dan:
- `openSeries(folder)`, `saveConcept(folder, konsep)`, `setCast(folder, pemain)`, `saveScript(folder, ep, storyboard)`, `approve(folder, jenis, ep?)`, `requireApproved(folder, jenis, ep?)`, `closeEpisode(folder, ep, { ringkasan, kejadian, faktaTokoh, keadaanTokoh, dijawab: id[], gantungBaru: [{ id, pertanyaan, rencanaEpisode }] })`, `nextStep(folder) -> { langkah, ep, pesan }`
- `serial.json`: `{ versi: 1, id, judul, genre, nada, penonton, jumlahEpisode, jenisAkhir, larangan, garisBesar[], gaya, pemain[], gantung[], episode[], persetujuan{} }`. `id` = slug judul + 6 karakter hash path folder.
- `jenis`: `konsep | gaya | pemain | naskah | preview`

- [ ] **Step 1: Test gagal:**

```js
test('mengubah naskah menggugurkan persetujuan naskah dan preview', ...)
test('dua folder dengan judul sama punya id berbeda', ...)
test('folder "Video Saya/Kisah Éka" bisa dibuka dan disimpan', ...)
test('episode bukan terakhir tanpa gantungBaru ditolak', ...)
test('episode > 1 wajib menjawab atau memajukan satu gantung lama', ...)
test('episode terakhir ditolak jika masih ada gantung terbuka', ...)
test('serial 1 episode tidak meminta gantung', ...)
test('nextStep berurutan: konsep, gaya, pemain, naskah, suara, preview, render, tutup', ...)
test('penulisan terputus tidak merusak serial.json', ...)        // tulis file sementara lalu rename
```

- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implementasikan. Persetujuan menyimpan SHA-256 isi yang disetujui, jadi perubahan isi otomatis menggugurkannya.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: ingatan serial`.

### Task 9: Pembuatan suara

**Files:** Create `mcp/lib/voice.mjs`, `tests/voice.test.mjs`.

**Interfaces:** Consumes: `requireApproved`, `readWav`. Produces:
- `planVoice(folder, ep) -> { baris, perPenyedia: { [nama]: { baris, huruf } } }`
- `makeVoice(folder, ep, { jalankan = spawnPython, onProgress }) -> { selesai, kurang: idBaris[], sebab? }`; hasil disalin ke `episodes/EP00N/suara/<idBaris>.wav`.

- [ ] **Step 1: Test gagal** (dengan `jalankan` palsu yang menulis WAV):

```js
test('ditolak jika naskah belum disetujui', ...)
test('24 baris dalam satu adegan dipecah jadi 10 + 10 + 4', ...)
test('dua suara dari penyedia berbeda dijalankan terpisah', ...)   // mesin hanya bisa satu penyedia per jalan
test('kuota habis di baris 7: 6 baris tersimpan, kurang berisi sisanya, percobaan ulang hanya meminta sisanya', ...)
test('tidak pernah mengganti penyedia sendiri', ...)
test('scene_id memuat id serial, episode, dan adegan', ...)   // 'kisah-eka-a1b2c3-ep001-a01'
```

- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implementasikan: tulis JSON dialog sementara per kelompok, lalu jalankan `generate_voice.py --provider X --input F`. Suara khusus serial ditulis sebagai profil `<idSerial>__<karakter>.json`. Pesan kuota dan kunci diterjemahkan ke bahasa Indonesia.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: pembuatan suara`.

### Task 10: Server MCP

**Files:** Create `mcp/server.mjs`, `mcp/lib/jobs.mjs`, `tests/server.test.mjs`.

**Interfaces:** Consumes: semua modul di atas. Produces: 15 alat: 13 dari bagian 9 spec (`simpan_konsep` juga menyimpan pilihan `gaya`), ditambah `ingat_cerita` dan `panduan`. Transport stdio, nama server `studio-animasi`. Tidak ada `folder_serial`: folder cerita = `<repo>/cerita`, bisa diganti env `STUDIO_CERITA` untuk test. Setiap jawaban memuat `langkah_berikutnya` dari `nextStep`: alat yang dipanggil, isinya, dan apa yang ditanyakan ke pemilik. Server mengisi `instructions` dan MCP prompts dari `panduan/*.md`. Pekerjaan panjang (`buat_suara`, `buka_preview`, `render_episode`) mengembalikan `{ tugas }` dalam < 2 detik. `cek_tugas` mengembalikan `{ status: "jalan" | "selesai" | "gagal", persen, hasil?, pesan? }`. `contoh_gambar` mengembalikan gambar MCP dan path filenya.

- [ ] **Step 1: Test gagal** memakai klien dari SDK lewat stdio: `tools/list memuat tepat 15 alat`; `setiap jawaban, termasuk kesalahan, memuat langkah_berikutnya`; `naskah episode 2 ditolak sebelum ingat_cerita dipanggil`; `render_episode sebelum preview disetujui ditolak`; `alur palsu konsep sampai tutup berhasil di folder berspasi`; `status tugas tetap terbaca setelah server dijalankan ulang, dan tugas yang terputus dilaporkan gagal`; `tidak ada keluaran selain JSON-RPC di stdout`.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implementasikan. Status tugas disimpan di `episodes/EP00N/tugas/<id>.json`. Satu render sekaligus. Hasil akhir: `episodes/EP00N/<judul-slug>.mp4`.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: server MCP`.

### Task 11: Penambahan aset

**Files:** Create `mcp/lib/assets.mjs`, `tests/assets.test.mjs`.

**Interfaces:** Produces: `submitAsset({ jenis, id }) -> { ok, kesalahan[], contoh: path }`, `approveAsset({ jenis, id })`. Dipakai alat `ajukan_aset` dan `catat_persetujuan` dengan `jenis: "aset"`.

- [ ] **Step 1: Test gagal:** `draft dengan Math.random, Date, fetch, atau import di luar three/react/parts ditolak dengan nomor baris`; `latar tanpa titik wajib ditolak`; `id yang sudah ada menjadi versi baru (gang-malam@2) dan versi lama tidak berubah`; `aset draft tidak bisa dipakai di storyboard sebelum disetujui`; `contoh yang butuh > 2 detik per frame ditolak`.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implementasikan, memakai `renderStill` untuk gambar contoh dengan Bimo sebagai pembanding ukuran.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: penambahan aset`.

### Task 12: Enam skill

**Files:** Create `skills/{ide-cerita,pilih-gaya,pilih-pemain,buat-episode,lanjut,tambah-aset}/SKILL.md`, `tests/skills.test.mjs`.

**Perubahan (bagian 14 spec):** pemakai utamanya AI yang lebih lemah, jadi panduan harus sangat rinci. Tulis `panduan/{mulai,wawancara,penulis-cerita,sutradara,gerak,kamera,cuaca-cahaya,suara,dunia-tokoh,kilas-balik,periksa-naskah,aset-baru}.md` sebagai satu-satunya sumber, dan skill hanya mengarahkan ke `panduan`. Tiap panduan: tujuan, langkah bernomor, tabel "jika adegan begini, isi begini", contoh benar dan salah, dan daftar periksa. Sertakan 3 storyboard contoh lengkap (lucu, horor hujan, kisah hidup dengan kilas balik) yang lolos validasi. Create `mcp/lib/penilai.mjs`: `nilaiNaskah(storyboard, catalog) -> { nilai: 0-100, masalah: [{ lokasi, pesan, perbaikan }] }`; naskah di bawah 75 ditolak. Penilai memeriksa: pancingan 3 detik pertama, kamera berulang, dialog tanpa reaksi lawan bicara, tokoh diam terlalu lama, emosi tidak cocok dengan ekspresi, cuaca dan bunyi tidak sejalan, ending. Uji lewat agent bermodel kecil yang hanya diberi server MCP tanpa penjelasan lain: harus menghasilkan naskah lolos untuk 3 tema.

**Interfaces:** Consumes: nama alat MCP dari Task 10.

- [ ] **Step 1: Test gagal:** `tiap SKILL.md punya name yang sama dengan foldernya dan description berbahasa Indonesia`; `setiap alat yang disebut memang ada di server`; `contoh storyboard di buat-episode lolos validateStoryboard`.
- [ ] **Step 2:** Tulis skill:
  - `ide-cerita`: 9 pertanyaan dan aturan wawancara dari bagian 6 spec secara lengkap, lalu 3 premis, garis besar, `simpan_konsep`, dan persetujuan.
  - `pilih-gaya` dan `pilih-pemain`: tunjukkan `contoh_gambar`, tawarkan pilihan bernomor.
  - `buat-episode`: pancingan di 3 detik pertama, satu konflik per episode, 11-16 baris dialog pendek (maksimal 90 huruf), ganti shot tiap 2-4 detik, penempatan ending menggantung per genre, serta dua titik persetujuan. Sebelum membuat suara, tampilkan jumlah huruf (1 huruf = 1 kredit ElevenLabs).
  - `lanjut`: `status_serial`, ingatkan kejadian terakhir dalam 2 kalimat, lalu ikuti `buat-episode`.
  - `tambah-aset`: kontrak file aset dari Task 5 dan 6, `ajukan_aset`, tunjukkan contoh, tunggu persetujuan.
  - Semua skill: `catat_persetujuan` hanya setelah pemilik menyatakan setuju di chat. Jangan pernah meminta kunci API di chat.
- [ ] **Step 3:** `npm test`. Expected: PASS. Commit `feat: enam skill`.

### Task 13: Pemasang dan dokumentasi

**Files:** Create `install.mjs`, `INSTALL.md`, `tests/install.test.mjs`. Modify `README.md`, `docs/PROJECT_OVERVIEW.md` (status dan roadmap).

**Interfaces:** Produces: `node install.mjs [--dry-run] [--tanpa-agy] [--tanpa-claude]`.

Urutan: periksa Node >= 22.12 dan Python >= 3.10; `npm ci`; buat `.venv` dan pasang `requirements.txt`; unduh browser Remotion; buat `.env` dari contoh hanya jika belum ada; tulis `.agents/mcp_config.json` dan `.mcp.json` di clone ini dengan path mutlak (keduanya diabaikan git); salin skill ke `.agents/skills/` dan `.claude/skills/` di clone ini; tidak menyentuh pengaturan global; jalankan pemeriksaan diri; cetak langkah berikutnya, termasuk kunci API mana yang masih kosong (nama saja).

- [ ] **Step 1: Test gagal** (perintah luar dan folder rumah diganti palsu): `--dry-run tidak menulis apa pun`; `.env yang ada tidak ditimpa`; `skill lain milik pengguna dengan nama sama tidak ditimpa tanpa peringatan`; `dijalankan dua kali hasilnya sama`; `Python tidak ada menghasilkan pesan cara memasangnya`.
- [ ] **Step 2:** `npm test`. Expected: FAIL. Implementasikan, lalu Expected: PASS.
- [ ] **Step 3:** Tulis `INSTALL.md` untuk agent (perintah persis, hasil yang diharapkan, dan masalah umum) dan README baru untuk pemilik (pasang, pakai, perbarui, kunci API, batas paket gratis). Commit `feat: pemasang`.

### Task 15: Suara penuh ElevenLabs (dikerjakan setelah Task 6)

**Files:** Revert commit `15c378a` dan `7726656` (Cartesia). Modify `config/voice_config.yaml`, `.env.example`, `engines/audio/voice_engine/voice_director.py`, `providers/elevenlabs_provider.py`, `provider_factory.py`, `voice_profiles/characters/{bimo,raka,narrator}.json`, `library/characters/*.json`, test terkait. Create `voice_profiles/characters/nek-ipah.json`.

**Interfaces:** Produces: `generate_voice.py` tanpa `--provider` memakai ElevenLabs; `suara_bawaan = { penyedia: "elevenlabs", profil }` di semua karakter; profil `nek-ipah`.

- [ ] **Step 1:** `git revert` kedua commit Cartesia. Perbaikan test di Task 1 harus tetap ada.
- [ ] **Step 2: Test gagal:**

```python
def test_default_provider_is_elevenlabs(): ...
def test_every_emotion_and_delivery_has_an_audio_tag(): ...      # 16 emosi, 15 gaya; relaxed boleh tanpa tanda
def test_tags_only_prefix_text_and_words_stay_verbatim(): ...
def test_v4_and_v3_get_tags_and_multilingual_v2_does_not(): ...  # model lama membaca tanda dengan suara
def test_missing_voice_id_is_rejected(): ...                     # ProviderError menyebut karakter, tidak memakai suara bawaan diam-diam
def test_all_library_characters_use_elevenlabs(): ...
```

- [ ] **Step 3:** Implementasikan: `default_provider: elevenlabs`, `default_model: eleven_v4`, `free_tier_only: false`, `allow_paid_provider: true` (disetujui pemilik: "full pake elevenlabs"). Maksimal dua tanda per baris: satu gaya dan satu emosi. Batas 10 permintaan per jalan tetap berlaku.
- [ ] **Step 4:** Jalankan pytest dan `npm test`. Expected: PASS. Commit `feat(audio): pakai ElevenLabs sepenuhnya`.

### Task 16: Kualitas gerak bawaan

**Files:** Modify `engines/animation/src/motion.js`, `rig/pose.js`, `rig/Character.jsx`, `library/gestures/*.js`. Create `engines/animation/src/rig/susulan.js`, `library/gestures/{lari,berdiri,menoleh,menunduk,menangis,memeluk,mengetuk,menelepon,memegang-payung,naik-motor,jatuh,gemetar}.js`, `tests/gerak.test.mjs`.

**Interfaces:** Produces: `antisipasi(u, arah, kuat)`, `susulan(fnPose, t, { tunda, w, z })`; kunci Pose baru `berat` (-1..1) dan `kain` (sudut ujung kain). Berlaku otomatis untuk semua gerakan dan karakter, tanpa kolom storyboard baru.

- [ ] **Step 1: Test gagal:**

```js
test('gerakan besar diawali gerak berlawanan 2-5 frame', ...)            // kaget, menunjuk, lari, berdiri, jatuh
test('saat jalan, pinggul berada di atas kaki tumpu', ...)               // selisih <= 25% lebar langkah
test('telapak kaki tumpu tidak bergeser di lantai saat jalan dan lari', ...)
test('rambut, kerudung, rok, dan tangan mencapai puncak setelah badan', ...)  // 2-6 frame
test('kain berhenti berayun <= 1.2 detik setelah badan diam', ...)
test('diam tetap hidup: napas, kedip, dan pindah tumpuan tiap 3-6 detik', ...)
test('pose murni dan bebas urutan frame', ...)
```

- [ ] **Step 2:** FAIL, implementasikan, PASS. Bandingkan lembar gerak per frame sebelum dan sesudah. Commit `feat: kualitas gerak bawaan`.

### Task 17: Cuaca, cahaya, dan hasil gambar

**Files:** Create `engines/animation/src/stage/{cuaca.jsx,basah.jsx,tekstur.js,akhir.jsx}`, `tests/cuaca.test.mjs`, bunyi `hujan guntur angin` di `scripts/make-audio.mjs`. Modify `Stage.jsx`, `mcp/lib/{storyboard,timeline}.mjs`, latar yang ada.

**Interfaces:** Produces: adegan `cuaca` (`cerah berangin berkabut gerimis hujan petir`, bawaan `cerah`), adegan `kilas_balik: { episode, adegan }`, efek shot `petir`; `petirPada(t, adegan) -> 0..1`; `GRADE = { netral hangat dingin mencekam kenangan senja }` dipilih dari suasana, cuaca, dan kilas balik.

- [ ] **Step 1: Test gagal:** `petir dan percikan sama untuk t yang sama`; `guntur berbunyi 0.3-1.5 detik setelah kilat`; `suara hujan mengecil di dalam rumah`; `cuaca tidak dikenal ditolak dengan saran`; `kilas_balik ke adegan yang tidak ada ditolak`; `kilas_balik memakai grade kenangan`.
- [ ] **Step 2:** Implementasikan. Hujan: tirai hujan dan percikan dengan instancing, permukaan lebih gelap dan licin (roughness turun menurut puddle mask), genangan dengan pantulan datar dan ripple normal map, pantulan tokoh SVG di genangan, tetes atap, rambut dan baju basah lebih gelap. Dalam ruangan: hujan hanya di jendela. Umum: tekstur PBR prosedural dari kode (bata, kayu, semen, kain, genteng), bloom hanya dari benda yang menyala, cahaya volumetrik dari lampu dan jendela, grading berlaku untuk latar dan tokoh sekaligus.
- [ ] **Step 3:** Ukur waktu per frame tiap cuaca di tiap latar luar. Expected: <= 0,5 detik rata-rata. Preview boleh memakai mutu lebih rendah. Lihat hasilnya di lembar contoh dan video 3 detik. Commit `feat: cuaca, cahaya, dan color grading`.

### Task 18: Dunia tetap

**Files:** Create `library/dunia.json`, `library/sets/{teras-rumah,dapur,kamar-tidur,warung,jalan-kampung,pos-ronda}/`, `library/props/{motor,sepeda,mobil,payung,hp,senter,tas,piring,gelas,kursi,foto,uang}/`, `tests/dunia.test.mjs`. Modify `library/catalog.mjs`.

**Interfaces:** Produces: `dunia.json = { tempat: [{ id, nama, latar, pemilik, tetangga: id[], barangTetap: id[] }] }`; properti besar (`motor sepeda mobil kursi`) bisa ditaruh di titik latar lewat adegan `benda: [{ properti, posisi }]`.

- [ ] **Step 1: Test gagal:** `setiap tempat menunjuk latar yang ada`; `latar luar yang bertetangga memakai warna rumah yang sama`; `barang tetap selalu tampil walau storyboard tidak menyebutnya`; `setiap latar lolos semua kamera dan cuaca tanpa error`.
- [ ] **Step 2:** Implementasikan setingkat mutu Task 6, lihat lembar contohnya. Commit `feat: dunia tetap`.

### Task 19: Keluarga, tetangga, dan suara

**Files:** Create `library/characters/*.json` dan `voice_profiles/characters/*.json` untuk tokoh di bawah, `tests/tokoh.test.mjs`. Modify `rig/Character.jsx` (rambut, baju, aksesori baru), `mcp/lib/storyboard.mjs`.

**Tokoh (id: nama awal):** `kakek`: Mbah Karto. `nek-ipah`: Nek Ipah. `bapak`: Pak Hadi. `ibu`: Bu Ratih. `bimo`: Bimo (anak 1). `anak-perempuan`: Sari (anak 2, SD). `anak-laki`: Dimas (SD). `remaja-perempuan`: Laras. `balita`: Adik. `raka`: Raka. Tetangga: `pak-rt`: Pak Joko. `bu-tetangga`: Bu Yuyun. `penjual-warung`: Mang Ujang (Sunda). `tukang-ojek`: Bang Jali (Betawi). `mas-jawa`: Mas Danu (Jawa). `mbak`: Mbak Wati. `pak-ustaz`: Ustaz Salim. `hansip`: Pak Slamet. `anak-kos`: Bli Wayan (Bali). `sosok`: bayangan hitam untuk horor. `narrator` dan `narrator-horor`.

**Interfaces:** Produces: serial `pemain: [{ id, nama?, suara? }]` dan `pemain_khusus: [{ id, dasar, nama, ubah: { baju, rambut, warna, tinggi } }]`; profil suara dengan `voice_id` ElevenLabs milik pemilik.

- [ ] **Step 1: Test gagal:** `semua tokoh lolos 24 gerakan x 8 ekspresi tanpa sendi lepas`; `nama yang diganti tampil di subtitle dan ingatan, id tetap`; `anak ketiga dari pemain_khusus bisa dipakai di storyboard`; `tidak ada dua tokoh satu keluarga dengan siluet dan warna sama`; `setiap tokoh bersuara punya voice_id berbahasa Indonesia`.
- [ ] **Step 2:** Implementasikan, lihat lembar contohnya. Pasangan suara mengikuti berkas `suara.md` di folder kerja. Commit `feat: keluarga, tetangga, dan suara`.

### Task 14: Uji akhir dari salinan bersih

- [ ] **Step 1:** Cari kebocoran di file yang dilacak git: `git grep -nIE "C:[\\\\/]+Users|sk_|AIza|AQ\\."`. Expected: tidak ada hasil.
- [ ] **Step 2:** `git clone` repo ke folder sementara, lalu `node install.mjs --dry-run`. Setelah itu minta izin pemilik sebelum pemasangan sungguhan, karena langkah ini mengubah pengaturan global agy dan Claude.
- [ ] **Step 3:** Di folder kosong, periksa di agy bahwa enam skill dan 13 alat muncul.
- [ ] **Step 4a (bersama pemilik):** Setelah pemilik mengganti `ELEVENLABS_API_KEY`, buat contoh suara tiap karakter, termasuk pilihan suara Nek Ipah. Pemilik mendengar dan memilih.
- [ ] **Step 4 (bersama pemilik):** Lewat agy, buat serial 2 episode dengan suara asli. Expected: dua MP4 di atas 50 detik, dan episode 2 menjawab pertanyaan menggantung dari episode 1.
- [ ] **Step 5:** Ulangi `/lanjut` atau `status_serial` dari Claude Code. Expected: membaca serial yang sama. Commit perbaikan. Pemilik yang melakukan push ke GitHub.
