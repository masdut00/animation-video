# Membuat tempat, benda, gerakan, atau tokoh baru

Baca ini hanya bila pemilik membutuhkan sesuatu yang tidak ada di `daftar_pustaka`: aturan file, empat contoh yang bisa dipakai, dan cara mengajukannya.

## Perlu atau tidak?

1. Panggil `daftar_pustaka` dengan isi `{"cari": "..."}`. Coba 2-3 kata yang mirip.
2. Ada yang mirip? Tawarkan itu dulu. Lebih cepat dan sudah teruji.
3. Butuh tokoh yang mirip tokoh lain? Pakai `pemain_khusus` di `atur_pemain`. Tidak perlu aset baru.
4. Tidak ada yang mirip? Tanyakan ke pemilik: "Belum ada warung di pustaka. Mau saya buatkan, atau pakai gang saja?" Tunggu jawabannya.

## Langkah

1. Buat folder di dalam folder studio:

| Jenis | Folder | Isi, tepat file ini |
|---|---|---|
| `latar` | `library/drafts/sets/<id>/` | `index.jsx` dan `meta.json` |
| `properti` | `library/drafts/props/<id>/` | `index.jsx` dan `meta.json` |
| `gerakan` | `library/drafts/gestures/<id>/` | `index.js` dan `meta.json` |
| `karakter` | `library/drafts/characters/<id>/` | `meta.json` saja |

2. Salin contoh yang sejenis di bawah. Ubah sedikit demi sedikit.
3. Ajukan dengan `ajukan_aset`. Memeriksa dan menggambar contoh butuh sekitar 1 menit.
4. Panggil `cek_tugas` sampai `selesai` atau `gagal`.
5. `gagal`? Perbaiki semua isi `kesalahan`, lalu ajukan lagi.
6. `selesai`? **Lihat gambarnya sendiri dulu.** Jelek atau aneh? Perbaiki sebelum menunjukkannya.
7. Tunjukkan gambar ke pemilik, tanyakan, dan tunggu jawabannya.
8. Setelah pemilik setuju, catat. Aset baru bisa dipakai sesudah itu.

Panggil `ajukan_aset`:

```json
{ "jenis": "properti", "id": "bola-kaki" }
```

Panggil `catat_persetujuan`:

```json
{ "jenis": "aset", "aset": { "jenis": "properti", "id": "bola-kaki" }, "kata_pemilik": "<salin kata-kata pemilik di chat>" }
```

## Aturan kode

- `id`: huruf kecil, angka, dan "-". Tanpa spasi dan tanpa "@".
- Import hanya dari `react`, `three`, dan file yang ada di contoh.
- Alamat import ditulis **persis seperti di contoh**, walaupun file masih di folder `drafts`.
- Dilarang: `Date`, `Math.random`, `fetch`, `setTimeout`, animasi CSS, dan alamat `http`. Gerak dihitung dari `t` (detik). Untuk angka acak yang tetap, pakai `acak(1)`, `acak(2)` dari `parts.jsx`.
- Jangan mengubah file di luar `library/drafts/`.
- Id yang sudah ada tidak ditimpa. Versi barunya mendapat nama `<id>@2`, dan cerita lama tetap memakai versi lama.

Ukuran dunia: orang dewasa tingginya sekitar 6 satuan. `[x, y, z]` = kanan, atas, ke arah kamera. Lantai di `y = 0`.

Bentuk siap pakai dari `parts.jsx`:

| Bentuk | Contoh |
|---|---|
| Kotak | `<Kotak s={[lebar, tinggi, tebal]} c="#8a4f35" position={[0, 1, 0]} />` |
| Bola | `<Bola r={0.5} c="#e2323c" position={[0, 0.5, 0]} />` |
| Tabung | `<Tabung ra={0.2} h={3} c="#4a5168" position={[0, 1.5, 0]} />` |
| Cincin | `<Cincin r={0.4} tebal={0.05} c="#f2c14e" />` |

## Contoh properti

- `Benda`: bentuk 3D, terletak di lantai atau meja. Lebar sekitar 0.6-1.
- `Tangan`: gambar kecil saat dipegang. Titik 0,0 adalah telapak tangan, y ke bawah. Lebar sekitar 40-60. Garis tepi `#1d1a2b`.

`library/drafts/props/bola-kaki/index.jsx`:

```jsx
import React from 'react';
import { Bola } from '../../../engines/animation/src/stage/parts.jsx';

const BERCAK = [[0, 1, 0], [0.8, 0.3, 0.5], [-0.8, 0.3, 0.5], [0, 0.1, 1], [0, -0.7, 0.7]];

export const Benda = () => (
  <group position={[0, 0.38, 0]}>
    <Bola r={0.38} c="#f7f5ee" kasar={0.5} />
    {BERCAK.map((p, i) => {
      const jauh = Math.hypot(...p);
      return <Bola key={i} r={0.12} c="#2b2740" position={p.map((v) => (v / jauh) * 0.3)} />;
    })}
  </group>
);

export const Tangan = ({ cat }) => (
  <g stroke="#1d1a2b" strokeWidth="6">
    <circle cx="0" cy="24" r="32" fill={cat('#f7f5ee')} />
    <circle cx="0" cy="24" r="10" fill={cat('#2b2740')} />
  </g>
);
```

`library/drafts/props/bola-kaki/meta.json`:

```json
{ "id": "bola-kaki", "keterangan": "Bola sepak putih dengan bercak gelap." }
```

## Contoh gerakan

- `u` adalah detik sejak gerakan dimulai. `b` adalah ukuran badan tokoh.
- Pakai ukuran dari `b`, bukan angka tetap, supaya cocok untuk tokoh tinggi dan pendek.
- `y` negatif berarti ke atas.
- `durasi` harus sama di kedua file. Gerakan yang terus berlangsung memakai `null`.

| Kunci | Arti | Rentang |
|---|---|---|
| `tanganL`, `tanganR` | letak tangan `[x, y]`, mulai dari `b.bahuX`, `b.bahuY` | paling jauh `2 * b.lengan` dari bahu |
| `kepala`, `miring` | memiringkan kepala, badan | -20 sampai 20 |
| `toleh` | arah kepala | -1 sampai 1 |
| `lihatX`, `lihatY` | arah mata | -1 sampai 1 |
| `tekan` | badan memendek (positif) atau memanjang (negatif) | -0.12 sampai 0.2 |
| `udara` | melompat | 0 sampai 90 |

`library/drafts/gestures/melambai/index.js`:

```js
export default {
  id: 'melambai',
  durasi: 1.6,
  pose: (u, { badan: b }) => ({
    tanganR: [b.bahuX + 1.35 * b.lengan + 24 * Math.sin(u * 12), b.bahuY - 1.1 * b.lengan],
    kepala: 5,
    miring: 3,
    toleh: 0.4,
  }),
};
```

`library/drafts/gestures/melambai/meta.json`:

```json
{ "id": "melambai", "keterangan": "Melambaikan tangan untuk menyapa atau berpamitan.", "durasi": 1.6 }
```

Tidak bisa diganti: `diam`, `duduk`, dan `jalan`.

## Contoh latar

Latar punya empat bagian:

| Bagian | Isi |
|---|---|
| `SUASANA` | cahaya untuk tiap suasana. Ditulis langsung sebagai objek |
| `Cahaya` | lampu |
| `Belakang` | semua yang terlihat: langit, lantai, dinding, benda |
| `Depan` | benda yang menutupi tokoh di balik benda. Salin benda yang sama dari `Belakang` |

Di `meta.json`:

- `titik` wajib berisi `kiri`, `kanan`, `tengah`, dan minimal satu titik dengan `"lapisan": "belakang-benda"`.
- Jarak antara dua titik minimal 3 satuan, supaya tokoh tidak bertumpuk.
- Tokoh berdiri di sekitar `z = 0`. Jangan menaruh benda besar di depan `z = 1`.
- `permukaan` adalah tempat benda diletakkan.
- `luar`: `true` bila di luar rumah, supaya hujan turun.
- Langit adalah bidang besar di belakang dengan `meshBasicMaterial` dan `fog={false}`, seperti di contoh. Tanpa itu langitnya hitam.
- Lantai harus diberi `name="lantai"`, supaya bisa terlihat basah saat hujan.

`library/drafts/sets/halaman-rumah/index.jsx`:

```jsx
import React from 'react';
import { Bola, Kotak, Tabung } from '../../../engines/animation/src/stage/parts.jsx';

export const SUASANA = {
  siang: { cahaya: { warna: '#fff1dc', kuat: 0.2 }, kabut: ['#f1dcc0', 60, 220], tebal: '#efe4d2' },
  malam: { cahaya: { warna: '#8a9ae0', kuat: 0.45 }, kabut: ['#2a3566', 40, 160], tebal: '#6a78b0' },
};
const LANGIT = { siang: '#8fd0f0', malam: '#141c46' };

export const Cahaya = ({ suasana }) => {
  const siang = suasana === 'siang';
  return (
    <>
      <hemisphereLight args={siang ? ['#fff8ee', '#a08060', 1.7] : ['#8fa0e8', '#2a2440', 1.1]} />
      <directionalLight position={[-6, 14, 12]} color={siang ? '#fff1da' : '#a9b8ff'} intensity={siang ? 1.8 : 0.9} castShadow
        shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={16} shadow-camera-bottom={-16} shadow-bias={-0.0005} shadow-normalBias={0.04} />
      {!siang && <pointLight position={[0.5, 7, -3]} color="#ffc46b" intensity={2} distance={16} decay={0.4} />}
    </>
  );
};

const Drum = () => <Tabung ra={1.1} h={3.4} c="#2f7f9a" position={[-7.2, 1.7, -0.2]} />;

export const Belakang = ({ suasana }) => (
  <group>
    <mesh position={[0, 30, -60]}><planeGeometry args={[320, 180]} /><meshBasicMaterial color={LANGIT[suasana]} fog={false} /></mesh>
    {[-26, -10, 14, 30].map((x, i) => <Bola key={x} r={9 + (i % 2) * 3} c="#5f9e6a" position={[x, 1, -34]} />)}
    <Kotak s={[60, 3.4, 0.6]} c="#c9a67c" position={[0, 1.7, -9]} />
    <Kotak name="lantai" s={[80, 1, 80]} c="#b98d62" position={[0, -0.5, 0]} />
    <Kotak s={[17, 9, 1]} c="#f0d9a8" position={[0, 4.5, -6]} />
    <Kotak s={[19, 1.2, 4]} c="#c4553a" position={[0, 9.4, -5.4]} />
    <Kotak s={[3, 6, 0.3]} c="#7a4a32" position={[0.5, 3, -5.4]} />
    <Kotak s={[3, 2.6, 0.3]} c={suasana === 'siang' ? '#9fd4e8' : '#ffd27a'} position={[-5, 4.6, -5.4]} />
    <Tabung ra={0.5} h={6} c="#7a5236" position={[9.5, 3, -4]} />
    <Bola r={3} c="#4f9a56" position={[9.5, 8, -4]} />
    <Drum />
  </group>
);

export const Depan = () => <Drum />;
```

`library/drafts/sets/halaman-rumah/meta.json`:

```json
{
  "id": "halaman-rumah",
  "keterangan": "Halaman rumah kampung dengan pohon dan drum air.",
  "suasana": ["siang", "malam"],
  "luar": true,
  "titik": {
    "kiri": { "x": -3, "z": 0.1, "lapisan": "tengah" },
    "tengah": { "x": 0.3, "z": 0.1, "lapisan": "tengah" },
    "kanan": { "x": 3.6, "z": 0.2, "lapisan": "tengah" },
    "drum": { "x": -7.2, "z": -1.6, "lapisan": "belakang-benda" }
  },
  "permukaan": { "x": -1.2, "y": 0, "z": 1.8 }
}
```

## Contoh tokoh

- `badan`: tiap angka 0.6 sampai 1.4. Anak kecil: tinggi 0.7, kepala 0.9.
- `warna`: ditulis `#rrggbb`. Rambut `kerudung` juga butuh warna `kerudung`.
- `rambut`, `baju`, dan `aksesori` hanya boleh yang sudah ada. Bila salah, jawaban menyebut pilihannya.
- `profil` memakai suara yang sudah ada. Tanyakan ke pemilik voice_id yang lain, lalu isi di `atur_pemain`.

`library/drafts/characters/paman-karto/meta.json`:

```json
{
  "id": "paman-karto",
  "nama": "Paman Karto",
  "sifat": "Santai, suka bercanda, dan selalu punya cerita lama.",
  "keterangan": "Paman bertubuh lebar dengan kemeja cokelat.",
  "badan": { "tinggi": 1.05, "lebar": 1.25, "kepala": 1 },
  "warna": { "kulit": "#e8c09a", "kulit2": "#cf9b72", "rambut": "#3a3440", "baju": "#a5673f", "baju2": "#7d4a2b", "celana": "#4a4658", "sepatu": "#2b2740" },
  "rambut": "belah-samping",
  "baju": "kemeja",
  "aksesori": [],
  "emosi": "happy",
  "suara_bawaan": { "penyedia": "elevenlabs", "profil": "raka" }
}
```

## Supaya terlihat bagus

| Salah | Benar |
|---|---|
| Warna penuh `#ff0000` | Warna hangat yang sedikit redup, `#e2323c` |
| Ruang kosong dengan satu dinding | Tiga lapis: depan, tengah, dan jauh |
| Benda sekecil titik | Bentuk besar dan sederhana yang dikenali dari jauh |
| Malam yang hitam | Biru tua, dengan satu lampu hangat |

## Daftar periksa

- [ ] Pustaka sudah dicari, dan pemilik setuju dibuatkan.
- [ ] Isi folder tepat seperti tabel.
- [ ] `durasi` gerakan sama di kedua file.
- [ ] Gambar contohnya sudah dilihat sendiri dan tidak aneh.
- [ ] Pemilik setuju setelah melihat gambar **terbaru**.

Berikutnya: kembali ke `langkah_berikutnya` dari `status_serial`.
