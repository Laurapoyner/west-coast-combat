import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), 'dist');
const read = file => readFileSync(join(root, file), 'utf8');
const html = read('index.html');
const css = read('style.css');
const js = read('app.js');
new Script(js, { filename: 'app.js' });

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
assert.equal(ids.length, new Set(ids).size, 'Det samme id er brugt flere steder.');
const media = new Set();
const links = [
  ...html.matchAll(/\b(?:src|href|poster)="([^"]+)"/g),
  ...css.matchAll(/url\(["']?([^)"']+)["']?\)/g),
];
for (const [, ref] of links) {
  if (ref.startsWith('#')) {
    assert(ids.includes(ref.slice(1)), 'Ukendt henvisning ' + ref);
    continue;
  }
  if (/^https:\/\//.test(ref)) continue;
  const path = join(root, ref.split('?')[0]);
  assert(statSync(path).isFile() && statSync(path).size > 0, 'Mangler filen ' + ref);
  if (ref.endsWith('.mp4') || ref.endsWith('.webp')) media.add(ref);
}
for (const ref of media) {
  const format = ref.endsWith('.mp4') ? 'ftyp' : 'WEBP';
  const offset = format === 'ftyp' ? 4 : 8;
  const header = readFileSync(join(root, ref)).toString('ascii', offset, offset + 4);
  assert.equal(header, format, 'Kontrollér filformatet i ' + ref);
}
for (const [, id] of js.matchAll(/\$\("#([a-z0-9-]+)"\)/gi)) {
  assert(ids.includes(id), 'Manglende id i HTML ' + id);
}
console.log('Kontrol gennemført for', links.length, 'henvisninger og', media.size, 'mediefiler.');

// Nye adresser ved ændringer, så en gemt CSS- eller JS-fil ikke blandes med ny HTML.
const versioned = html.replace(/"(style\.css|app\.js)(?:\?v=[0-9a-f]+)?"/g, (_, file) => {
  const version = createHash('sha256').update(read(file)).digest('hex').slice(0, 12);
  return `"${file}?v=${version}"`;
});
if (versioned !== html) {
  writeFileSync(join(root, 'index.html'), versioned);
  console.log('Opdaterede filversioner i dist/index.html.');
}
