"""India's places for the city box on the login (founder 2026-12-23: type "Sikar" and
pick "Sikar · Rajasthan" from a list, like a map would show).

Source: India Post's directory of 1.65 lakh post offices (place, district, state and,
for most, the location), as packed in the npm package india-pincode (MIT). Every post
office name becomes a place; a head or sub office is a town, a branch office a village.
Each district is a place of its own too, so the city itself comes first.

Writes, all small and fetched only when needed:
  public/places/meta.json          districts [name, state index] and states
  public/places/<letter>.json      places by first letter: [name, district index, rank]
  public/places/geo/<lat>_<lon>.json  places in a 2 x 2 degree cell, for "my location":
                                   [name, district index, rank, lat x 1000, lon x 1000]
Run: python3 scripts/places.py   (downloads the package once into /tmp)
"""
import gzip, io, json, os, re, tarfile, urllib.request, collections

VERSION = "2.5.9"
URL = f"https://registry.npmjs.org/india-pincode/-/india-pincode-{VERSION}.tgz"
CACHE = f"/tmp/india-pincode-{VERSION}.tgz"
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "places")

if not os.path.exists(CACHE):
    urllib.request.urlretrieve(URL, CACHE)
with tarfile.open(CACHE) as t:
    rows = json.load(gzip.open(io.BytesIO(t.extractfile("package/data/pincodes.json.gz").read())))

SMALL = {"and", "of", "the"}
FIX_STATE = {
    "THE DADRA AND NAGAR HAVELI AND DAMAN AND DIU": "Dadra & Nagar Haveli and Daman & Diu",
    "ANDAMAN AND NICOBAR ISLANDS": "Andaman & Nicobar",
}

def title(s: str) -> str:
    s = re.sub(r"\s+", " ", s.strip())
    words = s.lower().split(" ")
    out = []
    for i, w in enumerate(words):
        if i and w in SMALL:
            out.append(w)
        else:
            # "s.a.s" stays S.A.S
            out.append(w.upper() if "." in w.strip(".") else "-".join(p[:1].upper() + p[1:] for p in w.split("-")))
    return " ".join(out)

def clean(o: str) -> str:
    # "Malviya Nagar S.O (Jaipur)", "Malviya Nagar SO South Delhi", "Sikar H.O": the place only
    o = re.sub(r"\s*\([^)]*\)", "", o.strip())
    o = re.sub(r"\s+(B\.?O|S\.?O|H\.?O|G\.?P\.?O|P\.?O|N\.?D\.?S\.?O)\b\.?.*$", "", o, flags=re.I)
    o = re.sub(r"\s+", " ", o).strip(" .-,")
    return title(o) if (o.isupper() or o.islower()) else o

def key(n: str) -> str:
    return re.sub(r"[^a-z]", "", n.lower())

states, s_idx = [], {}
districts, d_idx = [], {}
def district(d: str, s: str) -> int:
    st = FIX_STATE.get(s, title(s))
    if st not in s_idx:
        s_idx[st] = len(states); states.append(st)
    dn = title(d)
    if st == "Delhi" and "delhi" not in dn.lower():
        dn += " Delhi"
    k = (dn, st)
    if k not in d_idx:
        d_idx[k] = len(districts); districts.append([dn, s_idx[st]])
    return d_idx[k]

places = {}   # (key, district) -> [name, d, rank, lat, lon]
RANK = {"HO": 3, "PO": 2, "SO": 2, "BO": 1}
for r in rows:
    if r["s"] in ("NA", "") or not r["i"]:
        continue
    d = district(r["i"], r["s"])
    n = clean(r["o"])
    if not key(n):
        continue
    rank = RANK.get(r["t"], 1)
    k = (key(n), d)
    lat, lon = r.get("a") or 0, r.get("n") or 0
    old = places.get(k)
    if not old or old[2] < rank:
        places[k] = [n, d, rank, lat if lat else (old[3] if old else 0), lon if lon else (old[4] if old else 0)]
    elif old and not old[3] and lat:
        old[3], old[4] = lat, lon
# Delhi is one city to the shops, whatever its districts: a place of its own
if "Delhi" in s_idx:
    d = len(districts); districts.append(["Delhi", s_idx["Delhi"]]); d_idx[("Delhi", "Delhi")] = d
    nd = [v for v in places.values() if v[0].lower() == "new delhi" and v[3]]
    places[("delhi", d)] = ["Delhi", d, 4, nd[0][3] if nd else 28.6139, nd[0][4] if nd else 77.209]
# each district is a place too, ahead of everything (its head office gives the location)
for i, (dn, si) in enumerate(districts):
    k = (key(dn), i)
    if k in places:
        places[k][2] = 4
    else:
        places[k] = [dn, i, 4, 0, 0]
    if not places[k][3]:
        p = [v for v in places.values() if v[1] == i and v[3]]
        if p:
            best = max(p, key=lambda v: v[2])
            places[k][3], places[k][4] = best[3], best[4]

os.makedirs(os.path.join(OUT, "geo"), exist_ok=True)
for f in os.listdir(OUT):
    if f.endswith(".json"): os.remove(os.path.join(OUT, f))
for f in os.listdir(os.path.join(OUT, "geo")):
    os.remove(os.path.join(OUT, "geo", f))

with open(os.path.join(OUT, "meta.json"), "w") as f:
    json.dump({"v": VERSION, "states": states, "districts": districts}, f, separators=(",", ":"), ensure_ascii=False)

by_letter = collections.defaultdict(list)
for (k, d), v in places.items():
    by_letter[k[0]].append([v[0], v[1], v[2]])
for letter, lst in by_letter.items():
    lst.sort(key=lambda v: (-v[2], len(v[0]), v[0]))
    with open(os.path.join(OUT, f"{letter}.json"), "w") as f:
        json.dump(lst, f, separators=(",", ":"), ensure_ascii=False)

cells = collections.defaultdict(list)
for v in places.values():
    lat, lon = v[3], v[4]
    if not (6 <= lat <= 38 and 67 <= lon <= 98):
        continue  # no location, or not in India
    c = f"{int(lat // 2) * 2}_{int(lon // 2) * 2}"
    cells[c].append([v[0], v[1], v[2], round(lat * 1000), round(lon * 1000)])
for c, lst in cells.items():
    with open(os.path.join(OUT, "geo", f"{c}.json"), "w") as f:
        json.dump(lst, f, separators=(",", ":"), ensure_ascii=False)

print(len(places), "places,", len(districts), "districts,", len(states), "states,", len(by_letter), "letter files,", len(cells), "map cells")
