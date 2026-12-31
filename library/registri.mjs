import { readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const url = (path) => new URL(path, import.meta.url);

export function isiRegistri(dir) {
  const id = readdirSync(url(dir)).filter((f) => f.endsWith('.js') && f !== 'index.js').map((f) => f.slice(0, -3)).sort();
  return [
    '// Dibuat oleh library/registri.mjs. Jangan diubah dengan tangan.',
    ...id.map((n, i) => `import m${i} from './${n}.js';`),
    '',
    'export default {',
    ...id.map((n, i) => `  '${n}': m${i},`),
    '};',
    '',
  ].join('\n');
}

export const tulisRegistri = () => writeFileSync(url('gestures/index.js'), isiRegistri('gestures/'));

if (process.argv[1] === fileURLToPath(import.meta.url)) tulisRegistri();
