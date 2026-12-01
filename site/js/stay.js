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

  // the resort-facing groups lead, so they show before "Show all"
  const AMENITY_GROUPS = [
    ['Outdoors and wellness', ['Patio or balcony', 'Hot tub', 'Sauna', 'Outdoor pool', 'Communal pool', 'Gym', 'Spa', 'Free parking on premises']],
    ['At the resort', ['Resort access', 'Horseback Riding', 'Golf - Optional', 'Fishing', 'Cycling', 'Bicycles available', 'Rock Climbing', 'Water Sports', 'Shopping']],
    ['Families and pets', ['Family/kid friendly', 'Suitable for children (2-12 years)', 'Suitable for infants (under 2 years)', 'Crib', 'Pets allowed']],
    ['Comfort', ['Wireless Internet', 'Air conditioning', 'Heating', 'Ceiling fan', 'TV', 'Cable TV', 'Bed linens', 'Extra pillows and blankets', 'Hangers', 'Clothing storage', 'Iron', 'Hair dryer']],
    ['Kitchen and dining', ['Kitchen', 'Refrigerator', 'Freezer', 'Oven', 'Stove', 'Microwave', 'Dishwasher', 'Coffee maker', 'Coffee', 'Toaster', 'Blender', 'Ice maker', 'Cookware', 'Baking sheet', 'Dishes and silverware', 'Dining table', 'Wine glasses']],
    ['Bath and laundry', ['Bathtub', 'Shampoo', 'Conditioner', 'Body soap', 'Shower gel', 'Towels provided', 'Hot water', 'Washer', 'Dryer', 'Washer in common space', 'Dryer in common space', 'Shower chair', 'Cleaning products']],
    ['Safety', ['Smoke detector', 'Fire extinguisher', 'First aid kit']],
  ];
  const LABEL = { 'Wireless Internet': 'Wi-Fi', 'Golf - Optional': 'Golf (optional)', 'Suitable for children (2-12 years)': 'Suitable for children 2 to 12', 'Suitable for infants (under 2 years)': 'Suitable for infants', 'Family/kid friendly': 'Family friendly', 'Horseback Riding': 'Horseback riding', 'Rock Climbing': 'Rock climbing', 'Water Sports': 'Water sports', 'Free parking on premises': 'Free parking' };
  // every listed amenity has its own picture (Phosphor Light, in icons.js); the check is only a fallback for one added to the data later
  const ICON = {
    'Patio or balcony': 'tree-evergreen', 'Hot tub': 'drop', Sauna: 'fire', 'Outdoor pool': 'swimming-pool', 'Communal pool': 'swimming-pool', Gym: 'barbell', Spa: 'flower-lotus', 'Free parking on premises': 'car-profile',
    'Resort access': 'house', 'Horseback Riding': 'horse', 'Golf - Optional': 'golf', Fishing: 'fish-simple', Cycling: 'bicycle', 'Bicycles available': 'bicycle', 'Rock Climbing': 'mountains', 'Water Sports': 'boat', Shopping: 'shopping-bag',
    'Family/kid friendly': 'users-three', 'Suitable for children (2-12 years)': 'puzzle-piece', 'Suitable for infants (under 2 years)': 'baby', Crib: 'baby-carriage', 'Pets allowed': 'paw-print',
    'Wireless Internet': 'wifi-high', 'Air conditioning': 'snowflake', Heating: 'thermometer-hot', 'Ceiling fan': 'fan', TV: 'television-simple', 'Cable TV': 'television-simple', 'Bed linens': 'bed', 'Extra pillows and blankets': 'feather', Hangers: 'coat-hanger', 'Clothing storage': 'dresser', Iron: 't-shirt', 'Hair dryer': 'hair-dryer',
    Kitchen: 'chef-hat', Refrigerator: 'thermometer-cold', Freezer: 'snowflake', Oven: 'oven', Stove: 'flame', Microwave: 'timer', Dishwasher: 'sparkle', 'Coffee maker': 'coffee', Coffee: 'coffee-bean', Toaster: 'bread', Blender: 'bowl-food', 'Ice maker': 'cube', Cookware: 'cooking-pot', 'Baking sheet': 'cookie', 'Dishes and silverware': 'fork-knife', 'Dining table': 'chair', 'Wine glasses': 'wine',
    Bathtub: 'bathtub', Shampoo: 'drop', Conditioner: 'drop-half', 'Body soap': 'hand-soap', 'Shower gel': 'shower', 'Towels provided': 'towel', 'Hot water': 'thermometer-hot', Washer: 'washing-machine', Dryer: 'wind', 'Washer in common space': 'washing-machine', 'Dryer in common space': 'wind', 'Shower chair': 'wheelchair', 'Cleaning products': 'spray-bottle',
    'Smoke detector': 'cloud-fog', 'Fire extinguisher': 'fire-extinguisher', 'First aid kit': 'first-aid-kit',
  };
  const has = new Set(stay.amenities || []);
  const groups = AMENITY_GROUPS.map(([g, items]) => [g, items.filter((a) => has.has(a))]).filter(([, items]) => items.length);
  const amenityCount = groups.reduce((n, [, i]) => n + i.length, 0);
  const amenityList = (items) => `<ul>${items.map((a) => `<li>${icon(ICON[a] || 'check')}${esc(LABEL[a] || a)}</li>`).join('')}</ul>`;
  const bedrooms = (stay.spaces || []).filter((s) => (s.type === 'BEDROOM' || s.type === 'SHARED_SPACE') && s.beds.length);

  // verbatim 5-star Tripadvisor reviews featured on thepreserveri.com and bio.thepreserveri.com (Dec 1, 2026).
  // A review that names a home shows only on that home's page, and leads it; the rest show on every page.
  const REVIEWS = [
    ['gracefulchase2', 'May 2026', 'We stayed in a Low Country Tiny home which was absolutely adorable and the fit and finish was impeccable. We had our own fireplace and covered veranda and plenty of space inside.', 'ri-cc-country'],
    ['Vacation53320654538', 'November 2026', 'The property is beautiful, the accommodations were fantastic, and the entire experience felt special from start to finish.'],
    ['anthonythomasiii', 'December 2025', 'The accommodations were truly luxurious with everything from the Matouk linens to the Molton Brown bathroom products.'],
    ['str8tth', 'February 2026', 'Dinner at Double Barrel was top notch and our accommodations were perfect.'],
    ['David W', 'September 2026', 'Great place. Staff couldn’t be better amazing Grounds.'],
  ];
  const reviews = REVIEWS.filter((r) => !r[3] || r[3] === stay.slug);

  // drive times drawn on southern New England (data/region-map.js); each route bows gently off the straight line
  const M = window.REGION_MAP;
  const DRIVES = [['providence', 'Providence', '30 min'], ['newport', 'Newport', '35 min'], ['boston', 'Boston', '1 hr 30 min'], ['nyc', 'Midtown NYC', '2 hr 45 min']];
  const pt = (k) => [M.pins[k][0] * M.w / 100, M.pins[k][1] * M.h / 100];
  const route = (k) => { const [ax, ay] = pt('preserve'), [bx, by] = pt(k); return `M${ax} ${ay}Q${(ax + bx) / 2 - (by - ay) * 0.15} ${(ay + by) / 2 + (bx - ax) * 0.15} ${bx} ${by}`; };
  const pin = (k) => `--x:${M.pins[k][0]}%;--y:${M.pins[k][1]}%`;

  /* ---------- page ---------- */
  const P = stay.photos;
  const G = P.slice(0, 4); // the grid shows one large photo and three stacked beside it, fewer for homes with fewer
  main.innerHTML = `
  <div class="wrap stay-top">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="stays.html">All stays</a>${icon('caret-right')}<a href="stays.html?c=${c.key}">${esc(c.name)}</a></nav>
  </div>

  <div class="wrap">
    <section class="gallery" data-n="${G.length}" aria-label="Photos of ${esc(unit)}">
      ${G.map((p, i) => `<button type="button" class="g-tile" data-photo="${i}" aria-label="Open photo ${i + 1} of ${P.length}"><img src="${i ? B.photo(p, 720, 560) : B.photo(p, 1400, 1100)}" alt="${i === 0 ? esc(stay.name) : ''}" width="${i ? 720 : 1400}" height="${i ? 560 : 1100}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}></button>`).join('')}
    </section>
    <div class="stay-title">
      <div>
        <p class="card-kicker">${esc(c.name)}</p>
        <h1>${esc(unit)}</h1>
        <p class="facts"><span>${icon('users')}Sleeps ${stay.sleeps}</span><span>${icon('bed')}${stay.bedrooms} ${stay.bedrooms === 1 ? 'bedroom' : 'bedrooms'}</span><span>${icon('bathtub')}${stay.bathrooms} ${stay.bathrooms === 1 ? 'bath' : 'baths'}</span></p>
      </div>
      ${P.length > 1 ? `<button type="button" class="btn btn-ghost btn-sm g-all" data-photo="0">${icon('grid-four')}Show all ${P.length} photos</button>` : ''}
    </div>
  </div>

  <div class="wrap stay-body">
    <div class="stay-main">
      <section aria-labelledby="h-about"><h2 id="h-about">About the home</h2>
        <p class="about">${esc(about)}</p>
      </section>

      <section id="included" aria-labelledby="h-x"><h2 id="h-x">Included with every stay</h2>
        ${U.includedShowcase()}
      </section>

      ${amenityCount ? `<section aria-labelledby="h-amen"><h2 id="h-amen">What this stay offers</h2>
        <div class="amenities"><div class="amenity-groups">${[0, 1].map((col) => `<div class="amenity-col">${groups.slice(0, 3).map(([g, items], i) => i % 2 !== col ? '' : `<div class="amenity-group" style="order:${i}"><h3>${g}</h3>${amenityList(items)}</div>`).join('')}</div>`).join('')}</div></div>
        ${groups.length > 3 ? `<button type="button" class="btn btn-ghost amenities-toggle" data-open="amenities" aria-haspopup="dialog">Show all ${amenityCount} amenities</button>` : ''}</section>` : ''}

      ${bedrooms.length ? `<section aria-labelledby="h-sleep"><h2 id="h-sleep">Where you'll sleep</h2>
        <div class="rooms">${bedrooms.map((r) => `<div class="room">${icon('bed')}<strong>${esc(r.type === 'SHARED_SPACE' ? 'Living area' : r.name)}</strong><span>${r.beds.map(B.bedLabel).join(', ')}</span></div>`).join('')}</div></section>` : ''}

      <section class="stay-x" aria-labelledby="h-reel">
        <h2 id="h-reel">Reserve during your stay</h2>
        <p class="sx-lede">Add any of these to your stay. Our concierge confirms times and pricing.</p>
        <ul class="xr-list">${U.EXPERIENCES.map(([k, pre, name], i) => `<li class="xr" data-reveal data-reveal-index="${i}">
          <span class="xr-img"><img src="assets/img/x-${k}.webp" alt="" loading="lazy" width="1080" height="1350"></span>
          <span class="xr-text"><span class="xr-pre">${esc(pre)}</span><strong class="xr-name">${esc(name)}</strong></span>
          <button type="button" class="btn btn-ghost btn-sm xr-add" data-addon="${k}" aria-pressed="false" aria-label="Add ${esc(name)} to your stay">${icon('plus')}<span>Add</span></button></li>`).join('')}</ul>
        <p class="sx-call">Rather talk it through? <a class="link" href="tel:+18555938473">Call our concierge</a></p>
      </section>

      <section id="availability" aria-labelledby="h-cal"><h2 id="h-cal">Choose your dates</h2><div class="inline-cal luxe" id="inline-cal"></div></section>

      <section aria-labelledby="h-reviews"><h2 id="h-reviews">What guests say</h2>
        <ul class="stay-reviews">${reviews.map(([name, when, quote]) => `<li><figure>
          <span class="voice-rate" role="img" aria-label="Rated 5 out of 5">${icon('star-fill').repeat(5)}</span>
          <blockquote><p>${esc(quote)}</p></blockquote>
          <figcaption><span class="voice-name">${esc(name)}</span><span class="voice-src">Tripadvisor, ${when}</span></figcaption></figure></li>`).join('')}</ul>
        <p class="sx-call">From the Tripadvisor reviews The Preserve features on its own site.</p>
      </section>

      <section aria-labelledby="h-where" class="where"><h2 id="h-where">Where you'll be</h2>
        <p>1 Preserve Blvd, Richmond, Rhode Island 02898. A private, gated estate bordered by the Carolina Management Area.</p>
        <figure class="region-map" data-reveal>
          <svg viewBox="0 0 ${M.w} ${M.h}" aria-hidden="true" focusable="false">
            <defs><clipPath id="rm-clip"><path d="${M.land}"/></clipPath></defs>
            <path class="rm-land" d="${M.land}"/><path class="rm-lines" d="${M.lines}" clip-path="url(#rm-clip)"/>
            ${DRIVES.map(([k], i) => `<path class="rm-route" pathLength="1" style="--d:${i * 140}ms" d="${route(k)}"/>`).join('')}
          </svg>
          <p class="rm-home" style="${pin('preserve')}"><span>The Preserve</span></p>
          <ul class="rm-pins" aria-label="Drive times from The Preserve">${DRIVES.map(([k, name, time]) => `<li style="${pin(k)}"><strong>${name}</strong><span>${time}</span></li>`).join('')}</ul>
        </figure>
        <a class="link-arrow" href="https://www.google.com/maps/dir/?api=1&amp;destination=1+Preserve+Blvd+Richmond+RI+02898" target="_blank" rel="noopener">Get directions${icon('arrow-right')}</a>
      </section>
    </div>

    <aside class="stay-aside" aria-label="Book this home"><div class="book-card" id="book-card"></div></aside>
  </div>

  <section class="wrap more" aria-labelledby="h-more"><h2 id="h-more" class="section-head" style="margin:0"></h2><div class="grid" id="more"></div></section>
  <div class="mobile-bar" id="mobile-bar"></div>`;
  document.body.classList.add('has-mobile-bar');

  /* ---------- gallery: any photo, or "show all", opens the lightbox ---------- */
  main.addEventListener('click', (e) => { const b = e.target.closest('[data-photo]'); if (b) U.openLightbox(P, +b.dataset.photo, stay.name); });



  /* ---------- booking ---------- */
  const inline = U.Calendar($('#inline-cal'), {
    stay, checkIn: state.checkIn, checkOut: state.checkOut, showLegend: true,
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

  const breakdownHtml = (qt) => U.breakdownHtml(qt, totalLabel());

  // promo code: the prototype has no coupon list, so a code is carried to secure checkout, which validates it and applies the discount
  // a code (and add-ons, below) come back with the guest from checkout's Edit link
  let promo = String(new URLSearchParams(location.search).get('promo') || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32), promoOpen = false;
  const promoHtml = () => `<div class="promo">${promo
    ? `<p class="promo-on">${icon('check')}<span>Code <strong>${esc(promo)}</strong> is applied at checkout</span><button type="button" class="link" data-promo="remove" aria-label="Remove code ${esc(promo)}">Remove</button></p>`
    : promoOpen
      ? `<form class="promo-form"><label><span class="sr-only">Promo code</span><input name="code" maxlength="32" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Promo code"></label><button type="submit" class="btn btn-ghost btn-sm">Apply</button></form>`
      : '<button type="button" class="link promo-add" data-promo="open">Add a promo code</button>'}</div>`;
  // every copy (card, phone sheet, review) shows the same code; focus stays in the copy the guest used
  function updatePromo(from, focusSel) {
    const i = $$('.promo').indexOf(from);
    $$('.promo').forEach((el) => (el.outerHTML = promoHtml()));
    $(focusSel, $$('.promo')[i])?.focus();
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-promo]');
    if (!b) return;
    if (b.dataset.promo === 'open') promoOpen = true; else promo = '';
    updatePromo(b.closest('.promo'), promoOpen && !promo ? 'input' : '.promo-add');
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('.promo-form');
    if (!f) return;
    e.preventDefault();
    const code = f.code.value.trim().toUpperCase();
    if (!code) return f.code.focus();
    promo = code; promoOpen = false;
    updatePromo(f.closest('.promo'), '[data-promo="remove"]');
  });

  // add-ons from the reel: not priced on this site (the concierge confirms times and pricing), so they sit beside the total, never in it
  const addons = new Set();
  let freshAddon = '';
  const addonName = (k) => U.EXPERIENCES.find((x) => x[0] === k)[2];
  const addonImg = (k, cls = '') => `<img src="assets/img/x-${k}.webp" alt="" width="1080" height="1350"${cls ? ` class="${cls}"` : ''}>`;
  const addonsNote = '<p class="addons-note">Not in the total. Our concierge confirms times and pricing.</p>';
  const totalLabel = () => (addons.size ? 'Total before add-ons' : 'Total');
  // add-ons never lengthen anything: a fixed-size field (sat beside Guests on the card) whose full list opens in a panel
  const addonsBtn = (thumbs) => (addons.size ? `<button type="button" class="field-btn addons-btn${addons.size === 1 && freshAddon ? ' is-new' : ''}" data-open="addons" aria-haspopup="dialog" aria-expanded="false"><span class="label">Add-ons</span><span class="value">${addons.size} requested</span>${thumbs ? `<span class="addons-thumbs" aria-hidden="true">${[...addons].slice(-4).map((k) => addonImg(k, k === freshAddon ? 'is-new' : '')).join('')}</span>` : ''}</button>` : '');
  // the phone sheet and the review: the same field, with the newest four photos and the note
  const addonsHtml = () => (addons.size ? `<div class="addons">${addonsBtn(true)}${addonsNote}</div>` : '');
  function toggleAddon(k) {
    const on = !addons.has(k);
    if (on) addons.add(k); else addons.delete(k);
    freshAddon = on ? k : '';
    $$(`.xr-add[data-addon="${k}"]`).forEach((r) => { r.setAttribute('aria-pressed', String(on)); r.innerHTML = `${icon(on ? 'check' : 'plus')}<span>${on ? 'Added' : 'Add'}</span>`; });
    renderBooking();
    $$('.sheet-sum .addons, dialog .addons').forEach((el) => (el.outerHTML = addonsHtml()));
    $$('.breakdown .total span:first-child').forEach((s) => (s.textContent = totalLabel()));
    freshAddon = '';
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-addon]'); if (b) toggleAddon(b.dataset.addon); });
  // the panel keeps its size while open (Remove greys a row out, Add back undoes it), so nothing jumps; removals land on close
  function openAddons(trigger) {
    const ctx = trigger.closest('#book-card, dialog'), box = trigger.closest('.book-fields');
    let list;
    const { dlg } = U.openPopover(trigger, (body) => {
      list = body;
      body.innerHTML = `<ul class="addons-list">${[...addons].map((k) => `<li>${addonImg(k)}<span class="addons-name">${esc(addonName(k))}</span><button type="button" class="link" data-drop="${k}"><span>Remove</span><span class="sr-only"> ${esc(addonName(k))}</span></button></li>`).join('')}</ul>${addonsNote}`;
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-drop]');
        if (b) b.firstChild.textContent = b.closest('li').classList.toggle('is-off') ? 'Add back' : 'Remove';
      });
    }, { title: 'Add-ons requested', width: box?.offsetWidth || 380, onClose() {
      $$('.is-off [data-drop]', list).forEach((b) => toggleAddon(b.dataset.drop));
      // the row was redrawn (or is gone), so hand focus to its replacement
      if (!trigger.isConnected) ($('[data-open="addons"]', ctx) || $('.btn-primary', ctx))?.focus({ preventScroll: true });
    } });
    // on the card the panel sits square under the whole fields box, as the date and guest panels do
    if (box && !U.isSheet()) dlg.style.left = box.getBoundingClientRect().left + 'px';
  }

  function renderBooking() {
    const qt = q(), from = B.fromPrice(stay);
    const dateVal = (d) => (d ? B.fmt(d, { weekday: 'short', month: 'short', day: 'numeric' }) : 'Add date');
    $('#book-card').innerHTML = `
      <div class="book-price">${qt ? `<strong>${B.money(qt.total)}</strong><span>total for ${qt.count} ${qt.count === 1 ? 'night' : 'nights'}</span>` : (from === null ? '<strong>Call for rates</strong><span>not bookable online yet</span>' : `<strong>From ${B.money(from)}</strong><span>per night</span>`)}</div>
      ${dateNotice ? `<p class="book-error" role="alert">${esc(dateNotice)}</p>` : ''}
      <div class="book-fields">
        <button type="button" class="field-btn" data-open="dates" aria-haspopup="dialog" aria-expanded="false"><span class="label">Check in</span><span class="value${state.checkIn ? '' : ' is-empty'}">${dateVal(state.checkIn)}</span></button>
        <button type="button" class="field-btn" data-open="dates" aria-haspopup="dialog" aria-expanded="false"><span class="label">Check out</span><span class="value${state.checkOut ? '' : ' is-empty'}">${dateVal(state.checkOut)}</span></button>
        <button type="button" class="field-btn" data-open="guests" aria-haspopup="dialog" aria-expanded="false"><span class="label">Guests</span><span class="value">${guestsLabel()}</span></button>
        ${addonsBtn(false)}
      </div>
      ${qt ? breakdownHtml(qt) + promoHtml() : ''}
      ${qt ? '<button type="button" class="btn btn-primary btn-block" data-open="review">Reserve</button>' : '<button type="button" class="btn btn-primary btn-block" data-open="dates">Check availability</button>'}
      <p class="book-note">${qt ? 'Nothing is charged yet. You review everything first.' : 'Plus a $' + B.RESORT_FEE + ' nightly resort fee and taxes at checkout.'}</p>
      <p class="book-help">${icon('phone')}Questions? <a href="tel:+18555938473">855.593.8473</a></p>`;

    $('#mobile-bar').innerHTML = qt
      ? `<p><strong>${B.money(qt.total)} total</strong>${B.rangeLabel(state.checkIn, state.checkOut)}, ${qt.count} ${qt.count === 1 ? 'night' : 'nights'}</p><button type="button" class="btn btn-primary" data-open="sheet">Reserve</button>`
      : from === null ? '<p><strong>Call for rates</strong>not bookable online yet</p><a class="btn btn-primary" href="tel:+18555938473">Call</a>' : `<p><strong>From ${B.money(from)}</strong>per night</p><button type="button" class="btn btn-primary" data-open="sheet">Check dates</button>`;
  }

  function openDates(trigger) {
    U.openPopover(trigger, (body, close) => {
      body.innerHTML = '<div></div>';
      const cal = U.Calendar(body.firstChild, { stay, checkIn: state.checkIn, checkOut: state.checkOut, showLegend: true, onChange: (ci, co) => setDates(ci, co), onComplete: () => setTimeout(close, 220) });
      requestAnimationFrame(() => cal.focus());
    }, { width: 440 });
  }
  function openGuests(trigger) {
    U.openPopover(trigger, (body) => {
      U.GuestPicker(body, { adults: state.adults, children: state.children, max: stay.sleeps, onChange(a, ch) { state.adults = a; state.children = ch; U.writeState(state, ['adults', 'children']); renderBooking(); } });
      requestAnimationFrame(() => U.touchFirst() || $('.step-btn:not(:disabled)', body)?.focus());
    }, { width: 360 });
  }

  // mobile: one sheet holds dates, guests, price and the reserve action
  function openSheet(trigger) {
    U.openPopover(trigger, (body, close) => {
      body.innerHTML = `<div class="sheet-cal"></div><div class="sheet-guests"></div><div class="sheet-sum"></div><div class="sheet-foot"></div>`;
      // the price and the action stay pinned to the foot of the sheet while the guest scrolls through dates and guests
      const sum = () => {
        const qt = q();
        $('.sheet-sum', body).innerHTML = qt ? breakdownHtml(qt) + promoHtml() + addonsHtml() + '<p class="book-note">Nothing is charged yet. You review everything first.</p>' : '';
        $('.sheet-foot', body).innerHTML = qt
          ? `<p><strong>${B.money(qt.total)} total</strong>${B.rangeLabel(state.checkIn, state.checkOut)}, ${qt.count} ${qt.count === 1 ? 'night' : 'nights'}</p><button type="button" class="btn btn-primary" data-act="review">Reserve</button>`
          : `<p><strong>From ${B.money(B.fromPrice(stay))}</strong>per night</p><button type="button" class="btn btn-primary" disabled>Add dates</button>`;
      };
      U.Calendar($('.sheet-cal', body), { stay, checkIn: state.checkIn, checkOut: state.checkOut, onChange: (ci, co) => { setDates(ci, co); sum(); } });
      U.GuestPicker($('.sheet-guests', body), { adults: state.adults, children: state.children, max: stay.sleeps, onChange(a, ch) { state.adults = a; state.children = ch; U.writeState(state, ['adults', 'children']); renderBooking(); } });
      body.addEventListener('click', (e) => { if (e.target.closest('[data-act="review"]')) { close(); setTimeout(openReview, 250); } });
      sum();
    }, { title: unit, width: Math.min(440, innerWidth - 32) });
  }

  function checkoutHref() {
    const p = new URLSearchParams(U.stayHref(stay, state).split('?')[1]);
    if (promo) p.set('promo', promo);
    if (addons.size) p.set('addons', [...addons].join(','));
    return 'checkout.html?' + p;
  }

  function openReview() {
    const qt = q();
    if (!qt) return;
    const dlg = document.createElement('dialog');
    dlg.className = 'modal';
    dlg.autofocus = true; // focus the dialog, not its close button, so a tap doesn't open it with a ring showing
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
        ${promoHtml()}
        ${addonsHtml()}
        <p class="notice">${icon('lock-simple')}<span>Next: your details and payment. Nothing is charged until you complete your booking.</span></p>
        <a class="btn btn-primary btn-block" href="${checkoutHref()}">Continue to checkout</a>
        <button type="button" class="btn btn-ghost btn-block" data-close>Change dates or guests</button>
      </div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
    dlg.addEventListener('close', () => setTimeout(() => dlg.remove(), 300));
    dlg.showModal();
  }

  // every amenity, group by group: the title beside its items, the items in two columns
  function openAmenities() {
    const dlg = document.createElement('dialog');
    dlg.className = 'modal amen-modal';
    dlg.autofocus = true;
    dlg.setAttribute('aria-labelledby', 'amen-title');
    dlg.innerHTML = `<div class="modal-head"><div><h2 id="amen-title">What this stay offers</h2><p>${amenityCount} amenities at ${esc(unit)}</p></div><button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
      <div class="modal-body">${groups.map(([g, items]) => `<section class="amen-sec"><h3>${g}</h3>${amenityList(items)}</section>`).join('')}</div>`;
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
    if (k === 'amenities') openAmenities();
    if (k === 'included') U.openIncluded();
    if (k === 'addons') openAddons(t);
    if (k === 'sheet') q() ? openReview() : openSheet(t);
  });

  /* ---------- more homes ---------- */
  const same = STAYS.filter((s) => s !== stay && B.collectionOf(s).key === c.key);
  const others = STAYS.filter((s) => s !== stay && B.collectionOf(s).key !== c.key).sort((a, b) => Math.abs(a.sleeps - stay.sleeps) - Math.abs(b.sleeps - stay.sleeps));
  const more = [...same, ...others].slice(0, 3);
  $('#h-more').textContent = same.length >= 3 ? 'More at ' + c.name : 'Other homes for ' + stay.sleeps;
  $('#more').innerHTML = more.map((s, i) => U.cardHtml(s, state, { index: i })).join('');

  new Set((new URLSearchParams(location.search).get('addons') || '').split(',')).forEach((k) => U.EXPERIENCES.some((x) => x[0] === k) && toggleAddon(k));
  renderBooking();
  U.reveal();
})();
