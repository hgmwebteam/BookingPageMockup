"""Snapshot nightly rates from the live booking site into site/data/rates.js.
For each night, runs the site's own 1-night search (2 guests) and records each home's price.
usage: python3 -I scripts/snapshot_rates.py site/data/rates.js [--days 366] [--cache nightly.json]
A cache file, when it exists, is used instead of fetching (and is written after a fetch)."""
import re, json, sys, time, os, urllib.request, datetime as dt

def fares(ci, co):
    for _ in range(3):
        try:
            req = urllib.request.Request(f'https://book.thepreserveri.com/stays?checkIn={ci}&checkOut={co}&guests=2', headers={'User-Agent': 'Mozilla/5.0'})
            h = urllib.request.urlopen(req, timeout=30).read().decode()
            s = ''.join(json.loads('"' + c + '"') for c in re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', h, flags=re.S))
            assert f'"checkIn":"{ci}"' in s  # the page really ran this search
            return {m.group(1): float(m.group(2)) for m in re.finditer(r'"slug":"([^"]+)","providerListingId":"[^"]+".*?"stayFare":([0-9.]+)', s)}
        except Exception:
            time.sleep(3)
    raise SystemExit(f'could not fetch {ci}')

args = sys.argv[1:]
out = args[0]
days = int(args[args.index('--days') + 1]) if '--days' in args else 366
cache = args[args.index('--cache') + 1] if '--cache' in args else None
if cache and os.path.exists(cache):
    nightly = json.load(open(cache))
else:
    start = dt.date.today()
    nightly = {}
    for i in range(days):
        d = start + dt.timedelta(days=i)
        nightly[d.isoformat()] = fares(d.isoformat(), (d + dt.timedelta(days=1)).isoformat())
        time.sleep(0.4)  # one request at a time, gently
    if cache: json.dump(nightly, open(cache, 'w'))

dates = sorted(nightly)
assert all(dt.date.fromisoformat(b) - dt.date.fromisoformat(a) == dt.timedelta(days=1) for a, b in zip(dates, dates[1:])), 'nights must be consecutive'
slugs = sorted({k for v in nightly.values() for k in v})
per = {s: [(int(v) if v == int(v) else v) if (v := nightly[d].get(s)) is not None else None for d in dates] for s in slugs}
assert per and all(any(x is not None for x in xs) for xs in per.values())
with open(out, 'w') as f:
    f.write('/* Nightly rates from book.thepreserveri.com: the live price of a 1-night stay starting each night, 2 guests.\n'
            f'   Captured {dates[0]} by scripts/snapshot_rates.py. null = not bookable online as a 1-night stay that night. */\n'
            "(typeof window !== 'undefined' ? window : globalThis).RATES = " +
            json.dumps({'captured': dates[0], 'from': dates[0], 'nightly': per}, separators=(',', ':')) + ';\n')
print(len(slugs), 'homes,', len(dates), 'nights ->', out)
