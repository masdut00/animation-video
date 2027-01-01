import { join } from 'node:path';
import { idBaris } from '../../mcp/lib/timeline.mjs';
import { readWav, tulisWav } from '../../mcp/lib/wav.mjs';

const SR = 24000;
const NADA = { bimo: 165, raka: 118, 'nek-ipah': 215, narrator: 98 };

// Suara tiruan dengan irama suku kata, sekitar 13 huruf per detik, dan jeda di tanda baca. Bukan suara API.
function ucapan(teks, nada) {
  const sampel = [];
  let fasa = 0, saring = 0;
  const tambah = (detik, f) => { for (let i = 0, n = Math.round(detik * SR); i < n; i++) sampel.push(f(i / SR, i / n)); };
  tambah(0.08, () => 0);
  for (const kata of teks.split(/\s+/)) {
    for (const suku of kata.match(/[^aiueo]*[aiueo]?/gi).filter(Boolean)) {
      const vokal = 'aiueo'.indexOf(suku.at(-1).toLowerCase()), terang = [0.5, 0.2, 0.15, 0.35, 0.25][vokal] ?? 0.1;
      tambah(suku.length / 13, (t, u) => {
        fasa += (nada * (1 + 0.08 * Math.sin(sampel.length / SR * 2.1) - 0.05 * u)) / SR;
        const gelombang = 2 * (fasa % 1) - 1;
        saring += terang * (gelombang - saring);
        return 0.5 * saring * Math.sin(Math.PI * u) ** 0.7;
      });
    }
    if (/[.,!?]$/.test(kata)) tambah(0.24, () => 0);
  }
  return sampel;
}

// Menulis satu WAV per dialog ke `dir`; hasilnya Map untuk buildTimeline, dengan nama file relatif terhadap `dir`.
export function buatSuara(storyboard, dir) {
  return new Map(storyboard.adegan.flatMap((a) => a.shot.flatMap(({ dialog }, i) => {
    if (!dialog) return [];
    const id = idBaris(a.id, i), file = `${id}.wav`;
    tulisWav(join(dir, file), ucapan(dialog.teks, NADA[dialog.karakter] ?? 160), SR);
    return [[id, { file, ...readWav(join(dir, file)) }]];
  })));
}
