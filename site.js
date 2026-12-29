document.documentElement.classList.add('js');

const menuButton = document.querySelector('.menu-button');
const navLinks = document.querySelector('#nav-links');
const setMenu = open => {
  menuButton.setAttribute('aria-expanded', String(open));
  navLinks.classList.toggle('open', open);
};
menuButton.hidden = false;
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
navLinks.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    menuButton.focus();
  }
});

const releaseText = {
  short: release => release.shortLabel,
  long: release => release.longLabel,
  version: release => release.version,
  tag: release => release.tag,
  docker: release => release.docker,
};

function applyRelease(release) {
  if (!release || !release.assets) return;
  document.querySelectorAll('[data-release-asset]').forEach(link => {
    const asset = release.assets[link.getAttribute('data-release-asset')];
    if (asset && asset.url) link.setAttribute('href', asset.url);
  });
  document.querySelectorAll('[data-release-link="notes"]').forEach(link => {
    if (release.notesUrl) link.setAttribute('href', release.notesUrl);
  });
  document.querySelectorAll('[data-release-size]').forEach(node => {
    const asset = release.assets[node.getAttribute('data-release-size')];
    if (asset && asset.sizeLabel) node.textContent = asset.sizeLabel;
  });
  document.querySelectorAll('[data-release-text]').forEach(node => {
    const read = releaseText[node.getAttribute('data-release-text')];
    const value = read ? read(release) : '';
    if (value) node.textContent = value;
  });
}

async function refreshRelease() {
  for (const url of ['/api/release', '/release.json']) {
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!response.ok) continue;
      applyRelease(await response.json());
      return;
    } catch {
      // Keep the built-in fallback links if live release data is unavailable.
    }
  }
}

refreshRelease();
