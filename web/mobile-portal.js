import styles from '../assets/mobile-portal.css';
import campus from '../assets/campus.svg';

const categories = [
  ['', 'All notices', 'tick'], ['phd', 'PhD admissions', 'cap'],
  ['project', 'Research', 'scope'], ['central', 'Central jobs', 'case'],
  ['state', 'State jobs', 'landmark'], ['exam', 'Exams', 'check'],
  ['admit', 'Admit cards', 'card'], ['merit', 'Merit lists', 'list']
];
const paths = {
  home:'M3 11l9-8 9 8v10h-7v-7h-4v7H3Z',
  menu:'M3 5h18M3 12h18M3 19h18', close:'M6 6l12 12M18 6L6 18',
  search:'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  sliders:'M3 7h4m6 0h8M3 17h8m6 0h4M13 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M17 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  moon:'M21 14A9 9 0 0 1 10 3a9.3 9.3 0 1 0 11 11Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  archive:'M3 4h18v4H3zM5 8v12h14V8M10 12h4', saved:'M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5z',
  scope:'M3 21h18M4 17h9m-1 0v4M12 3l5 3-5 9-5-3zM14 4l1-2 3 2-1 2M8 13l-1 2 2 1 1-2m6-5a6 6 0 0 1-1 11',
  case:'M3 7h18v13H3zM9 7V4h6v3M3 12h18m-9-1v3',
  tick:'M4 12l5 5L20 6', right:'M9 5l7 7-7 7', down:'M6 9l6 6 6-6',
  calendar:'M4 5h16v16H4zm0 5h16M8 3v4m8-4v4',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14'
};
const icon = name => `<svg class="mp-icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] ? `<path d="${paths[name]}"/>` : `<use href="#i-${name}"/>`}</svg>`;
const select = (name, label, glyph) => `<label class="mp-field">${label}<span>${icon(glyph)}<select name="${name}"></select>${icon('down')}</span></label>`;
const prefix = 'kynetra-notice:';
const latest = '/search?sort=newest';
const originalPath = /^\/(notice|notification)\/[^/?#]+\/?$/;
const $ = (s, el = document) => el.querySelector(s);

// Only constant templates and icons use markup. Notice, filter and saved
// text comes from the public page or local storage and stays text-only.
function element(tag, className, markup = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.innerHTML = markup;
  return node;
}

export function mount(initializeExtraChips) {
  const controller = new AbortController();
  const {signal} = controller;
  const restore = [];
  const listen = (node, type, fn) => node.addEventListener(type, fn, {signal});
  function add(parent, node) {
    parent.append(node);
    restore.push(() => node.remove());
    return node;
  }
  function change(node, attr, value) {
    const old = node.getAttribute(attr);
    node.setAttribute(attr, value);
    restore.push(() => old === null ? node.removeAttribute(attr) : node.setAttribute(attr, old));
  }
  function unmount() {
    controller.abort();
    for (const fn of restore.reverse()) fn();
  }
  const layout = $('#main .layout');
  const home = layout?.hasAttribute('data-home');
  const search = layout && $('.searchbar form.search');
  const archive = location.pathname.replace(/\/$/, '') === '/archive';
  const params = new URLSearchParams(location.search);
  const style = element('style', '');
  style.textContent = styles;
  add(document.head, style);
  const body = document.body;
  change(body, 'data-mobile', home ? 'home' : layout ? 'results' : 'page');

  function sheet(title, content) {
    const dialog = add(body, element('dialog','mp-sheet',`<div class="mp-top"><h2>${title}</h2><button type="button" aria-label="Close">${icon('close')}</button></div>${content}`));
    dialog.setAttribute('aria-label', title);
    $('.mp-top button',dialog).onclick = () => dialog.close();
    dialog.onclick = e => {
      if (e.target === dialog && e.clientY < dialog.getBoundingClientRect().top) dialog.close();
    };
    restore.push(() => dialog.close());
    return dialog;
  }

  const header = $('header.site .wrap');
  const theme = $('#theme');
  const toggle = add(header,element('span','mp-mode'));
  function refreshTheme() {
    toggle.innerHTML = icon(theme.textContent === 'Dark mode' ? 'moon' : 'sun');
  }
  refreshTheme();
  listen(theme,'click',refreshTheme);
  const menu = sheet('Menu',`<nav class="mp-links">
    <a href="/">Home</a><a href="${latest}">All notifications</a>
    <a href="/admit-cards/">Admit cards</a><a href="/merit-lists/">Merit lists &amp; results</a>
    <a href="/archive/">Archive</a><a href="/about">About Kynetra</a>
    <a href="/contact">Contact</a><a href="/privacy">Privacy policy</a></nav>`);
  const hamburger = add(header,element('button','mp-menu',icon('menu')));
  hamburger.setAttribute('aria-label','Open menu');
  hamburger.onclick = () => menu.showModal();

  const nav = add(body,element('nav','mp-nav',`
    <a href="/">${icon('home')}Home</a>
    <button data-explore>${icon('search')}Explore</button>
    <button data-saved>${icon('saved')}Saved</button>
    <a href="/archive/">${icon('archive')}Archive</a>`));
  nav.setAttribute('aria-label','Mobile navigation');
  if (home || archive || layout) nav.children[home ? 0 : archive ? 3 : 1].setAttribute('aria-current','page');
  const saved = sheet('Saved notices','<div class="mp-links"></div>');
  const message = add(body,element('span','mp-feedback'));
  message.setAttribute('role','status');
  function reportStorage() {
    message.textContent = 'Allow site storage to save notices on this device.';
  }
  function refreshSaved() {
    for (const button of document.querySelectorAll('.mp-bookmark')) {
      let active = false;
      try { active = !!localStorage.getItem(prefix + button.dataset.path); } catch {}
      button.setAttribute('aria-pressed',String(active));
      button.setAttribute('aria-label',(active ? 'Unsave ' : 'Save ') + button.dataset.title);
    }
  }
  function renderSaved() {
    const list = $('.mp-links',saved);
    list.replaceChildren();
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(prefix)) continue;
        const path = key.slice(prefix.length);
        if (!originalPath.test(path) || new URL(path,location.href).origin !== location.origin) continue;
        const row = element('div','mp-saved-row');
        const link = element('a','');
        link.href = path;
        link.textContent = localStorage.getItem(key);
        const remove = element('button','',icon('close'));
        remove.setAttribute('aria-label','Remove ' + link.textContent);
        remove.onclick = () => {
          if (path === location.pathname && $('#save-notice')) $('#save-notice').click();
          else localStorage.removeItem(key);
          refreshSaved();
          renderSaved();
        };
        row.append(link,remove);
        list.append(row);
      }
      if (!list.children.length) list.textContent = 'Tap the bookmark on a notice to save it on this device.';
    } catch { list.textContent = 'Allow site storage to use saved notices.'; }
  }
  $('[data-saved]',nav).onclick = () => { renderSaved(); saved.showModal(); };
  listen(window,'pageshow',refreshSaved);
  listen(window,'storage',refreshSaved);

  function compactCards(section) {
    for (const card of section.querySelectorAll('[data-notice-card]')) {
      const title = $('a.t',card);
      const category = categories.find(([id]) => id === card.dataset.kind);
      const label = add($('.body-col',card),element('span','mp-kind'));
      label.textContent = category?.[1] || 'Notice';
      const bookmark = add(card,element('button','mp-bookmark',icon('saved')));
      bookmark.dataset.path = title.pathname;
      bookmark.dataset.title = title.textContent;
      bookmark.onclick = () => {
        const key = prefix + title.pathname;
        try {
          if (localStorage.getItem(key)) localStorage.removeItem(key);
          else localStorage.setItem(key,title.textContent);
          refreshSaved();
        } catch { reportStorage(); }
      };
      const date = $('.d',card);
      add(date,element('span','mp-cal',icon('calendar')));
      const status = $('b',date).textContent;
      if ($('.dl',date)?.textContent === 'Last date' && /^(Closes today|\d+ days? left)$/.test(status)) {
        change(date,'data-apply','');
      }
      // Keep the whole linked title available to screen readers and leave
      // direct PDF, source and email actions reachable in the disclosure.
      const org = $('.o',card);
      if (org) {
        const raw = title.textContent;
        const name = org.textContent;
        if (raw.toLowerCase().startsWith(name.toLowerCase())) {
          const rest = raw.slice(name.length).replace(/^\s*[-–—:|,]\s*/, '').trim();
          if (rest) {
            title.textContent = rest;
            change(title,'aria-label',raw);
            restore.push(() => { title.textContent = raw; });
          } else change(org,'hidden','');
        }
      }
      const more = add(card,element('button','mp-more',icon('down')));
      more.setAttribute('aria-label','Subjects and links for '+bookmark.dataset.title);
      more.setAttribute('aria-expanded','false');
      more.onclick = () => {
        more.setAttribute('aria-expanded',String(card.toggleAttribute('data-expanded')));
      };
      restore.push(() => card.removeAttribute('data-expanded'));
    }
    refreshSaved();
  }

  const jobs = sheet('Government jobs',`<nav class="mp-links">
    <a href="/central-government-jobs/">${icon('case')}Central government jobs</a>
    <a href="/state-government-jobs/">${icon('landmark')}State and UT government jobs</a></nav>`);
  function filters() {
    const dialog = sheet('Filter notices',`<form class="mp-filters">
      <div class="mp-scroll">
        <fieldset><legend>Category</legend><div class="mp-grid">
        ${categories.map(([id,label,glyph]) => `<label><input type="radio" name="kind" value="${id}"><span>${icon(glyph)}${label}</span></label>`).join('')}
        </div></fieldset>
        ${select('subject_name','Subject','book')}
        ${select('region','Location','pin')}
        <fieldset><legend>Sort by</legend><div class="mp-sort">
          <label><input type="radio" name="sort" value="newest"><span>Newest first</span></label>
          <label><input type="radio" name="sort" value="closing"><span>Closing soon</span></label>
        </div></fieldset>
      </div>
      <div class="mp-apply"><button type="reset">Reset</button><button type="submit">Show results</button></div>
    </form>`);
    const form = $('form',dialog);
    const fields = form.elements;
    const names = layout.dataset.subjects ? JSON.parse(layout.dataset.subjects) :
      [...layout.querySelectorAll('#subject-links .subject-name')].map(s => s.textContent).filter(name => name !== 'All subjects');
    fields.subject_name.add(new Option('All subjects',''));
    for (const name of names) fields.subject_name.add(new Option(name,name));
    for (const opt of search.elements.region.options) fields.region.add(new Option(opt.text,opt.value));
    fields.kind[0].defaultChecked = fields.sort[0].defaultChecked = true;
    let reset = false;
    function open() {
      form.reset();
      reset = false;
      fields.kind.value = search.elements.kind.value;
      fields.subject_name.value = layout.dataset.subject || '';
      fields.region.value = search.elements.region.value;
      fields.sort.value = params.get('sort') === 'newest' || (!params.has('sort') && (home || archive)) ? 'newest' : 'closing';
      dialog.showModal();
      $('.mp-scroll',dialog).scrollTop = 0;
    }
    form.onreset = () => { reset = true; };
    form.onsubmit = event => {
      event.preventDefault();
      const next = new URLSearchParams();
      for (const [key,value] of new FormData(form)) if (value) next.set(key,value);
      if (!reset && search.elements.q.value.trim()) next.set('q',search.elements.q.value.trim());
      location.assign((archive ? '/archive/' : '/search') + '?' + next);
    };
    return open;
  }

  if (search) {
    const open = filters();
    // Keep the existing subject search, aliases, counts and links available.
    const subjects = $('.subj',layout);
    if (subjects) {
      const finder = sheet('Find a subject','');
      const launch = element('button','mp-find','Find a subject');
      $('.mp-links',menu).prepend(launch);
      launch.onclick = () => {
        menu.close();
        subjects.open = true;
        finder.showModal();
        $('#subject-filter',subjects).focus();
      };
      finder.append(subjects);
      restore.push(() => {
        layout.prepend(subjects);
        subjects.open = !matchMedia('(max-width:900px)').matches;
      });
    }
    $('[data-explore]',nav).onclick = open;
    const bar = search.parentElement;
    const filter = add(bar,element('button','mp-filter',icon('sliders')));
    filter.setAttribute('aria-label','Filter notices');
    filter.onclick = open;
    const input = search.elements.q;
    change(input,'placeholder','Search topics, jobs, PhDs');
    change(input,'enterkeyhint','search');
    const submit = $('.btn',search);
    change(submit,'aria-label','Search');
    // Leave the GET form and its existing progressive search intact.
    listen(search,'formdata',event => {
      if (layout.dataset.subject) event.formData.set('subject_name',layout.dataset.subject);
      if (params.has('sort')) event.formData.set('sort',params.get('sort'));
    });
    const heading = $('.hero h1');
    if (home) {
      const text = heading.textContent;
      heading.innerHTML = 'Find your next<br>opportunity';
      restore.push(() => { heading.textContent = text; });
      const art = add($('.hero'),element('img','mp-campus'));
      art.alt = '';
      art.src = campus;
    }
    const browse = $('.browse');
    if (browse && !archive) {
      const shortcuts = add(browse.parentElement,element('nav','mp-shortcuts',`
        <a href="/phd-admissions/"><span>${icon('cap')}</span>PhD</a>
        <a href="/research-projects/"><span>${icon('scope')}</span>Research</a>
        <button><span>${icon('landmark')}</span>Govt jobs</button>
        <a href="/exams/"><span>${icon('check')}</span>Exams</a>`));
      shortcuts.setAttribute('aria-label','Browse opportunities');
      $('button',shortcuts).onclick = () => jobs.showModal();
      browse.before(shortcuts);
    }
    const soon = $('.soon');
    if (soon && home) {
      const all = add($('.soon-head',soon),element('a','mp-due',icon('right')));
      all.href = '/search?sort=closing';
      all.setAttribute('aria-label','View all upcoming deadlines');
    }
    const section = $('.layout > section');
    compactCards(section);
    if (home) {
      // The desktop home is a PhD list. Fetch the cross-category feed only
      // on phones, keeping the SSR list as a network/offline fallback.
      const request = new AbortController();
      listen(signal,'abort',() => request.abort());
      const timeout = setTimeout(() => request.abort(),6000);
      const loadLatest = async () => {
        const response = await fetch(latest,{signal:request.signal});
        if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return;
        const doc = new DOMParser().parseFromString(await response.text(),'text/html');
        const feed = $('.layout > section',doc);
        if (!feed || request.signal.aborted || section.contains(document.activeElement) || section.querySelector('[data-expanded]') || !section.isConnected || !$('.notice-entry',feed)) return;
        const list = $('.list',feed);
        const recent = element('section','mp-recent',`<div class="sechead"><h2>Latest notices</h2><a href="${latest}">View all</a></div>`);
        for (const card of [...list.children].slice(8)) card.remove();
        recent.append(list);
        section.replaceWith(recent);
        restore.push(() => recent.replaceWith(section));
        compactCards(recent);
        initializeExtraChips(recent);
      };
      loadLatest().catch(() => {
        // Keep the server-rendered list on a slow or unavailable network.
      }).finally(() => clearTimeout(timeout));
    } else if (location.pathname.replace(/\/$/,'') === '/search' && !params.has('q')) {
      const prior = heading.textContent;
      heading.textContent = search.elements.kind.value ?
        search.elements.kind.selectedOptions[0].text : params.get('sort') === 'closing' ? 'Closing soon' : 'Latest notices';
      restore.push(() => { heading.textContent = prior; });
    }
  } else {
    $('[data-explore]',nav).onclick = () => location.assign(latest);
  }
  return unmount;
}
