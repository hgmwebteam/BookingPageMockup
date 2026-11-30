# The Preserve Stays: booking redesign prototype

Open `site/index.html` in a browser (needs internet for fonts and Guesty photos), or serve it:
`cd site && python3 -m http.server 8765`, then visit http://127.0.0.1:8765

- `site/index.html`: home (search, the five collections as a photo mosaic, six signature experiences as portrait films that play on hover, guest reviews, getting here)
- `site/experiences.html`: experiences page (brand film hero, photo category picker, Sporting / Wellness / Dining / Outdoors with a film and key facts for each signature experience, what every stay includes)
- `site/stays.html`: all homes; labelled search panel (dates, guests, sort) and photo tiles per collection that show how many homes fit the current search (`?c=laurel` opens one collection)
- `site/stay.html?s=<slug>`: home detail (full-width photo strip and lightbox, rooms, amenities, rate calendar, booking card, review step, "included with every stay" film section)
- Dates, guests, collection and sort live in the URL, so any search or stay can be shared as a link.
- Light and dark themes: follows the OS until the guest uses the header toggle, which is remembered in localStorage.

## Real vs illustrative
- Real: all 23 homes, 694 photos, bedrooms, amenities, descriptions (pulled from book.thepreserveri.com), brand assets and copy from bio.thepreserveri.com.
- Illustrative: nightly rates, booked nights, cleaning fees, the 13% tax estimate. All of it lives in `site/js/booking.js`.

- Experience details on `experiences.html` come from thepreserveri.com (Nov 2026). Prices are left out on purpose. Confirm hours, ages and booking lines with the resort.
- Guest reviews on the home page are verbatim: three from Tripadvisor (from the set the resort features on bio.thepreserveri.com) and three from Trip.com. Get the client to approve them before launch.
- Experience stills (`assets/img/xp-*.webp`) are frames from `assets/video/hero.mp4`.

## Going to production
- Swap `rateFor`, `isBooked`, `minNights` and `feesFor` in `site/js/booking.js` for Guesty Booking Engine API calls (calendar + quote).
- Point "Continue to secure checkout" (in `site/js/stay.js`) at the Guesty checkout with dates and guests.
- Load The Preserve's Typekit kit (`use.typekit.net/dkg2spb.css`); the CSS font stack already prefers Trajan Pro 3 and Mrs Eaves over the Cinzel/Baskervville stand-ins.

## Maintenance
- Tests: `node tests/booking.test.js`
- Refresh home data: save the listing pages, then `python3 -I scripts/extract_listings.py <dir> site/data/stays.js`
