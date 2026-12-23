#!/usr/bin/env python3
"""Build the private family archive page.

    FAMILY_CODE=xxxx python3 tools/family/build.py

Reads the plaintext research files in tools/family/data/ (never committed), checks them,
and writes:
  public/family/index.html   lock screen + the whole app, AES-GCM encrypted with the family code
  public/family/a/*.bin       each artifact image and thumbnail, encrypted with the same key
  tools/family/data.enc       an encrypted backup of tools/family/data/ (restore.py brings it back)

Nothing readable about the family leaves this machine unencrypted.
"""
import base64, getpass, hashlib, hmac, io, json, os, re, sys, tarfile
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from PIL import Image

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
DATA, APP, OUT = ROOT / "data", ROOT / "app", REPO / "public" / "family"
# Fixed salt so devices that chose "remember this device" keep working across rebuilds.
SALT = base64.b64decode("awVpt8+a5MAWwDRuVNTw6A==")
ITER = 600000
GRADES = {"Proven", "Probable", "Possible", "Unresolved", "Disproven"}
LIVING_KEEP = {"id", "given", "surname", "birthSurname", "sex", "side", "living", "rel", "parents", "spouses", "label"}


def die(msg):
    sys.exit("build.py: " + msg)


def key_for(code):
    return hashlib.pbkdf2_hmac("sha256", code.encode(), SALT, ITER, 32)


def load(name, default):
    p = DATA / name
    return json.loads(p.read_text("utf-8")) if p.exists() else default


def check(people, sources, places, leads):
    """Enforce the research and privacy rules the archive promises."""
    ids = {p["id"] for p in people}
    sids = {s["id"] for s in sources}
    errs = []
    if len(ids) != len(people):
        errs.append("duplicate person ids")
    for p in people:
        par = p.get("parents") or {}
        for k in ("father", "mother"):
            if par.get(k) and par[k] not in ids:
                errs.append(f"{p['id']}: {k} {par[k]} is not in people.json")
        if (par.get("father") or par.get("mother")) and par.get("grade") not in GRADES:
            errs.append(f"{p['id']}: parent link needs a grade")
        for s in par.get("src", []):
            if s not in sids:
                errs.append(f"{p['id']}: parent source {s} missing")
        if p.get("living"):
            extra = set(p) - LIVING_KEEP
            if extra:
                errs.append(f"{p['id']} is living: remove {sorted(extra)} (names and relationships only)")
            continue
        for e in p.get("events", []):
            if e.get("grade") and e["grade"] not in GRADES:
                errs.append(f"{p['id']}: bad grade {e['grade']}")
            for s in e.get("src", []):
                if s not in sids:
                    errs.append(f"{p['id']}: event source {s} missing")
            if e.get("place") and e["place"] not in places:
                errs.append(f"{p['id']}: place {e['place']} missing from places.json")
    for s in sources:
        for k in ("image", "crop"):
            if s.get(k) and not (DATA / s[k]).exists():
                errs.append(f"{s['id']}: {k} file {s[k]} not found")
        if s.get("place") and s["place"] not in places:
            errs.append(f"{s['id']}: place {s['place']} missing from places.json")
    blob = json.dumps([people, sources, leads], ensure_ascii=False)
    # Certificate / ID numbers never go in: US SSNs, Polish PESEL-like 11-digit runs.
    if re.search(r"\b\d{3}-\d{2}-\d{4}\b", blob) or re.search(r"(?<![\d.])\d{11}(?![\d.])", blob):
        errs.append("something that looks like an ID number is in the data")
    if errs:
        die("data check failed:\n  " + "\n  ".join(errs))


def enc_file(key, raw):
    """Deterministic (SIV-style) so unchanged images keep the same file name and bytes."""
    mac = hmac.new(key, raw, "sha256").digest()
    iv, name = mac[:12], mac[12:20].hex()
    return name, iv + AESGCM(key).encrypt(iv, raw, None)


def jpeg(img, size, q):
    img = img.convert("RGB")
    img.thumbnail((size, size))
    b = io.BytesIO()
    img.save(b, "JPEG", quality=q, optimize=True)
    return b.getvalue(), img.size


def artifacts(key, sources):
    files, used = {}, set()
    (OUT / "a").mkdir(parents=True, exist_ok=True)
    for s in sources:
        for k in ("image", "crop"):
            rel = s.get(k)
            if not rel or rel in files:
                continue
            img = Image.open(DATA / rel)
            full, wh = jpeg(img, 2200, 84)
            thumb, _ = jpeg(img, 420, 70)
            entry = {"w": wh[0], "h": wh[1]}
            for tag, raw in (("f", full), ("t", thumb)):
                name, blob = enc_file(key, raw)
                (OUT / "a" / f"{name}.bin").write_bytes(blob)
                entry[tag] = f"a/{name}.bin"
                used.add(f"{name}.bin")
            files[rel] = entry
    for f in (OUT / "a").glob("*.bin"):
        if f.name not in used:
            f.unlink()
    return files


def backup(key_code):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as t:
        for p in sorted(DATA.rglob("*")):
            if p.is_file():
                t.add(p, arcname=str(p.relative_to(DATA)))
    salt, iv = os.urandom(16), os.urandom(12)
    k = hashlib.pbkdf2_hmac("sha256", key_code.encode(), salt, ITER, 32)
    (ROOT / "data.enc").write_bytes(b"FAM1" + salt + iv + AESGCM(k).encrypt(iv, buf.getvalue(), None))


def main():
    code = os.environ.get("FAMILY_CODE") or getpass.getpass("Family code: ")
    key = key_for(code)
    # The current page must open with this code, so a typo can't lock the family out.
    cur = OUT / "index.html"
    if cur.exists() and "--new-code" not in sys.argv:
        m = re.search(r'const SALT = "([^"]+)", IV = "([^"]+)", ITER = \d+, CT = "([^"]+)"', cur.read_text("utf-8"))
        if m:
            try:
                AESGCM(key_for_salt(code, base64.b64decode(m[1]))).decrypt(base64.b64decode(m[2]), base64.b64decode(m[3]), None)
            except Exception:
                die("that code doesn't open the current page (use --new-code to change it on purpose)")

    family = load("story.json", None) or die("data/story.json missing")
    people, sources = load("people.json", []), load("sources.json", [])
    places, leads = load("places.json", {}), load("leads.json", [])
    checked, summary = load("checked.json", []), load("summary.json", {})
    check(people, sources, places, leads)
    files = artifacts(key, sources)
    archive = {"people": people, "sources": sources, "places": places, "leads": leads,
               "checked": checked, "summary": summary, "files": files, "root": family.get("ui", {}).get("root") or people[0]["id"],
               "built": __import__("datetime").date.today().isoformat()}

    js = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    page = (APP / "index.html").read_text("utf-8")
    page = page.replace("/*IMAGERY*/", (APP / "imagery.json").read_text("utf-8"))
    page = page.replace("/*FAMILY*/", js(family)).replace("/*ARCHIVE*/", js(archive))
    vendor = APP / "vendor"
    page = page.replace("/*LEAFLET_CSS*/", (vendor / "leaflet.css").read_text("utf-8") + (vendor / "MarkerCluster.css").read_text("utf-8"))
    page = page.replace("/*LEAFLET_JS*/", (vendor / "leaflet.js").read_text("utf-8") + "\n" + (vendor / "leaflet.markercluster.js").read_text("utf-8"))
    page = page.replace("/*ARCH_CSS*/", (APP / "arch.css").read_text("utf-8")).replace("<!--ARCH_HTML-->", (APP / "arch.html").read_text("utf-8"))
    page = page.replace("/*ARCH_JS*/", (APP / "arch.js").read_text("utf-8").replace("</script", "<\\/script"))
    if "--plain" in sys.argv:  # local preview only; never commit this file
        Path(sys.argv[sys.argv.index("--plain") + 1]).write_text(page, "utf-8")

    iv = os.urandom(12)
    ct = AESGCM(key).encrypt(iv, page.encode("utf-8"), None)
    lock = (APP / "lock.html").read_text("utf-8")
    lock = lock.replace("/*SALT*/", base64.b64encode(SALT).decode()).replace("/*IV*/", base64.b64encode(iv).decode()).replace("/*CT*/", base64.b64encode(ct).decode())
    cur.write_text(lock, "utf-8")
    backup(code)
    print(f"built: {len(people)} people, {len(sources)} sources, {len(files)} images, page {len(lock) // 1024} KB")


def key_for_salt(code, salt):
    return hashlib.pbkdf2_hmac("sha256", code.encode(), salt, ITER, 32)


if __name__ == "__main__":
    main()
