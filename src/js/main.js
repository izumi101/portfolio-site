// Progressive enhancement: the site works without this file.
const root = document.documentElement;
root.classList.add('js');

// --- Language memory (key `lang`, the only thing stored in the browser) ---
function saveLang(code) {
  try {
    localStorage.setItem('lang', code);
  } catch {
    /* storage unavailable: ignore */
  }
}
document.querySelectorAll('a[data-lang]').forEach((a) => {
  a.addEventListener('click', () => saveLang(a.dataset.lang));
});

// --- Mobile menu: button is created by JS, so no dead button without JS ---
const nav = document.getElementById('site-nav');
if (nav) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'menu-toggle';
  button.textContent = nav.dataset.menuLabel || 'Menu';
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', 'site-nav');
  nav.before(button);

  const mq = window.matchMedia('(min-width: 48em)');
  const set = (open) => {
    nav.dataset.collapsed = String(!open);
    button.setAttribute('aria-expanded', String(open));
  };
  set(false);
  button.addEventListener('click', () => set(button.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && button.getAttribute('aria-expanded') === 'true' && !mq.matches) {
      set(false);
      button.focus();
    }
  });
  mq.addEventListener('change', () => set(false));
}

// --- Contact form: client-side validation with localized messages from data-* attributes ---
const form = document.querySelector('form.contact-form');
if (form) {
  const msg = (key) => form.dataset[key];
  const fields = {
    name: { el: form.elements.name, err: document.getElementById('f-name-error') },
    email: { el: form.elements.email, err: document.getElementById('f-email-error') },
    message: { el: form.elements.message, err: document.getElementById('f-message-error') },
  };
  const status = form.querySelector('.form-status');
  const submit = form.querySelector('button[type="submit"]');

  const setError = (f, text) => {
    f.err.textContent = text || '';
    f.err.hidden = !text;
    if (text) f.el.setAttribute('aria-invalid', 'true');
    else f.el.removeAttribute('aria-invalid');
  };
  const validate = () => {
    const v = {
      name: fields.name.el.value.trim(),
      email: fields.email.el.value.trim(),
      message: fields.message.el.value.trim(),
    };
    const errors = {
      name: v.name ? '' : msg('msgNameRequired'),
      email: !v.email ? msg('msgEmailRequired') : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email) ? '' : msg('msgEmailInvalid'),
      message: !v.message ? msg('msgMessageRequired') : v.message.length < 10 ? msg('msgMessageShort') : '',
    };
    Object.keys(fields).forEach((k) => setError(fields[k], errors[k]));
    return Object.keys(errors).find((k) => errors[k]);
  };
  const show = (text) => {
    status.textContent = text;
    status.hidden = false;
    status.focus();
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.hidden = true;
    const firstInvalid = validate();
    if (firstInvalid) {
      fields[firstInvalid].el.focus();
      return;
    }
    const label = submit.textContent;
    submit.disabled = true;
    submit.textContent = form.dataset.labelSending;
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      const data = await res.json().catch(() => null);
      if (res.ok && data && data.ok) {
        form.reset();
        show(msg('msgSuccess'));
      } else if (res.status === 400 && data && data.errors) {
        // Server-side validation failed: show its localized messages next to the fields.
        Object.keys(fields).forEach((k) => setError(fields[k], data.errors[k]));
        const first = Object.keys(fields).find((k) => data.errors[k]);
        if (first) fields[first].el.focus();
        else show(msg('msgInvalid'));
      } else if (res.status === 429) {
        show(msg('msgRateLimited'));
      } else {
        // Server or network failure: no mailto address is exposed; point to the GitHub link on the page.
        show(`${msg('msgError')} ${msg('msgFallback')}`);
      }
    } catch {
      show(`${msg('msgError')} ${msg('msgFallback')}`);
    } finally {
      submit.disabled = false;
      submit.textContent = label;
    }
  });
}
