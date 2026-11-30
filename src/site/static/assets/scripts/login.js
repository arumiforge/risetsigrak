(() => {
  const form = document.getElementById('login-form');
  const container = document.getElementById('login-widget');
  const verification = container.parentElement;
  const status = document.getElementById('login-status');
  const retry = document.getElementById('login-retry');
  const submit = form.querySelector('[type="submit"]');
  let widget;
  let ready = false;
  let submitting = false;

  function update(message, state = 'pending') {
    ready = state === 'ready';
    status.textContent = message;
    status.dataset.state = state;
    submit.disabled = !ready || submitting;
    retry.hidden = state !== 'error';
  }

  function fail(message = 'Pemeriksaan keamanan belum berhasil.') {
    update(message, 'error');
  }

  function widgetSize() {
    return verification.getBoundingClientRect().width >= 300 ? 'flexible' : 'compact';
  }

  function start() {
    const size = widgetSize();
    update('Pemeriksaan keamanan sedang berlangsung.');
    try {
      container.hidden = false;
      if (widget !== undefined) {
        if (container.dataset.size === size) {
          window.turnstile.reset(widget);
          return;
        }
        window.turnstile.remove(widget);
        widget = undefined;
      }
      container.dataset.size = size;
      widget = window.turnstile.render(container, {
        sitekey: container.dataset.sitekey,
        action: container.dataset.action,
        theme: 'light',
        language: 'id',
        size,
        retry: 'never',
        'refresh-expired': 'manual',
        'refresh-timeout': 'manual',
        callback: () => update('Pemeriksaan selesai. Anda dapat masuk.', 'ready'),
        'error-callback': () => { fail(); return true; },
        'expired-callback': () => fail('Pemeriksaan kedaluwarsa.'),
        'timeout-callback': () => fail('Waktu pemeriksaan habis.'),
      });
    } catch {
      container.hidden = true;
      fail('Pemeriksaan keamanan tidak dapat dimulai.');
    }
  }

  function load() {
    if (window.turnstile) {
      start();
      return;
    }
    update('Memuat pemeriksaan keamanan…');
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    let finished = false;
    function finish(loaded) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      script.remove();
      if (loaded) start();
      else fail('Pemeriksaan keamanan gagal dimuat. Periksa koneksi internet.');
    }
    script.addEventListener('load', () => finish(true), { once: true });
    script.addEventListener('error', () => finish(false), { once: true });
    const timer = setTimeout(() => finish(false), 15000);
    document.head.append(script);
  }

  retry.addEventListener('click', () => {
    load();
    status.focus();
  });
  form.addEventListener('submit', event => {
    if (!ready || submitting || !form.elements.namedItem('cf-turnstile-response')?.value) {
      event.preventDefault();
      if (!submitting) status.focus();
      return;
    }
    submitting = true;
    update('Sedang masuk…');
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    submitting = false;
    load();
  });
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      if (!submitting && widget !== undefined && container.dataset.size !== widgetSize()) start();
    }).observe(verification);
  }
  load();
})();
