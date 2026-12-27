"""Turn script.json into audio/<lang>/<clip>.mp3 and audio/music/<track>.mp3.

    .cache/venv/bin/python tools/render.py            render what changed
    .cache/venv/bin/python tools/render.py --lines    print every line, to read and correct

A file recordings/<lang>/<clip>-<n>.<any sound format> replaces the computer voice in line n of that clip.
tools/record.py makes them. recordings/<lang>/lines.json keeps what each take says, see check_takes().
"""
import hashlib
import json
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from functools import cache
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache"
SR = 24000
ROBOTS = {"robot", "lift", "nora", "nora2"}
SCRIPT = json.loads((ROOT / "script.json").read_text())
MADE_FROM = ("music", "wear", "voices", "numbers", "clips")  # the parts of the script that change the sound


# ---------- voices ----------
@cache
def kokoro():
    from kokoro_onnx import Kokoro
    return Kokoro(str(CACHE / "models/kokoro-v1.0.onnx"), str(CACHE / "models/voices-v1.0.bin"))


@cache
def piper(name):
    from piper_tts import PiperVoice
    return PiperVoice.load(str(CACHE / f"models/hu_HU-{name}-medium.onnx"))


def speech_path(lang, voice, text):
    key = hashlib.sha1(json.dumps([lang, SCRIPT["voices"][voice][lang], text]).encode()).hexdigest()
    return CACHE / "speech2" / f"{key}.npy"


def speak(lang, voice, text):
    name, speed, pitch = SCRIPT["voices"][voice][lang]
    path = speech_path(lang, voice, text)
    if not path.exists():
        path.parent.mkdir(exist_ok=True)
        pace = speed / pitch  # playing it faster raises the pitch and gives the speed back
        if lang == "en":
            audio, sr = kokoro().create(text, voice=name, speed=pace, lang="en-gb" if name[0] == "b" else "en-us")
        else:
            from piper_tts import SynthesisConfig
            chunks = list(piper(name).synthesize(text, SynthesisConfig(length_scale=1 / pace)))
            audio, sr = np.concatenate([c.audio_float_array for c in chunks]), chunks[0].sample_rate
        audio = resample(np.asarray(audio, dtype=np.float32), sr * pitch)
        np.save(path, audio / (loudness(audio) or 1) * 0.12)
    return np.load(path)


def resample(x, sr):
    if sr == SR:
        return x
    n = int(len(x) * SR / sr)
    return np.interp(np.arange(n) * sr / SR, np.arange(len(x)), x).astype(np.float32)


def loudness(x):
    """RMS of the parts that are not silence."""
    loud = x[np.abs(x) > 0.02]
    return float(np.sqrt(np.mean(loud**2))) if len(loud) else 0.0


# ---------- made-up sounds ----------
def t(seconds):
    return np.arange(int(seconds * SR)) / SR


def tone(freqs, seconds, decay=0.0):
    x = sum(np.sin(2 * np.pi * f * t(seconds)) for f in freqs) / len(freqs)
    return x * np.exp(-decay * t(seconds))


def silence(seconds):
    return np.zeros(int(seconds * SR))


def key_tap(rng):
    x = rng.normal(size=int(0.018 * SR)) * np.exp(-260 * t(0.018))
    return x * rng.uniform(0.15, 0.4)


def clink(rng):
    base = rng.uniform(1900, 3100)
    return tone([base, base * 1.51, base * 2.27], 0.35, rng.uniform(14, 30)) * rng.uniform(0.05, 0.16)


def footsteps(seconds):
    rng = np.random.default_rng(9)
    out = silence(seconds)
    for at in np.arange(0.1, seconds - 0.3, 0.55):
        thump = lowpass(rng.normal(size=int(0.16 * SR)), 260) * np.exp(-34 * t(0.16)) * rng.uniform(1.6, 2.2)
        i = int(at * SR)
        out[i:i + len(thump)] += thump
    return out


def scatter(make, seconds, per_second, seed):
    rng = np.random.default_rng(seed)
    out = silence(seconds)
    for at in rng.uniform(0, seconds - 0.5, int(seconds * per_second)):
        x, i = make(rng), int(at * SR)
        out[i:i + len(x)] += x
    return out


@cache
def sfx(name):
    rng = np.random.default_rng(7)
    if name == "ring":  # European ringing tone
        return np.concatenate([silence(0.8), tone([425], 1.2), silence(2.6), tone([425], 1.2), silence(1.2)]) * 0.12
    if name == "ding":
        return tone([1318, 2637], 1.3, 4) * 0.35
    if name == "click":
        x = rng.normal(size=int(0.05 * SR)) * np.exp(-90 * t(0.05)) * 0.35
        return np.concatenate([x, silence(0.06), x * 0.4])
    if name == "typing":
        return scatter(key_tap, 2.6, 7, 11)
    if name == "steps":
        return np.concatenate([silence(0.4), footsteps(5), silence(0.3)])
    if name == "bleat":  # a goat: a buzzing voice that shakes, through a mouth shaped like "eh"
        s = t(1.1)
        shake = np.sin(2 * np.pi * 8.5 * s)
        buzz = 2 * (np.cumsum(330 * (1 + 0.05 * shake - 0.12 * s)) / SR % 1) - 1
        spec, f = np.fft.rfft(buzz + rng.normal(size=len(s)) * 0.15), np.fft.rfftfreq(len(s), 1 / SR)
        mouth = sum(a / (1 + ((f - hz) / 130) ** 2) for hz, a in ((620, 1), (1750, 0.7), (2600, 0.35)))
        x = np.fft.irfft(spec * mouth, len(s)) * (0.65 + 0.35 * shake) * np.minimum(1, np.minimum(s / 0.06, (1.1 - s) / 0.25))
        return x / np.abs(x).max() * 0.35
    if name == "busy":  # European engaged tone
        return np.concatenate([tone([425], 0.4), silence(0.4)] * 4) * 0.12
    raise KeyError(name)


@cache
def murmur(lang):
    """Several people talking at once, too far away to follow."""
    rng = np.random.default_rng(3)
    out = silence(24)
    lines = [(v, p[lang]) for c in SCRIPT["clips"].values() for p in c["parts"]
             if (v := p.get("voice")) and v not in ROBOTS and lang in p]
    for at in np.arange(0, 22, 0.8):
        voice, text = lines[rng.integers(len(lines))]
        x = speak(lang, voice, text)[: 24 * SR - int(at * SR)]
        out[int(at * SR):int(at * SR) + len(x)] += x * rng.uniform(0.3, 0.8)
    return lowpass(out, 900)


@cache
def bed(name, lang):
    rng = np.random.default_rng(5)
    room = lowpass(rng.normal(size=24 * SR), 400) * 0.05
    if name == "office":
        return room + murmur(lang) * 0.22 + scatter(key_tap, 24, 3, 1) * 0.3
    if name == "dinner":
        return room * 0.7 + scatter(clink, 24, 1.1, 2) * 0.8
    if name == "shaft":  # a lift that is switched on and going nowhere
        return room + tone([50, 100, 151], 24) * 0.06
    if name == "pocket":
        cloth = lowpass(rng.normal(size=24 * SR), 1200) * (0.05 + 0.09 * np.sin(2 * np.pi * 0.9 * t(24)) ** 8)
        return cloth + footsteps(24) * 0.7
    raise KeyError(name)


def lowpass(x, hz):
    spec = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(spec / (1 + (f / hz) ** 4), len(x))


# ---------- clips ----------
def decode(path, filters="anull"):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-af", filters, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32)


def encode(x, path, filters):
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-af", filters,
                    "-ar", "16000", "-c:a", "libmp3lame", "-b:a", "32k", str(path)],
                   input=np.asarray(x, np.float32).tobytes(), check=True)


PHONE = "highpass=f=300,lowpass=f=3400"
FX = {
    None: f"{PHONE},volume=1.6,alimiter=limit=0.9:level=0",
    "muffled": "lowpass=f=520,lowpass=f=700,highpass=f=120,volume=1.9,alimiter=limit=0.9:level=0",
    "lift": f"aecho=0.8:0.6:31|67:0.45|0.3,{PHONE},volume=3.4,alimiter=limit=0.9:level=0",
    "table": "aecho=0.8:0.5:23|41:0.25|0.18,highpass=f=250,lowpass=f=1500,volume=3.2,alimiter=limit=0.9:level=0",
}


def recording(lang, clip, n):
    return next((p for p in (ROOT / "recordings" / lang).glob(f"{clip}-{n}.*") if p.suffix != ".part"), None)


def lines(clip):
    """(number, part) of everything that is said in a clip."""
    return list(enumerate((p for p in clip["parts"] if "voice" in p), 1))


def take_texts(lang, new=None):
    """What each take of this language says, {"carol-1-2": text}, after adding the new ones."""
    path = ROOT / "recordings" / lang / "lines.json"
    texts = json.loads(path.read_text()) if path.exists() else {}
    if new:
        texts |= new
        path.write_text(json.dumps(texts, ensure_ascii=False, indent=1, sort_keys=True))
    return texts


def check_takes():
    """Stop if a line has changed since it was recorded: the old take would go out as the new line."""
    wrong = []
    for lang in SCRIPT["numbers"]:
        now = {f"{name}-{n}": p[lang] for name, clip in SCRIPT["clips"].items() for n, p in lines(clip) if recording(lang, name, n)}
        texts = take_texts(lang)
        wrong += [f"\n{lang}/{take}\n  recorded: {texts[take]}\n  now:      {text}" for take, text in now.items() if texts.get(take, text) != text]
        take_texts(lang, {take: text for take, text in now.items() if take not in texts})  # put there by hand: it says the line of today
    if wrong:
        sys.exit("These lines have changed since they were recorded:" + "".join(wrong) + "\n\nRecord them again with tools/record.py. "
                 "If a take is still right, or you moved it to its new number, delete its line in recordings/<lang>/lines.json.")


def take_audio(path):
    """A recording as loud as the computer voices, without the silence and the key clicks around it."""
    x = decode(path, "highpass=f=80,afftdn=nr=10")
    x = x / (loudness(x) or 1) * 0.12
    frame = SR // 50
    level = np.sqrt((x[:len(x) // frame * frame].reshape(-1, frame) ** 2).mean(axis=1))
    loud = np.flatnonzero(level > 0.04)
    if not len(loud):
        return x[:0]
    # From the first and last loud moment, take in the softer sounds joined to them. A click stands apart.
    soft = np.flatnonzero(level > 0.006)
    first, last = loud[0], loud[-1]
    for i in soft[soft < first][::-1]:
        if first - i <= 4:
            first = i
    for i in soft[soft > last]:
        if i - last <= 6:
            last = i
    x = x[max(0, first - 2) * frame:(last + 3) * frame].copy()
    fade = np.linspace(0, 1, frame // 2)
    x[:len(fade)] *= fade
    x[-len(fade):] *= fade[::-1]
    return x


def clip_audio(lang, name, clip):
    takes = {id(p): take for n, p in lines(clip) if (take := recording(lang, name, n))}
    x = np.concatenate([
        silence(p["gap"]) if "gap" in p else sfx(p["sfx"]) if "sfx" in p
        else take_audio(takes[id(p)]) if id(p) in takes
        else speak(p.get("lang", lang), p["voice"], p[p.get("lang", lang)])
        for p in clip["parts"]])
    if "bed" in clip:
        x = x + np.resize(bed(clip["bed"], lang), len(x))
    return x


def spoken():
    """Every (language, voice, text) the clips need."""
    for lang, words in SCRIPT["numbers"].items():
        yield from ((lang, "robot", w) for w in words)
        for clip in SCRIPT["clips"].values():
            if clip.get("only", lang) == lang:
                yield from ((p.get("lang", lang), p["voice"], p[p.get("lang", lang)]) for p in clip["parts"] if "voice" in p)


def is_ready(lang, clip):
    return all("voice" not in p or p.get("lang", lang) in p for p in clip["parts"])


def jobs():
    code = Path(__file__).read_text()
    for lang, words in SCRIPT["numbers"].items():
        clips = SCRIPT["clips"] | {f"n{i}": {"parts": [{"voice": "robot", lang: w}]} for i, w in enumerate(words)}
        for name, clip in clips.items():
            if clip.get("only", lang) != lang:
                continue
            if not is_ready(lang, clip):
                sys.exit(f"{name}: a line has no {lang} text")
            takes = [str(p) + str(p.stat().st_mtime) for n, _ in lines(clip) if (p := recording(lang, name, n))]
            stamp = json.dumps([clip, SCRIPT["voices"], code, takes])
            yield f"{lang}/{name}", hashlib.sha1(stamp.encode()).hexdigest(), lambda out, a=(lang, name, clip): encode(
                clip_audio(*a), out, FX[a[2].get("fx")])
    for track in SCRIPT["music"]:
        stamp = json.dumps([track, code])
        for wear in range(len(SCRIPT["wear"]) + 1):
            yield (f"music/{track['file']}" + (f"-worn{wear}" if wear else ""), hashlib.sha1(stamp.encode()).hexdigest(),
                   lambda out, f=track["file"], w=wear: music(f, w, out))


def music(name, wear, out):
    x = elise() if name == "elise" else decode(CACHE / "music" / f"{name}.mp3")
    x = x / (loudness(x) or 1) * 0.1
    if wear:
        x = worn(x[:90 * SR], wear)
    encode(x, out, f"{PHONE},loudnorm=I=-21:TP=-2")


def worn(x, wear):
    """A tape that has been played too often: slow, wobbly, crackling, and from level 2 on it gets stuck."""
    rng = np.random.default_rng(wear)
    s = t(len(x) / SR)
    slow, wobble = (0.97, 0.004) if wear == 1 else (0.88, 0.014)
    at = np.cumsum((slow + wobble * np.sin(2 * np.pi * 0.55 * s) + wobble / 2 * np.sin(2 * np.pi * 3.1 * s)))
    x = np.interp(at[at < len(x)], np.arange(len(x)), x)
    x = x + scatter(key_tap, len(x) / SR, 2.5 * wear, wear)[:len(x)] * 0.25 * wear
    if wear < 2:
        return x
    out = []
    for piece in np.array_split(x, 12):
        cut = int(rng.uniform(0.3, 0.9) * len(piece))
        groove = piece[cut - int(rng.uniform(0.25, 0.5) * SR):cut]
        out += [piece[:cut], *[groove] * int(rng.integers(3, 8)), silence(rng.uniform(0, 0.7)), piece[cut:]]
    return np.concatenate(out)


def elise():
    """The first nine notes on a cheap beeper. It never reaches the tenth."""
    names = {"E": 659.26, "D#": 622.25, "B": 493.88, "D": 587.33, "C": 523.25, "A": 440.0}
    phrase = []
    for i, n in enumerate("E D# E D# E B D C A".split()):
        length = 0.9 if i == 8 else 0.24
        phrase += [np.sign(tone([names[n]], length)) * np.exp(-3 * t(length)) * 0.2]
    return np.concatenate((phrase + [silence(0.5)]) * 14)


def main():
    if "--lines" in sys.argv:
        for name, clip in SCRIPT["clips"].items():
            for n, p in lines(clip):
                print(f"\n{name}-{n}  {p['voice']}", *(f"\n    {lang}: {p[lang]}" for lang in ("en", "hu") if lang in p), sep="")
        return
    check_takes()
    seen_path = CACHE / "rendered.json"
    seen = json.loads(seen_path.read_text()) if seen_path.exists() else {}
    todo = [(key, stamp, make) for key, stamp, make in jobs()
            if seen.get(key) != stamp or not (ROOT / f"audio/{key}.mp3").exists()]
    # Forget them first: a render that stops halfway leaves some of them new and some old.
    seen_path.write_text(json.dumps({key: stamp for key, stamp in seen.items() if key not in {key for key, *_ in todo}}))
    # The voice engines are not safe to share between threads, so each gets its own process.
    missing = [line for line in dict.fromkeys(spoken()) if not speech_path(*line).exists()]
    with ProcessPoolExecutor(4) as pool:
        list(pool.map(speak, *zip(*missing), chunksize=4) if missing else [])
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda j: j[2](ROOT / f"audio/{j[0]}.mp3"), todo))
    seen_path.write_text(json.dumps(seen | {key: stamp for key, stamp, _ in todo}))
    # npm test compares this with script.json, to notice a forgotten render
    (ROOT / "audio/made-from.json").write_text(json.dumps({k: SCRIPT[k] for k in MADE_FROM}, ensure_ascii=False))
    print(f"rendered {len(todo)} files")


if __name__ == "__main__":
    main()
