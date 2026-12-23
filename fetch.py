# Fetches Sentinel-2 cloudless satellite images (EOX, CC BY-NC-SA 4.0) for the family page map.
import math, urllib.request, urllib.parse, sys, json, os
R = 6378137.0
def merc(lon, lat):
    x = math.radians(lon) * R
    y = math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) * R
    return x, y
REGIONS = {
  "world":   ((-130, -8), (45, 78), 2000),
  "poland":  ((11.5, 47.0), (26.5, 56.5), 1600),
  "masovia": ((19.4, 51.2), (23.5, 53.4), 1600),
  "elk":     ((20.9, 53.0), (23.8, 54.6), 1400),
  "tarnow":  ((19.9, 49.7), (21.6, 50.6), 1800),
  "home":    ((20.42, 49.98), (21.12, 50.42), 1800),
  "chicago": ((-88.6, 41.65), (-87.3, 42.45), 1400),
  "krakow":  ((19.5, 49.55), (21.3, 50.75), 1800),
}
LAYERS = ["s2cloudless-2020_3857"]
out = {}
ONLY = os.environ.get("ONLY")
for name, ((w, s), (e, n), width) in REGIONS.items():
    if ONLY and name not in ONLY.split(","): continue
    x0, y0 = merc(w, s); x1, y1 = merc(e, n)
    height = round(width * (y1 - y0) / (x1 - x0))
    ok = False
    for layer in LAYERS:
        q = urllib.parse.urlencode({"service": "WMS", "request": "GetMap", "version": "1.1.1", "layers": layer, "styles": "",
            "srs": "EPSG:3857", "bbox": f"{x0},{y0},{x1},{y1}", "width": width, "height": height, "format": "image/jpeg"})
        url = "https://tiles.maps.eox.at/wms?" + q
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "family-page-imagery/1.0"})
            data = urllib.request.urlopen(req, timeout=120).read()
            if data[:2] == b"\xff\xd8" and len(data) > 20000:
                open(f"imagery/{name}.jpg", "wb").write(data)
                out[name] = {"layer": layer, "bounds": [[s, w], [n, e]], "w": width, "h": height, "bytes": len(data)}
                ok = True; break
            print(name, layer, "not jpeg", data[:200], file=sys.stderr)
        except Exception as ex:
            print(name, layer, "error", ex, file=sys.stderr)
    if not ok: out[name] = {"error": True}
json.dump(out, open("imagery/index.json", "w"), indent=1)
print(json.dumps(out, indent=1))
