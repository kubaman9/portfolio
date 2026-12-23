#!/usr/bin/env python3
"""Bring back the plaintext research folder from its encrypted copy.

    FAMILY_CODE=xxxx python3 tools/family/restore.py

Unpacks tools/family/data.enc into tools/family/data/ (which git ignores).
Refuses to overwrite files that differ unless --force is given.
"""
import getpass, hashlib, io, os, sys, tarfile
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT = Path(__file__).resolve().parent
blob = (ROOT / "data.enc").read_bytes()
assert blob[:4] == b"FAM1", "unknown file format"
salt, iv, ct = blob[4:20], blob[20:32], blob[32:]
code = os.environ.get("FAMILY_CODE") or getpass.getpass("Family code: ")
key = hashlib.pbkdf2_hmac("sha256", code.encode(), salt, 600000, 32)
try:
    raw = AESGCM(key).decrypt(iv, ct, None)
except Exception:
    sys.exit("restore.py: wrong code")
out = ROOT / "data"
with tarfile.open(fileobj=io.BytesIO(raw), mode="r:gz") as t:
    for m in t.getmembers():
        dest = out / m.name
        if not m.isfile() or ".." in Path(m.name).parts or m.name.startswith("/"):
            continue
        data = t.extractfile(m).read()
        if dest.exists() and dest.read_bytes() != data and "--force" not in sys.argv:
            print(f"kept your local {m.name} (differs; use --force to overwrite)")
            continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
print(f"restored into {out}")
