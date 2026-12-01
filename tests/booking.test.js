// node tests/booking.test.js
const assert = require('assert');
const B = require('../site/js/booking.js');
global.window = {};
require('../site/data/stays.js');
require('../site/data/rates.js');
global.RATES = window.RATES; // booking.js was loaded before window existed, so it reads globalThis
const STAYS = window.STAYS;
const bySlug = (s) => STAYS.find((x) => x.slug === s);
const today = '2026-12-01';
const stay = bySlug('ri-cc-big-bend');

// dates
assert.strictEqual(B.addDays('2026-12-31', 1), '2027-01-01');
assert.strictEqual(B.nightsBetween('2027-03-07', '2027-03-15'), 8); // across US DST change
assert.strictEqual(B.addMonths('2026-12-15', 1), '2027-01-01');
assert.ok(!B.isIso('2026-13-45') && B.isIso('2026-12-05'));

// every stay maps to a collection
for (const s of STAYS) assert.ok(B.collectionOf(s).match && s.name.startsWith(B.collectionOf(s).match), s.name);
assert.strictEqual(STAYS.filter((s) => B.collectionOf(s).key === 'laurel').length, 6);

// quotes match the live checkout to the cent (book.thepreserveri.com, Nov 30 2026)
let q = B.quote(stay, '2026-12-14', '2026-12-16');
assert.deepStrictEqual([q.subtotal, q.resortFee, q.taxes.map((t) => t.amount), q.total], [2000, 120, [106, 148.4, 42.4], 2416.8]);
q = B.quote(bySlug('laurel-ridge-stone-lodge-2'), '2027-03-10', '2027-03-13');
assert.deepStrictEqual([q.subtotal, q.resortFee, q.taxTotal, q.total], [30000, 180, 4225.2, 34405.2]);
q = B.quote(bySlug('laurel-ridge-four-bedroom-grand-home'), '2027-03-09', '2027-03-11');
assert.strictEqual(q.total, 9254.52);

// a night the live site would not sell is unavailable; a home with no online rates has no "from" price
assert.ok(B.isBooked(bySlug('ri-cc-homestead'), '2027-01-08'));
assert.ok(B.checkoutProblem(bySlug('ri-cc-homestead'), '2027-01-07', '2027-01-10', today).includes('booked'));
assert.strictEqual(B.lastCheckout(bySlug('ri-cc-homestead'), '2027-01-05', today), '2027-01-08');
assert.strictEqual(B.fromPrice(bySlug('ri-lr-2br-cottage-1'), today), null);
assert.strictEqual(B.fromPrice(bySlug('ri-cc-standard-queen'), today), 995); // the live site's nightly rate
assert.ok(B.checkoutProblem(stay, '2026-11-20', '2026-11-22', today)); // past
assert.ok(B.checkoutProblem(stay, '2027-01-10', '2027-01-10', today)); // zero nights

// formatting
assert.strictEqual(B.money(12345), '$12,345');
assert.strictEqual(B.money(2416.8), '$2,416.80');
assert.strictEqual(B.rangeLabel('2027-02-01', '2027-02-04'), 'Feb 1 - 4');
assert.ok(B.photo('https://x/image/upload/v1/a.jpg', 800, 600).includes('c_fill,g_auto,w_800,h_600'));

console.log('booking.test.js: all assertions passed');
