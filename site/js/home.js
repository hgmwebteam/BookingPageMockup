/* Home: hero search (dates + guests -> stays page), five collections, experiences. */
(function () {
  const B = window.Booking, U = window.UI, STAYS = window.STAYS;
  const { $, $$, esc } = U;
  const state = U.readState();

  function goToStays(extra = {}) {
    const p = new URLSearchParams(extra);
    if (state.checkIn) { p.set('in', state.checkIn); p.set('out', state.checkOut); }
    if (state.adults !== 2) p.set('adults', state.adults);
    if (state.children) p.set('children', state.children);
    location.href = 'stays.html' + (p.toString() ? '?' + p : '');
  }
  function sync() {
    const dv = $('#search-dates .value');
    dv.textContent = state.checkIn ? B.rangeLabel(state.checkIn, state.checkOut) : 'Add dates';
    dv.classList.toggle('is-empty', !state.checkIn);
    $('#search-guests .value').textContent = U.guestsLabel(state.adults, state.children);
  }

  function openDates(trigger, thenSearch) {
    U.openPopover(trigger, (body, close) => {
      body.innerHTML = '<div></div>';
      const cal = U.Calendar(body.firstChild, {
        checkIn: state.checkIn, checkOut: state.checkOut, months: 2,
        onChange(ci, co) { if (!ci || co) { state.checkIn = ci; state.checkOut = co; sync(); } },
        onComplete() { setTimeout(() => { close(); if (thenSearch) goToStays(); }, 180); },
      });
      requestAnimationFrame(() => cal.focus());
    }, { width: 760 });
  }
  $('#search-dates').addEventListener('click', (e) => openDates(e.currentTarget));
  $('#search-guests').addEventListener('click', (e) => U.openPopover(e.currentTarget, (body) => {
    U.GuestPicker(body, { adults: state.adults, children: state.children, max: 10, onChange(a, c) { state.adults = a; state.children = c; sync(); } });
    requestAnimationFrame(() => $('.step-btn:not(:disabled)', body)?.focus());
  }, { width: 360 }));
  $('#search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.checkIn) goToStays(); else openDates($('#search-dates'), true);
  });

  /* five ways to stay: a photo mosaic. Each photo shows the collection at its most recognisable (a tiny home, the pond,
     the paddock, the lodge, the gate), so it reads as a category. */
  const PLACE = {
    tiny: ['ri-cc-2br-salt', 3], // one whole tiny home, so the tile shows what you book
    laurel: ['laurel-ridge-stone-lodge-2', 6],
    equestrian: ['equestrian-center-home', 2],
    hilltop: ['ri-hl-1br-village', 0],
    townhomes: ['ri-tg-2br-standard', 3],
  };
  const SIZE = [[1300, 1100], [1000, 600], [1000, 600], [1000, 600], [1300, 560]]; // matches each tile's shape
  const WORDS = ['One home', 'Two homes', 'Three homes', 'Four homes', 'Five homes', 'Six homes', 'Seven homes', 'Eight homes', 'Nine homes'];
  $('#collection-cards').innerHTML = B.COLLECTIONS.map((c, i) => {
    const homes = STAYS.filter((s) => B.collectionOf(s).key === c.key);
    const [slug, k] = PLACE[c.key];
    const [w, h] = SIZE[i];
    const from = Math.min(...homes.map((s) => B.fromPrice(s)));
    return `<li class="cm-tile" data-reveal data-reveal-index="${i}"><a href="stays.html?c=${c.key}">
      <img src="${B.photo(STAYS.find((s) => s.slug === slug).photos[k], w, h)}" alt="" loading="lazy" width="${w}" height="${h}">
      <span class="cm-copy"><span class="cm-name">${esc(c.name)}</span><span class="cm-meta">${WORDS[homes.length - 1] || homes.length + ' homes'}, from ${B.money(from)} a night</span></span>
      ${U.icon('arrow-right', 'cm-go')}
    </a></li>`;
  }).join('');

  /* signature experiences: the shared reel of portrait films */
  $('#day-strip').innerHTML = U.reelItems();
  U.initReel($('#day-strip'), $('#experiences .reel-nav'));

  sync();
  U.initHeader($('.hero'));
  U.reveal();
})();
