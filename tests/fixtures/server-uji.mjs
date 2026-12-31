// Server sungguhan dengan pekerja tiruan: hanya test yang memanggil mulai() dengan pekerja lain.
import { fileURLToPath } from 'node:url';
import { mulai } from '../../mcp/server.mjs';

await mulai({ pekerja: fileURLToPath(new URL('pekerja-uji.mjs', import.meta.url)), tahan: 300, batas: 6000 });
