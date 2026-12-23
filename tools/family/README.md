# Family archive (`/family/`)

A private, static family-history site. Everything readable is encrypted with the family code
before it reaches this public repo.

```
tools/family/
  app/            page template and code, no family data (index.html, arch.js, arch.css, lock.html, vendor/)
  data/           plaintext research files: git-ignored, never committed
  data.enc        encrypted backup of data/ (AES-GCM, key from the family code)
  build.py        data/ + app/  ->  public/family/index.html and public/family/a/*.bin (all encrypted)
  restore.py      data.enc  ->  data/
  data/scripts/   one-off helpers used in research rounds (inside the encrypted data)
```

## A research round

```bash
FAMILY_CODE=… python3 tools/family/restore.py      # bring back data/
# research: edit data/*.json, add images to data/artifacts/ (see data/SCHEMA.md)
FAMILY_CODE=… python3 tools/family/build.py        # checks the data, encrypts the page, refreshes data.enc
```

`build.py` refuses to build if a fact points to a missing source, a parent link has no grade,
a living person has anything beyond a name and relationships, or something looks like an ID number.
It also refuses a code that doesn't open the current page, unless `--new-code` is passed.

## Rules the data follows

- No fact without a source; an index entry, its transcription and its scan are one source.
- Every parent link and key fact is graded Proven, Probable, Possible, Unresolved or Disproven, with the reason.
- Unproven candidates live in `leads.json` with a claim, a caution and the record that would settle it.
- Every search, including the empty ones, is logged in `checked.json`.
- Living people: names and relationships only.

The 4-digit code keeps casual visitors out; it is not strong protection against a determined attacker
with the files, so nothing secret beyond family history belongs here.
