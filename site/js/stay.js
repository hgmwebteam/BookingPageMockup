/* Stay detail: gallery, story, rooms, amenities, rate calendar, booking card, review step. */
(function () {
  const B = window.Booking, U = window.UI, STAYS = window.STAYS;
  const { $, $$, esc, icon } = U;
  const state = U.readState();
  const stay = STAYS.find((s) => s.slug === state.slug) || null;
  const main = $('#main');

  if (!stay) {
    main.innerHTML = `<div class="wrap not-found"><p class="kicker">We couldn't find that home</p><h1>This stay is not available</h1>
      <p>The link may be out of date. Every home at The Preserve is on the stays page.</p><a class="btn btn-primary" href="stays.html">See all stays</a></div>`;
    return;
  }

  const c = B.collectionOf(stay);
  const unit = B.unitName(stay);
  document.title = unit + ', ' + c.name + ' | The Preserve';

  // keep the party within capacity
  state.adults = Math.min(state.adults, stay.sleeps);
  state.children = Math.min(state.children, stay.sleeps - state.adults);
  let dateNotice = '';
  if (state.checkIn && !B.isAvailable(stay, state.checkIn, state.checkOut)) {
    dateNotice = 'Not available ' + B.rangeLabel(state.checkIn, state.checkOut) + '. ' + B.checkoutProblem(stay, state.checkIn, state.checkOut);
    state.checkIn = state.checkOut = null;
  }

  /* ---------- content helpers ---------- */
  const lines = String(stay.description || '').split('\n').map((l) => l.replace(/^\s*-\s*/, '').trim()).filter(Boolean);
  // the first line repeats the home's name and the resort tagline, the last pitches the resort: both are said elsewhere on the page
  const core = lines.filter((l, i) => !(i === 0 && /nestled within/i.test(l)) && !/^(experience|enjoy) the preserve/i.test(l));
  const about = (core.length ? core : lines).map((l) => (/[.!?]$/.test(l) ? l : l + '.')).join(' ');

  const AMENITY_GROUPS = [
    ['Comfort', ['Wireless Internet', 'Air conditioning', 'Heating', 'Ceiling fan', 'TV', 'Cable TV', 'Bed linens', 'Extra pillows and blankets', 'Hangers', 'Clothing storage', 'Iron', 'Hair dryer']],
    ['Kitchen and dining', ['Kitchen', 'Refrigerator', 'Freezer', 'Oven', 'Stove', 'Microwave', 'Dishwasher', 'Coffee maker', 'Coffee', 'Toaster', 'Blender', 'Ice maker', 'Cookware', 'Baking sheet', 'Dishes and silverware', 'Dining table', 'Wine glasses']],
    ['Bath and laundry', ['Bathtub', 'Shampoo', 'Conditioner', 'Body soap', 'Shower gel', 'Towels provided', 'Hot water', 'Washer', 'Dryer', 'Washer in common space', 'Dryer in common space', 'Shower chair', 'Cleaning products']],
    ['Outdoors and wellness', ['Patio or balcony', 'Hot tub', 'Sauna', 'Outdoor pool', 'Communal pool', 'Gym', 'Spa', 'Free parking on premises']],
    ['At the resort', ['Resort access', 'Horseback Riding', 'Golf - Optional', 'Fishing', 'Cycling', 'Bicycles available', 'Rock Climbing', 'Water Sports', 'Shopping']],
    ['Families and pets', ['Family/kid friendly', 'Suitable for children (2-12 years)', 'Suitable for infants (under 2 years)', 'Crib', 'Pets allowed']],
    ['Safety', ['Smoke detector', 'Fire extinguisher', 'First aid kit']],
  ];
  const LABEL = { 'Wireless Internet': 'Wi-Fi', 'Golf - Optional': 'Golf (optional)', 'Suitable for children (2-12 years)': 'Suitable for children 2 to 12', 'Suitable for infants (under 2 years)': 'Suitable for infants', 'Family/kid friendly': 'Family friendly', 'Horseback Riding': 'Horseback riding', 'Rock Climbing': 'Rock climbing', 'Water Sports': 'Water sports', 'Free parking on premises': 'Free parking' };
  const ICON = { 'Wireless Internet': 'wifi-high', 'Air conditioning': 'snowflake', Heating: 'thermometer-hot', TV: 'television-simple', 'Cable TV': 'television-simple', Kitchen: 'cooking-pot', 'Coffee maker': 'coffee', Coffee: 'coffee', 'Wine glasses': 'wine', Bathtub: 'bathtub', 'Hot water': 'shower', 'Hot tub': 'drop', Sauna: 'fire', 'Outdoor pool': 'swimming-pool', 'Communal pool': 'swimming-pool', Gym: 'barbell', Spa: 'sparkle', Washer: 'washing-machine', Dryer: 'washing-machine', 'Pets allowed': 'paw-print', Crib: 'baby', 'Suitable for infants (under 2 years)': 'baby', 'Horseback Riding': 'horse', 'Golf - Optional': 'golf', Fishing: 'fish-simple', Cycling: 'bicycle', 'Bicycles available': 'bicycle', 'Rock Climbing': 'mountains', 'Patio or balcony': 'tree-evergreen', 'Free parking on premises': 'car-profile', 'Resort access': 'house' };
  const has = new Set(stay.amenities || []);
  const groups = AMENITY_GROUPS.map(([g, items]) => [g, items.filter((a) => has.has(a))]).filter(([, items]) => items.length);
  const amenityCount = groups.reduce((n, [, i]) => n + i.length, 0);
  const HIGHLIGHTS = [['Hot tub', 'Hot tub', 'drop'], ['Sauna', 'Sauna', 'fire'], ['Pets allowed', 'Pets welcome', 'paw-print'], ['Patio or balcony', 'Private outdoor space', 'tree-evergreen'], ['Kitchen', 'Full kitchen', 'cooking-pot'], ['Washer', 'Washer and dryer', 'washing-machine'], ['Communal pool', 'Pool access', 'swimming-pool'], ['Crib', 'Crib on request', 'baby']];
  const highlights = HIGHLIGHTS.filter(([k]) => has.has(k)).slice(0, 4);
  const bedrooms = (stay.spaces || []).filter((s) => (s.type === 'BEDROOM' || s.type === 'SHARED_SPACE') && s.beds.length);

  /* ---------- page ---------- */
  const P = stay.photos;
  const G = P.slice(0, P.length >= 5 ? 5 : P.length >= 3 ? 3 : P.length); // the grid shows one large photo and four beside it, fewer for homes with fewer
  main.innerHTML = `
  <div class="wrap stay-top">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="stays.html">All stays</a>${icon('caret-right')}<a href="stays.html?c=${c.key}">${esc(c.name)}</a></nav>
    <div class="stay-title">
      <div>
        <p class="card-kicker">${esc(c.name)}</p>
        <h1>${esc(unit)}</h1>
        <p class="facts"><span>${icon('users')}Sleeps ${stay.sleeps}</span><span>${icon('bed')}${stay.bedrooms} ${stay.bedrooms === 1 ? 'bedroom' : 'bedrooms'}</span><span>${icon('bathtub')}${stay.bathrooms} ${stay.bathrooms === 1 ? 'bath' : 'baths'}</span></p>
      </div>
    </div>
  </div>

  <div class="wrap">
    <section class="gallery" data-n="${G.length}" aria-label="Photos of ${esc(unit)}">
      ${G.map((p, i) => `<button type="button" class="g-tile" data-photo="${i}" aria-label="Open photo ${i + 1} of ${P.length}"><img src="${i ? B.photo(p, 720, 560) : B.photo(p, 1400, 1100)}" alt="${i === 0 ? esc(stay.name) : ''}" width="${i ? 720 : 1400}" height="${i ? 560 : 1100}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}></button>`).join('')}
      ${P.length > 1 ? `<button type="button" class="btn btn-light btn-sm g-all" data-photo="0">${icon('grid-four')}Show all ${P.length} photos</button>` : ''}
    </section>
  </div>

  <div class="wrap stay-body">
    <div class="stay-main">
      <section aria-labelledby="h-about"><h2 id="h-about">About the home</h2>
        <p class="about">${esc(about)}</p>
        ${highlights.length ? `<ul class="highlights">${highlights.map(([, label, ic]) => `<li>${icon(ic)}${label}</li>`).join('')}</ul>` : ''}
      </section>

      ${bedrooms.length ? `<section aria-labelledby="h-sleep"><h2 id="h-sleep">Where you'll sleep</h2>
        <div class="rooms">${bedrooms.map((r) => `<div class="room">${icon('bed')}<strong>${esc(r.type === 'SHARED_SPACE' ? 'Living area' : r.name)}</strong><span>${r.beds.map(B.bedLabel).join(', ')}</span></div>`).join('')}</div></section>` : ''}

      ${amenityCount ? `<section aria-labelledby="h-amen"><h2 id="h-amen">What this home offers</h2>
        <div class="amenities"${groups.length > 2 ? ' data-collapsed' : ''} id="amenities"><div class="amenity-groups">${groups.map(([g, items]) => `<div class="amenity-group"><h3>${g}</h3><ul>${items.map((a) => `<li>${icon(ICON[a] || 'check')}${esc(LABEL[a] || a)}</li>`).join('')}</ul></div>`).join('')}</div></div>
        ${groups.length > 2 ? `<button type="button" class="btn btn-ghost amenities-toggle" aria-controls="amenities" aria-expanded="false">Show all ${amenityCount} amenities</button>` : ''}</section>` : ''}

      <section id="availability" aria-labelledby="h-cal"><h2 id="h-cal">Choose your dates</h2><div class="inline-cal luxe" id="inline-cal"></div></section>

      <section aria-labelledby="h-where" class="where"><h2 id="h-where">Where you'll be</h2>
        <p>1 Preserve Blvd, Richmond, Rhode Island 02898. A private, gated estate bordered by the Carolina Management Area.</p>
        <div class="drives"><div><strong>30 min</strong><span>Providence</span></div><div><strong>35 min</strong><span>Newport</span></div><div><strong>1 hr 30 min</strong><span>Boston</span></div><div><strong>2 hr 45 min</strong><span>Midtown NYC</span></div></div>
        <a class="link-arrow" href="https://www.google.com/maps/dir/?api=1&amp;destination=1+Preserve+Blvd+Richmond+RI+02898" target="_blank" rel="noopener">Get directions${icon('arrow-right')}</a>
      </section>
    </div>

    <aside class="stay-aside" aria-label="Book this home"><div class="book-card" id="book-card"></div></aside>
  </div>

  <section class="stay-x" id="included" aria-labelledby="h-x">
    <div class="wrap">
      <div class="sx-head" data-reveal>
        <h2 id="h-x">The estate comes with the key</h2>
        <p>Your stay opens the gates to 3,500 private acres. Wander the trails, swim, train, and let our concierge arrange everything else.</p>
      </div>
      <p class="label sx-label">Included with every stay</p>
      <div class="incl-body">${U.includedHtml()}</div>
      <div class="reel-head sx-reel-head"><p class="label">Reserve during your stay</p><div class="reel-nav"></div></div>
    </div>
    <ol class="reel reel-sm" id="stay-reel" aria-label="Experiences to reserve during your stay">${U.reelItems()}</ol>
    <div class="wrap sx-links"><a class="link-arrow" href="tel:+18555938473">Plan with our concierge${icon('arrow-right')}</a><a class="link-arrow" href="experiences.html">All experiences${icon('arrow-right')}</a></div>
  </section>

  <section class="wrap more" aria-labelledby="h-more"><h2 id="h-more" class="section-head" style="margin:0"></h2><div class="grid" id="more"></div></section>
  <div class="mobile-bar" id="mobile-bar"></div>`;
  document.body.classList.add('has-mobile-bar');

  /* ---------- gallery: any photo, or "show all", opens the lightbox ---------- */
  main.addEventListener('click', (e) => { const b = e.target.closest('[data-photo]'); if (b) U.openLightbox(P, +b.dataset.photo, stay.name); });

  /* ---------- what to reserve: the shared reel of portrait films ---------- */
  U.initReel($('#stay-reel'), $('#included .reel-nav'));

  const toggle = $('.amenities-toggle');
  toggle?.addEventListener('click', () => {
    const box = $('#amenities');
    const open = box.toggleAttribute('data-collapsed');
    toggle.setAttribute('aria-expanded', String(!open));
    toggle.textContent = open ? `Show all ${amenityCount} amenities` : 'Show fewer';
  });

  /* ---------- booking ---------- */
  const inline = U.Calendar($('#inline-cal'), {
    stay, checkIn: state.checkIn, checkOut: state.checkOut, months: 2, showLegend: true,
    onChange(ci, co) { setDates(ci, co, 'inline'); },
  });

  function setDates(ci, co, from) {
    if (ci && !co) return; // wait for the full range
    state.checkIn = ci; state.checkOut = co;
    dateNotice = '';
    if (from !== 'inline') inline.set(ci, co);
    U.writeState(state, ['in', 'out', 'adults', 'children']);
    renderBooking();
  }
  const guestsLabel = () => U.guestsLabel(state.adults, state.children);
  const q = () => (state.checkIn && state.checkOut ? B.quote(stay, state.checkIn, state.checkOut) : null);

  function breakdownHtml(qt) {
    return `<div class="breakdown">
      <details><summary class="row"><span>${B.money(qt.average)} avg. x ${qt.count} ${qt.count === 1 ? 'night' : 'nights'}</span><span>${B.money(qt.subtotal)}</span></summary>
        <div class="nights">${qt.nights.map((n) => `<div><span>${B.shortDate(n.date)}</span><span class="tabular">${B.money(n.rate)}</span></div>`).join('')}</div></details>
      <div class="row"><span>Cleaning fee</span><span>${B.money(qt.cleaning)}</span></div>
      <div class="row"><span>Taxes (est. ${Math.round(B.TAX_RATE * 100)}%)</span><span>${B.money(qt.taxes)}</span></div>
      <div class="row total"><span>Total</span><span>${B.money(qt.total)}</span></div>
    </div>`;
  }

  function renderBooking() {
    const qt = q();
    const dateVal = (d) => (d ? B.fmt(d, { weekday: 'short', month: 'short', day: 'numeric' }) : 'Add date');
    $('#book-card').innerHTML = `
      <div class="book-price">${qt ? `<strong>${B.money(qt.total)}</strong><span>total for ${qt.count} ${qt.count === 1 ? 'night' : 'nights'}</span>` : `<strong>From ${B.money(B.fromPrice(stay))}</strong><span>a night, fees included</span>`}</div>
      ${dateNotice ? `<p class="book-error" role="alert">${esc(dateNotice)}</p>` : ''}
      <div class="book-fields">
        <button type="button" class="field-btn" data-open="dates" aria-haspopup="dialog" aria-expanded="false"><span class="label">Check in</span><span class="value${state.checkIn ? '' : ' is-empty'}">${dateVal(state.checkIn)}</span></button>
        <button type="button" class="field-btn" data-open="dates" aria-haspopup="dialog" aria-expanded="false"><span class="label">Check out</span><span class="value${state.checkOut ? '' : ' is-empty'}">${dateVal(state.checkOut)}</span></button>
        <button type="button" class="field-btn" data-open="guests" aria-haspopup="dialog" aria-expanded="false"><span class="label">Guests</span><span class="value">${guestsLabel()}</span></button>
      </div>
      ${qt ? breakdownHtml(qt) : ''}
      ${qt ? '<button type="button" class="btn btn-primary btn-block" data-open="review">Reserve</button>' : '<button type="button" class="btn btn-primary btn-block" data-open="dates">Check availability</button>'}
      <p class="book-note">${qt ? 'Nothing is charged yet. You review everything first.' : 'Totals include fees. Taxes are estimated until checkout.'}</p>
      <p class="book-help">${icon('phone')}Questions? <a href="tel:+18555938473">855.593.8473</a></p>`;

    $('#mobile-bar').innerHTML = qt
      ? `<p><strong>${B.money(qt.total)} total</strong>${B.rangeLabel(state.checkIn, state.checkOut)}, ${qt.count} ${qt.count === 1 ? 'night' : 'nights'}</p><button type="button" class="btn btn-primary" data-open="sheet">Reserve</button>`
      : `<p><strong>From ${B.money(B.fromPrice(stay))}</strong>a night, fees included</p><button type="button" class="btn btn-primary" data-open="sheet">Check dates</button>`;
  }

  function openDates(trigger) {
    U.openPopover(trigger, (body, close) => {
      body.innerHTML = '<div></div>';
      const cal = U.Calendar(body.firstChild, { stay, checkIn: state.checkIn, checkOut: state.checkOut, months: 2, showLegend: true, onChange: (ci, co) => setDates(ci, co), onComplete: () => setTimeout(close, 220) });
      requestAnimationFrame(() => cal.focus());
    }, { width: 820 });
  }
  function openGuests(trigger) {
    U.openPopover(trigger, (body) => {
      U.GuestPicker(body, { adults: state.adults, children: state.children, max: stay.sleeps, onChange(a, ch) { state.adults = a; state.children = ch; U.writeState(state, ['adults', 'children']); renderBooking(); } });
      requestAnimationFrame(() => $('.step-btn:not(:disabled)', body)?.focus());
    }, { width: 360 });
  }

  // mobile: one sheet holds dates, guests, price and the reserve action
  function openSheet(trigger) {
    U.openPopover(trigger, (body, close) => {
      body.innerHTML = `<h2 style="font-size:22px;margin:4px 0 12px">${esc(unit)}</h2><div class="sheet-cal"></div><div class="sheet-guests"></div><div class="sheet-sum" style="display:grid;gap:16px;margin-top:8px"></div>`;
      const sum = () => {
        const qt = q();
        $('.sheet-sum', body).innerHTML = qt ? breakdownHtml(qt) + '<button type="button" class="btn btn-primary btn-block" data-act="review">Reserve</button><p class="book-note">Nothing is charged yet. You review everything first.</p>' : '';
      };
      U.Calendar($('.sheet-cal', body), { stay, checkIn: state.checkIn, checkOut: state.checkOut, onChange: (ci, co) => { setDates(ci, co); sum(); } });
      U.GuestPicker($('.sheet-guests', body), { adults: state.adults, children: state.children, max: stay.sleeps, onChange(a, ch) { state.adults = a; state.children = ch; U.writeState(state, ['adults', 'children']); renderBooking(); } });
      body.addEventListener('click', (e) => { if (e.target.closest('[data-act="review"]')) { close(); setTimeout(openReview, 250); } });
      sum();
    });
  }

  function openReview() {
    const qt = q();
    if (!qt) return;
    const dlg = document.createElement('dialog');
    dlg.className = 'modal';
    dlg.setAttribute('aria-labelledby', 'review-title');
    dlg.innerHTML = `<div class="modal-head"><h2 id="review-title">Review your stay</h2><button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
      <div class="modal-body">
        <div class="review-stay"><img src="${B.photo(P[0], 240, 180)}" alt=""><div><p class="card-kicker">${esc(c.name)}</p><h3>${esc(unit)}</h3></div></div>
        <div class="review-list">
          <div class="row"><span>Check in</span><span>${B.fmt(state.checkIn, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span></div>
          <div class="row"><span>Check out</span><span>${B.fmt(state.checkOut, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span></div>
          <div class="row"><span>Guests</span><span>${guestsLabel()}</span></div>
        </div>
        ${breakdownHtml(qt)}
        <p class="notice">${icon('info')}<span>Prototype hand-off: in production this button opens The Preserve's secure checkout with these dates, where payment and the cancellation policy are confirmed.</span></p>
        <a class="btn btn-primary btn-block" href="https://book.thepreserveri.com/stays/${encodeURIComponent(stay.slug)}" target="_blank" rel="noopener">Continue to secure checkout</a>
        <button type="button" class="btn btn-ghost btn-block" data-close>Change dates or guests</button>
      </div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
    dlg.addEventListener('close', () => setTimeout(() => dlg.remove(), 300));
    dlg.showModal();
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open]');
    if (!t) return;
    const k = t.dataset.open;
    if (k === 'dates') openDates(t.closest('.book-card') ? $('.book-fields .field-btn', $('#book-card')) : t);
    if (k === 'guests') openGuests(t);
    if (k === 'review') openReview();
    if (k === 'sheet') q() ? openReview() : openSheet(t);
  });

  /* ---------- more homes ---------- */
  const same = STAYS.filter((s) => s !== stay && B.collectionOf(s).key === c.key);
  const others = STAYS.filter((s) => s !== stay && B.collectionOf(s).key !== c.key).sort((a, b) => Math.abs(a.sleeps - stay.sleeps) - Math.abs(b.sleeps - stay.sleeps));
  const more = [...same, ...others].slice(0, 3);
  $('#h-more').textContent = same.length >= 3 ? 'More at ' + c.name : 'Other homes for ' + stay.sleeps;
  $('#more').innerHTML = more.map((s, i) => U.cardHtml(s, state, { index: i })).join('');

  renderBooking();
  U.reveal();
})();
