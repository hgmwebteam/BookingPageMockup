// node tests/booking.test.js
const assert = require('assert');
const B = require('../site/js/booking.js');
global.window = {};
require('../site/data/stays.js');
const STAYS = window.STAYS;

const today = '2026-12-01';
const stay = STAYS.find((s) => s.slug === 'ri-cc-big-bend');

// dates
assert.strictEqual(B.addDays('2026-12-31', 1), '2027-01-01');
assert.strictEqual(B.nightsBetween('2027-03-07', '2027-03-15'), 8); // across US DST change
assert.strictEqual(B.addMonths('2026-12-15', 1), '2027-01-01');
assert.ok(!B.isIso('2026-13-45') && B.isIso('2026-12-05'));

// every stay maps to a collection and has a sane rate
for (const s of STAYS) {
  assert.ok(B.collectionOf(s).match && s.name.startsWith(B.collectionOf(s).match), s.name);
  assert.ok(B.baseRate(s) > 200 && B.baseRate(s) < 5000, s.slug);
}
assert.strictEqual(STAYS.filter((s) => B.collectionOf(s).key === 'laurel').length, 6);

// weekend and holiday uplift
assert.ok(B.rateFor(stay, '2027-01-15') > B.rateFor(stay, '2027-01-13')); // Fri > Wed
assert.ok(B.rateFor(stay, '2026-12-24') > B.rateFor(stay, '2026-12-09'));

// min nights + availability
assert.strictEqual(B.minNights(stay, '2026-12-26'), 3);
assert.strictEqual(B.minNights(stay, '2027-01-15'), 2); // Friday
let fri = '2027-01-15';
while (!B.nightOpen(stay, fri, today)) fri = B.addDays(fri, 7);
assert.ok(B.checkoutProblem(stay, fri, B.addDays(fri, 1), today).includes('minimum'));
assert.ok(B.checkoutProblem(stay, '2026-11-20', '2026-11-22', today)); // past
assert.ok(B.checkoutProblem(stay, '2027-01-10', '2027-01-10', today)); // zero nights

// a booked night inside the range is refused; lastCheckout stops at the first booked night
let open = null;
for (let i = 0; i < 200 && !open; i++) {
  const d = B.addDays(today, i);
  if (B.nightOpen(stay, d, today) && B.isBooked(stay, B.addDays(d, 1))) open = d;
}
assert.ok(open, 'sample calendar should have a gap followed by a booking');
assert.strictEqual(B.lastCheckout(stay, open, today), B.addDays(open, 1));
assert.ok(B.checkoutProblem(stay, open, B.addDays(open, 3), today).includes('booked'));

// quote math adds up
const q = B.quote(stay, '2027-02-01', '2027-02-04');
assert.strictEqual(q.count, 3);
assert.strictEqual(q.subtotal, q.nights.reduce((s, n) => s + n.rate, 0));
assert.strictEqual(q.total, q.subtotal + q.cleaning + q.taxes);
assert.strictEqual(q.taxes, Math.round((q.subtotal + q.cleaning) * B.TAX_RATE));

// formatting
assert.strictEqual(B.money(12345.4), '$12,345');
assert.strictEqual(B.rangeLabel('2027-02-01', '2027-02-04'), 'Feb 1 - 4');
assert.ok(B.photo('https://x/image/upload/v1/a.jpg', 800, 600).includes('c_fill,g_auto,w_800,h_600'));

console.log('booking.test.js: all assertions passed');
