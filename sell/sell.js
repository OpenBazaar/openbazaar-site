const form = document.querySelector('#seller-form');
const status = document.querySelector('#form-status');
const success = document.querySelector('#form-success');
const submit = form.querySelector('button[type="submit"]');
const placeholders = {
  email: 'you@example.com',
  x: '@yourhandle',
  nostr: 'npub1...',
  signal: 'Signal username',
  session: 'Session ID',
};

form.noValidate = true;
form.elements.contactMethod.addEventListener('change', event => {
  form.elements.contact.placeholder = placeholders[event.target.value] || '';
});

function elements(name) {
  return [...form.querySelectorAll('[name="' + name + '"]')];
}

function showErrors(errors) {
  for (const node of form.querySelectorAll('.seller-error')) {
    node.hidden = true;
    node.textContent = '';
  }
  for (const node of form.querySelectorAll('[aria-invalid]')) node.removeAttribute('aria-invalid');
  let first = null;
  for (const [name, message] of Object.entries(errors)) {
    const node = document.getElementById(name + '-error');
    if (!node) continue;
    node.textContent = message;
    node.hidden = false;
    for (const input of elements(name)) {
      input.setAttribute('aria-invalid', 'true');
      if (!first) first = input;
    }
  }
  return first;
}

function showStatus(message) {
  status.textContent = message;
  status.hidden = false;
  status.focus();
}

let sending = false;
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (sending) return;
  status.hidden = true;

  const data = new FormData(form);
  const payload = {};
  for (const name of ['contactMethod', 'contact', 'sells', 'listingCount', 'link', 'hosting', 'notes', 'website']) {
    payload[name] = String(data.get(name) || '').trim();
  }
  payload.categories = data.getAll('categories');
  payload.coins = data.getAll('coins');

  const errors = {};
  if (!payload.contactMethod) errors.contactMethod = 'Choose how we should contact you.';
  if (!payload.contact) errors.contact = 'Enter your contact address or handle.';
  else if (payload.contactMethod === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.contact)) {
    errors.contact = 'Enter a valid email address.';
  }
  if (!payload.categories.length) errors.categories = 'Choose at least one category.';
  if (payload.categories.includes('other') && !payload.sells) errors.sells = 'Tell us what else you sell.';
  if (payload.link) {
    try {
      const url = new URL(payload.link);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('bad url');
    } catch {
      errors.link = 'Enter a full link starting with http:// or https://.';
    }
  }
  if (!payload.coins.length) errors.coins = 'Choose at least one coin.';
  if (!payload.hosting) errors.hosting = 'Choose how you would run it.';

  for (const field of form.querySelectorAll('input[maxlength], textarea[maxlength]')) {
    if (payload[field.name] && payload[field.name].length > field.maxLength) {
      errors[field.name] = 'Use ' + field.maxLength + ' characters or fewer.';
    }
  }

  const first = showErrors(errors);
  if (first) {
    status.textContent = 'Check the highlighted fields and try again.';
    status.hidden = false;
    first.focus();
    return;
  }

  sending = true;
  submit.disabled = true;
  submit.textContent = 'Sending...';
  try {
    const response = await fetch('/api/sell-interest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => null);
    if (response.ok && result && result.ok) {
      form.hidden = true;
      form.reset();
      success.textContent = result.message;
      success.hidden = false;
      success.focus();
      return;
    }
    if (result && result.errors) showErrors(result.errors);
    showStatus(result && result.error ? result.error : 'We could not save your submission. Please try again later.');
  } catch {
    showStatus('We could not reach the server. Check your connection and try again.');
  } finally {
    sending = false;
    submit.disabled = false;
    submit.textContent = 'Send my details';
  }
});
