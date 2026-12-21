#!/usr/bin/env python3
"""Real-audio check: decodes EveryAyah clips with the same sherpa-onnx model file the app uses and reports word/character
error rate against the Uthmani text. Usage: wer_smoke.py <model_dir> [max_wer]"""
import json, re, subprocess, sys, tempfile, os, urllib.request
import numpy as np, soundfile as sf, sherpa_onnx

model_dir = sys.argv[1]; max_wer = float(sys.argv[2]) if len(sys.argv) > 2 else 0.25
CLIPS = [(1,1),(1,2),(1,3),(1,5),(2,255),(2,286),(36,1),(55,1),(67,1),(78,1),(93,1),(103,1),(108,1),(110,1),(112,1),(112,2),(113,1),(114,1),(114,2),(18,10),(24,35),(36,58),(59,22),(12,4)]
RECITERS = ["Alafasy_128kbps", "Husary_128kbps"]

def plain(t):
    t = t.replace("ی","ي").replace("ک","ك")
    t = re.sub(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u08D3-\u08FF\u0621]", "", t)
    for a, b in (("ٱ","ا"),("أ","ا"),("إ","ا"),("آ","ا"),("ى","ي"),("ة","ه"),("ؤ","و"),("ئ","ي")): t = t.replace(a, b)
    t = re.sub(r"[^\u0621-\u064A\s]", " ", t); return re.sub(r"\s+", " ", t).strip()
skel = lambda t: plain(t).replace("ا","").replace("و","").replace("ه","")

def edit(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j-1] + 1, p + (x != y))
    return d[-1]

q = json.loads(urllib.request.urlopen("https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/ara-quranuthmanienc.json", timeout=120).read())["quran"]
ref = {(v["chapter"], v["verse"]): v["text"] for v in q}
rec = sherpa_onnx.OfflineRecognizer.from_zipformer_ctc(model=os.path.join(model_dir, "model.int8.onnx"), tokens=os.path.join(model_dir, "tokens.txt"), num_threads=2)
tot_w = err_w = tot_c = err_c = 0; rows = []
for rname in RECITERS:
    for s, a in CLIPS:
        url = f"https://everyayah.com/data/{rname}/{s:03d}{a:03d}.mp3"
        with tempfile.TemporaryDirectory() as td:
            mp3, wav = os.path.join(td, "a.mp3"), os.path.join(td, "a.wav")
            try:
                open(mp3, "wb").write(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "nur-l-quran-ci"}), timeout=60).read())
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", mp3, "-ac", "1", "-ar", "16000", wav], check=True)
            except Exception as e:
                rows.append((rname, s, a, "skipped: " + str(e)[:80])); print("SKIPPED", rname, s, a, e, file=sys.stderr); continue
            x, sr = sf.read(wav, dtype="float32")
            st = rec.create_stream(); st.accept_waveform(sr, x); rec.decode_stream(st)
            hyp = skel(st.result.text); r = skel(ref[(s, a)])
            hw, rw = hyp.split(), r.split()
            ew = edit(rw, hw); ec = edit(list(r.replace(" ", "")), list(hyp.replace(" ", "")))
            tot_w += len(rw); err_w += ew; tot_c += len(r.replace(" ", "")); err_c += ec
            rows.append((rname, s, a, f"WER {ew}/{len(rw)}"))
wer = err_w / max(1, tot_w); cer = err_c / max(1, tot_c)
for r in rows: print(*r)
print(f"\nTOTAL clips={len([r for r in rows if not str(r[3]).startswith('skipped')])} WER={wer:.4f} CER={cer:.4f}")
open("wer-report.json", "w").write(json.dumps({"wer": wer, "cer": cer, "words": tot_w, "rows": rows}, ensure_ascii=False))
sys.exit(0 if wer <= max_wer and tot_w > 0 else 1)
