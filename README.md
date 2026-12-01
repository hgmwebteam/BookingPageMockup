# The Preserve Stays: booking redesign prototype

Open `site/index.html` in a browser (needs internet for fonts and Guesty photos), or serve it:
`cd site && python3 -m http.server 8765`, then visit http://127.0.0.1:8765

- `site/index.html`: home (search, the five collections as a photo mosaic, the seven premium experiences from the client's list as a scrolling row (films play on hover), guest reviews, getting here)
- `site/experiences.html`: experiences page (brand film hero, photo category picker, Sporting / Wellness / Dining / Outdoors with a film and key facts for each signature experience, what every stay includes)
- `site/stays.html`: all homes; the home page hero and search, "Included with every stay" (six grouped tiles, with an add-on activities pop-up), photo tiles per collection that show how many homes fit the current search (`?c=laurel` opens one collection), sort menu
- `site/stay.html?s=<slug>`: home detail (full-width photo strip and lightbox, rooms, amenities, rate calendar, booking card, review step, "included with every stay" film section)
- `site/checkout.html`: checkout mock, reached from the stay page's review step (guest details, payment with Apple Pay and card fields, confirmation, beside the stay's summary and price breakdown). Nothing is sent or charged; the confirmation code is illustrative and the cancellation policy is a placeholder until the client supplies the text.
- Dates, guests, collection and sort live in the URL, so any search or stay can be shared as a link.
- Light and dark themes: follows the OS until the guest uses the header toggle, which is remembered in localStorage.

## Real vs illustrative
- Real: all 23 homes, 694 photos, bedrooms, amenities, descriptions (pulled from book.thepreserveri.com), brand assets and copy from bio.thepreserveri.com.
- Prices match book.thepreserveri.com as of Nov 30, 2026: every night's rate for 12 months (`site/data/rates.js`), the $60 nightly resort fee, and the three taxes (Statewide STR 5%, State Sales 7%, Local Hotel 2%, on rate + resort fee). Tests replay three live checkout quotes to the cent.
- A snapshot, not live: a night the live site would not sell as a 1-night stay shows as unavailable; Laurel Ridge 2BR Cottage has no online rates there, so it shows "Call for rates".
- "From" prices are the lowest nightly rate, as the live site shows it; the $60 resort fee and taxes are added in the quote, as at the live checkout. Note for the client: the FTC fee rule expects mandatory fees in the advertised price.
- Included activities and the add-on lists (nominal fee, premium) come from the client (Nov 2026).

- Experience details on `experiences.html` come from thepreserveri.com (Nov 2026). Prices are left out on purpose. Confirm hours, ages and booking lines with the resort.
- Guest reviews on the home page are verbatim: three from Tripadvisor (from the set the resort features on bio.thepreserveri.com) and three from Trip.com. Each stay page shows the Tripadvisor reviews featured on thepreserveri.com and bio.thepreserveri.com (`REVIEWS` in `js/stay.js`); a review that names a home appears only on that home's page. Get the client to approve them before launch.
- The brand film (`assets/video/hero.mp4`, used in the Stays and Experiences heroes) is the 1920x1080 version from thepreserveri.com, audio removed. The indoor range and equestrian stills are frames from it; the pheasant hunting still is the resort's own photo from the listings, cropped to leave out its caption.
- Red is reserved for primary buttons; every other accent is brand gold (#F5D27E on dark, #957100 on light) via `--accent`.

## Going to production
- Swap `rateFor`, `isBooked` and `minNights` in `site/js/booking.js` for Guesty Booking Engine API calls (calendar + quote).
- Checkout (`site/js/checkout.js`): swap the card inputs for Stripe Elements (and the Apple Pay button for Stripe's Payment Request button), validate offer codes and create the reservation through the Guesty Booking Engine API, and show its real confirmation code. Get the cancellation policy text from the client.
- Fonts: Trajan Pro 3 and Mrs Eaves load from The Preserve's Adobe Fonts kit (`use.typekit.net/dkg2spb.css`); confirm the kit's domain settings include the production domain.

## Maintenance
- Tests: `node tests/booking.test.js`
- Refresh home data: save the listing pages, then `python3 -I scripts/extract_listings.py <dir> site/data/stays.js`
- Refresh rates (about 6 minutes, one request at a time): `python3 -I scripts/snapshot_rates.py site/data/rates.js`
