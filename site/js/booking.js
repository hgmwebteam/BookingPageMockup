/* Booking logic: dates, collections, rates, availability, quotes.
   Pure functions, no DOM. Runs in the browser (window.Booking) and in Node (tests).
   Rates come from data/rates.js, a snapshot of book.thepreserveri.com (see scripts/snapshot_rates.py).
   shortcut: a dated snapshot, not live. Swap rateFor/isBooked for Guesty Booking Engine API calls
   (calendar + quote endpoints) when wiring production. */
(function (root) {
  const DAY = 864e5;
  const iso = (d) => d.toISOString().slice(0, 10);
  const parse = (s) => new Date(s + 'T00:00:00Z');
  const addDays = (s, n) => iso(new Date(parse(s).getTime() + n * DAY));
  const nightsBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
  const isIso = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parse(s));
  const todayIso = () => {
    const d = new Date();
    return iso(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())));
  };
  const monthStart = (s) => s.slice(0, 8) + '01';
  const addMonths = (s, n) => {
    const d = parse(monthStart(s));
    d.setUTCMonth(d.getUTCMonth() + n);
    return iso(d);
  };

  // Order and copy follow The Preserve's own "Five ways to stay" (bio.thepreserveri.com).
  const COLLECTIONS = [
    { key: 'tiny', match: 'Tiny Homes', name: 'Tiny Homes', sleeps: '2-6',
      blurb: 'Cabin-style tiny homes with a full kitchen, patio and terrace. Studio layouts sleep six.' },
    { key: 'laurel', match: 'Laurel Ridge', name: 'Laurel Ridge', sleeps: '5-10',
      blurb: 'Private homes for families and groups, from a cottage to a six-bedroom stone estate with a wine cellar and sauna.' },
    { key: 'equestrian', match: 'Equestrian Center', name: 'Equestrian Center', short: 'Equestrian', sleeps: '6',
      blurb: 'A three-bedroom home with a large yard, fireplace and finished basement at the Equestrian Center.' },
    { key: 'hilltop', match: 'Hilltop', name: 'Hilltop Lodge', sleeps: '2-6',
      blurb: 'Rooms and suites at Hilltop Lodge & Spa, facing the village or the woods.' },
    { key: 'townhomes', match: 'Townhomes on the Green', name: 'Townhomes on the Green', short: 'Townhomes', sleeps: '4-6',
      blurb: 'Multi-level townhomes with private outdoor space and tennis court views.' },
  ];

  const collectionOf = (stay) => COLLECTIONS.find((c) => stay.name.startsWith(c.match)) || COLLECTIONS[0];
  const unitName = (stay) => {
    const part = stay.name.split('|')[1];
    return (part || stay.name).trim().replace(/^\d+\s*BR\s+/i, ''); // "2BR Cottage" reads as "Cottage": the card already shows the bedrooms
  };

  /* Nightly rates: the live site's price for a 1-night stay starting that night (2 guests).
     A night with no live price could not be booked as a 1-night stay that day, so it shows as unavailable. */
  const RATES = () => root.RATES || { from: '1970-01-01', nightly: {} };
  function rateFor(stay, night) {
    const R = RATES(), v = (R.nightly[stay.slug] || [])[nightsBetween(R.from, night)];
    return typeof v === 'number' ? v : null;
  }
  const isBooked = (stay, night) => rateFor(stay, night) === null;
  const minNights = () => 1; // every open night in the snapshot was sold as a 1-night stay
  const nightOpen = (stay, night, today = todayIso()) => night >= today && !isBooked(stay, night);

  /** Why a check-out date is not allowed, or '' when it is. */
  function checkoutProblem(stay, checkIn, checkOut, today = todayIso()) {
    if (!isIso(checkIn) || !isIso(checkOut) || checkOut <= checkIn) return 'Choose a check-out date after check-in.';
    const n = nightsBetween(checkIn, checkOut);
    for (let i = 0; i < n; i++) {
      if (!nightOpen(stay, addDays(checkIn, i), today)) return 'Those dates include a night that is already booked.';
    }
    return '';
  }

  const isAvailable = (stay, checkIn, checkOut, today) => checkoutProblem(stay, checkIn, checkOut, today) === '';

  /** Last date that can be a check-out for this check-in (first booked night ends the run). */
  function lastCheckout(stay, checkIn, today = todayIso()) {
    let d = checkIn;
    for (let i = 0; i < 60 && nightOpen(stay, d, today); i++) d = addDays(d, 1);
    return d;
  }

  /* Fees and taxes exactly as the live checkout charges them (every home, Nov 2026):
     a $60 resort fee per night, then three taxes on rate + resort fee, each rounded to the cent. */
  const RESORT_FEE = 60;
  const TAXES = [['Statewide STR Tax', 0.05], ['State Sales Tax', 0.07], ['Local Hotel Tax', 0.02]];
  const cents = (n) => Math.round(n * 100) / 100;

  function quote(stay, checkIn, checkOut) {
    const n = nightsBetween(checkIn, checkOut);
    const nights = [];
    for (let i = 0; i < n; i++) { const d = addDays(checkIn, i); nights.push({ date: d, rate: rateFor(stay, d) || 0 }); }
    const subtotal = nights.reduce((s, x) => s + x.rate, 0);
    const resortFee = RESORT_FEE * n;
    const taxes = TAXES.map(([label, r]) => ({ label, amount: cents((subtotal + resortFee) * r) }));
    const taxTotal = cents(taxes.reduce((s, t) => s + t.amount, 0));
    return { nights, count: n, subtotal, resortFee, taxes, taxTotal, total: cents(subtotal + resortFee + taxTotal), average: Math.round(subtotal / n) };
  }

  /** Lowest nightly rate in the next 90 days, as the live site shows it (before the resort fee and taxes), or null if none is bookable online. */
  function fromPrice(stay, today = todayIso()) {
    let low = Infinity;
    for (let i = 0; i < 90; i++) { const r = rateFor(stay, addDays(today, i)); if (r !== null) low = Math.min(low, r); }
    return low === Infinity ? null : low;
  }

  const money = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
  const fmt = (s, opts) => parse(s).toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC' }, opts));
  const shortDate = (s) => fmt(s, { weekday: 'short', month: 'short', day: 'numeric' });
  const rangeLabel = (a, b) => (a.slice(0, 7) === b.slice(0, 7)
    ? fmt(a, { month: 'short', day: 'numeric' }) + ' - ' + fmt(b, { day: 'numeric' })
    : fmt(a, { month: 'short', day: 'numeric' }) + ' - ' + fmt(b, { month: 'short', day: 'numeric' }));

  /** Cloudinary transform on Guesty's CDN. */
  const photo = (url, w, h) => url.replace('/image/upload/', '/image/upload/' +
    (h ? 'c_fill,g_auto,w_' + w + ',h_' + h : 'c_limit,w_' + w) + ',q_auto,f_auto/');

  const BEDS = { KING_BED: 'King bed', QUEEN_BED: 'Queen bed', SOFA_BED: 'Sofa bed', SINGLE_BED: 'Twin bed', BUNK_BED: 'Bunk bed', DOUBLE_BED: 'Double bed' };
  const bedLabel = (b) => (b.quantity > 1 ? b.quantity + ' ' : '') + (BEDS[b.type] || 'Bed').replace(/bed$/, b.quantity > 1 ? 'beds' : 'bed');

  const api = { DAY, iso, parse, addDays, addMonths, monthStart, nightsBetween, isIso, todayIso, COLLECTIONS, collectionOf, unitName,
    rateFor, minNights, isBooked, nightOpen, checkoutProblem, isAvailable, lastCheckout, RESORT_FEE, quote,
    fromPrice, money, fmt, shortDate, rangeLabel, photo, bedLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Booking = api;
})(typeof window !== 'undefined' ? window : globalThis);
