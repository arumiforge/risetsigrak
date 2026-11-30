(() => {
  const id = key => document.getElementById(key);
  const smallScreen = matchMedia('(max-width:800px)');
  const header = document.querySelector('.studio-header');
  const mobileNav = document.querySelector('.mobilebar');
  function syncMobileOffsets() {
    if (!smallScreen.matches) return;
    const headerHeight = header.getBoundingClientRect().height;
    const navHeight = mobileNav.getBoundingClientRect().height;
    const root = document.documentElement.style;
    root.setProperty('--studio-header-size', headerHeight + 'px');
    root.setProperty('--mobile-nav-size', navHeight + 'px');
  }
  const chromeSize = new ResizeObserver(syncMobileOffsets);
  chromeSize.observe(header);
  chromeSize.observe(mobileNav);
  syncMobileOffsets();
  const sideOutline = matchMedia('screen and (min-width:1121px)');
  const outline = id('page-outline');
  const outlineButton = id('outline');
  outline.open = sideOutline.matches;
  sideOutline.addEventListener('change', event => { outline.open = event.matches; });
  outlineButton.setAttribute('aria-expanded', String(outline.open));
  outline.addEventListener('toggle', () => outlineButton.setAttribute('aria-expanded', String(outline.open)));
  const desktop = id('desktop-nav');
  desktop.addEventListener('click', () => {
    const hidden = document.body.classList.toggle('nav-hidden');
    desktop.setAttribute('aria-expanded', String(!hidden));
    desktop.title = hidden ? 'Buka daftar bab' : 'Tutup daftar bab';
    desktop.setAttribute('aria-label', desktop.title);
  });
  const filterText = id('filter-text');
  if (filterText) {
    const group = id('filter-group');
    const rows = [...document.querySelectorAll('.directory li')];
    function filter() {
      const needle = filterText.value.toLocaleLowerCase('id').trim();
      let total = 0;
      for (const row of rows) {
        const match = (!group.value || row.dataset.group === group.value)
          && row.textContent.toLocaleLowerCase('id').includes(needle);
        row.hidden = !match;
        if (match) total++;
      }
      id('filter-status').textContent = total ? total + ' halaman ditampilkan' : 'Tidak ada halaman yang cocok.';
    }
    filterText.addEventListener('input', filter);
    group.addEventListener('change', filter);
    filter();
  }
  function toggle(open, returnFocus = true) {
    const wasOpen = document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open);
    id('show-nav').setAttribute('aria-expanded', String(open));
    id('backdrop').hidden = !open;
    document.querySelector('.studio-inset > main').inert = open;
    if (open) { id('chapters').open = true; id('drawer-close').focus(); }
    else if (wasOpen && returnFocus && smallScreen.matches) id('show-nav').focus();
  }
  id('show-nav').addEventListener('click', () => toggle(!document.body.classList.contains('menu-open')));
  id('backdrop').addEventListener('click', () => toggle(false));
  id('drawer-close').addEventListener('click', () => toggle(false));
  id('find').addEventListener('click', () => { toggle(false,false); id('search').focus(); });
  outlineButton.addEventListener('click', () => {
    toggle(false,false);
    outline.open = true; outline.scrollIntoView(); outline.querySelector('summary').focus({preventScroll:true});
  });
  outline.addEventListener('click', event => {
    if (smallScreen.matches && event.target.closest('a')) outline.open = false;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.defaultPrevented && document.body.classList.contains('menu-open')) toggle(false);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      id('search').focus();
    }
  });
  smallScreen.addEventListener('change', () => { toggle(false,false); id('chapters').open = true; });
  id('search').addEventListener('focus', () => toggle(false,false));
  id('search').addEventListener('input', () => {
    const results = id('results');
    if (!results.hidden && results.getBoundingClientRect().top < id('search').getBoundingClientRect().bottom) {
      results.scrollIntoView();
    }
  });
})();
