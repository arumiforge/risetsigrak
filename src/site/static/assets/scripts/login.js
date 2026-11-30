(() => {
  const form = document.getElementById('login-form');
  const container = document.getElementById('login-widget');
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
    submit.disabled = !ready;
    retry.hidden = state !== 'error';
  }

  function fail(message = 'Pemeriksaan Turnstile gagal. Ulangi pemeriksaan.') {
    update(message, 'error');
  }

  function start() {
    update('Pemeriksaan Turnstile sedang berlangsung.');
    try {
      if (widget !== undefined) {
        window.turnstile.reset(widget);
        return;
      }
      container.hidden = false;
      widget = window.turnstile.render(container, {
        sitekey: container.dataset.sitekey,
        action: container.dataset.action,
        size: 'compact',
        retry: 'never',
        'refresh-expired': 'manual',
        'refresh-timeout': 'manual',
        callback: () => update('Pemeriksaan selesai. Anda dapat masuk.', 'ready'),
        'error-callback': () => { fail(); return true; },
        'expired-callback': () => fail('Pemeriksaan kedaluwarsa. Ulangi pemeriksaan.'),
        'timeout-callback': () => fail('Waktu pemeriksaan habis. Ulangi pemeriksaan.'),
      });
    } catch {
      container.hidden = true;
      fail('Pemeriksaan Turnstile tidak dapat dimulai. Ulangi pemeriksaan.');
    }
  }

  function load() {
    if (window.turnstile) {
      start();
      return;
    }
    update('Memuat pemeriksaan Turnstile…');
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    let finished = false;
    function finish(loaded) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      script.remove();
      if (loaded) start();
      else fail('Pemeriksaan Turnstile gagal dimuat. Periksa koneksi lalu ulangi pemeriksaan.');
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
  load();
})();
