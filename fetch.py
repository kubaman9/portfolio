# Fetches Sentinel-2 cloudless satellite images (EOX, CC BY-NC-SA 4.0) for the family page map.
import math, urllib.request, urllib.parse, sys, json, os
R = 6378137.0
def merc(lon, lat):
    x = math.radians(lon) * R
    y = math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) * R
    return x, y
REGIONS = {
  "world":   ((-100, 28), (32, 63), 2000),
  "poland":  ((13.5, 48.7), (24.5, 55.2), 1600),
  "masovia": ((20.1, 51.7), (22.8, 52.95), 1600),
  "elk":     ((21.5, 53.45), (23.0, 54.2), 1400),
  "tarnow":  ((20.35, 49.92), (21.2, 50.35), 1800),
  "home":    ((20.58, 50.1), (20.98, 50.3), 1800),
  "chicago": ((-88.2, 41.93), (-87.7, 42.2), 1400),
}
LAYERS = ["s2cloudless-2020_3857", "s2cloudless-2020", "s2cloudless_3857", "s2cloudless"]
out = {}
for name, ((w, s), (e, n), width) in REGIONS.items():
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
