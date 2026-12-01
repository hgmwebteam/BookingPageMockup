/* Stays page: the home hero and search, what every stay includes, photo tiles per collection, uniform grid. */
(function () {
  const B = window.Booking, U = window.UI, STAYS = window.STAYS;
  const { $, $$, esc } = U;
  const state = U.readState();
  if (state.collection !== 'all' && !B.COLLECTIONS.some((c) => c.key === state.collection)) state.collection = 'all';
  const ORDER = Object.fromEntries(B.COLLECTIONS.map((c, i) => [c.key, i]));
  // the live site's own listing order (its listing codes 01-23), used within each collection
  const LIVE = Object.fromEntries(['ri-hl-general-queen', 'ri-cc-big-bend', 'ri-cc-homestead', 'ri-cc-country', 'ri-cc-salt', 'ri-cc-standard-queen',
    'ri-hl-1br-standard', 'ri-hl-1br-village', 'ri-hl-1br-woodland', 'ri-hl-2br-village', 'ri-hl-2br-woodland', 'ri-cc-2br-country', 'ri-cc-2br-salt',
    'ri-tg-2br-standard', 'equestrian-center-home', 'ri-hl-3br-woodland', 'ri-lr-2br-cottage-1', 'laurel-ridge-four-bedroom-grand-home',
    'laurel-ridge-modern-home', 'laurel-ridge-stone-lodge', 'laurel-ridge-stone-lodge-2', 'laurel-ridge-three-bedroom-grand-home', 'ri-tg-3br-grand'].map((s, i) => [s, i]));

  $('#collections').innerHTML = [{ key: 'all', name: 'All stays', img: 'assets/img/x-the-preserve.webp' }, ...B.COLLECTIONS.map((c) => ({ ...c, img: U.coverSrc(c.key, 480, 320) }))]
    .map((c) => `<button type="button" class="col-tile" data-c="${c.key}" aria-pressed="false">
      <span class="col-img"><img src="${c.img}" alt="" loading="lazy" width="480" height="320"></span>
      <span class="col-name">${esc(c.name)}</span><span class="col-meta"></span>
    </button>`).join('');
  $('#incl-body').innerHTML = U.includedHtml();
  $('#collections').addEventListener('click', (e) => { const b = e.target.closest('.col-tile'); if (b) { state.collection = b.dataset.c; update(); } });
  // the same filter, docked under the header once the tiles scroll away, so a guest deep in the list can switch without scrolling back
  const colDock = $('#col-dock'), colRow = $('.col-dock-inner', colDock);
  colRow.innerHTML = $$('#collections .col-tile').map((t) => `<button type="button" class="col-dock-btn" data-c="${t.dataset.c}" aria-pressed="false">${esc($('.col-name', t).textContent)}<span class="n"></span></button>`).join('');
  colRow.addEventListener('click', (e) => {
    const b = e.target.closest('[data-c]');
    if (!b) return;
    const out = $('#results');
    // hold the list's height while it changes, so a shorter list can't snap the page up; it eases back once the glide ends
    out.style.minHeight = out.offsetHeight + 'px';
    state.collection = b.dataset.c;
    update();
    $('.results-summary').scrollIntoView({ behavior: U.reduceMotion() ? 'auto' : 'smooth' });
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      out.style.minHeight = (out.firstElementChild?.offsetHeight || 0) + 'px';
      setTimeout(() => (out.style.minHeight = ''), 500);
    };
    addEventListener('scrollend', release, { once: true });
    setTimeout(release, 1200); // no scrollend (older Safari), or the list was already in place
  });
  {
    const header = $('.site-header'), edge = header.offsetHeight + colDock.offsetHeight;
    // the watched area runs from under the header to far below the screen, so "not in it" always means "scrolled above",
    // even after a jump that skips straight over the tiles (Home/End keys, a restored scroll); the newest entry is the truth
    new IntersectionObserver((es) => header.classList.toggle('has-cols', !es[es.length - 1].isIntersecting), { rootMargin: `-${edge}px 0px 100000px 0px` }).observe($('#collections'));
  }
  // the hero search shows its results: they sit a screen below
  $$('#stays-form, #dock-form').forEach((f) => f.addEventListener('submit', (e) => { e.preventDefault(); $('#stays-results').scrollIntoView({ behavior: U.reduceMotion() ? 'auto' : 'smooth' }); }));
  // hero: the brand film for all stays; a chosen collection fades its photo in over it
  const film = $('#hero-film');
  const heroImg = Object.assign(document.createElement('img'), { className: 'hero-media hero-photo', alt: '' }); // gets a photo only when a collection is chosen
  film.after(heroImg);
  let heroSwapped = false;
  const syncFilm = (photo) => (!photo && !U.reduceMotion() ? film.play().catch(() => {}) : film.pause());
  // sort: a menu in the same dark-and-gold panel as the date and guest pickers, not the browser's own dropdown
  const SORTS = [['recommended', 'Recommended'], ['price-asc', 'Price, low to high'], ['price-desc', 'Price, high to low'], ['sleeps', 'Sleeps the most']];
  $('#bar-sort').addEventListener('click', (e) => U.openPopover(e.currentTarget, (body, close) => {
    body.innerHTML = `<div class="sort-list" role="group" aria-label="Sort stays">${SORTS.map(([v, l]) => `<button type="button" class="sort-opt" data-sort="${v}" aria-pressed="${v === state.sort}">${U.icon('check')}<span>${l}</span></button>`).join('')}</div>`;
    body.addEventListener('click', (ev) => { const b = ev.target.closest('[data-sort]'); if (b) { state.sort = b.dataset.sort; update(); close(); } });
    body.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
      ev.preventDefault();
      const opts = $$('.sort-opt', body), i = opts.indexOf(document.activeElement);
      opts[(i + (ev.key === 'ArrowDown' ? 1 : opts.length - 1)) % opts.length].focus();
    });
    requestAnimationFrame(() => U.touchFirst() || $('.sort-opt[aria-pressed="true"]', body)?.focus());
  }, { width: 300 }));

  $$('#bar-dates, #dock-dates').forEach((b) => b.addEventListener('click', (e) => U.openPopover(e.currentTarget, (body, close) => {
    body.innerHTML = '<div></div>';
    const cal = U.Calendar(body.firstChild, {
      checkIn: state.checkIn, checkOut: state.checkOut,
      onChange(ci, co) { if (!ci || co) { state.checkIn = ci; state.checkOut = co; update(); } },
      onComplete() { setTimeout(close, 180); },
    });
    requestAnimationFrame(() => cal.focus());
  }, { width: 420 })));
  $$('#bar-guests, #dock-guests').forEach((b) => b.addEventListener('click', (e) => U.openPopover(e.currentTarget, (body) => {
    U.GuestPicker(body, { adults: state.adults, children: state.children, max: 10, onChange(a, c) { state.adults = a; state.children = c; update(); } });
    requestAnimationFrame(() => U.touchFirst() || $('.step-btn:not(:disabled)', body)?.focus());
  }, { width: 360 })));

  const priceOf = (s) => (state.checkIn ? B.quote(s, state.checkIn, state.checkOut).total : B.fromPrice(s));
  const openFor = (s) => !state.checkIn || B.isAvailable(s, state.checkIn, state.checkOut);

  function render() {
    const col = B.COLLECTIONS.find((c) => c.key === state.collection);
    const guests = state.adults + state.children;
    const inCol = STAYS.filter((s) => !col || B.collectionOf(s).key === col.key);
    const list = inCol.filter((s) => s.sleeps >= guests);
    const hidden = inCol.length - list.length;

    $('#page-title').textContent = col ? col.name : 'Where every day ends by the fire';
    $('#page-intro').textContent = col ? col.blurb : STAYS.length + ' homes in five collections, all inside the gates of a 3,500-acre estate.';
    const src = col && U.coverSrc(col.key, 2000, 1125);
    if (!col) heroImg.classList.remove('is-on'); // back to the film
    else if (!heroSwapped || !heroImg.classList.contains('is-on')) { heroImg.src = src; heroImg.classList.add('is-on'); } // first paint, or from the film: the photo fades in over it
    else if (heroImg.getAttribute('src') !== src) {
      // photo to photo: fade out, swap, fade back in once loaded (no instant jump)
      heroImg.classList.remove('is-on');
      setTimeout(() => { heroImg.src = src; heroImg.decode().catch(() => {}).then(() => heroImg.classList.add('is-on')); }, U.reduceMotion() ? 0 : 300);
    }
    syncFilm(!!col);
    heroSwapped = true;
    document.title = (col ? col.name : 'Stays') + ' | The Preserve Sporting Club & Resort';

    // with dates, show only the homes that can be booked for them, as the live site does
    const open = list.filter(openFor).length, booked = list.length - open;
    $('#results-count').textContent = [
      state.checkIn ? open + (open === 1 ? ' home' : ' homes') + ' open for ' + B.rangeLabel(state.checkIn, state.checkOut) : list.length + (list.length === 1 ? ' home' : ' homes'),
      state.checkIn && booked ? booked + ' booked' : '',
      hidden ? hidden + ' too small for ' + guests + ' guests' : '',
    ].filter(Boolean).join(', ');

    const out = $('#results');
    if (!list.length) {
      const fits = B.COLLECTIONS.filter((c) => STAYS.some((s) => B.collectionOf(s).key === c.key && s.sleeps >= guests));
      out.innerHTML = `<div class="empty"><h3>No homes here sleep ${guests}</h3>
        <p>${fits.length ? 'For ' + guests + ' guests, look at ' + fits.map((c) => c.name).join(' or ') + '.' : 'Our largest homes sleep 10. For bigger groups, our reservations team can combine homes.'}</p>
        ${fits.length ? `<button type="button" class="btn btn-ghost" data-show="${fits[0].key}">Show ${esc(fits[0].name)}</button>` : '<a class="btn btn-ghost" href="tel:+18555938473">Call 855.593.8473</a>'}</div>`;
      return;
    }
    if (state.checkIn && !open) {
      out.innerHTML = `<div class="empty"><h3>Nothing open for ${B.rangeLabel(state.checkIn, state.checkOut)}</h3>
        <p>Try other dates${col ? ' or another collection' : ''}, or call our reservations team.</p>
        <a class="btn btn-ghost" href="tel:+18555938473">Call 855.593.8473</a></div>`;
      return;
    }
    const cmp = {
      recommended: (a, b) => ORDER[B.collectionOf(a).key] - ORDER[B.collectionOf(b).key] || LIVE[a.slug] - LIVE[b.slug],
      'price-asc': (a, b) => (priceOf(a) ?? 1e9) - (priceOf(b) ?? 1e9), // homes without an online price go last
      'price-desc': (a, b) => (priceOf(b) ?? -1) - (priceOf(a) ?? -1),
      sleeps: (a, b) => b.sleeps - a.sleeps || (priceOf(a) ?? 1e9) - (priceOf(b) ?? 1e9),
    }[state.sort] || ((a, b) => 0);
    const shown = state.checkIn ? list.filter(openFor) : list;
    shown.sort(cmp);
    out.innerHTML = `<div class="grid">${shown.map((s, i) => U.cardHtml(s, state, { index: i })).join('')}</div>`;
    U.reveal(out);
  }
  $('#results').addEventListener('click', (e) => { const b = e.target.closest('[data-show]'); if (b) { state.collection = b.dataset.show; update(); } });

  function update() {
    U.writeState(state, ['in', 'out', 'adults', 'children', 'c', 'sort']);
    const guests = state.adults + state.children;
    // each tile says how many of its homes fit this search, so a dead end shows before the click
    $$('#collections .col-tile').forEach((b) => {
      const inTile = STAYS.filter((s) => b.dataset.c === 'all' || B.collectionOf(s).key === b.dataset.c);
      const fit = inTile.filter((s) => s.sleeps >= guests);
      const n = fit.filter(openFor).length;
      const sizes = inTile.map((s) => s.sleeps), lo = Math.min(...sizes), hi = Math.max(...sizes);
      const count = n ? n + (state.checkIn ? ' open' : n === 1 ? ' home' : ' homes') : fit.length ? 'None open' : 'None for ' + guests;
      $('.col-meta', b).innerHTML = `<span>${count}</span><span>Sleeps ${lo === hi ? lo : lo + '-' + hi}</span>`;
      b.classList.toggle('is-none', !n);
      b.setAttribute('aria-pressed', String(b.dataset.c === state.collection));
      const d = $(`.col-dock-btn[data-c="${b.dataset.c}"]`);
      $('.n', d).textContent = n;
      d.classList.toggle('is-none', !n);
      d.setAttribute('aria-pressed', String(b.dataset.c === state.collection));
    });
    // a narrow screen scrolls the docked row: bring the chosen type into view (the row only, never the page)
    const on = $('.col-dock-btn[aria-pressed="true"]'), row = on.parentElement;
    if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, behavior: U.reduceMotion() ? 'auto' : 'smooth' });
    $$('#bar-dates .value, #dock-dates .value').forEach((dv) => {
      dv.textContent = state.checkIn ? B.rangeLabel(state.checkIn, state.checkOut) : 'Add dates';
      dv.classList.toggle('is-empty', !state.checkIn);
    });
    $$('#bar-guests .value, #dock-guests .value').forEach((gv) => { gv.textContent = U.guestsLabel(state.adults, state.children); });
    $('#sort-value').textContent = (SORTS.find(([v]) => v === state.sort) || SORTS[0])[1];
    render();
  }
  update();
  U.initHeader($('.hero'), $('#stays-form'));
  U.reveal();
})();
