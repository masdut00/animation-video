import { tapak } from '../../engines/animation/src/stage/camera.js';

// Letak barang dan tokoh di satu adegan. Dipakai pemeriksa storyboard dan penyusun timeline, jadi keduanya selalu cocok.
export function taruh({ properti: id, posisi }, { titik }, properti) {
  const { putar, mundur = 0, menyamping, ukuran } = properti.get(id), { x, z } = titik[posisi];
  // kendaraan di kanan gambar menghadap ke tengah
  return { properti: id, posisi, x, y: 0, z: z - mundur, putar: menyamping && x > 1 ? -Math.PI - putar : putar, ukuran };
}

// Barang tetap tempat itu, lalu yang ditaruh storyboard; satu jenis benda hanya ada satu.
export function susunBenda(ditaruh, idLatar, { latar, dunia, properti }) {
  const set = latar.get(idLatar), tetap = [...dunia?.values() ?? []].find((d) => d.latar === idLatar)?.barangTetap ?? [];
  return [
    ...tetap.filter((id) => !ditaruh.some((b) => b.properti === id)).map((id) => {
      const { ukuran } = properti.get(id);
      return { properti: id, y: 0, putar: 0, ...set.barang[id], ...(ukuran && { ukuran }) };
    }),
    ...ditaruh.map((b) => taruh(b, set, properti)),
  ];
}

export function tempatTokoh(posisi, { titik }, benda, properti) {
  const { x, z, lapisan, lewat, dudukan } = titik[posisi], b = benda.find((q) => q.posisi === posisi);
  const { duduk, menyamping } = b ? properti.get(b.properti) : {};
  return {
    posisi, x, z, lapisan, ...(lewat && { lewat }), ...(dudukan && { dudukan }),
    // di kursi atau motor: tepat di dudukannya, dan tidak digeser kamera
    ...(duduk && { x: b.x + duduk.x * Math.cos(b.putar) + duduk.z * Math.sin(b.putar), z: b.z + duduk.z * Math.cos(b.putar) - duduk.x * Math.sin(b.putar), dudukan: duduk.y, lapisan: 'belakang-benda' }),
    ...(menyamping && { hadap: Math.sign(Math.cos(b.putar)) }),
  };
}

// Apakah garis p ke q melewati tapak benda b; p = q berarti titik itu ada di dalamnya.
export function terlintas(b, p, q = p) {
  const c = Math.cos(b.putar), s = Math.sin(b.putar);
  const lokal = ({ x, z }) => [(x - b.x) * c - (z - b.z) * s, (x - b.x) * s + (z - b.z) * c];
  const dari = lokal(p), ke = lokal(q);
  let masuk = 0, keluar = 1;
  for (const [i, setengah] of [b.ukuran.panjang / 2, b.ukuran.lebar / 2].entries()) {
    const arah = ke[i] - dari[i];
    if (Math.abs(arah) < 1e-9) {
      if (Math.abs(dari[i]) >= setengah) return false;
      continue;
    }
    const [a, z] = [(-setengah - dari[i]) / arah, (setengah - dari[i]) / arah].sort((m, n) => m - n);
    masuk = Math.max(masuk, a);
    keluar = Math.min(keluar, z);
  }
  return masuk < keluar;
}

const sisi = (b) => tapak(b).map((p, i, semua) => [p, semua[(i + 1) % 4]]);
export const bertabrakan = (a, b) => sisi(a).some(([p, q]) => terlintas(b, p, q)) || sisi(b).some(([p, q]) => terlintas(a, p, q));
