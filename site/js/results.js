/* Stays page: the home hero and search, what every stay includes, photo tiles per collection, uniform grid. */
(function () {
  const B = window.Booking, U = window.UI, STAYS = window.STAYS;
  const { $, $$, esc } = U;
  const state = U.readState();
  if (state.collection !== 'all' && !B.COLLECTIONS.some((c) => c.key === state.collection)) state.collection = 'all';
  const ORDER = Object.fromEntries(B.COLLECTIONS.map((c, i) => [c.key, i]));

  $('#collections').innerHTML = [{ key: 'all', name: 'All stays', img: 'assets/img/x-the-preserve.webp' }, ...B.COLLECTIONS.map((c) => ({ ...c, img: U.coverSrc(c.key, 480, 320) }))]
    .map((c) => `<button type="button" class="col-tile" data-c="${c.key}" aria-pressed="false">
      <span class="col-img"><img src="${c.img}" alt="" loading="lazy" width="480" height="320"></span>
      <span class="col-name">${esc(c.name)}</span><span class="col-meta"></span>
    </button>`).join('');
  $('#incl-body').innerHTML = U.includedHtml();
  $('#collections').addEventListener('click', (e) => { const b = e.target.closest('.col-tile'); if (b) { state.collection = b.dataset.c; update(); } });
  // the hero search shows its results: they sit a screen below
  $('#stays-form').addEventListener('submit', (e) => { e.preventDefault(); $('#stays-results').scrollIntoView({ behavior: U.reduceMotion() ? 'auto' : 'smooth' }); });
  const heroImg = $('#page-hero-img'), heroDefault = [heroImg.getAttribute('src'), heroImg.getAttribute('srcset'), heroImg.alt];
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
    requestAnimationFrame(() => $('.sort-opt[aria-pressed="true"]', body)?.focus());
  }, { width: 300 }));

  $('#bar-dates').addEventListener('click', (e) => U.openPopover(e.currentTarget, (body, close) => {
    body.innerHTML = '<div></div>';
    const cal = U.Calendar(body.firstChild, {
      checkIn: state.checkIn, checkOut: state.checkOut, months: 2,
      onChange(ci, co) { if (!ci || co) { state.checkIn = ci; state.checkOut = co; update(); } },
      onComplete() { setTimeout(close, 180); },
    });
    requestAnimationFrame(() => cal.focus());
  }, { width: 760 }));
  $('#bar-guests').addEventListener('click', (e) => U.openPopover(e.currentTarget, (body) => {
    U.GuestPicker(body, { adults: state.adults, children: state.children, max: 10, onChange(a, c) { state.adults = a; state.children = c; update(); } });
    requestAnimationFrame(() => $('.step-btn:not(:disabled)', body)?.focus());
  }, { width: 360 }));

  const priceOf = (s) => (state.checkIn ? B.quote(s, state.checkIn, state.checkOut).total : B.fromPrice(s));
  const openFor = (s) => !state.checkIn || B.isAvailable(s, state.checkIn, state.checkOut);

  function render() {
    const col = B.COLLECTIONS.find((c) => c.key === state.collection);
    const guests = state.adults + state.children;
    const inCol = STAYS.filter((s) => !col || B.collectionOf(s).key === col.key);
    const list = inCol.filter((s) => s.sleeps >= guests);
    const hidden = inCol.length - list.length;

    $('#page-title').textContent = col ? col.name : 'All stays';
    $('#page-intro').textContent = col ? col.blurb : STAYS.length + ' homes in five collections, all inside the gates of a 3,500-acre estate.';
    // the hero shows the chosen collection, or the home page's estate aerial for all stays
    const [src, srcset, alt] = col ? [U.coverSrc(col.key, 2000, 1125), '', ''] : heroDefault;
    if (heroImg.getAttribute('src') !== src) { heroImg.srcset = srcset; heroImg.src = src; heroImg.alt = alt; }
    document.title = (col ? col.name : 'Stays') + ' | The Preserve Sporting Club & Resort';

    const open = list.filter(openFor).length;
    $('#bar-go').textContent = open ? 'View ' + open + (open === 1 ? ' stay' : ' stays') : 'View stays';
    $('#results-count').textContent = [
      list.length + (list.length === 1 ? ' home' : ' homes'),
      state.checkIn ? open + ' open for ' + B.rangeLabel(state.checkIn, state.checkOut) : '',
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
    const cmp = {
      recommended: (a, b) => ORDER[B.collectionOf(a).key] - ORDER[B.collectionOf(b).key] || a.sleeps - b.sleeps,
      'price-asc': (a, b) => priceOf(a) - priceOf(b),
      'price-desc': (a, b) => priceOf(b) - priceOf(a),
      sleeps: (a, b) => b.sleeps - a.sleeps || priceOf(a) - priceOf(b),
    }[state.sort] || ((a, b) => 0);
    list.sort((a, b) => openFor(b) - openFor(a) || cmp(a, b));
    out.innerHTML = `<div class="grid">${list.map((s, i) => U.cardHtml(s, state, { index: i })).join('')}</div>`;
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
    });
    const dv = $('#bar-dates .value');
    dv.textContent = state.checkIn ? B.rangeLabel(state.checkIn, state.checkOut) : 'Add dates';
    dv.classList.toggle('is-empty', !state.checkIn);
    $('#bar-guests .value').textContent = U.guestsLabel(state.adults, state.children);
    $('#sort-value').textContent = (SORTS.find(([v]) => v === state.sort) || SORTS[0])[1];
    render();
  }
  update();
  U.initHeader($('.hero'));
  U.reveal();
})();
