#!/usr/bin/env python3
"""Build the pre-rendered base clips (one-time, idempotent, resumable, budget-capped).

  python3 scripts/assets/build_base.py --santas white,black --langs en,pt,es --budget 30 [--dry-run] [--force key,...]

For every Santa x language it renders:
  - base talking lines (medium shot)       -> storage/base/<santa>/<lang>/<key>.mp4
  - achievement lines (close-up, gendered)  -> storage/base/<santa>/<lang>/ach_<key>[_m|_f].mp4
and the voice-only lines (book VO) as TTS  -> storage/base/tts/<lang>/<key>.wav
Each clip is also normalized (1280x720, 30 fps, H.264, AAC 48k, audio padded to video length)
to <name>.n.mp4 so per-order assembly is a stream-copy concat.

Env: REPLICATE_API_TOKEN.
"""
import argparse, base64, concurrent.futures as cf, json, mimetypes, os, re, subprocess, sys, threading, time
import urllib.error, urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BASE = os.path.join(ROOT, "storage", "base")
SCRIPT = json.load(open(os.path.join(ROOT, "content", "script.json")))
MANIFEST = os.path.join(BASE, "manifest.json")
PRUNA_USD_PER_S = 0.025  # 720p
TTS_USD_PER_CHAR = 0.0001
TALK_PROMPT = ("Santa Claus speaks warmly and kindly to the camera like talking to a child, gentle natural head "
               "movement, soft smile, eyes open and twinkling, hands still. Cozy fireplace light flickers.")
NEG = "subtitles, text, closed eyes, blurry face, hands, fingers, waving, raised hand, gloves, extra fingers, extra hands, distorted mouth"


def token():
    t = os.environ.get("REPLICATE_API_TOKEN")
    if t:
        return t
    sys.exit("REPLICATE_API_TOKEN missing")


H = {"Authorization": f"Bearer {token()}", "Content-Type": "application/json", "User-Agent": "santa-assets/1.0"}
lock = threading.Lock()
spent = {"usd": 0.0}


def http(url, data=None):
    for attempt in range(6):
        try:
            r = urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None, headers=H)
            return json.load(urllib.request.urlopen(r, timeout=120))
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt < 5:
                time.sleep(2 ** attempt + 1)
                continue
            raise
        except (urllib.error.URLError, TimeoutError):
            if attempt < 5:
                time.sleep(2 ** attempt + 1)
                continue
            raise


def data_uri(path):
    mt = mimetypes.guess_type(path)[0] or "application/octet-stream"
    return f"data:{mt};base64," + base64.b64encode(open(path, "rb").read()).decode()


def predict(model, inp, out_path):
    p = http(f"https://api.replicate.com/v1/models/{model}/predictions", {"input": inp})
    while p["status"] not in ("succeeded", "failed", "canceled"):
        time.sleep(3)
        p = http(p["urls"]["get"])
    if p["status"] != "succeeded":
        raise RuntimeError(f"{model} {p['status']}: {p.get('error')}")
    url = p["output"] if isinstance(p["output"], str) else p["output"][0]
    tmp = out_path + ".part"
    urllib.request.urlretrieve(url, tmp)
    os.replace(tmp, out_path)
    return p


def probe(path, stream):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", stream, "-show_entries", "stream=duration",
                          "-of", "csv=p=0", path], capture_output=True, text=True).stdout.strip()
    return float(out) if out else 0.0


# Per-clip reframing (free, no re-render) when the model brought hands into frame:
# zoom from the top-center so the bottom edge (hands) is cut off.
ZOOM = {("black", "s9_hoho"): 1.5}


def normalize(src, dst, zoom=1.0):
    vd = probe(src, "v")
    pre = "" if zoom == 1.0 else f"crop=iw/{zoom}:ih/{zoom}:(iw-iw/{zoom})/2:0,"
    length = round(int(vd * 30) / 30, 4)
    tmp = dst + ".part.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src,
                    "-vf", pre + "scale=-2:720:flags=lanczos,crop=1280:720,fps=30,setsar=1",
                    "-af", f"apad,atrim=0:{length}", "-t", str(length),
                    "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-profile:v", "high", "-pix_fmt", "yuv420p",
                    "-r", "30", "-video_track_timescale", "15360",
                    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", tmp], check=True)
    os.replace(tmp, dst)


def load_manifest():
    return json.load(open(MANIFEST)) if os.path.exists(MANIFEST) else {}


def save_manifest(m):
    with lock:
        tmp = MANIFEST + ".part"
        json.dump(m, open(tmp, "w"), indent=1, sort_keys=True)
        os.replace(tmp, MANIFEST)


def tts(lang, key, text, man, dry, force=frozenset()):
    path = os.path.join(BASE, "tts", lang, f"{key}.wav")
    if os.path.exists(path) and key not in force:
        return path
    if dry:
        return path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    v = SCRIPT["voice"]
    plain = re.sub(r"<#[\d.]+#>", "", text)
    pauses = sum(float(x) for x in re.findall(r"<#([\d.]+)#>", text))
    max_ok = len(plain) * 0.14 + pauses + 2.5  # TTS sometimes keeps babbling ("Jo, jo, jo!" -> 14 s)
    for attempt in range(3):
        p = predict(v["model"], {"text": text, "voice_id": v["voice_id"], "emotion": v["emotion"],
                                 "language_boost": v["language_boost"][lang], "sample_rate": 44100,
                                 "audio_format": "wav"}, path)
        if probe(path, "a") <= max_ok:
            break
        os.remove(path)
    else:
        raise RuntimeError(f"TTS {lang}/{key} keeps coming out too long (> {max_ok:.1f}s)")
    with lock:
        spent["usd"] += len(text) * TTS_USD_PER_CHAR
        man[f"tts/{lang}/{key}"] = {"chars": len(text), "id": p["id"], "dur": probe(path, "a")}
    save_manifest(man)
    return path


def tasks_for(santa, lang):
    """yield (clip_key, text, shot, prompt)"""
    for k, v in SCRIPT["base"].items():
        if k.startswith("_"):
            continue
        yield k, v[lang], v["shot"], v.get("prompt", TALK_PROMPT)
    for k, v in SCRIPT["achievements"].items():
        if k.startswith("_"):
            continue
        if lang in v:
            yield f"ach_{k}", v[lang], "close", TALK_PROMPT
        else:
            for g in ("m", "f"):
                yield f"ach_{k}_{g}", v[f"{lang}_{g}"], "close", TALK_PROMPT


def render(santa, lang, key, text, shot, prompt, man, budget, dry, force):
    wav = tts(lang, key, text, man, dry)
    if shot == "book":
        return f"{santa}/{lang}/{key}: tts only"
    out_dir = os.path.join(BASE, santa, lang)
    raw = os.path.join(out_dir, f"{key}.mp4")
    norm = os.path.join(out_dir, f"{key}.n.mp4")
    if os.path.exists(norm) and key not in force:
        return None
    if dry:
        return f"{santa}/{lang}/{key}: would render {shot}"
    adur = probe(wav, "a")
    with lock:
        est = (int(adur) + 1) * PRUNA_USD_PER_S
        if spent["usd"] + est > budget:
            return f"{santa}/{lang}/{key}: SKIPPED (budget ${budget} reached)"
        spent["usd"] += est
    os.makedirs(out_dir, exist_ok=True)
    img = os.path.join(BASE, "images", f"{santa}_{shot}.jpg")
    last_err = None
    for attempt in range(3):
        try:
            p = predict("prunaai/p-video-avatar", {"image": data_uri(img), "audio": data_uri(wav), "resolution": "720p",
                                                   "video_prompt": prompt, "negative_prompt": NEG, "seed": 42 + attempt}, raw)
            vd, ad = probe(raw, "v"), probe(raw, "a")
            if vd + 0.05 < adur or ad + 0.1 < adur:  # QA: nothing cut off
                raise RuntimeError(f"QA failed: video {vd}s audio {ad}s < tts {adur}s")
            normalize(raw, norm, ZOOM.get((santa, key), 1.0))
            billed = ((p.get("metrics") or {}).get("billing") or {}).get("video_output_duration_seconds")
            with lock:
                man[f"{santa}/{lang}/{key}"] = {"id": p["id"], "billed_s": billed, "video_s": vd, "tts_s": adur,
                                                 "attempt": attempt + 1, "ts": int(time.time())}
            save_manifest(man)
            return f"{santa}/{lang}/{key}: ok {vd:.1f}s (billed {billed}s)"
        except Exception as e:  # noqa: BLE001
            last_err = e
            time.sleep(3)
    return f"{santa}/{lang}/{key}: FAILED {last_err}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--santas", default=",".join(SCRIPT["santas"]))
    ap.add_argument("--langs", default="en,pt,es")
    ap.add_argument("--budget", type=float, default=30.0, help="max USD to spend in this run")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", default="", help="comma-separated clip keys to re-render")
    ap.add_argument("--renorm", default="", help="comma-separated clip keys to re-normalize from the raw file ($0)")
    a = ap.parse_args()
    man = load_manifest()
    force = set(filter(None, a.force.split(",")))
    renorm = set(filter(None, a.renorm.split(",")))
    if renorm:
        for s_ in a.santas.split(","):
            for l in a.langs.split(","):
                for k in renorm:
                    d = os.path.join(BASE, s_, l)
                    raw, norm = os.path.join(d, f"{k}.mp4"), os.path.join(d, f"{k}.n.mp4")
                    if os.path.exists(raw):
                        normalize(raw, norm, ZOOM.get((s_, k), 1.0))
                        print(f"{s_}/{l}/{k}: re-normalized", flush=True)
        sys.exit(0)
    jobs = [(s, l, *t) for s in a.santas.split(",") for l in a.langs.split(",") for t in tasks_for(s, l)]
    # TTS first, sequentially per (lang,key), so parallel renders never race on the same wav
    seen = set()
    for s, l, k, text, shot, prompt in jobs:
        if (l, k) not in seen:
            seen.add((l, k))
            tts(l, k, text, man, a.dry_run, force)
    print(f"{len(jobs)} clips planned")
    with cf.ThreadPoolExecutor(a.workers) as ex:
        futs = []
        for j in jobs:
            futs.append(ex.submit(render, *j, man, a.budget, a.dry_run, force))
            time.sleep(0.5)
        for f in cf.as_completed(futs):
            r = f.result()
            if r:
                print(r, flush=True)
    print(f"estimated spend this run: ${spent['usd']:.2f}")


if __name__ == "__main__":
    main()
