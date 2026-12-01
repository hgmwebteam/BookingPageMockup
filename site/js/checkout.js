/* Checkout (mock): guest details, payment, confirmation, beside the stay's summary.
   Nothing is sent or charged. In production the card fields are Stripe's hosted fields and the
   booking posts to Guesty with the quote; the page itself stays the same. */
(function () {
  const B = window.Booking, U = window.UI;
  const { $, $$, esc, icon } = U;
  const state = U.readState();
  const params = new URLSearchParams(location.search);
  const stay = window.STAYS.find((s) => s.slug === state.slug) || null;
  const main = $('#main');

  // the stay page carries the guest's code and add-ons here; keep only what they could have chosen there
  const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32);
  let promo = cleanCode(params.get('promo'));
  const addons = [...new Set((params.get('addons') || '').split(','))].filter((k) => U.EXPERIENCES.some((x) => x[0] === k));

  const backHref = () => {
    if (!stay) return 'stays.html';
    const p = new URLSearchParams(U.stayHref(stay, state).split('?')[1]);
    if (promo) p.set('promo', promo);
    if (addons.length) p.set('addons', addons.join(','));
    return 'stay.html?' + p;
  };

  if (!stay || !state.checkIn || !B.isAvailable(stay, state.checkIn, state.checkOut)) {
    main.innerHTML = `<div class="wrap not-found"><p class="kicker">Nothing to check out yet</p><h1>Choose your dates first</h1>
      <p>The link is missing dates, or those nights have since been booked.</p><a class="btn btn-primary" href="${backHref()}">${stay ? 'Back to the home' : 'See all stays'}</a></div>`;
    return;
  }

  const c = B.collectionOf(stay), unit = B.unitName(stay);
  const qt = B.quote(stay, state.checkIn, state.checkOut);
  const day = (d) => B.fmt(d, { weekday: 'short', month: 'short', day: 'numeric' });
  const nightsLabel = qt.count + (qt.count === 1 ? ' night' : ' nights');
  document.title = 'Checkout, ' + unit + ' | The Preserve';

  /* ---------- form pieces ---------- */
  // every field names its own error, so a guest reads what to fix beside the field, not in a browser bubble
  const field = (id, label, attrs, { hint = '', err, cls = '', tag = 'input' } = {}) => `<div class="co-field ${cls}">
    <label for="${id}">${label}</label>
    ${tag === 'textarea' ? `<textarea class="co-input" id="${id}" name="${id}" ${attrs}></textarea>` : `<input class="co-input" id="${id}" name="${id}" ${attrs}${err ? ` aria-describedby="${id}-err${hint ? ' ' + id + '-hint' : ''}"` : ''}>`}
    ${hint ? `<p class="co-hint" id="${id}-hint">${hint}</p>` : ''}${err ? `<p class="co-err" id="${id}-err" data-msg="${esc(err)}"></p>` : ''}</div>`;
  const select = (id, label, opts, attrs = '', cls = '') => `<div class="co-field ${cls}"><label for="${id}">${label}</label>
    <select class="co-input" id="${id}" name="${id}" ${attrs}>${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></div>`;
  const CODES = [['+1', 'US/CA +1'], ['+44', 'UK +44'], ['+353', 'IE +353'], ['+61', 'AU +61'], ['+49', 'DE +49'], ['+33', 'FR +33']];
  const COUNTRIES = [['US', 'United States'], ['CA', 'Canada'], ['GB', 'United Kingdom'], ['IE', 'Ireland'], ['AU', 'Australia'], ['OTHER', 'Other']];

  const promoHtml = (booked) => `<div class="promo">${promo
    ? `<p class="promo-on">${icon('check')}<span>Code <strong>${esc(promo)}</strong> ${booked ? 'sent with your booking' : 'is checked when you book'}</span>${booked ? '' : `<button type="button" class="link" data-promo="remove" aria-label="Remove code ${esc(promo)}">Remove</button>`}</p>`
    : booked ? '' : '<button type="button" class="link promo-add" data-promo="open">Add an offer code</button>'}</div>`;

  const summaryHtml = (booked) => `
    <summary class="co-sum-toggle"><span>${booked ? 'Your booking' : 'Booking summary'}</span><strong>${B.money(qt.total)}</strong>${icon('caret-down')}</summary>
    <img class="co-sum-img" src="${B.photo(stay.photos[0], 880, 500)}" alt="" width="880" height="500">
    <div class="co-sum-body">
      <div><p class="card-kicker">${esc(c.name)}</p><h2>${esc(unit)}</h2></div>
      <div class="co-dates"><div><span class="label">Check in</span><strong>${day(state.checkIn)}</strong></div><div><span class="label">Check out</span><strong>${day(state.checkOut)}</strong></div></div>
      <p class="co-party"><span>${nightsLabel} · ${U.guestsLabel(state.adults, state.children)}</span>${booked ? '' : `<a class="link" href="${backHref()}">Edit<span class="sr-only"> dates or guests</span></a>`}</p>
      ${U.breakdownHtml(qt, addons.length ? 'Total before add-ons' : 'Total')}
      ${promoHtml(booked)}
      ${addons.length ? `<div class="co-addons"><p class="label">Add-ons requested</p><ul class="addons-list">${addons.map((k) => `<li><img src="assets/img/x-${k}.webp" alt="" width="1080" height="1350"><span class="addons-name">${esc(U.EXPERIENCES.find((x) => x[0] === k)[2])}</span></li>`).join('')}</ul>
        <p class="addons-note">Not in the total. Our concierge confirms times and pricing.</p></div>` : ''}
      <p class="book-help">${icon('phone')}Questions? <a href="tel:+18555938473">855.593.8473</a></p>
    </div>`;

  /* ---------- page ---------- */
  main.innerHTML = `
  <div class="wrap co-body">
    <aside class="co-aside" aria-label="Your booking"><details class="co-sum" open>${summaryHtml(false)}</details></aside>

    <div class="co-main">
      <ol class="co-steps" aria-label="Checkout steps">
        <li aria-current="step"><span class="n">01</span>Details</li><li><span class="n">02</span>Payment</li><li><span class="n">03</span>Confirmed</li>
      </ol>
      <h1>Complete your booking</h1>
      <p class="co-member">Club member? <button type="button" class="link" data-member>Sign in</button> and your member pricing applies.</p>

      <section class="co-step" id="step-details" aria-labelledby="h-details">
        <h2 id="h-details" tabindex="-1"><span class="n">01</span>Guest details</h2>
        <div class="co-done" hidden><p></p><button type="button" class="link" data-edit>Edit<span class="sr-only"> guest details</span></button></div>
        <form class="co-form" id="details-form" novalidate>
          <div class="co-grid">
            ${field('first', 'First name', 'required autocomplete="given-name"', { err: 'Enter your first name.' })}
            ${field('last', 'Last name', 'required autocomplete="family-name"', { err: 'Enter your last name.' })}
            ${field('email', 'Email', 'type="email" required autocomplete="email" pattern=".+@.+\\..+" spellcheck="false"', { cls: 'is-full', hint: 'Your confirmation goes here.', err: 'Enter an email like name@example.com.' })}
            <div class="co-field is-full"><label for="tel">Mobile phone</label>
              <div class="co-phone"><select class="co-input" id="tel-code" name="tel-code" autocomplete="tel-country-code" aria-label="Country code">${CODES.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
              <input class="co-input" id="tel" name="tel" type="tel" required autocomplete="tel-national" inputmode="tel" pattern="[0-9 \\(\\)+.\\-]{7,20}" aria-describedby="tel-err"></div>
              <p class="co-err" id="tel-err" data-msg="Enter a mobile number we can text."></p></div>
          </div>
          <fieldset class="co-choice">
            <legend>Send my door code and stay updates by</legend>
            <label class="co-tile"><input type="radio" name="channel" value="Text message" checked>${icon('chat-circle-text')}<span>Text message</span></label>
            <label class="co-tile"><input type="radio" name="channel" value="WhatsApp">${icon('whatsapp-logo')}<span>WhatsApp</span></label>
          </fieldset>
          ${field('notes', 'Anything we should know? <span class="co-opt">Optional</span>', 'rows="3" maxlength="500" placeholder="Arrival time, celebrations, accessibility needs"', { tag: 'textarea' })}
          <div class="co-act"><button type="submit" class="btn btn-primary">Continue to payment${icon('arrow-right')}</button><p class="co-hint">Nothing is charged until the last step.</p></div>
        </form>
      </section>

      <section class="co-step" id="step-pay" aria-labelledby="h-pay" data-locked>
        <h2 id="h-pay" tabindex="-1"><span class="n">02</span>Payment</h2>
        <p class="co-wait">Add your guest details first. Apple Pay and card payment open here.</p>
        <form class="co-form" id="pay-form" novalidate hidden>
          <button type="button" class="btn btn-block btn-apple" data-apple aria-label="Book with Apple Pay">Book with ${icon('apple-logo')}Pay</button>
          <p class="co-or">or pay by card</p>
          <div class="co-grid">
            ${field('card', 'Card number', 'required autocomplete="cc-number" inputmode="numeric" placeholder="1234 1234 1234 1234" pattern="[0-9 ]{15,23}" spellcheck="false"', { cls: 'is-full tabular', err: 'Enter the full card number.' })}
            ${field('exp', 'Expiry', 'required autocomplete="cc-exp" inputmode="numeric" placeholder="MM / YY" pattern="(0[1-9]|1[0-2]) / [0-9]{2}" maxlength="7"', { cls: 'is-half', err: 'Enter a future date as MM / YY.' })}
            ${field('cvc', 'Security code', 'required autocomplete="cc-csc" inputmode="numeric" placeholder="CVC" pattern="[0-9]{3,4}" maxlength="4"', { cls: 'is-half', err: 'Enter the 3 or 4 digits on your card.' })}
            ${field('cc-name', 'Name on card', 'required autocomplete="cc-name"', { cls: 'is-full', err: 'Enter the name on the card.' })}
            ${select('country', 'Billing country', COUNTRIES, 'autocomplete="country"', 'is-half')}
            ${field('zip', 'ZIP or postal code', 'required autocomplete="postal-code"', { cls: 'is-half', err: 'Enter your billing ZIP or postal code.' })}
          </div>
          <p class="co-secure">${icon('lock-simple')}<span>Card details go straight to Stripe, our payment processor. The Preserve never sees or stores your full card number.</span></p>
          <div class="co-policy">
            <h3>Cancellation policy</h3>
            <p class="co-tbd">The resort's cancellation terms appear here, word for word, before anyone pays. Text to come from The Preserve.</p>
          </div>
          <label class="co-check"><input type="checkbox" id="agree" required aria-describedby="agree-err"><span>I agree to the cancellation policy and The Preserve's house rules.</span></label>
          <p class="co-err" id="agree-err" data-msg="Please agree to the policy to book."></p>
          <button type="submit" class="btn btn-primary btn-block">Complete booking</button>
          <p class="book-note">Prototype: try 4242 4242 4242 4242. Nothing is charged.</p>
        </form>
      </section>
    </div>
  </div>`;

  const details = $('#details-form'), pay = $('#pay-form'), sum = $('.co-sum');

  // phones: the summary folds to one line with the total, so the form starts on the first screen
  const narrow = matchMedia('(max-width: 899px)');
  const fold = () => { sum.open = !narrow.matches; };
  narrow.addEventListener('change', fold);
  fold();

  /* ---------- validation ---------- */
  function expired(v) {
    const m = /^(\d{2}) \/ (\d{2})$/.exec(v);
    if (!m) return false;
    const now = new Date(), y = 2000 + +m[2];
    return y < now.getFullYear() || (y === now.getFullYear() && +m[1] < now.getMonth() + 1);
  }
  const showErr = (el, bad) => {
    el.setAttribute('aria-invalid', String(bad));
    const err = $('#' + el.id + '-err');
    if (err) err.textContent = bad ? err.dataset.msg : '';
  };
  function valid(form, only) {
    let first = null;
    for (const el of form.elements) {
      if (!el.id || !el.willValidate || (only && el !== only)) continue;
      if (el.id === 'exp') el.setCustomValidity(expired(el.value) ? 'expired' : '');
      const bad = !el.checkValidity();
      showErr(el, bad);
      if (bad && !first) first = el;
    }
    first?.focus();
    return !first;
  }
  // a field that was flagged clears the moment it's fixed; a fresh one waits until the guest moves on
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'card') el.value = el.value.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');
    if (el.id === 'exp') { const d = el.value.replace(/\D/g, '').slice(0, 4); el.value = d.length > 2 ? d.slice(0, 2) + ' / ' + d.slice(2) : d; }
    if (el.id === 'cvc') el.value = el.value.replace(/\D/g, '');
    if (el.getAttribute('aria-invalid') === 'true') { if (el.id === 'exp') el.setCustomValidity(expired(el.value) ? 'expired' : ''); if (el.checkValidity()) showErr(el, false); }
  });
  document.addEventListener('focusout', (e) => { const el = e.target; if (el.closest?.('.co-form') && el.type !== 'checkbox' && el.value && el.willValidate) valid(el.form, el); });

  /* ---------- steps ---------- */
  // each step change is one short crossfade (where supported), so the page never snaps between states
  const swap = (fn) => (document.startViewTransition && !U.reduceMotion() ? document.startViewTransition(fn) : fn());
  function setStep(n) {
    $$('.co-steps li').forEach((li, i) => { if (i + 1 === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); li.classList.toggle('is-done', i + 1 < n); });
  }
  const bringIn = (h) => {
    h.focus({ preventScroll: true });
    const top = h.getBoundingClientRect().top;
    if (top < $('.site-header').offsetHeight || top > innerHeight * 0.6) h.scrollIntoView({ block: 'start' });
  };

  details.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!valid(details)) return;
    const f = details.elements;
    swap(() => {
      $('#step-details .co-done p').textContent = [f.first.value.trim() + ' ' + f.last.value.trim(), f.email.value.trim(), f['tel-code'].value + ' ' + f.tel.value.trim()].join(' · ');
      details.hidden = true; $('#step-details .co-done').hidden = false;
      pay.hidden = false; $('.co-wait').hidden = true; delete $('#step-pay').dataset.locked;
      setStep(2);
      bringIn($('#h-pay'));
    });
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-edit]')) swap(() => {
      details.hidden = false; $('#step-details .co-done').hidden = true;
      pay.hidden = true; $('.co-wait').hidden = false; $('#step-pay').dataset.locked = '';
      setStep(1);
      bringIn($('#h-details'));
    });
    // Apple Pay skips the card fields, never the agreement
    if (e.target.closest('[data-apple]') && valid(pay, $('#agree'))) book('Apple Pay');
    if (e.target.closest('[data-member]')) {
      const p = $('.co-member');
      p.outerHTML = `<p class="notice co-member" tabindex="-1">${icon('info')}<span>In production this signs a member in with their club account, and member rates replace the prices here.</span></p>`;
      $('.co-member').focus();
    }
  });

  pay.addEventListener('submit', (e) => {
    e.preventDefault();
    if (valid(pay)) book('card ending ' + pay.elements.card.value.replace(/\D/g, '').slice(-4));
  });

  /* ---------- offer code (checked by the booking engine in production) ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-promo]');
    if (!b) return;
    const box = b.closest('.promo');
    if (b.dataset.promo === 'open') {
      box.innerHTML = '<form class="promo-form"><label><span class="sr-only">Offer code</span><input name="code" maxlength="32" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Offer code"></label><button type="submit" class="btn btn-ghost btn-sm">Apply</button></form>';
      $('input', box).focus();
    } else { promo = ''; box.outerHTML = promoHtml(false); $('.promo-add')?.focus(); }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('.promo-form');
    if (!f) return;
    e.preventDefault();
    const code = cleanCode(f.code.value);
    if (!code) return f.code.focus();
    promo = code;
    f.closest('.promo').outerHTML = promoHtml(false);
    $('[data-promo="remove"]')?.focus();
  });

  /* ---------- confirmation ---------- */
  function book(method) {
    const f = details.elements;
    const ref = 'PRV-' + Math.random().toString(36).slice(2, 8).toUpperCase(); // illustrative; Guesty issues the real confirmation code
    const channel = f.channel.value;
    swap(() => {
      document.body.classList.add('is-booked');
      sum.innerHTML = summaryHtml(true);
      fold();
      $('.co-main').innerHTML = `<div class="co-confirm">
        <ol class="co-steps" aria-label="Checkout steps"><li class="is-done"><span class="n">01</span>Details</li><li class="is-done"><span class="n">02</span>Payment</li><li aria-current="step"><span class="n">03</span>Confirmed</li></ol>
        <span class="co-seal" aria-hidden="true">${icon('check')}</span>
        <div><p class="kicker">See you ${B.fmt(state.checkIn, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h1 tabindex="-1">You're booked</h1></div>
        <p class="co-lede">Confirmation <strong class="co-ref">${ref}</strong>. Paid with ${esc(method)}.</p>
        <ul class="co-next">
          <li>${icon('envelope-simple')}<div><strong>Confirmation email</strong><span>On its way to ${esc(f.email.value.trim())}, with your receipt and the cancellation policy.</span></div></li>
          <li>${icon(channel === 'WhatsApp' ? 'whatsapp-logo' : 'chat-circle-text')}<div><strong>Door code and stay updates</strong><span>By ${channel === 'WhatsApp' ? 'WhatsApp' : 'text message'} to ${esc(f['tel-code'].value + ' ' + f.tel.value.trim())}.</span></div></li>
          ${addons.length ? `<li>${icon('sparkle')}<div><strong>Your add-ons</strong><span>Our concierge will be in touch to confirm times and pricing for the ${addons.length === 1 ? 'experience' : addons.length + ' experiences'} you requested.</span></div></li>` : ''}
        </ul>
        <div class="co-actions"><a class="btn btn-primary" href="experiences.html">Plan your experiences</a><a class="btn btn-ghost" href="index.html">Back to The Preserve</a></div>
      </div>`;
      scrollTo({ top: 0, behavior: 'instant' });
      $('.co-confirm h1').focus({ preventScroll: true });
    });
  }
})();
