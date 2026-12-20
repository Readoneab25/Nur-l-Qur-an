#!/usr/bin/env python3
"""Downloads every model file listed in hifz-teacher/engine-manifest.json, computes its SHA-256 and size, reads the
Hugging Face revision and licence, and prints a report. With --write the verified values are saved into the manifest.
Exit code 1 if a pinned checksum does not match the real file (upstream changed, or the download is corrupt)."""
import hashlib, json, sys, urllib.request, tempfile, os

MANIFEST = "hifz-teacher/engine-manifest.json"

def fetch(url, dest=None):
    req = urllib.request.Request(url, headers={"User-Agent": "nur-l-quran-ci"})
    with urllib.request.urlopen(req, timeout=120) as r:
        if dest is None:
            return r.read()
        h = hashlib.sha256(); n = 0
        with open(dest, "wb") as f:
            while True:
                b = r.read(1 << 20)
                if not b: break
                f.write(b); h.update(b); n += len(b)
        return h.hexdigest(), n

def main():
    write = "--write" in sys.argv
    man = json.load(open(MANIFEST, encoding="utf-8"))
    report, bad = [], False
    for m in man["models"]:
        info = json.loads(fetch("https://huggingface.co/api/models/" + m["repo"]))
        lic = (info.get("cardData") or {}).get("license") or next((t[8:] for t in info.get("tags", []) if t.startswith("license:")), "unknown")
        entry = {"id": m["id"], "repo": m["repo"], "revision": info.get("sha"), "license": lic, "files": []}
        for f in m["files"]:
            with tempfile.NamedTemporaryFile(delete=False) as tmp: path = tmp.name
            try:
                digest, size = fetch(f["url"], path)
            finally:
                os.unlink(path)
            ok = (not f.get("sha256")) or f["sha256"].lower() == digest
            if f.get("sha256") and not ok: bad = True
            entry["files"].append({"name": f["name"], "sha256": digest, "size": size, "pinned": bool(f.get("sha256")), "matches_pinned": ok})
            if write:
                f["sha256"], f["size"] = digest, size
        if write:
            m["license"] = lic; m["revision"] = info.get("sha")
            for f in m["files"]:
                f["url"] = f["url"].replace("/resolve/main/", "/resolve/" + info.get("sha") + "/")
            m["sizeMb"] = round(sum(x["size"] for x in entry["files"]) / 1e6)
        report.append(entry)
    print(json.dumps(report, indent=2))
    open("model-report.json", "w").write(json.dumps(report, indent=2))
    if write: json.dump(man, open(MANIFEST, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    sys.exit(1 if bad else 0)

main()
