const $ = id => document.getElementById(id);
const images = { avatar: null, photo: null };
const loading = { avatar: 0, photo: 0 };
const coinIds = ['bitcoin', 'lightning', 'monero', 'zcash'];
const coinNames = { bitcoin: 'Bitcoin', lightning: 'Lightning', monero: 'Monero', zcash: 'Zcash' };

// Send counts in order so concurrent events do not compete for the same counter.
let countQueue = Promise.resolve();
let sent = new Set();
function count(event) {
  if (sent.has(event)) return;
  sent.add(event);
  countQueue = countQueue.catch(() => {}).then(() => fetch('/api/simulator-counts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event }),
    credentials: 'omit',
    keepalive: true,
  })).catch(() => {
    // The simulator still works if an aggregate count cannot be saved.
  });
}

const simulator = $('simulator');
const start = () => count('started');
simulator.addEventListener('input', start);
simulator.addEventListener('change', start);
simulator.addEventListener('click', event => {
  if (event.target.closest('button, label, input, select')) start();
});

function setError(id, message) {
  const el = $(id + '-error');
  el.textContent = message || '';
  el.hidden = !message;
  const input = $(id) || $(id + '-input');
  if (input) {
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
}

function report(errors) {
  let first = null;
  for (const [id, message] of Object.entries(errors)) {
    setError(id, message);
    if (message && !first) first = $(id) || $(id + '-input');
  }
  if (first) first.focus();
  return !first;
}

let currentStep = 1;
function show(step) {
  currentStep = step;
  for (let i = 1; i <= 3; i++) $('step-' + i).hidden = i !== step;
  simulator.hidden = step === 4;
  $('step-4').hidden = step !== 4;
  for (const item of document.querySelectorAll('[data-progress]')) {
    const n = Number(item.dataset.progress);
    if (n === step) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
    item.classList.toggle('is-done', n < step);
  }
  const target = $('step-' + step);
  target.querySelector('h2').focus({ preventScroll: true });
  document.querySelector('.try-progress').scrollIntoView({ block: 'start', behavior: 'auto' });
}

function revoke(url) {
  if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
}

function renderImages() {
  const name = $('store-name').value.trim();
  const initial = name ? Array.from(name)[0].toUpperCase() : '?';
  for (const el of [$('avatar-preview'), $('shop-avatar')]) {
    el.replaceChildren();
    if (images.avatar) {
      const img = document.createElement('img');
      img.src = images.avatar;
      img.alt = '';
      el.append(img);
    } else el.textContent = initial;
  }
  $('avatar-label').textContent = images.avatar ? 'Change avatar' : 'Add avatar';
  $('avatar-remove').hidden = !images.avatar;
  const photo = $('photo-preview');
  if (images.photo) {
    photo.src = images.photo;
    photo.hidden = false;
  } else {
    photo.removeAttribute('src');
    photo.hidden = true;
  }
  $('photo-label').textContent = images.photo ? 'Change photo' : 'Add photos';
  $('photo-remove').hidden = !images.photo;
}

function setImage(kind, url) {
  revoke(images[kind]);
  images[kind] = url;
  renderImages();
}

const generations = { avatar: 0, photo: 0 };
for (const kind of ['avatar', 'photo']) {
  const input = $(kind + '-input');
  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    const generation = ++generations[kind];
    loading[kind] = 0;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setError(kind, 'Choose a PNG, JPEG, WebP or GIF image.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError(kind, 'Choose an image smaller than 20 MB.');
      return;
    }
    const url = URL.createObjectURL(file);
    loading[kind] = 1;
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (generation !== generations[kind]) {
        revoke(url);
        return;
      }
      loading[kind] = 0;
      setError(kind, '');
      setImage(kind, url);
    } catch {
      revoke(url);
      if (generation === generations[kind]) {
        loading[kind] = 0;
        setError(kind, 'This image could not be opened. Choose another one.');
      }
    }
  });
  $(kind + '-remove').addEventListener('click', () => {
    generations[kind]++;
    loading[kind] = 0;
    setError(kind, '');
    setImage(kind, null);
  });
}

$('photo-sample').addEventListener('click', () => {
  generations.photo++;
  loading.photo = 0;
  setError('photo', '');
  setImage('photo', '/try/sample-product.svg');
});

$('store-name').addEventListener('input', () => {
  renderImages();
  setError('store-name', '');
});

$('step-1').addEventListener('submit', event => {
  event.preventDefault();
  start();
  const name = $('store-name').value.trim();
  let error = '';
  if (!name) error = 'Give the store a name.';
  else if (new TextEncoder().encode(name).length > 64) error = 'The name is at most 64 characters.';
  const avatarError = loading.avatar ? 'Wait for the image to finish loading.' : '';
  if (!report({ 'store-name': error, ...(avatarError || loading.avatar ? { avatar: avatarError } : {}) })) return;
  show(2);
});

function parsePrice() {
  const currency = $('currency').value;
  const text = $('price').value.trim().replace(/,/g, '');
  const pattern = currency === 'SAT' ? /^\d+$/ : /^\d+(\.\d{0,2})?$/;
  if (!pattern.test(text)) return null;
  const number = Number(text);
  if (!Number.isFinite(number) || number <= 0) return null;
  const minor = Math.round(number * (currency === 'SAT' ? 1 : 100));
  return Number.isSafeInteger(minor) ? number : null;
}

$('currency').addEventListener('change', () => {
  const sats = $('currency').value === 'SAT';
  $('price-label').textContent = sats ? 'Price (sats)' : 'Price (USD)';
  $('price').inputMode = sats ? 'numeric' : 'decimal';
  $('price').placeholder = sats ? '25000' : '12.50';
  $('price-hint').textContent = sats ? 'Buyers pay exactly this many sats.' : 'Buyers pay the crypto value of this price when they order.';
  setError('price', '');
});

$('step-2').addEventListener('submit', event => {
  event.preventDefault();
  start();
  const title = $('listing-title').value.trim();
  const currency = $('currency').value;
  const ok = report({
    'listing-title': !title ? 'Give the listing a title.' : '',
    category: !$('category').value ? 'Choose a category.' : '',
    photo: loading.photo ? 'Wait for the image to finish loading.' : !images.photo ? 'Add at least one photo to publish.' : '',
    price: parsePrice() === null ? (currency === 'SAT' ? 'Enter a price in whole sats.' : 'Enter a price in USD, like 12.50.') : '',
    'ship-from': !$('ship-from').value ? 'Choose the country it ships from.' : '',
  });
  if (ok) show(3);
});

function updateCoins(event) {
  const bitcoin = $('coin-bitcoin');
  const lightning = $('coin-lightning');
  let message = '';
  if (!bitcoin.checked && lightning.checked) {
    lightning.checked = false;
    message = 'Lightning needs Bitcoin, so Lightning is off too.';
  }
  lightning.disabled = !bitcoin.checked;
  setError('coins', message);
}
for (const id of coinIds) $('coin-' + id).addEventListener('change', updateCoins);

$('step-3').addEventListener('submit', event => {
  event.preventDefault();
  start();
  const selected = coinIds.filter(id => $('coin-' + id).checked);
  if (!$('coin-bitcoin').checked && !$('coin-monero').checked && !$('coin-zcash').checked) {
    setError('coins', 'Keep at least one of Bitcoin, Monero, or Zcash on.');
    $('coin-bitcoin').focus();
    return;
  }
  setError('coins', '');
  renderImages();
  const title = $('listing-title').value.trim();
  const price = parsePrice();
  $('shop-name').textContent = $('store-name').value.trim();
  $('shop-tagline').textContent = $('tagline').value.trim();
  $('shop-tagline').hidden = !$('tagline').value.trim();
  $('shop-accepts').textContent = 'Accepts ' + selected.map(id => coinNames[id]).join(', ');
  $('shop-photo').src = images.photo;
  $('shop-photo').alt = title;
  $('shop-title').textContent = title;
  $('shop-price').textContent = $('currency').value === 'SAT'
    ? price.toLocaleString('en-US') + ' sats'
    : price.toFixed(2) + ' USD';
  $('shop-meta').textContent = $('category').value + ' · Ships from ' + $('ship-from').value;
  count('finished');
  show(4);
});

for (const button of document.querySelectorAll('[data-back]')) {
  button.addEventListener('click', () => show(Number(button.dataset.back)));
}

$('restart').addEventListener('click', () => {
  for (const id of ['step-1', 'step-2', 'step-3']) $(id).reset();
  for (const kind of ['avatar', 'photo']) {
    generations[kind]++;
    loading[kind] = 0;
    setImage(kind, null);
  }
  for (const el of document.querySelectorAll('.seller-error')) {
    el.hidden = true;
    el.textContent = '';
  }
  for (const el of document.querySelectorAll('[aria-invalid]')) el.removeAttribute('aria-invalid');
  $('coin-lightning').disabled = false;
  $('currency').dispatchEvent(new Event('change', { bubbles: false }));
  sent = new Set();
  show(1);
});

function detectOS() {
  const ua = navigator.userAgent || '';
  const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  if (/android/i.test(ua) || /android/i.test(platform)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua) || (/mac/i.test(platform) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/win/i.test(platform) || /windows/i.test(ua)) return 'windows';
  if (/mac/i.test(platform) || /macintosh|mac os x/i.test(ua)) return 'mac';
  if (/linux/i.test(platform) || /linux/i.test(ua)) return 'linux';
  return 'other';
}

const primary = $('primary-download');
const os = detectOS();
const platforms = {
  mac: ['dmg', 'Download for Mac'],
  windows: ['exe', 'Download for Windows'],
  linux: ['appimage', 'Download AppImage for Linux'],
  android: ['apk', 'Download the Android APK'],
};
let primarySource = null;
if (platforms[os]) {
  const [asset, label] = platforms[os];
  primarySource = document.querySelector('.try-other a[data-release-asset="' + asset + '"]');
  if (primarySource) {
    primary.textContent = label;
    primary.setAttribute('href', primarySource.getAttribute('href'));
    primary.setAttribute('data-release-asset', asset);
    primary.setAttribute('data-download', '');
  }
  if (os === 'android') $('download-note').textContent = 'The Android app manages a shop that runs on your home computer.';
  if (os === 'windows') $('download-note').textContent = "The Windows installer isn't signed with a developer certificate, so SmartScreen may show a warning.";
} else {
  primary.textContent = 'See all downloads';
  primary.setAttribute('href', '/#start');
  $('download-note').textContent = os === 'ios'
    ? 'There is no iPhone or iPad app. Open openbazaar.org on a Mac, Windows or Linux computer to download OpenBazaar.'
    : 'Choose the download for your computer.';
}

// Keep the main button in sync with the refreshed release links.
function syncPrimary() {
  if (primarySource) primary.setAttribute('href', primarySource.getAttribute('href'));
}
if (primarySource) new MutationObserver(syncPrimary).observe(primarySource, { attributes: true, attributeFilter: ['href'] });

function trackDownload(event) {
  const link = event.target.closest('a[data-download]');
  if (!link) return;
  if (event.type === 'auxclick' && event.button !== 1) return;
  if (link === primary) syncPrimary();
  count('downloadClicked');
}
document.addEventListener('click', trackDownload, true);
document.addEventListener('auxclick', trackDownload, true);

renderImages();

// Clear a field's validation message as soon as the visitor corrects that field.
for (const [field, error] of [
  ['listing-title', 'listing-title'], ['category', 'category'], ['price', 'price'], ['ship-from', 'ship-from'], ['currency', 'price'],
]) {
  for (const type of ['input', 'change']) {
    $(field).addEventListener(type, () => {
      setError(error, '');
    });
  }
}
