"""Build site/data/stays.js from saved Guesty/Brightwild listing pages.
usage: python3 -I scripts/extract_listings.py <dir-of-listing-html> <out.js>"""
import re, sys, json, glob, os

def payload(path):
    h = open(path, encoding='utf-8').read()
    chunks = re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', h, flags=re.S)
    return ''.join(json.loads('"' + c + '"') for c in chunks)

def grab(s, key):
    i = s.find('"%s":' % key)
    if i < 0: return None
    return json.JSONDecoder().raw_decode(s[i + len(key) + 3:])[0]

out = []
for p in sorted(glob.glob(os.path.join(sys.argv[1], '*.html'))):
    s = payload(p)
    l = grab(s, 'listing') or {}
    photos = grab(s, 'photos') or []
    desc = l.get('description') or grab(s, 'description')
    assert l.get('name') and photos, p  # self-check: every page must yield a name and photos
    out.append({k: l.get(k) for k in ('slug', 'name', 'kindLabel', 'sleeps', 'bedrooms', 'bathrooms', 'spaces', 'amenities')} |
               {'description': desc if isinstance(desc, (str, dict, list)) else None,
                'photos': [ph['src'] for ph in photos]})
assert len(out) == 23, len(out)
open(sys.argv[2], 'w').write('window.STAYS = ' + json.dumps(out, ensure_ascii=False, indent=1) + ';\n')
print(len(out), 'stays;', sum(len(o['photos']) for o in out), 'photos')
