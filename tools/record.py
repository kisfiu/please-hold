"""Record the people's lines with the microphone: .cache/venv/bin/python tools/record.py, then http://localhost:5085"""
import json
import tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import render

PORT = 5085
HOSTS = {f"localhost:{PORT}", f"127.0.0.1:{PORT}"}
PAGE = Path(__file__).with_name("record.html")
KINDS = {"audio/webm": ".webm", "audio/ogg": ".ogg", "audio/mp4": ".m4a"}
CLIPS = render.SCRIPT["clips"]


def todo():
    says = {lang: render.take_texts(lang) for lang in ("en", "hu")}

    def done(lang, name, n, p):  # a line that changed after it was recorded is open again
        return bool(render.recording(lang, name, n)) and says[lang].get(f"{name}-{n}", p[lang]) == p[lang]

    return [{"clip": name, "n": n, "voice": p["voice"], "text": {lang: p[lang] for lang in ("en", "hu")},
             "done": {lang: done(lang, name, n, p) for lang in ("en", "hu")}}
            for name, clip in CLIPS.items() for n, p in render.lines(clip) if p["voice"] not in render.ROBOTS]


LINES = {(x["clip"], str(x["n"])): x["text"] for x in todo()}


class Handler(BaseHTTPRequestHandler):
    def answer(self, body, kind="application/json", status=200):
        body = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def route(self):
        """The path as (what, lang, clip, n), or None if it is not one of ours."""
        what, lang, clip, n, *_ = [*self.path.split("?")[0].strip("/").split("/"), "", "", ""]
        known = lang in ("en", "hu") and ((clip, n) in LINES or what == "scene" and clip in CLIPS)
        return (what, lang, clip, n) if known else None

    def do_GET(self):
        if self.headers.get("Host") not in HOSTS:  # another site's name pointed at this computer
            return self.answer("no", status=403)
        if self.path.split("?")[0] == "/":
            return self.answer(PAGE.read_bytes(), "text/html; charset=utf-8")
        if self.path == "/lines":
            return self.answer(todo())
        match self.route():
            case ("take", lang, clip, n) if take := render.recording(lang, clip, n):
                return self.answer(take.read_bytes(), {v: k for k, v in KINDS.items()}.get(take.suffix, "audio/mpeg"))
            case ("scene", lang, name, _):
                clip = CLIPS[name]
                with tempfile.TemporaryDirectory() as folder:
                    out = Path(folder) / "scene.mp3"
                    render.encode(render.clip_audio(lang, name, clip), out, render.FX[clip.get("fx")])
                    return self.answer(out.read_bytes(), "audio/mpeg")
        self.answer("not found", status=404)

    def do_POST(self):
        size = int(self.headers.get("Content-Length") or 0)
        kind = KINDS.get((self.headers.get("Content-Type") or "").split(";")[0])
        origin = (self.headers.get("Origin") or "").removeprefix("http://")
        where = self.route()
        if self.headers.get("Host") not in HOSTS or origin not in HOSTS or not where or where[0] != "take" or not kind or not 0 < size < 20_000_000:
            self.close_connection = True
            return self.answer("no", status=403)
        _, lang, clip, n = where
        folder = render.ROOT / "recordings" / lang
        folder.mkdir(parents=True, exist_ok=True)
        part = folder / f"{clip}-{n}.part"
        part.write_bytes(self.rfile.read(size))
        try:
            seconds = len(render.take_audio(part)) / render.SR
        except render.subprocess.CalledProcessError:
            seconds = 0
        if seconds < 0.25:  # keep the take from before, if there is one
            part.unlink()
            return self.answer({"problem": "I heard nothing. Is the right microphone on?"}, status=422)
        for old in folder.glob(f"{clip}-{n}.*"):
            if old != part:
                old.unlink()
        part.rename(folder / f"{clip}-{n}{kind}")
        render.take_texts(lang, {f"{clip}-{n}": LINES[clip, n][lang]})
        self.answer({"seconds": round(seconds, 1)})

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    print(f"Open http://localhost:{PORT} in Chrome. Ctrl+C stops it; recordings are saved one by one.")
    try:
        ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
    except KeyboardInterrupt:
        pass
