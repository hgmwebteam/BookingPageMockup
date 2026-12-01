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
  function initHeader(heroEl, bar) {
    const header = $('.site-header');
    if (!header || !heroEl) return;
    // a page opened on a link past the hero (a reel card, "The estate") starts with a solid header, not a clear one
    let target = null;
    try { target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { /* a malformed hash just means no target */ }
    const deep = !!(target && !heroEl.contains(target));
    header.toggleAttribute('data-overlay', !deep);
    // while the page loads (and the browser jumps to a link or restores a scroll) the header takes its state at once;
    // a fade then would leave it see-through over the content for a moment. From then on, every change eases.
    header.classList.add('is-settling');
    const settle = () => requestAnimationFrame(() => requestAnimationFrame(() => header.classList.remove('is-settling')));
    if (document.readyState === 'complete') settle(); else addEventListener('load', settle, { once: true });
    // a full hero fills the screen below whatever sits above it (the prototype note, which wraps on phones)
    if (heroEl.classList.contains('hero')) {
      const fit = () => heroEl.style.setProperty('--hero-top', heroEl.getBoundingClientRect().top + scrollY + 'px');
      fit();
      addEventListener('resize', fit);
    }
    // the header turns to glass as the hero's first line nears it, so nothing ever scrolls behind bare nav text;
    // a search bar in the hero then docks a compact copy into it the moment that bar starts under it
    const h = header.offsetHeight;
    const under = (el, edge, fn) => new IntersectionObserver((es) => fn(es[es.length - 1].boundingClientRect.top < edge), { rootMargin: `-${edge}px 0px 0px 0px`, threshold: 1 }).observe(el); // the newest entry only: a batch (a jump on load, a fast flick) can lead with stale ones
    under($('.hero-copy, .xp-hero-inner', heroEl).firstElementChild, h + 32, (past) => {
      if (!past && deep && header.classList.contains('is-settling')) return; // a reading from before the jump to the link: ignore it
      header.toggleAttribute('data-overlay', !past);
    });
    if (bar) under(bar, h + 8, (past) => header.classList.toggle('is-docked', past));
  }
  const revealer = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); revealer.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' }) : null;
  function reveal(root = document) {
    $$('[data-reveal]:not(.is-in)', root).forEach((el, i) => { el.style.setProperty('--i', el.dataset.revealIndex ?? (i % 6)); revealer ? revealer.observe(el) : el.classList.add('is-in'); });
  }

  /* ---------- popover / sheet built on <dialog> ---------- */
  const isSheet = () => matchMedia('(max-width: 719px)').matches;
  const touchFirst = () => isSheet() || matchMedia('(pointer: coarse)').matches; // phones and tablets: a tap opened it, so no focus ring on open
  function openPopover(trigger, build, { width = 'auto', onClose, title, cutout = true } = {}) {
    const dlg = document.createElement('dialog');
    dlg.className = 'pop';
    dlg.innerHTML = `<div class="pop-head"><span class="pop-grip" aria-hidden="true"></span>${title ? `<h2>${esc(title)}</h2>` : ''}<button type="button" class="icon-btn pop-close" aria-label="Close">${icon('x')}</button></div><div class="pop-body"></div>`;
    document.body.appendChild(dlg);
    const close = () => { if (dlg.open) dlg.close(); };
    $('.pop-close', dlg).addEventListener('click', close);
    build($('.pop-body', dlg), close);
    if ($('.cal, .guests, .sort-list', dlg)) dlg.classList.add('luxe'); // calendars, guest pickers and the sort menu wear the dark-and-gold panel
    // on touch screens the panel takes focus itself, so a tap doesn't light up a ring on its first control; keyboard users tab in from there
    if (touchFirst()) dlg.autofocus = true;
    dlg.showModal();
    // the grip is real: drag the sheet's head down to dismiss it
    if (isSheet()) {
      const head = $('.pop-head', dlg); let y0 = null;
      head.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; y0 = e.clientY; head.setPointerCapture(e.pointerId); dlg.style.transition = 'none'; });
      head.addEventListener('pointermove', (e) => { if (y0 !== null) dlg.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
      const end = (e) => { if (y0 === null) return; const dy = e.clientY - y0; y0 = null; dlg.style.transition = dlg.style.transform = ''; if (dy > 72) close(); };
      head.addEventListener('pointerup', end);
      head.addEventListener('pointercancel', end);
    }
    trigger?.setAttribute('aria-expanded', 'true');
    // the whole search bar (not just the field) is the anchor: the panel opens flush beneath it and it stays sharp
    const anchor = trigger && (trigger.closest('.search, .book-fields, .dock') || trigger);
    // cut the bar out of the blurred backdrop (pseudo-elements can't take inline styles, so one shared rule)
    const hole = $('#pop-hole') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'pop-hole' }));
    const cutOut = (b) => {
      if (!cutout) return;
      const cut = `linear-gradient(#000 0 0), linear-gradient(#000 0 0) ${b.left}px ${b.top}px / ${b.width}px ${b.height}px no-repeat`;
      hole.textContent = `.pop::backdrop { -webkit-mask: ${cut}; -webkit-mask-composite: xor; mask: ${cut}; mask-composite: exclude; }`;
    };
    if (!isSheet() && trigger) {
      const w = width === 'auto' ? dlg.offsetWidth : width;
      dlg.style.width = typeof w === 'number' ? w + 'px' : w;
      const a0 = anchor.getBoundingClientRect(), h = dlg.offsetHeight;
      // no room below? lift the bar (staying clear of the sticky header) so the panel can still open beneath it
      const short = a0.bottom + 8 + h - (innerHeight - 16);
      const room = a0.top - ($('.site-header')?.offsetHeight || 0) - 16;
      let lift = short > 0 && room > 0 ? Math.ceil(Math.min(short, room)) + 1 : 0;
      // a stuck sticky bar (the booking card) doesn't ride the scroll: probe how far it really moves, before any paint
      if (lift) { const y = scrollY; scrollBy({ top: lift, behavior: 'instant' }); lift = Math.max(0, Math.round(a0.top - anchor.getBoundingClientRect().top)); scrollTo({ top: y, behavior: 'instant' }); }
      // side and height are settled against where the bar comes to rest: below it unless it fits whole above; a bar
      // that can't move (sticky, or the fixed bar at the foot of the listing on tablets) gets a panel on its roomier side that scrolls inside
      const below = a0.bottom - lift + 8, roomBelow = innerHeight - 16 - below, roomAbove = a0.top - lift - 8 - 16;
      const up = h > roomBelow && (h <= roomAbove || roomAbove > roomBelow);
      if (h > (up ? roomAbove : roomBelow)) Object.assign(dlg.style, { maxHeight: (up ? roomAbove : roomBelow) + 'px', overflow: 'auto' });
      const r = trigger.getBoundingClientRect();
      dlg.style.left = Math.min(Math.max(16, r.left), innerWidth - dlg.offsetWidth - 16) + 'px';
      dlg.style.transformOrigin = up ? 'bottom left' : 'top left';
      const follow = () => { const a = anchor.getBoundingClientRect(); dlg.style.top = (up ? a.top - 8 - Math.min(h, roomAbove) : a.bottom + 8) + 'px'; cutOut(a); };
      if (lift && !reduceMotion()) {
        // the page glides up and the panel rides with the bar, so nothing jumps
        const y0 = scrollY, t0 = performance.now();
        const step = (now) => {
          const t = Math.min(1, (now - t0) / 420);
          scrollTo({ top: y0 + lift * (1 - (1 - t) ** 3), behavior: 'instant' });
          follow();
          if (t < 1 && dlg.open) requestAnimationFrame(step);
        };
        follow();
        requestAnimationFrame(step);
      } else {
        if (lift) scrollBy({ top: lift, behavior: 'instant' });
        follow();
      }
    } else if (anchor) cutOut(anchor.getBoundingClientRect());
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
  /** opts: { stay?, checkIn, checkOut, onChange(ci, co), onComplete(ci, co), showLegend } */
  function Calendar(root, opts) {
    const today = B.todayIso();
    // open on next month when this one has under a week left
    const firstView = opts.checkIn || (B.nightsBetween(today, B.addMonths(today, 1)) < 7 ? B.addMonths(today, 1) : today);
    const st = { checkIn: opts.checkIn || null, checkOut: opts.checkOut || null, view: B.monthStart(firstView), focus: opts.checkIn || today, hint: '', warn: false };
    // one month at a time on every screen; a swipe or the arrows move to the next
    const months = () => 1;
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
      let html = `<div class="cal-status"><p class="cal-hint${st.warn ? ' is-warn' : ''}" role="status">${esc(hintText())}</p><button type="button" class="link cal-clear"${st.checkIn ? '' : ' hidden'}>Clear dates</button></div>
      <div class="cal-frame">
        <button type="button" class="icon-btn cal-nav cal-prev" aria-label="Previous month"${st.view <= minView ? ' disabled' : ''}>${icon('caret-left')}</button>
        <button type="button" class="icon-btn cal-nav cal-next" aria-label="Next month"${st.view >= maxView ? ' disabled' : ''}>${icon('caret-right')}</button>
        <div class="cal-months" style="--months:${n}">`;
      for (let i = 0; i < n; i++) html += monthHtml(B.addMonths(st.view, i));
      html += `</div></div>`;
      if (opts.showLegend && stay) html += `<div class="cal-legend"><span><i class="lg-sel"></i>Your stay</span><span><i class="lg-booked"></i>Booked</span><span><i class="lg-out"></i>Check-out only</span><span>Nightly rate shown under each date</span></div>`;
      // same months on screen: patch the existing days in place, so a pick eases in through the CSS transitions
      // instead of the whole grid being swapped. A new month slides in from the side it came from.
      const shown = st.view + n, was = root.dataset.shown;
      const t = document.createElement('div');
      t.innerHTML = html;
      const olds = $$('button, .cal-hint', root), news = $$('button, .cal-hint', t);
      if (was === shown && olds.length === news.length) {
        olds.forEach((o, i) => {
          const b = news[i];
          for (const a of [...o.attributes]) if (!b.hasAttribute(a.name)) o.removeAttribute(a.name);
          for (const a of b.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
          if (o.innerHTML !== b.innerHTML) o.innerHTML = b.innerHTML;
        });
      } else {
        root.replaceChildren(...t.childNodes);
        if (was) root.dataset.dir = shown > was ? 'next' : 'prev';
      }
      root.dataset.shown = shown;
      root.style.setProperty('--months', n); // the day size in the CSS divides the width by the months on screen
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
    // swipe sideways across the month to page through (the grid is touch-action: pan-y, so the page still scrolls)
    let sx = null, sy = 0;
    root.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && e.target.closest('.cal-months')) { sx = e.clientX; sy = e.clientY; } });
    root.addEventListener('pointercancel', () => (sx = null));
    root.addEventListener('pointerup', (e) => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      sx = null;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const btn = $(dx < 0 ? '.cal-next' : '.cal-prev', root);
      if (!btn.disabled) btn.click();
    });
    matchMedia('(max-width: 719px)').addEventListener('change', () => root.isConnected && render());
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
      focus() { if (!touchFirst()) ($('.day[tabindex="0"]', root) || $('.day:not(:disabled)', root))?.focus(); }, // a touch-opened panel keeps focus on itself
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
    dlg.autofocus = true; // arrows and Escape still work; a tap no longer opens it with a ring on the close button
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
    if (dated && ok) { const q = B.quote(stay, state.checkIn, state.checkOut); price = `<strong>${B.money(q.average)}</strong> per night · ${B.money(Math.round(q.total))} total`; } // as the live results show it
    else if (dated) price = 'Booked for these dates';
    else price = B.fromPrice(stay) === null ? 'Call for rates' : `From <strong>${B.money(B.fromPrice(stay))}</strong> a night`;
    return `<article class="card${ok ? '' : ' is-unavailable'}" data-reveal data-reveal-index="${index % 6}">
      <div class="card-media">
        <div class="card-track">${pics.map((p, k) => `<img src="${B.photo(p, 900, 675)}" alt="${k === 0 ? esc(stay.name) : ''}" loading="lazy" decoding="async" width="900" height="675">`).join('')}</div>
        ${pics.length > 1 ? `<button type="button" class="card-nav prev" aria-label="Previous photo of ${esc(stay.name)}" disabled>${icon('caret-left')}</button>
        <button type="button" class="card-nav next" aria-label="Next photo of ${esc(stay.name)}">${icon('caret-right')}</button>` : ''}
      </div>
      <div class="card-body">
        <p class="card-kicker">${esc(c.name)}</p>
        <h3 class="card-title"><a href="${stayHref(stay, state)}">${esc(B.unitName(stay))}</a></h3>
        <p class="card-facts"><span title="Sleeps ${stay.sleeps}">${icon('users')}<span class="sr-only">Sleeps </span>${stay.sleeps}<span class="sr-only">, </span></span><span title="${stay.bedrooms} ${stay.bedrooms === 1 ? 'bedroom' : 'bedrooms'}">${icon('bed')}${stay.bedrooms}<span class="sr-only"> ${stay.bedrooms === 1 ? 'bedroom' : 'bedrooms'}, </span></span><span title="${stay.bathrooms} ${stay.bathrooms === 1 ? 'bath' : 'baths'}">${icon('bathtub')}${stay.bathrooms}<span class="sr-only"> ${stay.bathrooms === 1 ? 'bath' : 'baths'}</span></span></p>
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
  // the resort's premium activities (client list, Nov 2026): [image/film key, lead-in, name, experiences.html anchor, has a film]
  const EXPERIENCES = [
    ['indoor-range', 'Our 150-yard', 'Indoor Shooting Range', 'indoor-range', false],
    ['shooting-sports', 'A 15-station course for', 'Sporting Clays', 'shooting-sports', true],
    ['hilltop-spa', 'Rejuvenate at the', 'Valmont Spa', 'hilltop-spa', true],
    ['par-3-course', 'Tee off on our 18-hole', 'Executive Golf Course', 'par-3-course', true],
    ['equestrian', 'Ride at the', 'Equestrian Center', 'equestrian', false],
    ['pheasant-hunting', 'Walk the woods for', 'Pheasant Hunting', 'pheasant-hunting', false],
    ['makers-mark-hobbit-house-2', 'Bourbon and dinner in the', "Maker's Mark Hobbit House", 'makers-mark-hobbit-house-2', true],
  ];

  /* experience reel: portrait films in a row that runs off the right edge of the page.
     Arrows step a card at a time; a film plays only while its card is hovered. */
  const reelItems = () => EXPERIENCES.map(([k, pre, name, anchor, film], i) => `<li data-reveal data-reveal-index="${i}"><a class="reel-card" href="experiences.html#${anchor}">
      <span class="reel-media"><img src="assets/img/x-${k}.webp" alt="" loading="lazy" width="1080" height="1350">${film ? `<video muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"><source src="assets/video/${k}.mp4" type="video/mp4"></video>` : ''}</span>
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
      if (!v) return;
      card.addEventListener('pointerenter', () => { v.play().then(() => card.classList.add('is-playing')).catch(() => {}); });
      card.addEventListener('pointerleave', () => { card.classList.remove('is-playing'); v.pause(); });
    });
  }

  /* what every stay includes, and what is reserved for a fee (from The Preserve, Nov 2026) */
  // the 13 included activities, grouped so they read at a glance
  // [icon, group, summary, the activities one by one (13 in all, as the client lists them)]
  const INCLUDED = [['swimming-pool', 'Pool', 'Resort pool and hot tub', ['Pool and hot tub']], ['campfire', 'Fireside', "Fire pits and s'mores", ['Fire pits', "S'mores"]],
    ['person-simple-hike', 'Trails', 'Hiking and snowshoeing', ['Hiking', 'Snowshoeing']], ['circles-three', 'Lawn games', 'Bocce, croquet and shuffleboard', ['Bocce', 'Croquet', 'Shuffleboard']],
    ['volleyball', 'Courts', 'Pickleball, basketball and beach volleyball', ['Pickleball', 'Basketball', 'Beach volleyball']], ['target', 'Skills', 'Nerf archery and fly tying', ['Nerf archery', 'Fly tying']]];
  const INCLUDED_COUNT = INCLUDED.reduce((n, g) => n + g[3].length, 0);
  /* add-on activities, by type of service; tier p = premium, n = nominal fee (instruction extra), s = returning soon */
  const ADDONS = [
    { name: 'Sporting', media: 'shooting-sports', film: true, line: 'Sporting clays, a 150-yard indoor range and pheasant hunts.',
      items: [['Indoor shooting range', '150 yards', 'p'], ['Sporting clays', '', 'p'], ['Pheasant hunting', '', 'p'], ['Archery', '', 'n'], ['Axe throwing', '', 'n'], ['Firearms simulator', '', 's']] },
    { name: 'Wellness', media: 'hilltop-spa', film: true, line: 'Massage, facials, hair and nails at the Valmont Spa.',
      items: [['Valmont Spa', 'Massage, facials, hair and nails', 'p']] },
    { name: 'Golf & Tennis', media: 'par-3-course', film: true, line: 'An 18-hole executive course and tennis courts.',
      items: [['Executive golf course', '18 holes', 'p'], ['Tennis courts', '', 'n'], ['Golf simulator', '', 's']] },
    { name: 'Dining', media: 'makers-mark-hobbit-house-2', film: true, line: "Dinner in the Maker's Mark Hobbit House, cigars and Scotch in the safari tents.",
      items: [["Maker's Mark Hobbit House", 'Dining', 'p'], ['Cigar and Scotch safari tents', '', 'p']] },
    { name: 'Outdoors', media: 'the-preserve', film: false, line: 'Ride, climb, paddle and fish across 3,500 acres.',
      items: [['Equestrian', '', 'p'], ['Zip line', '', 'n'], ['Rock climbing', '', 'n'], ['Canoeing and kayaking', '', 'n'], ['Biking', '', 'n'], ['Fly fishing', '', 'n'], ['Stargazing', '', 'n']] },
  ];
  const TIER = { p: 'Premium', n: 'Nominal fee', s: 'Returning soon' };
  const includedHtml = () => `<ul class="incl-tiles">${INCLUDED.map(([ic, name, items], i) => `<li data-reveal data-reveal-index="${i + 2}">${icon(ic)}<strong>${esc(name)}</strong><span>${esc(items)}</span></li>`).join('')}</ul>
    <div class="incl-foot" data-reveal data-reveal-index="8"><a class="btn btn-ghost" href="experiences.html">Explore add-on activities${icon('arrow-right')}</a></div>`;
  /* the listing's showcase of the same six, each on a photo of the estate (thepreserveri.com), anchored by the count of what is included */
  const INCL_PHOTOS = [['pool', 'xp-pool', 960, 540, '50% 60%'], ['fire', 'xp-campfire', 960, 540, '50% 50%'], ['trails', 'xp-hiking', 1200, 800, '50% 45%'],
    ['lawn', 'xp-bocce', 1200, 800, '50% 40%'], ['courts', 'x-the-preserve', 1080, 1920, '50% 60%'], ['skills', 'xp-nerf-archery', 800, 1200, '50% 28%']];
  const includedShowcase = () => `<ul class="ix-grid">${INCLUDED.map(([, name, items], i) => {
    const [a, img, w, h, pos] = INCL_PHOTOS[i];
    return `<li class="ix ix-photo" style="grid-area:${a}" data-reveal data-reveal-index="${i}"><img src="assets/img/${img}.webp" alt="" loading="lazy" width="${w}" height="${h}" style="object-position:${pos}"><div class="ix-cap"><strong>${esc(name)}</strong><span>${esc(items)}</span></div></li>`;
  }).join('')}<li class="ix ix-count" style="grid-area:count" data-reveal data-reveal-index="6"><strong>${INCLUDED_COUNT}</strong><span>activities included with every stay</span><button type="button" class="link-arrow ix-all" data-open="included" aria-haspopup="dialog">View all${icon('arrow-right')}</button></li></ul>`;
  /* every included activity, group by group: each group's photo, then its activities by name */
  function openIncluded() {
    const dlg = document.createElement('dialog');
    dlg.className = 'modal incl-modal';
    dlg.autofocus = true;
    dlg.setAttribute('aria-labelledby', 'incl-title');
    dlg.innerHTML = `<div class="modal-head"><div><h2 id="incl-title">Included with every stay</h2><p>${INCLUDED_COUNT} activities at no extra charge, whichever home you book.</p></div><button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
      <div class="modal-body"><div class="incl-cards">${INCLUDED.map(([, name, , acts], i) => {
        const [, img, w, h, pos] = INCL_PHOTOS[i];
        return `<section class="incl-card"><img src="assets/img/${img}.webp" alt="" width="${w}" height="${h}" style="object-position:${pos}"><h3>${esc(name)}</h3><ul>${acts.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></section>`;
      }).join('')}</div></div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
    dlg.addEventListener('close', () => setTimeout(() => dlg.remove(), 300));
    dlg.showModal();
  }
  /* a cinematic panel: the chosen type of service plays on the left, its activities sit on the right */
  function openActivities() {
    const dlg = document.createElement('dialog');
    dlg.className = 'act-modal';
    dlg.setAttribute('aria-labelledby', 'act-title');
    const pad = (i) => String(i + 1).padStart(2, '0');
    dlg.innerHTML = `<div class="act-stage" aria-hidden="true">
        ${ADDONS.map((c, i) => `<div class="act-layer${i ? '' : ' is-on'}"><img src="assets/img/x-${c.media}.webp" alt="" width="1080" height="1920">${c.film ? `<video muted loop playsinline preload="none" tabindex="-1"><source src="assets/video/${c.media}.mp4" type="video/mp4"></video>` : ''}</div>`).join('')}
        <p class="act-count"><span>01</span> / ${pad(ADDONS.length - 1)}</p>
      </div>
      <div class="act-main">
        <p class="act-kicker">Reserved through our concierge</p>
        <h2 id="act-title">Add-on activities</h2>
        <div class="act-tabs" role="tablist" aria-label="Types of activity">${ADDONS.map((c, i) => `<button type="button" role="tab" id="act-t${i}" aria-controls="act-p${i}" aria-selected="${!i}" tabindex="${i ? -1 : 0}"><span>${pad(i)}</span>${esc(c.name)}</button>`).join('')}</div>
        ${ADDONS.map((c, i) => `<section class="act-panel" role="tabpanel" id="act-p${i}" aria-labelledby="act-t${i}" tabindex="0"${i ? ' hidden' : ''}>
          <p class="act-line">${esc(c.line)}</p>
          <ul class="act-items">${c.items.map(([n, d, t], k) => `<li style="--k:${k}"><span class="act-name">${esc(n)}${d ? `<small>${esc(d)}</small>` : ''}</span><span class="act-tier is-${t}">${TIER[t]}</span></li>`).join('')}</ul>
        </section>`).join('')}
        <div class="act-foot">
          <a class="btn btn-light" href="tel:+18555938473">${icon('phone')}Call the concierge</a>
          <p>Nominal-fee activities can include instruction, for an added fee.</p>
        </div>
      </div>
      <button type="button" class="act-close" aria-label="Close">${icon('x')}</button>`;
    document.body.append(dlg);
    const tabs = $$('[role="tab"]', dlg), layers = $$('.act-layer', dlg), motion = !reduceMotion();
    function select(i, focus) {
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(j === i)); t.tabIndex = j === i ? 0 : -1; $('#act-p' + j, dlg).hidden = j !== i; });
      layers.forEach((l, j) => {
        l.classList.toggle('is-on', j === i);
        const v = $('video', l);
        if (!v) return;
        if (j === i && motion) v.play().then(() => l.classList.add('is-playing')).catch(() => {});
        else { v.pause(); l.classList.remove('is-playing'); }
      });
      $('.act-count span', dlg).textContent = pad(i);
      tabs[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); // keep the chosen tab in view on narrow screens
      if (focus) tabs[i].focus();
    }
    $('.act-tabs', dlg).addEventListener('click', (e) => { const t = e.target.closest('[role="tab"]'); if (t) select(tabs.indexOf(t)); });
    $('.act-tabs', dlg).addEventListener('keydown', (e) => {
      const i = tabs.indexOf(document.activeElement);
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      select((to + tabs.length) % tabs.length, true);
    });
    dlg.addEventListener('close', () => dlg.remove());
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('.act-close')) dlg.close(); }); // backdrop or the close button
    dlg.showModal();
    select(0);
    tabs[0].focus();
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

  /* ---------- menu: below 1024px the header's links move into a sheet (a panel under the button on tablets) ---------- */
  const menuBtn = $('#menu-btn');
  menuBtn?.addEventListener('click', () => openPopover(menuBtn, (body, close) => {
    body.innerHTML = `<nav class="sort-list" aria-label="Primary"><a class="sort-opt" href="index.html"${/\/(index\.html)?$/.test(location.pathname) ? ' aria-current="page"' : ''}>Home</a>${$$('.primary-nav a').map((a) => `<a class="sort-opt" href="${esc(a.getAttribute('href'))}"${a.hasAttribute('aria-current') ? ' aria-current="page"' : ''}>${esc(a.textContent)}</a>`).join('')}
      <a class="sort-opt" href="tel:+18555938473">${icon('phone')}855.593.8473</a><a class="sort-opt" href="mailto:info@thepreserveri.com">${icon('envelope-simple')}Email us</a></nav>`;
    body.addEventListener('click', (e) => e.target.closest('a') && close());
  }, { width: 300, cutout: false }));

  /* ---------- price breakdown (booking card, review, checkout): nights fold out, then the fee, each tax, the total ---------- */
  const breakdownHtml = (qt, totalLabel = 'Total') => `<div class="breakdown">
      <details><summary class="row"><span>${B.money(qt.average)} avg. x ${qt.count} ${qt.count === 1 ? 'night' : 'nights'}</span><span>${B.money(qt.subtotal)}</span></summary>
        <div class="nights">${qt.nights.map((n) => `<div><span>${B.shortDate(n.date)}</span><span class="tabular">${B.money(n.rate)}</span></div>`).join('')}</div></details>
      <div class="row"><span>Resort fee</span><span>${B.money(qt.resortFee)}</span></div>
      ${qt.taxes.map((x) => `<div class="row"><span>${x.label}</span><span>${B.money(x.amount)}</span></div>`).join('')}
      <div class="row total"><span>${totalLabel}</span><span>${B.money(qt.total)}</span></div>
    </div>`;

  window.UI = { breakdownHtml, EXPERIENCES, reelItems, initReel, includedHtml, includedShowcase, openIncluded, coverSrc, esc, icon, $, $$, readState, writeState, stayHref, guestsLabel, initHeader, reveal, openPopover, Calendar, GuestPicker, openLightbox, cardHtml, isSheet, touchFirst, reduceMotion };
})();
