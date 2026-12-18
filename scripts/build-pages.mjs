import { cp, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const source = path.resolve('public');
const target = path.resolve('docs');
const apiUrl = (process.env.PUBLIC_API_URL || '').replace(/\/$/, '');
if (apiUrl && !/^https:\/\/[^/]+$/.test(apiUrl)) {
  throw new Error('PUBLIC_API_URL debe ser una URL HTTPS sin ruta final');
}
await mkdir(target, { recursive: true });
await cp(source, target, { recursive: true, force: true });
await writeFile(path.join(target, 'config.js'), `window.PET_FINDER_API_URL = ${JSON.stringify(apiUrl)};\n`);
await writeFile(path.join(target, '.nojekyll'), '');
console.log(`Frontend preparado en docs/ (${apiUrl || 'API pendiente'})`);
