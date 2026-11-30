(() => {
  const filters = document.getElementById('filter-profil-game');
  const indexAddress = new URL('ifp-search.js', document.currentScript.src);
  const search = filters.querySelector('input[type="search"]');
  const source = document.getElementById('ifp-sumber');
  const format = document.getElementById('ifp-bentuk');
  const family = document.getElementById('ifp-kelompok');
  const subject = document.getElementById('ifp-mapel');
  const grade = document.getElementById('ifp-jenjang');
  const curriculum = filters.querySelector('input[type="checkbox"]');
  const status = document.getElementById('ifp-status');
  const pages = document.getElementById('ifp-pages');
  const previous = pages.querySelector('[data-page="previous"]');
  const next = pages.querySelector('[data-page="next"]');
  const referenceLimit = 24;
  const pageSize = 24;
  let currentPage = 0;
  let matches = [];
  let referenceText;
  let loading = false;

  const normalize = value => value.toLocaleLowerCase('id').normalize('NFD')
    .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ');
  const subjectLabels = [
    [/\bmatematika\b|\bangka\b|\bnumerasi\b/, 'Matematika dan numerasi'],
    [/\bbahasa indonesia\b|\bb indonesia\b|\bmembaca\b|\bliterasi\b|\balfabet\b/, 'Bahasa Indonesia dan literasi'],
    [/\bbahasa inggris\b|\bb inggris\b|\benglish\b/, 'Bahasa Inggris'],
    [/\bipas\b|\bipa\b|\bsains\b|\bfisika\b|\bbiologi\b|\bkimia\b|\bastronomi\b|\bgeologi\b|\bpaleontologi\b/, 'IPAS dan sains'],
    [/\bips\b|\bsosial\b|\bgeografi\b|\bekonomi\b|\bakuntansi\b/, 'IPS dan ekonomi'],
    [/\bpai\b|\bagama\b|\bfikih\b/, 'Pendidikan agama'],
    [/\bpjok\b|\bolahraga\b|\bjasmani\b/, 'PJOK'],
    [/\bpancasila\b|\bpkn\b|\bppkn\b/, 'Pendidikan Pancasila'],
    [/\bseni\b|\bsbk\b|\bmusik\b/, 'Seni dan budaya'],
    [/\binformatika\b|\bict\b|\btik\b|\bkoding\b|\bcoding\b|\bka\b|\brobotika\b/, 'Informatika dan koding'],
  ];
  const concepts = Array.from(document.querySelectorAll('.ifp-concept'), card => {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'ifp-show-more';
    card.querySelector('.ifp-variants').append(more);
    const group = {
      card, more, family: card.dataset.kelompok,
      count: card.querySelector('[data-ifp-count]'),
      text: normalize(card.querySelector('summary strong').textContent + ' ' +
        Array.from(card.querySelectorAll('.ifp-method dd'), field => field.textContent).join(' ')),
      entries: Array.from(card.querySelectorAll('[data-bentuk]'), item => ({
        item, format: item.dataset.bentuk, sources: item.dataset.sumber.split(' '),
        grades: item.dataset.jenjang.split(' '), curriculum: item.dataset.kurikulum === 'ya',
        subjects: subjectLabels.filter(([pattern]) => pattern.test(normalize(item.dataset.mapel))).map(([, label]) => label),
      })),
      visibleEntries: [], limit: referenceLimit,
    };
    more.addEventListener('click', () => {
      const firstNew = group.visibleEntries[group.limit]?.item;
      group.limit += referenceLimit;
      showReferences(group);
      firstNew?.focus();
    });
    return group;
  });

  function fillOptions(select, values) {
    for (const value of [...new Set(values)].sort((left, right) => left.localeCompare(right, 'id'))) {
      select.add(new Option(value, value));
    }
  }

  function showReferences(group) {
    const shown = new Set(group.visibleEntries.slice(0, group.limit));
    for (const entry of group.entries) entry.item.hidden = !shown.has(entry);
    group.count.textContent = group.visibleEntries.length;
    const remaining = group.visibleEntries.length - shown.size;
    group.more.hidden = remaining <= 0;
    group.more.textContent = `Tampilkan ${Math.min(remaining, referenceLimit)} rujukan lagi`;
  }

  function showPage() {
    const pageCount = Math.ceil(matches.length / pageSize);
    const visible = new Set(matches.slice(currentPage * pageSize, (currentPage + 1) * pageSize));
    for (const group of concepts) group.card.hidden = !visible.has(group);
    for (const group of visible) showReferences(group);
    pages.hidden = pageCount < 2;
    previous.disabled = currentPage === 0;
    next.disabled = currentPage >= pageCount - 1;
    pages.querySelector('span').textContent = pageCount ? `Halaman ${currentPage + 1} dari ${pageCount}` : '';
    const referenceCount = matches.reduce((sum, group) => sum + group.visibleEntries.length, 0);
    status.textContent = matches.length ? `${matches.length} konsep · ${referenceCount} rujukan cocok` : 'Tidak ada konsep atau rujukan yang cocok.';
  }

  function applyFilters() {
    const keywords = normalize(search.value).trim().split(/\s+/).filter(Boolean);
    if (keywords.length && !referenceText) {
      if (!loading) loadIndex();
      return;
    }
    matches = concepts.filter(group => {
      group.limit = referenceLimit;
      if (family.value && group.family !== family.value) return false;
      group.visibleEntries = group.entries.filter(entry => (
        (!source.value || entry.sources.includes(source.value))
        && (!format.value || entry.format === format.value)
        && (!grade.value || entry.grades.includes(grade.value))
        && (!subject.value || entry.subjects.includes(subject.value))
        && (!curriculum.checked || entry.curriculum)
        && keywords.every(word => group.text.includes(word) || referenceText.get(entry.item.id)?.includes(word))
      ));
      return group.visibleEntries.length > 0;
    });
    currentPage = 0;
    showPage();
  }

  function loadIndex() {
    loading = true;
    status.textContent = 'Memuat indeks pustaka…';
    const script = document.createElement('script');
    script.src = indexAddress.href;
    function finish() {
      loading = false;
      script.remove();
      if (!window.SIGRAK_IFP) {
        if (search.value.trim()) status.textContent = 'Indeks gagal dimuat. Ubah pencarian untuk mencoba lagi.';
        return;
      }
      referenceText = new Map(Object.entries(window.SIGRAK_IFP).map(([id, body]) => [id, normalize(body)]));
      delete window.SIGRAK_IFP;
      applyFilters();
    }
    script.addEventListener('load', finish, { once: true });
    script.addEventListener('error', finish, { once: true });
    document.head.append(script);
  }

  function resetFilters() {
    search.value = '';
    for (const select of [source, format, family, subject, grade]) select.value = '';
    curriculum.checked = false;
    applyFilters();
  }

  function openLinkedProfile() {
    const target = document.getElementById(location.hash.slice(1));
    const card = target?.closest('.ifp-concept');
    if (!card) return;
    if (target.matches('.ifp-directory a')) {
      location.replace(target.href);
      return;
    }
    const group = concepts.find(concept => concept.card === card);
    if (!matches.includes(group)) resetFilters();
    currentPage = Math.floor(matches.indexOf(group) / pageSize);
    showPage();
    card.open = true;
    target.scrollIntoView({ block: 'start' });
  }

  fillOptions(format, concepts.flatMap(group => group.entries.map(entry => entry.format)));
  fillOptions(family, concepts.map(group => group.family));
  fillOptions(subject, concepts.flatMap(group => group.entries.flatMap(entry => entry.subjects)));
  search.addEventListener('input', applyFilters);
  filters.addEventListener('change', applyFilters);
  filters.querySelector('button').addEventListener('click', resetFilters);
  for (const [button, step] of [[previous, -1], [next, 1]]) {
    button.addEventListener('click', () => {
      currentPage += step;
      showPage();
      filters.scrollIntoView({ block: 'start' });
    });
  }
  window.addEventListener('hashchange', openLinkedProfile);
  filters.hidden = false;
  applyFilters();
  openLinkedProfile();
})();
