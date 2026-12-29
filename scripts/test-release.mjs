import assert from 'node:assert/strict';
import {
  applyReleaseToHtml,
  fallbackRelease,
  pickRelease,
  resolveRelease,
} from '../lib/release.js';

function asset(name, size = 10_000_000) {
  return {
    name,
    size,
    browser_download_url: `https://example.test/${name}`,
  };
}

function completeRelease(tag, published_at, extra = {}) {
  const version = tag.replace(/^v/, '');
  return {
    tag_name: tag,
    draft: false,
    prerelease: true,
    published_at,
    assets: [
      asset(`OpenBazaar_${version}_universal.dmg`),
      asset(`OpenBazaar_${version}_universal.app.zip`),
      asset(`OpenBazaar_${version}_x64-setup.exe`),
      asset(`OpenBazaar_${version}_amd64.AppImage`),
      asset(`OpenBazaar_${version}_amd64.deb`),
      asset(`ob-node_${version}_linux-x86_64.tar.gz`),
      asset(`ob-node_${version}_linux-arm64.tar.gz`),
      asset(`ob-node_${version}_macos-universal.tar.gz`),
      asset(`OpenBazaar_${version}_android.apk`),
      asset(`OpenBazaar_${version}_android.apk.sha256`, 104),
      asset('SHA256SUMS', 1200),
    ],
    ...extra,
  };
}

const fallback = fallbackRelease();
assert.equal(fallback.tag, 'v0.1.0-alpha.25');
assert.equal(fallback.assets.dmg.sizeLabel, '79 MB');
assert.equal(fallback.source, 'fallback');

const picked = pickRelease([
  completeRelease('v0.1.0-alpha.26', '2026-12-28T00:00:00Z', { draft: true }),
  {
    tag_name: 'v0.1.0-alpha.26',
    draft: false,
    prerelease: true,
    published_at: '2026-12-27T00:00:00Z',
    assets: [asset('SHA256SUMS')],
  },
  completeRelease('v0.1.0-alpha.25', '2026-12-22T15:41:30Z'),
  completeRelease('v0.1.0-alpha.24', '2026-12-20T04:46:48Z'),
]);
assert.equal(picked.tag, 'v0.1.0-alpha.25');
assert.equal(picked.shortLabel, 'alpha 25');

const newer = pickRelease([
  completeRelease('v0.1.0-alpha.26', '2026-12-28T00:00:00Z'),
  completeRelease('v0.1.0-alpha.25', '2026-12-22T15:41:30Z'),
]);
assert.equal(newer.tag, 'v0.1.0-alpha.26');
assert.equal(newer.assets.dmg.url, 'https://example.test/OpenBazaar_0.1.0-alpha.26_universal.dmg');

const unreachable = await resolveRelease(async () => {
  throw new Error('offline');
});
assert.equal(unreachable.tag, 'v0.1.0-alpha.25');
assert.equal(unreachable.source, 'fallback');

const html = applyReleaseToHtml(
  '<a data-release-asset="dmg" href="https://old">Mac</a><span data-release-size="dmg">80 MB</span><span data-release-text="short">alpha 24</span>',
  fallback,
);
assert.match(html, /v0\.1\.0-alpha\.25\/OpenBazaar_0\.1\.0-alpha\.25_universal\.dmg/);
assert.match(html, />79 MB</);
assert.match(html, />alpha 25</);

console.log('release tests passed');
