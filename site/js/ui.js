/* Shared UI: icons, header, reveal, popovers, calendar, guests, lightbox, stay cards. */
(function () {
  const B = window.Booking;
  document.documentElement.classList.add('js');

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- URL state (deep-linkable searches) ---------- */
  function readState() {
    const p = new URLSearchParams(location.search);
    const today = B.todayIso();
    let checkIn = p.get('in'), checkOut = p.get('out');
    if (!B.isIso(checkIn) || !B.isIso(checkOut) || checkIn < today || checkOut <= checkIn) checkIn = checkOut = null;
    const int = (k, d, lo, hi) => Math.min(hi, Math.max(lo, parseInt(p.get(k), 10) || d));
    return { checkIn, checkOut, adults: int('adults', 2, 1, 16), children: int('children', 0, 0, 12), collection: p.get('c') || 'all', sort: p.get('sort') || 'recommended', slug: p.get('s') };
  }
  function writeState(state, keys) {
    const p = new URLSearchParams(location.search);
    const map = { in: state.checkIn, out: state.checkOut, adults: state.adults !== 2 ? state.adults : null, children: state.children || null, c: state.collection !== 'all' ? state.collection : null, sort: state.sort !== 'recommended' ? state.sort : null };
    for (const k of keys) { if (map[k]) p.set(k, map[k]); else p.delete(k); }
    history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash);
  }
  function stayHref(stay, state) {
    const p = new URLSearchParams({ s: stay.slug });
    if (state.checkIn && state.checkOut) { p.set('in', state.checkIn); p.set('out', state.checkOut); }
    if (state.adults !== 2) p.set('adults', state.adults);
    if (state.children) p.set('children', state.children);
    return 'stay.html?' + p;
  }
  const guestsLabel = (a, c) => a + (a === 1 ? ' adult' : ' adults') + (c ? ', ' + c + (c === 1 ? ' child' : ' children') : '');

  /* ---------- header + reveal ---------- */
  function initHeader(heroEl) {
    const header = $('.site-header');
    if (!header || !heroEl) return;
    header.setAttribute('data-overlay', '');
    // a full hero fills the screen below whatever sits above it (the prototype note, which wraps on phones)
    if (heroEl.classList.contains('hero')) {
      const fit = () => heroEl.style.setProperty('--hero-top', heroEl.getBoundingClientRect().top + scrollY + 'px');
      fit();
      addEventListener('resize', fit);
    }
    new IntersectionObserver(([e]) => header.toggleAttribute('data-overlay', e.isIntersecting), { rootMargin: `-${header.offsetHeight + 8}px 0px 0px 0px` }).observe(heroEl);
  }
  const revealer = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); revealer.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' }) : null;
  function reveal(root = document) {
    $$('[data-reveal]:not(.is-in)', root).forEach((el, i) => { el.style.setProperty('--i', el.dataset.revealIndex ?? (i % 6)); revealer ? revealer.observe(el) : el.classList.add('is-in'); });
  }

  /* ---------- popover / sheet built on <dialog> ---------- */
  const isSheet = () => matchMedia('(max-width: 719px)').matches;
  function openPopover(trigger, build, { width = 'auto', onClose } = {}) {
    const dlg = document.createElement('dialog');
    dlg.className = 'pop';
    dlg.innerHTML = '<div class="pop-grip"></div><div class="pop-body"></div>';
    document.body.appendChild(dlg);
    const close = () => { if (dlg.open) dlg.close(); };
    build($('.pop-body', dlg), close);
    if ($('.cal, .guests, .sort-list', dlg)) dlg.classList.add('luxe'); // calendars, guest pickers and the sort menu wear the dark-and-gold panel
    dlg.showModal();
    trigger?.setAttribute('aria-expanded', 'true');
    // the whole search bar (not just the field) is the anchor: the panel opens flush beneath it and it stays sharp
    const anchor = trigger && (trigger.closest('.search, .book-fields') || trigger);
    if (!isSheet() && trigger) {
      const w = width === 'auto' ? dlg.offsetWidth : width;
      dlg.style.width = typeof w === 'number' ? w + 'px' : w;
      let a = anchor.getBoundingClientRect();
      // no room below? lift the bar (staying clear of the sticky header) so the panel can still open beneath it
      const short = a.bottom + 8 + dlg.offsetHeight - (innerHeight - 16);
      const room = a.top - ($('.site-header')?.offsetHeight || 0) - 16;
      if (short > 0 && room > 0) { scrollBy({ top: Math.ceil(Math.min(short, room)) + 1, behavior: 'instant' }); a = anchor.getBoundingClientRect(); }
      const r = trigger.getBoundingClientRect();
      const left = Math.min(Math.max(16, r.left), innerWidth - dlg.offsetWidth - 16);
      const below = a.bottom + 8, h = dlg.offsetHeight;
      // below the bar unless it fits whole above; a bar that can't move (sticky) gets a panel that scrolls inside
      const fitsBelow = below + h <= innerHeight - 15, fitsAbove = a.top - h - 8 >= 16;
      const top = !fitsBelow && fitsAbove ? a.top - h - 8 : below;
      if (!fitsBelow && !fitsAbove) Object.assign(dlg.style, { maxHeight: innerHeight - below - 16 + 'px', overflow: 'auto' });
      Object.assign(dlg.style, { left: left + 'px', top: top + 'px' });
      dlg.style.transformOrigin = top < a.top ? 'bottom left' : 'top left';
    }
    // cut the bar out of the blurred backdrop (pseudo-elements can't take inline styles, so one shared rule)
    const hole = $('#pop-hole') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'pop-hole' }));
    if (anchor) {
      const b = anchor.getBoundingClientRect();
      const cut = `linear-gradient(#000 0 0), linear-gradient(#000 0 0) ${b.left}px ${b.top}px / ${b.width}px ${b.height}px no-repeat`;
      hole.textContent = `.pop::backdrop { -webkit-mask: ${cut}; -webkit-mask-composite: xor; mask: ${cut}; mask-composite: exclude; }`;
    }
    const onResize = () => close(); // the cut-out and position are measured once, so a resize closes rather than drifts
    addEventListener('resize', onResize);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); // backdrop click
    dlg.addEventListener('close', () => {
      removeEventListener('resize', onResize);
      setTimeout(() => { if (!$('dialog.pop[open]')) hole.textContent = ''; }, 220);
      trigger?.setAttribute('aria-expanded', 'false');
      onClose?.();
      setTimeout(() => dlg.remove(), 400);
      trigger?.focus({ preventScroll: true });
    });
    return { dlg, close };
  }

  /* ---------- calendar ---------- */
  /** opts: { stay?, checkIn, checkOut, months, onChange(ci, co), onComplete(ci, co), showLegend } */
  function Calendar(root, opts) {
    const today = B.todayIso();
    // open on next month when this one has under a week left
    const firstView = opts.checkIn || (B.nightsBetween(today, B.addMonths(today, 1)) < 7 ? B.addMonths(today, 1) : today);
    const st = { checkIn: opts.checkIn || null, checkOut: opts.checkOut || null, view: B.monthStart(firstView), focus: opts.checkIn || today, hint: '', warn: false };
    const months = () => (isSheet() ? 2 : opts.months || 2);
    const stay = opts.stay;
    const minView = B.monthStart(today), maxView = B.addMonths(today, 18);

    const nightOk = (d) => (stay ? B.nightOpen(stay, d, today) : d >= today);
    const selectingOut = () => st.checkIn && !st.checkOut;
    const lastOut = () => (stay ? B.lastCheckout(stay, st.checkIn, today) : B.addDays(st.checkIn, 30));
    const minOut = () => B.addDays(st.checkIn, stay ? B.minNights(stay, st.checkIn) : 1);

    function dayState(d) {
      const s = { disabled: false, cls: [] };
      if (d < today) { s.disabled = true; s.cls.push('is-past'); return s; }
      const booked = stay && B.isBooked(stay, d);
      if (selectingOut() && d > st.checkIn) {
        if (d > lastOut()) s.disabled = true;
        else if (d < minOut()) s.cls.push('is-short');
        if (booked && d <= lastOut()) s.cls.push('is-checkout-only');
        if (booked && d > lastOut()) s.cls.push('is-booked');
      } else if (booked) {
        s.disabled = true; s.cls.push('is-booked');
      }
      if (d === st.checkIn) s.cls.push('is-start'), st.checkOut && s.cls.push('has-end');
      if (d === st.checkOut) s.cls.push('is-end');
      if (st.checkIn && st.checkOut && d > st.checkIn && d < st.checkOut) s.cls.push('in-range');
      if (d === today) s.cls.push('is-today');
      return s;
    }

    function monthHtml(m) {
      const first = B.parse(m).getUTCDay();
      const len = B.nightsBetween(m, B.addMonths(m, 1));
      let cells = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<div class="cal-dow" aria-hidden="true">${d}</div>`).join('');
      for (let i = 0; i < first; i++) cells += '<div></div>';
      for (let i = 0; i < len; i++) {
        const d = B.addDays(m, i);
        const s = dayState(d);
        const rate = stay && !s.disabled && !s.cls.includes('is-booked') && !s.cls.includes('is-checkout-only') && nightOk(d) ? B.rateFor(stay, d) : null;
        const label = B.fmt(d, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) +
          (s.cls.includes('is-booked') ? ', unavailable' : s.cls.includes('is-checkout-only') ? ', check-out only' : rate ? ', ' + B.money(rate) + ' per night' : '') +
          (d === st.checkIn ? ', check-in' : d === st.checkOut ? ', check-out' : '');
        cells += `<button type="button" class="day ${s.cls.join(' ')}" data-date="${d}" tabindex="${d === st.focus ? 0 : -1}" aria-label="${esc(label)}"${s.disabled ? ' disabled' : ''}${d === st.checkIn || d === st.checkOut ? ' aria-pressed="true"' : ''}>${i + 1}${rate ? `<small>${B.money(rate).replace('$', '')}</small>` : ''}</button>`;
      }
      return `<div class="cal-month"><div class="cal-title" aria-live="polite">${B.fmt(m, { month: 'long', year: 'numeric' })}</div><div class="cal-grid" role="group" aria-label="${B.fmt(m, { month: 'long', year: 'numeric' })}">${cells}</div></div>`;
    }

    function hintText() {
      if (st.hint) return st.hint;
      if (!st.checkIn) return 'Select your check-in date.';
      if (!st.checkOut) return 'Select check-out' + (stay && B.minNights(stay, st.checkIn) > 1 ? ', ' + B.minNights(stay, st.checkIn) + '-night minimum.' : '.');
      const n = B.nightsBetween(st.checkIn, st.checkOut);
      return n + (n === 1 ? ' night' : ' nights') + ': ' + B.shortDate(st.checkIn) + ' to ' + B.shortDate(st.checkOut);
    }

    function render(keepFocus) {
      const n = months();
      let html = `<div class="cal-frame">
        <button type="button" class="icon-btn cal-nav cal-prev" aria-label="Previous month"${st.view <= minView ? ' disabled' : ''}>${icon('caret-left')}</button>
        <button type="button" class="icon-btn cal-nav cal-next" aria-label="Next month"${st.view >= maxView ? ' disabled' : ''}>${icon('caret-right')}</button>
        <div class="cal-months" style="--months:${n}">`;
      for (let i = 0; i < n; i++) html += monthHtml(B.addMonths(st.view, i));
      html += `</div></div>`;
      if (opts.showLegend && stay) html += `<div class="cal-legend"><span><i class="lg-sel"></i>Your stay</span><span><i class="lg-booked"></i>Booked</span><span><i class="lg-out"></i>Check-out only</span><span>Nightly rate shown under each date</span></div>`;
      html += `<div class="cal-foot"><p class="cal-hint${st.warn ? ' is-warn' : ''}" role="status">${esc(hintText())}</p><button type="button" class="link cal-clear"${st.checkIn ? '' : ' hidden'}>Clear dates</button></div>`;
      root.innerHTML = html;
      root.classList.add('cal');
      root.classList.toggle('has-rates', !!stay);
      if (keepFocus) $(`.day[data-date="${st.focus}"]`, root)?.focus();
    }

    function pick(d) {
      st.hint = ''; st.warn = false;
      if (!st.checkIn || st.checkOut || d <= st.checkIn) {
        if (stay && !B.nightOpen(stay, d, today)) return;
        st.checkIn = d; st.checkOut = null;
      } else {
        const problem = stay ? B.checkoutProblem(stay, st.checkIn, d, today) : '';
        if (problem) { st.hint = problem; st.warn = true; render(true); return; }
        st.checkOut = d;
      }
      st.focus = d;
      render(true);
      opts.onChange?.(st.checkIn, st.checkOut);
      if (st.checkOut) opts.onComplete?.(st.checkIn, st.checkOut);
    }

    root.addEventListener('click', (e) => {
      const day = e.target.closest('.day');
      if (day && !day.disabled) return pick(day.dataset.date);
      if (e.target.closest('.cal-prev')) { st.view = B.addMonths(st.view, -1); render(); }
      if (e.target.closest('.cal-next')) { st.view = B.addMonths(st.view, 1); render(); }
      if (e.target.closest('.cal-clear')) { st.checkIn = st.checkOut = null; st.hint = ''; st.warn = false; render(); opts.onChange?.(null, null); }
    });
    // hover preview of the range while choosing check-out
    root.addEventListener('pointerover', (e) => {
      if (!selectingOut()) return;
      const day = e.target.closest('.day');
      const to = day && !day.disabled ? day.dataset.date : null;
      $$('.day', root).forEach((b) => b.classList.toggle('in-preview', !!to && b.dataset.date > st.checkIn && b.dataset.date < to));
    });
    root.addEventListener('pointerleave', () => $$('.in-preview', root).forEach((b) => b.classList.remove('in-preview')));
    // roving focus with arrow keys
    root.addEventListener('keydown', (e) => {
      const day = e.target.closest('.day');
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!day || !step) return;
      e.preventDefault();
      const next = B.addDays(day.dataset.date, step);
      if (next < today) return;
      st.focus = next;
      const lastShown = B.addMonths(st.view, months());
      if (next < st.view) st.view = B.addMonths(st.view, -1);
      else if (next >= lastShown) st.view = B.addMonths(st.view, 1);
      const btn = $(`.day[data-date="${next}"]`, root);
      if (btn && next >= st.view && next < B.addMonths(st.view, months())) { $$('.day', root).forEach((b) => (b.tabIndex = -1)); btn.tabIndex = 0; btn.focus(); }
      else render(true);
    });

    render();
    return {
      set(ci, co) { st.checkIn = ci; st.checkOut = co; st.hint = ''; st.warn = false; if (ci) { st.view = B.monthStart(ci); st.focus = ci; } render(); },
      get: () => ({ checkIn: st.checkIn, checkOut: st.checkOut }),
      focus() { ($('.day[tabindex="0"]', root) || $('.day:not(:disabled)', root))?.focus(); },
      render,
    };
  }

  /* ---------- guests ---------- */
  function GuestPicker(root, { adults, children, max = 16, onChange }) {
    const st = { adults, children };
    function render() {
      const total = st.adults + st.children;
      root.innerHTML = `<div class="guests">
        ${row('adults', 'Adults', 'Ages 13 and up', st.adults, 1, total >= max)}
        ${row('children', 'Children', 'Ages 2 to 12', st.children, 0, total >= max)}
        <p class="guests-note">${max < 16 ? 'This home sleeps up to ' + max + '. ' : ''}Infants under 2 stay free and do not count toward capacity.</p>
      </div>`;
    }
    const row = (k, title, sub, v, min, atMax) => `<div class="guest-row"><div><strong id="g-${k}">${title}</strong><span>${sub}</span></div>
      <div class="stepper" role="group" aria-labelledby="g-${k}">
        <button type="button" class="step-btn" data-k="${k}" data-d="-1" aria-label="Remove one ${title.toLowerCase().replace(/ren$/, '').replace(/s$/, '')}"${v <= min ? ' disabled' : ''}>${icon('minus')}</button>
        <output aria-live="polite">${v}</output>
        <button type="button" class="step-btn" data-k="${k}" data-d="1" aria-label="Add one ${title.toLowerCase().replace(/ren$/, '').replace(/s$/, '')}"${atMax ? ' disabled' : ''}>${icon('plus')}</button>
      </div></div>`;
    root.addEventListener('click', (e) => {
      const b = e.target.closest('.step-btn');
      if (!b || b.disabled) return;
      st[b.dataset.k] += +b.dataset.d;
      render();
      $(`.step-btn[data-k="${b.dataset.k}"][data-d="${b.dataset.d}"]`, root)?.focus();
      onChange?.(st.adults, st.children);
    });
    render();
  }

  /* ---------- lightbox ---------- */
  function openLightbox(photos, start, title) {
    let i = start;
    const dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.setAttribute('aria-label', title + ' photos');
    dlg.innerHTML = `<div class="lb-head"><p class="lb-count"></p><button type="button" class="icon-btn lb-close" aria-label="Close photos">${icon('x')}</button></div>
      <div class="lb-stage"><img alt=""><button type="button" class="lb-nav lb-prev" aria-label="Previous photo">${icon('caret-left')}</button><button type="button" class="lb-nav lb-next" aria-label="Next photo">${icon('caret-right')}</button></div>
      <div class="lb-thumbs">${photos.map((p, k) => `<button type="button" data-k="${k}" aria-label="Photo ${k + 1}"><img src="${B.photo(p, 160, 112)}" alt="" loading="lazy"></button>`).join('')}</div>`;
    document.body.appendChild(dlg);
    const img = $('.lb-stage img', dlg);
    function show(k) {
      i = (k + photos.length) % photos.length;
      img.classList.add('is-loading');
      img.onload = () => img.classList.remove('is-loading');
      img.src = B.photo(photos[i], 2000);
      img.alt = title + ', photo ' + (i + 1) + ' of ' + photos.length;
      $('.lb-count', dlg).textContent = (i + 1) + ' / ' + photos.length;
      $$('.lb-thumbs button', dlg).forEach((b) => b.setAttribute('aria-current', String(+b.dataset.k === i)));
      $(`.lb-thumbs button[data-k="${i}"]`, dlg)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
      new Image().src = B.photo(photos[(i + 1) % photos.length], 2000); // preload next
    }
    dlg.addEventListener('click', (e) => {
      if (e.target.closest('.lb-close')) dlg.close();
      else if (e.target.closest('.lb-prev')) show(i - 1);
      else if (e.target.closest('.lb-next')) show(i + 1);
      else if (e.target.closest('.lb-thumbs button')) show(+e.target.closest('button').dataset.k);
    });
    dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); });
    let x0 = null;
    const stage = $('.lb-stage', dlg);
    stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    stage.addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 50) show(i + (e.clientX < x0 ? 1 : -1)); x0 = null; });
    dlg.addEventListener('close', () => setTimeout(() => dlg.remove(), 300));
    show(i);
    dlg.showModal();
  }

  /* ---------- stay card ---------- */
  function cardHtml(stay, state, { index = 0 } = {}) {
    const c = B.collectionOf(stay);
    const dated = state.checkIn && state.checkOut;
    const ok = !dated || B.isAvailable(stay, state.checkIn, state.checkOut);
    const pics = stay.photos.slice(0, 5);
    let price;
    if (dated && ok) { const q = B.quote(stay, state.checkIn, state.checkOut); price = `<strong>${B.money(q.total)}</strong> for ${q.count} ${q.count === 1 ? 'night' : 'nights'}`; }
    else if (dated) price = 'Booked for these dates';
    else price = `From <strong>${B.money(B.fromPrice(stay))}</strong> a night`;
    return `<article class="card${ok ? '' : ' is-unavailable'}" data-reveal data-reveal-index="${index % 6}">
      <div class="card-media">
        <div class="card-track">${pics.map((p, k) => `<img src="${B.photo(p, 900, 675)}" alt="${k === 0 ? esc(stay.name) : ''}" loading="lazy" decoding="async" width="900" height="675">`).join('')}</div>
        ${pics.length > 1 ? `<button type="button" class="card-nav prev" aria-label="Previous photo of ${esc(stay.name)}" disabled>${icon('caret-left')}</button>
        <button type="button" class="card-nav next" aria-label="Next photo of ${esc(stay.name)}">${icon('caret-right')}</button>` : ''}
      </div>
      <div class="card-body">
        <p class="card-kicker">${esc(c.name)}</p>
        <h3 class="card-title"><a href="${stayHref(stay, state)}">${esc(B.unitName(stay))}</a></h3>
        <p class="card-facts"><span>Sleeps ${stay.sleeps}</span><span>${stay.bedrooms} ${stay.bedrooms === 1 ? 'bedroom' : 'bedrooms'}</span><span>${stay.bathrooms} ${stay.bathrooms === 1 ? 'bath' : 'baths'}</span></p>
        <p class="card-price">${price}</p>
      </div>
    </article>`;
  }
  // one delegated handler for every card carousel on the page
  document.addEventListener('click', (e) => {
    const nav = e.target.closest('.card-nav');
    if (!nav) return;
    const track = nav.parentElement.querySelector('.card-track');
    track.scrollBy({ left: (nav.classList.contains('next') ? 1 : -1) * track.clientWidth, behavior: reduceMotion() ? 'auto' : 'smooth' });
  });
  document.addEventListener('scroll', (e) => {
    const track = e.target.classList?.contains('card-track') ? e.target : null;
    if (!track) return;
    const k = Math.round(track.scrollLeft / track.clientWidth);
    const [prev, next] = track.parentElement.querySelectorAll('.card-nav');
    if (prev) prev.disabled = k <= 0;
    if (next) next.disabled = k >= track.children.length - 1;
  }, true);

  /* resort experiences: [asset key, lead-in, name]; posters in assets/img/x-<key>.webp, clips in assets/video/<key>.mp4 */
  /* [asset key, lead-in, name, category] */
  const EXPERIENCES = [
    ['shooting-sports', "The Northeast's premier", 'Shooting Sports', 'Sporting'],
    ['bentley-off-roader', 'Take the trails in a', 'Bentley Off-Roader', 'Sporting'],
    ['par-3-course', 'Tee off on our 18-hole', 'Par 3 Course', 'Sporting'],
    ['hilltop-spa', 'Rejuvenate at our', 'Hilltop Spa', 'Wellness'],
    ['double-barrel-steak', 'Exceptional cuisine at', 'Double Barrel Steak', 'Dining'],
    ['makers-mark-hobbit-house-2', 'Bourbon and dinner in the', "Maker's Mark Hobbit House", 'Dining'],
  ];

  /* experience reel: portrait films in a row that runs off the right edge of the page.
     Arrows step a card at a time; a film plays only while its card is hovered. */
  const reelItems = () => EXPERIENCES.map(([k, pre, name], i) => `<li data-reveal data-reveal-index="${i}"><a class="reel-card" href="experiences.html#${k}">
      <span class="reel-media"><img src="assets/img/x-${k}.webp" alt="" loading="lazy" width="1080" height="1920"><video muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"><source src="assets/video/${k}.mp4" type="video/mp4"></video></span>
      <span class="reel-pre">${esc(pre)}</span><span class="reel-name">${esc(name)}</span></a></li>`).join('');
  function initReel(track, nav) {
    nav.innerHTML = [[-1, 'arrow-left', 'Previous'], [1, 'arrow-right', 'Next']].map(([d, ic, l]) =>
      `<button type="button" class="reel-btn" data-dir="${d}" aria-controls="${track.id}" aria-label="${l} experience">${icon(ic)}</button>`).join('');
    const [prev, next] = $$('.reel-btn', nav);
    const sync = () => {
      nav.hidden = track.scrollWidth <= track.clientWidth + 8;
      prev.disabled = track.scrollLeft < 8;
      next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 8;
    };
    nav.addEventListener('click', (e) => {
      const b = e.target.closest('[data-dir]');
      if (!b) return;
      const step = track.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap);
      track.scrollBy({ left: b.dataset.dir * step, behavior: reduceMotion() ? 'auto' : 'smooth' });
    });
    track.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
    addEventListener('resize', sync);
    sync();
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches || reduceMotion()) return;
    $$('.reel-card', track).forEach((card) => {
      const v = $('video', card);
      card.addEventListener('pointerenter', () => { v.play().then(() => card.classList.add('is-playing')).catch(() => {}); });
      card.addEventListener('pointerleave', () => { card.classList.remove('is-playing'); v.pause(); });
    });
  }

  /* what every stay includes, and what is reserved for a fee (from The Preserve, Nov 2026) */
  // the 13 included activities, grouped so they read at a glance
  const INCLUDED = [['swimming-pool', 'Pool', 'Resort pool and hot tub'], ['campfire', 'Fireside', "Fire pits and s'mores"],
    ['person-simple-hike', 'Trails', 'Hiking and snowshoeing'], ['circles-three', 'Lawn games', 'Bocce, croquet and shuffleboard'],
    ['volleyball', 'Courts', 'Pickleball, basketball and beach volleyball'], ['target', 'Skills', 'Nerf archery and fly tying']];
  const NOMINAL = ['Tennis courts', 'Axe throwing', 'Archery', 'Biking', 'Canoeing and kayaking', 'Zip line', 'Rock climbing', 'Fly fishing', 'Stargazing'];
  const PREMIUM = [['Indoor shooting range', '150 yards'], ['Sporting clays'], ['Valmont Spa', 'Massage, facials, hair and nails'], ['Executive golf course', '18 holes'],
    ['Equestrian'], ['Pheasant hunting'], ["Maker's Mark Hobbit House", 'Dining'], ['Cigar and Scotch safari tents']];
  const includedHtml = () => `<ul class="incl-tiles">${INCLUDED.map(([ic, name, items]) => `<li>${icon(ic)}<strong>${esc(name)}</strong><span>${esc(items)}</span></li>`).join('')}</ul>
    <div class="incl-foot"><button type="button" class="btn btn-ghost" data-activities aria-haspopup="dialog">Explore add-on activities${icon('arrow-right')}</button></div>`;
  function openActivities() {
    const dlg = document.createElement('dialog');
    dlg.className = 'act-modal';
    dlg.setAttribute('aria-labelledby', 'act-title');
    const list = (xs) => `<ul class="act-list">${xs.map((x) => { const [name, detail] = [].concat(x); return `<li><span>${esc(name)}</span>${detail ? `<small>${esc(detail)}</small>` : ''}</li>`; }).join('')}</ul>`;
    dlg.innerHTML = `<div class="act-media">
        <img src="assets/img/x-shooting-sports.webp" alt="" width="1080" height="1920">
        <div class="act-head"><p class="kicker">Reserved through our concierge</p><h2 id="act-title">Add-on activities</h2></div>
        <button type="button" class="act-close" aria-label="Close">${icon('x')}</button>
      </div>
      <div class="act-body">
        <div class="act-groups">
          <section><h3>Nominal fee</h3><p class="act-note">Instruction is available for each, at an additional fee.</p>${list(NOMINAL)}</section>
          <section><h3>Premium experiences</h3>${list(PREMIUM)}</section>
        </div>
        <p class="act-soon">Returning soon: golf simulator and firearms simulator.</p>
      </div>
      <div class="act-foot"><a class="btn btn-primary" href="tel:+18555938473">${icon('phone')}Call the concierge</a><a class="link-arrow" href="experiences.html">See experiences${icon('arrow-right')}</a></div>`;
    document.body.append(dlg);
    dlg.addEventListener('close', () => dlg.remove());
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('.act-close')) dlg.close(); }); // backdrop or the close button
    dlg.showModal();
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-activities]')) openActivities(); });

  /* collection covers: a daylight, eye-level exterior per collection so no collection outshines another */
  const COVER = {
    tiny: ['ri-cc-2br-country', 10],
    laurel: ['laurel-ridge-four-bedroom-grand-home', 0],
    equestrian: ['equestrian-center-home', 0, 'g_center'], // auto-crop picks the maple, not the house
    hilltop: ['ri-hl-3br-woodland', 0],
    townhomes: ['ri-tg-2br-standard', 0],
  };
  function coverSrc(key, w, h) {
    const [slug, k, gravity] = COVER[key];
    const src = B.photo(window.STAYS.find((s) => s.slug === slug).photos[k], w, h);
    return gravity ? src.replace('g_auto', gravity) : src;
  }

  /* ---------- theme: follows the OS until the guest picks one (saved, applied in <head> before paint) ---------- */
  const themeBtn = $('#theme-btn');
  if (themeBtn) {
    const root = document.documentElement;
    const isDark = () => (root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
    const sync = () => { themeBtn.setAttribute('aria-pressed', String(isDark())); $('use', themeBtn).setAttribute('href', isDark() ? '#i-sun' : '#i-moon'); };
    themeBtn.addEventListener('click', () => {
      root.dataset.theme = isDark() ? 'light' : 'dark';
      try { localStorage.setItem('theme', root.dataset.theme); } catch (e) { /* private mode: toggle still works for this page */ }
      sync();
    });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', sync);
    sync();
  }

  window.UI = { EXPERIENCES, reelItems, initReel, includedHtml, coverSrc, esc, icon, $, $$, readState, writeState, stayHref, guestsLabel, initHeader, reveal, openPopover, Calendar, GuestPicker, openLightbox, cardHtml, isSheet, reduceMotion };
})();
