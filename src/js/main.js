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

// --- Mobile menu: button is in the HTML but hidden by CSS unless JS is on (see js-flag.js) ---
const nav = document.getElementById('site-nav');
const button = document.querySelector('.menu-toggle');
if (nav && button) {
  const mq = window.matchMedia('(min-width: 48em)');
  const set = (open) => {
    nav.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => set(button.getAttribute('aria-expanded') !== 'true'));
  // Escape closes the open menu whether focus is on the button or inside the list.
  document.addEventListener('keydown', (e) => {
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

// --- Starfield: decorative canvas behind the hero and the 404 band (progressive enhancement) ---
// Colour comes from the CSS custom property --star, so both colour schemes work. One static frame with reduced motion.
function startStarfield(canvas) {
  const host = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  if (!host || !ctx) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scheme = window.matchMedia('(prefers-color-scheme: light)');
  let w = 0;
  let h = 0;
  let stars = [];
  let keep = []; // keep-out boxes: no bright star is ever drawn behind text, so text contrast does not depend on the stars
  let color = '#ffffff';
  let onScreen = true;
  let frame = 0;
  let last = 0;
  let t0 = performance.now();
  let lastT = 0;

  const readColor = () => {
    color = getComputedStyle(canvas).getPropertyValue('--star').trim() || '#ffffff';
  };
  const measureKeepOut = () => {
    const base = canvas.getBoundingClientRect();
    keep = [...host.querySelectorAll('h1, h2, h3, p, a, li, span')]
      .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()))
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width && r.height)
      .map((r) => ({ l: r.left - base.left - 6, t: r.top - base.top - 6, r: r.right - base.left + 6, b: r.bottom - base.top + 6 }));
  };
  // 0 inside a keep-out box, rising to 1 within 14 px of it
  const visibility = (x, y) => {
    let m = 1;
    for (const k of keep) {
      const d = Math.hypot(Math.max(k.l - x, 0, x - k.r), Math.max(k.t - y, 0, y - k.b));
      if (d < 14) m = Math.min(m, d / 14);
    }
    return m;
  };
  const seed = () => {
    // about one star per 7000 px2 (max 220); on small screens one per 14000 px2 (max 90): less drawing on slow phones
    const small = window.innerWidth < 768;
    const count = Math.min(small ? 90 : 220, Math.round((w * h) / (small ? 14000 : 7000)));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.3 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      speed: 0.5 + Math.random() * 1.3, // twinkle, radians per second
      vx: (Math.random() - 0.5) * 5, // very slow drift, px per second
      vy: (Math.random() - 0.5) * 3,
    }));
  };
  // One path and one fill per alpha bucket (6 fills per frame instead of one per star)
  const BUCKETS = 6;
  const paint = (t) => {
    lastT = t;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;
    const paths = Array.from({ length: BUCKETS }, () => new Path2D());
    for (const s of stars) {
      const x = (((s.x + s.vx * t) % w) + w) % w;
      const y = (((s.y + s.vy * t) % h) + h) % h;
      const a = (0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase))) * visibility(x, y);
      if (a < 0.01) continue;
      const path = paths[Math.min(BUCKETS - 1, Math.floor(a * BUCKETS))];
      path.moveTo(x + s.r, y);
      path.arc(x, y, s.r, 0, Math.PI * 2);
    }
    paths.forEach((path, i) => {
      ctx.globalAlpha = Math.min(0.9, (i + 1) / BUCKETS); // upper edge of the bucket, never above the maximum alpha 0.9
      ctx.fill(path);
    });
    ctx.globalAlpha = 1;
  };
  let animate = false; // the first frame is static; animation starts one idle moment later
  const running = () => animate && onScreen && !document.hidden && !reduce.matches;
  const loop = (now) => {
    frame = 0;
    if (!running()) return;
    if (now - last >= 33) { // about 30 frames per second is plenty for a slow twinkle
      last = now;
      paint((now - t0) / 1000);
    }
    frame = requestAnimationFrame(loop);
  };
  const update = () => {
    if (running()) {
      if (!frame) frame = requestAnimationFrame(loop);
    } else {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      paint(reduce.matches ? 0 : lastT);
    }
  };
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1 : 2); // phones: no extra pixels for 1 px stars
    w = host.clientWidth;
    h = host.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    measureKeepOut();
    seed();
    paint(reduce.matches ? 0 : lastT);
  };

  readColor();
  host.classList.add('has-starfield'); // hides the static CSS star pattern
  new ResizeObserver(resize).observe(host);
  new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    update();
  }).observe(host);
  document.addEventListener('visibilitychange', update);
  reduce.addEventListener('change', update);
  scheme.addEventListener('change', () => {
    readColor();
    paint(lastT);
  });
  resize(); // one static frame
  idle(() => { animate = true; update(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measureKeepOut(); update(); });
  window.addEventListener('load', measureKeepOut);
}
// Start after the load event and an idle moment, so the starfield stays out of the load and blocking-time window.
const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 1500));
const startAllStarfields = () => document.querySelectorAll('canvas.starfield').forEach(startStarfield);
if (document.readyState === 'complete') idle(startAllStarfields);
else window.addEventListener('load', () => idle(startAllStarfields), { once: true });

// --- Reveal on scroll: cards below the fold fade up once (classes only, never style attributes) ---
if ('IntersectionObserver' in window && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        seen.unobserve(el);
        el.classList.add('is-visible');
        // afterwards drop the helper classes so the hover lift works again
        el.addEventListener('transitionend', (e) => { if (e.propertyName === 'opacity') el.classList.remove('reveal', 'is-visible'); });
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  document.querySelectorAll('.card, .entries > li, .panel').forEach((el) => {
    if (el.getBoundingClientRect().top < window.innerHeight) return; // already on screen: no flash, no animation
    el.classList.add('reveal');
    seen.observe(el);
  });
}

// --- Back to top: shown after scrolling a little (only visible from 64em up, see the CSS) ---
const toTop = document.querySelector('.to-top');
if (toTop) {
  const toggle = () => toTop.classList.toggle('is-shown', window.scrollY > 600);
  window.addEventListener('scroll', toggle, { passive: true });
  toggle();
}
