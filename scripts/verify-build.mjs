import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const index = readFileSync(join(dist, 'index.html'), 'utf8');
const howto = readFileSync(join(dist, 'howto/index.html'), 'utf8');
const release = JSON.parse(readFileSync(join(dist, 'release.json'), 'utf8'));

const pages = `${index}\n${howto}`;
if (pages.includes('alpha.24') || pages.includes('alpha 24')) {
  throw new Error('Built pages still mention alpha.24');
}
if (!pages.includes(release.version) || !pages.includes(release.shortLabel)) {
  throw new Error(`Built pages do not show ${release.tag}`);
}

const urls = [
  ...Object.values(release.assets).map(asset => asset.url),
  release.notesUrl,
];

async function check(url) {
  const response = await fetch(url, { method: 'HEAD', redirect: 'follow' });
  if (!response.ok) {
    const retry = await fetch(url, { method: 'GET', redirect: 'follow' });
    if (!retry.ok) throw new Error(`${url} returned ${retry.status}`);
  }
}

for (const url of urls) {
  await check(url);
  console.log(`ok ${url}`);
}

const hrefs = [...index.matchAll(/https:\/\/github\.com\/OpenBazaar\/openbazaar-rs\/releases\/download\/[^"]+/g)].map(match => match[0]);
if (hrefs.length < 11) throw new Error(`Expected download links, found ${hrefs.length}`);
for (const href of hrefs) {
  if (!href.includes(release.tag) && !href.endsWith('/SHA256SUMS')) {
    throw new Error(`Download URL is not on ${release.tag}: ${href}`);
  }
  if (!urls.includes(href) && href.includes('/releases/download/')) {
    await check(href);
    console.log(`ok ${href}`);
  }
}

console.log(`Verified ${release.tag} downloads`);
