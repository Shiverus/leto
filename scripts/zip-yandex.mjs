import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { zipSync } from 'fflate';

const source = 'dist-yandex';
const entries = {};

for (const entry of await readdir(source, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const path = join(entry.parentPath, entry.name);
  const name = relative(source, path).split(sep).join('/');
  entries[name] = await readFile(path);
}

if (!entries['index.html']) {
  throw new Error('В корне сборки отсутствует index.html.');
}

const data = zipSync(entries, { level: 9 });
await mkdir('release', { recursive: true });
await writeFile('release/leto-vo-dvore-yandex.zip', data);
console.log(`release/leto-vo-dvore-yandex.zip · ${Math.round(data.byteLength / 1024)} КиБ`);
