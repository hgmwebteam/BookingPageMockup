/* Booking logic: dates, collections, rates, availability, quotes.
   Pure functions, no DOM. Runs in the browser (window.Booking) and in Node (tests).
   shortcut: rates and availability are generated, not live. Swap rateFor/isBooked/feesFor
   for Guesty Booking Engine API calls (calendar + quote endpoints) when wiring production. */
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
  const round5 = (n) => Math.round(n / 5) * 5;

  // Order and copy follow The Preserve's own "Five ways to stay" (bio.thepreserveri.com).
  const COLLECTIONS = [
    { key: 'tiny', match: 'Tiny Homes', name: 'Tiny Homes', sleeps: '2-6',
      blurb: 'Cabin-style tiny homes with a full kitchen, patio and terrace. Studio layouts sleep six.',
      base: 345, perBed: 210, cleaning: 125 },
    { key: 'laurel', match: 'Laurel Ridge', name: 'Laurel Ridge', sleeps: '5-10',
      blurb: 'Private homes for families and groups, from a cottage to a six-bedroom stone estate with a wine cellar and sauna.',
      base: 695, perBed: 240, cleaning: 250 },
    { key: 'equestrian', match: 'Equestrian Center', name: 'Equestrian Center', short: 'Equestrian', sleeps: '6',
      blurb: 'A three-bedroom home with a large yard, fireplace and finished basement at the Equestrian Center.',
      base: 640, perBed: 220, cleaning: 225 },
    { key: 'hilltop', match: 'Hilltop', name: 'Hilltop Lodge', sleeps: '2-6',
      blurb: 'Rooms and suites at Hilltop Lodge & Spa, facing the village or the woods.',
      base: 325, perBed: 300, cleaning: 95 },
    { key: 'townhomes', match: 'Townhomes on the Green', name: 'Townhomes on the Green', short: 'Townhomes', sleeps: '4-6',
      blurb: 'Multi-level townhomes with private outdoor space and tennis court views.',
      base: 575, perBed: 220, cleaning: 195 },
  ];

  const collectionOf = (stay) => COLLECTIONS.find((c) => stay.name.startsWith(c.match)) || COLLECTIONS[0];
  const unitName = (stay) => {
    const part = stay.name.split('|')[1];
    return (part || stay.name).trim();
  };

  // Deterministic PRNG so a stay's sample calendar is identical on every page load.
  function seeded(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 3432918353), (h = (h << 13) | (h >>> 19));
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return ((h ^= h >>> 16) >>> 0) / 4294967296;
    };
  }

  const bookedCache = new Map();
  function bookedNights(stay) {
    if (bookedCache.has(stay.slug)) return bookedCache.get(stay.slug);
    const rnd = seeded(stay.slug);
    const set = new Set();
    let d = '2026-01-01';
    for (let i = 0; i < 1100; i++) {
      if (rnd() < 0.13) {
        const len = 2 + Math.floor(rnd() * 4);
        for (let k = 0; k < len; k++) set.add(addDays(d, k));
        d = addDays(d, len + 1 + Math.floor(rnd() * 3));
        i += len;
      } else d = addDays(d, 1);
    }
    bookedCache.set(stay.slug, set);
    return set;
  }

  const isHoliday = (s) => { const md = s.slice(5); return md >= '12-20' || md <= '01-02'; };

  function baseRate(stay) {
    const c = collectionOf(stay);
    return round5(c.base + (Math.max(1, stay.bedrooms) - 1) * c.perBed + Math.max(0, stay.sleeps - 2) * 20);
  }

  function rateFor(stay, night) {
    const dow = parse(night).getUTCDay();
    const m = parse(night).getUTCMonth();
    let r = baseRate(stay);
    if (dow === 5 || dow === 6) r *= 1.22;
    if (m >= 5 && m <= 9) r *= 1.15;
    else if (m <= 2) r *= 0.9;
    if (isHoliday(night)) r *= 1.35;
    return round5(r);
  }

  function minNights(stay, checkIn) {
    if (isHoliday(checkIn)) return 3;
    const dow = parse(checkIn).getUTCDay();
    if (collectionOf(stay).key === 'laurel' || dow === 5 || dow === 6) return 2;
    return 1;
  }

  const isBooked = (stay, night) => bookedNights(stay).has(night);
  const nightOpen = (stay, night, today = todayIso()) => night >= today && !isBooked(stay, night);

  /** Why a check-out date is not allowed, or '' when it is. */
  function checkoutProblem(stay, checkIn, checkOut, today = todayIso()) {
    if (!isIso(checkIn) || !isIso(checkOut) || checkOut <= checkIn) return 'Choose a check-out date after check-in.';
    const n = nightsBetween(checkIn, checkOut);
    for (let i = 0; i < n; i++) {
      if (!nightOpen(stay, addDays(checkIn, i), today)) return 'Those dates include a night that is already booked.';
    }
    const min = minNights(stay, checkIn);
    if (n < min) return min + '-night minimum for this check-in date.';
    return '';
  }

  const isAvailable = (stay, checkIn, checkOut, today) => checkoutProblem(stay, checkIn, checkOut, today) === '';

  /** Last date that can be a check-out for this check-in (first booked night ends the run). */
  function lastCheckout(stay, checkIn, today = todayIso()) {
    let d = checkIn;
    for (let i = 0; i < 60 && nightOpen(stay, d, today); i++) d = addDays(d, 1);
    return d;
  }

  const feesFor = (stay) => ({ cleaning: collectionOf(stay).cleaning + 25 * Math.max(0, stay.bedrooms - 1) });
  const TAX_RATE = 0.13; // RI sales 7% + state hotel 5% + local 1%; confirm with The Preserve's accounting

  function quote(stay, checkIn, checkOut) {
    const n = nightsBetween(checkIn, checkOut);
    const nights = [];
    for (let i = 0; i < n; i++) { const d = addDays(checkIn, i); nights.push({ date: d, rate: rateFor(stay, d) }); }
    const subtotal = nights.reduce((s, x) => s + x.rate, 0);
    const { cleaning } = feesFor(stay);
    const taxes = Math.round((subtotal + cleaning) * TAX_RATE);
    return { nights, count: n, subtotal, cleaning, taxes, total: subtotal + cleaning + taxes, average: Math.round(subtotal / n) };
  }

  /** Lowest all-in nightly price (rate + cleaning spread over 2 nights, before tax) in the next 90 days. */
  function fromPrice(stay, today = todayIso()) {
    let low = Infinity;
    for (let i = 0; i < 90; i++) low = Math.min(low, rateFor(stay, addDays(today, i)));
    return low + Math.round(feesFor(stay).cleaning / 2);
  }

  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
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
    baseRate, rateFor, minNights, isBooked, nightOpen, checkoutProblem, isAvailable, lastCheckout, feesFor, TAX_RATE, quote,
    fromPrice, money, fmt, shortDate, rangeLabel, photo, bedLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Booking = api;
})(typeof window !== 'undefined' ? window : globalThis);
