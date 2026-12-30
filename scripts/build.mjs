import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyReleaseToHtml, resolveRelease } from '../lib/release.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

const COPY = [
  'assets',
  'fonts',
  'howto',
  'paper',
  'sell',
  'try',
  'index.html',
  'styles.css',
  'site.js',
  'ob-market-logo-256.png',
];

const release = await resolveRelease();

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const name of COPY) {
  cpSync(join(root, name), join(dist, name), { recursive: true });
}

for (const page of ['index.html', 'howto/index.html', 'try/index.html']) {
  const path = join(dist, page);
  writeFileSync(path, applyReleaseToHtml(readFileSync(path, 'utf8'), release));
}

writeFileSync(join(dist, 'release.json'), `${JSON.stringify(release, null, 2)}\n`);
console.log(`Built site for ${release.tag} (${release.source})`);
