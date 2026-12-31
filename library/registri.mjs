import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const url = (path) => new URL(path, import.meta.url);
const KEPALA = '// Dibuat oleh library/registri.mjs. Jangan diubah dengan tangan.';

// Gerakan berupa <id>.js; karakter berupa <id>.json; latar dan properti berupa folder <id>/ berisi index.jsx dan meta.json.
export function isiRegistri(dir) {
  const isi = readdirSync(url(dir), { withFileTypes: true });
  const modul = isi.filter((f) => f.isFile() && f.name.endsWith('.js') && f.name !== 'index.js').map((f) => f.name.slice(0, -3)).sort();
  const data = dir === 'characters/' ? isi.filter((f) => f.name.endsWith('.json')).map((f) => f.name.slice(0, -5)).sort() : [];
  const folder = isi.filter((f) => f.isDirectory() && existsSync(url(`${dir}${f.name}/index.jsx`))).map((f) => f.name).sort();
  return [
    KEPALA,
    ...modul.map((n, i) => `import m${i} from './${n}.js';`),
    ...data.map((n, i) => `import d${i} from './${n}.json';`),
    ...folder.flatMap((n, i) => [`import * as f${i} from './${n}/index.jsx';`, `import meta${i} from './${n}/meta.json';`]),
    '',
    'export default {',
    ...modul.map((n, i) => `  '${n}': m${i},`),
    ...data.map((n, i) => `  '${n}': d${i},`),
    ...folder.map((n, i) => `  '${n}': { ...f${i}, meta: meta${i} },`),
    '};',
    '',
  ].join('\n');
}

export const tulisRegistri = () => {
  for (const dir of ['characters/', 'gestures/', 'sets/', 'props/']) {
    const file = url(`${dir}index.js`), isi = isiRegistri(dir);
    // hanya ditulis bila berubah, karena render memanggil ini setiap kali
    if (!existsSync(file) || readFileSync(file, 'utf8') !== isi) writeFileSync(file, isi);
  }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) tulisRegistri();
