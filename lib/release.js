const REPO = 'OpenBazaar/openbazaar-rs';
const RELEASES_URL = `https://api.github.com/repos/${REPO}/releases?per_page=100`;

export const FALLBACK_TAG = 'v0.1.0-alpha.25';

const ASSET_SPECS = [
  ['dmg', version => `OpenBazaar_${version}_universal.dmg`],
  ['zip', version => `OpenBazaar_${version}_universal.app.zip`],
  ['exe', version => `OpenBazaar_${version}_x64-setup.exe`],
  ['appimage', version => `OpenBazaar_${version}_amd64.AppImage`],
  ['deb', version => `OpenBazaar_${version}_amd64.deb`],
  ['nodeLinux', version => `ob-node_${version}_linux-x86_64.tar.gz`],
  ['nodeArm', version => `ob-node_${version}_linux-arm64.tar.gz`],
  ['nodeMac', version => `ob-node_${version}_macos-universal.tar.gz`],
  ['apk', version => `OpenBazaar_${version}_android.apk`],
  ['apkSha', version => `OpenBazaar_${version}_android.apk.sha256`],
  ['sums', () => 'SHA256SUMS'],
];

const FALLBACK_SIZES = {
  dmg: 79842066,
  zip: 78609384,
  exe: 26505482,
  appimage: 119282168,
  deb: 44960526,
  nodeLinux: 35183210,
  nodeArm: 36115675,
  nodeMac: 61991581,
  apk: 85637092,
  apkSha: 104,
  sums: 1389,
};

export function versionFromTag(tag) {
  return String(tag || '').replace(/^v/, '');
}

export function labelsForVersion(version) {
  const match = String(version).match(/^(\d+\.\d+\.\d+)-([A-Za-z]+)\.(\d+)$/);
  if (match) {
    return {
      shortLabel: `${match[2]} ${match[3]}`,
      longLabel: `${match[1]} ${match[2]} ${match[3]}`,
    };
  }
  return { shortLabel: version, longLabel: version };
}

export function sizeLabel(bytes) {
  return `${Math.floor(Number(bytes) / 1_000_000)} MB`;
}

function downloadUrl(tag, name) {
  return `https://github.com/${REPO}/releases/download/${tag}/${name}`;
}

function notesUrl(tag) {
  return `https://github.com/${REPO}/releases/tag/${tag}`;
}

export function releaseFromAssets(tag, assetsByName, source) {
  const version = versionFromTag(tag);
  const assets = {};
  for (const [key, nameFor] of ASSET_SPECS) {
    const name = nameFor(version);
    const asset = assetsByName[name];
    if (!asset) return null;
    assets[key] = {
      name,
      url: asset.browser_download_url || downloadUrl(tag, name),
      size: asset.size,
      sizeLabel: sizeLabel(asset.size),
    };
  }
  const labels = labelsForVersion(version);
  return {
    tag,
    version,
    shortLabel: labels.shortLabel,
    longLabel: labels.longLabel,
    notesUrl: notesUrl(tag),
    docker: `ghcr.io/openbazaar/ob-node:${version}`,
    source,
    assets,
  };
}

export function fallbackRelease() {
  const tag = FALLBACK_TAG;
  const version = versionFromTag(tag);
  const assetsByName = {};
  for (const [key, nameFor] of ASSET_SPECS) {
    const name = nameFor(version);
    assetsByName[name] = {
      size: FALLBACK_SIZES[key],
      browser_download_url: downloadUrl(tag, name),
    };
  }
  return releaseFromAssets(tag, assetsByName, 'fallback');
}

function assetsByName(release) {
  const map = {};
  for (const asset of release.assets || []) {
    if (asset && asset.name) map[asset.name] = asset;
  }
  return map;
}

export function pickRelease(releases) {
  const published = (releases || [])
    .filter(release => release && !release.draft && release.published_at && release.tag_name)
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));

  for (const release of published) {
    const picked = releaseFromAssets(release.tag_name, assetsByName(release), 'github');
    if (picked) return picked;
  }
  return null;
}

async function fetchJson(url, fetchImpl) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'openbazaar-site',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetchImpl(url, { headers });
  if (!response.ok) {
    throw new Error(`GitHub releases request failed: ${response.status}`);
  }
  return { data: await response.json(), link: response.headers.get('link') || '' };
}

function nextLink(linkHeader) {
  const match = /<([^>]+)>;\s*rel="next"/.exec(linkHeader || '');
  return match ? match[1] : null;
}

export async function fetchPublishedReleases(fetchImpl = fetch, startUrl = RELEASES_URL) {
  const releases = [];
  let url = startUrl;
  for (let page = 0; url && page < 5; page += 1) {
    const { data, link } = await fetchJson(url, fetchImpl);
    if (!Array.isArray(data)) throw new Error('GitHub releases response was not a list');
    releases.push(...data);
    url = nextLink(link);
  }
  return releases;
}

export async function resolveRelease(fetchImpl = fetch) {
  try {
    const releases = await fetchPublishedReleases(fetchImpl);
    return pickRelease(releases) || fallbackRelease();
  } catch {
    return fallbackRelease();
  }
}

const TEXT_FIELDS = {
  short: release => release.shortLabel,
  long: release => release.longLabel,
  version: release => release.version,
  tag: release => release.tag,
  docker: release => release.docker,
};

export function applyReleaseToHtml(html, release) {
  let out = html;

  out = out.replace(
    /(<a\b[^>]*\bdata-release-asset="([^"]+)"[^>]*\bhref=")([^"]*)(")/g,
    (full, start, key, _href, end) => {
      const asset = release.assets[key];
      return asset ? `${start}${asset.url}${end}` : full;
    },
  );
  out = out.replace(
    /(<a\b[^>]*\bhref=")([^"]*)("[^>]*\bdata-release-asset="([^"]+)")/g,
    (full, start, _href, end, key) => {
      const asset = release.assets[key];
      return asset ? `${start}${asset.url}${end}` : full;
    },
  );
  out = out.replace(
    /(<a\b[^>]*\bdata-release-link="notes"[^>]*\bhref=")([^"]*)(")/g,
    `$1${release.notesUrl}$3`,
  );
  out = out.replace(
    /(<a\b[^>]*\bhref=")([^"]*)("[^>]*\bdata-release-link="notes")/g,
    `$1${release.notesUrl}$3`,
  );
  out = out.replace(
    /(<[^>]*\bdata-release-size="([^"]+)"[^>]*>)([^<]*)/g,
    (full, start, key) => {
      const asset = release.assets[key];
      return asset ? `${start}${asset.sizeLabel}` : full;
    },
  );
  out = out.replace(
    /(<[^>]*\bdata-release-text="([^"]+)"[^>]*>)([^<]*)/g,
    (full, start, key) => {
      const value = TEXT_FIELDS[key] ? TEXT_FIELDS[key](release) : null;
      return value ? `${start}${value}` : full;
    },
  );

  return out;
}
