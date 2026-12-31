import { existsSync, readdirSync, readFileSync } from 'node:fs';

const baca = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const isi = (dir) => {
  const url = new URL(dir, import.meta.url);
  return existsSync(url) ? readdirSync(url, { withFileTypes: true }) : [];
};
const peta = (list) => new Map(list.map((m) => [m.id, m]));
// draf yang rusak dilewati (submitAsset yang melaporkannya), supaya tidak mematikan katalog untuk semua
const folder = (dir, lewatiRusak) => peta(isi(dir).filter((d) => d.isDirectory()).flatMap((d) => {
  try {
    return [{ ...baca(`${dir}${d.name}/meta.json`), id: d.name }];
  } catch (e) {
    if (lewatiRusak) return [];
    throw e;
  }
}));

export function loadCatalog({ includeDrafts = false } = {}) {
  const { kamera, gerak } = baca('cameras.json');
  const audio = baca('audio/catalog.json');
  const katalog = {
    karakter: peta(isi('characters/').filter((f) => f.name.endsWith('.json')).map((f) => baca(`characters/${f.name}`))),
    latar: folder('sets/'),
    dunia: peta(baca('dunia.json').tempat),
    gerakan: peta(baca('gestures/gerakan.json')),
    ekspresi: peta(baca('expressions.json')),
    kamera: peta(kamera),
    gerakKamera: peta(gerak),
    properti: folder('props/'),
    sfx: peta(audio.sfx),
    musik: peta(audio.musik),
  };
  if (includeDrafts) {
    for (const [jenis, map] of [['sets', katalog.latar], ['props', katalog.properti], ['gestures', katalog.gerakan], ['characters', katalog.karakter]]) {
      for (const [id, meta] of folder(`drafts/${jenis}/`, true)) if (!map.has(id)) map.set(id, { ...meta, draft: true });
    }
  }
  return katalog;
}
