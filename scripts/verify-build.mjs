import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const index = readFileSync(join(dist, 'index.html'), 'utf8');
const howto = readFileSync(join(dist, 'howto/index.html'), 'utf8');
const release = JSON.parse(readFileSync(join(dist, 'release.json'), 'utf8'));

const sell = readFileSync(join(dist, 'sell/index.html'), 'utf8');
const trial = readFileSync(join(dist, 'try/index.html'), 'utf8');
if (!index.includes('href="/try/"') || !sell.includes('href="/try/"')) throw new Error('Missing link to the store simulator');
if (!trial.includes('href="/sell/"')) throw new Error('Simulator is missing the seller page link');
const pages = `${index}\n${howto}\n${sell}`;
if (trial.includes('\u2014') || trial.includes('\u2013')) throw new Error('Simulator contains an em dash or en dash');
if (!index.includes('href="/sell/"')) throw new Error('Homepage is missing the seller page link');
if (pages.includes('\u2014') || pages.includes('\u2013')) {
  throw new Error('Built pages contain an em dash or en dash');
}
for (const phrase of [
  'Alpha.26 is an alpha on Bitcoin mainnet',
  'recovery phrase',
  'Bitcoin network',
  'shop.openbazaar.org',
  'in-app updater',
  'testnet4/faucet',
  'Settings, then Coins',
  'discoverable for free',
  'public servers over Tor',
]) {
  if (!pages.includes(phrase)) throw new Error(`Built pages are missing: ${phrase}`);
}
for (const stale of [
  'test networks only',
  'Don’t use real money',
  'Test coins only',
  'Try it today, with test coins',
  'test coins with no value, so nothing bought or sold is real yet',
  'Off by default on mainnet',
  'off by default on mainnet',
  'stay off in the desktop app',
  'until you name a server',
  'until you name a Monero server',
  'Monero stays off',
  'Zcash stays off',
  'leaves Lightning off',
  'Monero is on for Testnet4 practice',
  'until you turn them on',
]) {
  if (pages.includes(stale)) throw new Error(`Built pages still say: ${stale}`);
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
