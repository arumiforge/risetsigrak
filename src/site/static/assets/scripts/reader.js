(() => {
  const input = document.getElementById('search');
  const panel = document.getElementById('results');
  const output = document.getElementById('matches');
  const count = document.getElementById('count');
  const more = document.getElementById('more-search');
  const contents = document.getElementById('chapters');
  if (window.matchMedia('(max-width:800px)').matches) contents.open = false;

  const indexAddress = new URL('search-index.js', document.currentScript.src);
  const batchSize = 20;
  const normalize = value => value.toLocaleLowerCase('id').replace(/[‐‑–—-]/g, ' ');
  let sections;
  let loading = false;
  let hits = [];
  let shown = 0;

  function loadIndex() {
    if (sections || loading) return;
    loading = true;
    const script = document.createElement('script');
    script.src = indexAddress.href;
    // A classic script can load the same local index from an extracted ZIP.
    function finish() {
      loading = false;
      script.remove();
      search();
    }
    script.addEventListener('load', () => {
      if (Array.isArray(window.SIGRAK_SEARCH)) {
        sections = window.SIGRAK_SEARCH.map(({ chapter, title, href, body }) => ({
          chapter, title, href, searchText: normalize(chapter + ' ' + title + ' ' + body)
        }));
        delete window.SIGRAK_SEARCH;
      }
      finish();
    }, { once: true });
    script.addEventListener('error', finish, { once: true });
    document.head.append(script);
  }

  function appendResults(focusNew = false) {
    const batch = hits.slice(shown, shown + batchSize);
    const fragment = document.createDocumentFragment();
    for (const hit of batch) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      const note = document.createElement('small');
      link.href = hit.href;
      link.textContent = hit.title;
      note.textContent = hit.chapter;
      link.addEventListener('click', clearSearch);
      item.append(link, note);
      fragment.append(item);
    }
    const firstNew = fragment.querySelector('a');
    output.append(fragment);
    shown += batch.length;
    more.hidden = shown >= hits.length;
    count.textContent = hits.length ? hits.length + ' bagian ditemukan.' : 'Tidak ada bagian yang cocok. Coba kata lain.';
    if (!more.hidden) {
      count.textContent += ' ' + shown + ' ditampilkan.';
      more.textContent = 'Tampilkan ' + Math.min(batchSize, hits.length - shown) + ' hasil lagi';
    }
    if (focusNew) firstNew?.focus();
  }

  function search() {
    const words = normalize(input.value.trim()).split(/\s+/).filter(Boolean);
    output.replaceChildren();
    shown = 0;
    panel.hidden = words.length === 0;
    more.hidden = true;
    if (panel.hidden) return;
    if (!sections) {
      count.textContent = loading ? 'Memuat indeks pencarian…' : 'Indeks pencarian gagal dimuat.';
      more.hidden = loading;
      more.textContent = 'Coba lagi';
      return;
    }
    hits = sections.filter(section => words.every(word => section.searchText.includes(word)));
    appendResults();
  }

  function clearSearch() {
    input.value = '';
    search();
  }
  function closeSearch() {
    clearSearch();
    input.focus();
  }
  function prepareSearch() {
    loadIndex();
    search();
  }
  input.addEventListener('focus', () => {
    if (!sections) prepareSearch();
  });
  input.addEventListener('input', prepareSearch);
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') clearSearch();
    if (event.key === 'Enter') output.querySelector('a')?.click();
  });
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeSearch();
  });
  more.addEventListener('click', () => {
    if (sections) appendResults(true);
    else {
      input.focus();
      prepareSearch();
    }
  });
  document.getElementById('close-search').addEventListener('click', closeSearch);
  document.getElementById('print').addEventListener('click', () => window.print());

  const account = document.querySelector('#edge-account a');
  if (account && document.body.dataset.accountEmail) {
    let opening = false;
    account.setAttribute('aria-haspopup', 'dialog');
    account.addEventListener('click', async event => {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (opening) return;
      opening = true;
      account.setAttribute('aria-busy', 'true');
      try {
        const { openAccount } = await import('./account.js');
        if (account.getClientRects().length) openAccount(account);
      } catch {
        window.location.assign(account.href);
      } finally {
        opening = false;
        account.removeAttribute('aria-busy');
      }
    });
  }
})();
