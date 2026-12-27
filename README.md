# Please Hold

A joke page that looks like a phone. Dial a number and you reach Half Landing Lifts, an invented lift company that keeps you on hold until you give up. Short emergency and service numbers, like 112, never connect. It calls nobody and sends nothing anywhere.

## Run

```bash
npm start      # http://localhost:5086
npm test
```

Handy while writing: `?fast` cuts the hold music to 4 seconds, `?scene=martin-1` starts with that scene. `?lang=hu` makes that scene Hungarian. `?held=25` starts 25 minutes into the call, to hear the worn-out music. They combine: `?fast&scene=menu&lang=hu`.

## Change what it says

Everything is in `script.json`:

- `clips`: the lines, with who says them, pauses, sounds and background (`bed`).
- `scenes`: what can happen, how often (`weight`), from which second (`minAt`), and how long before it may return (`cooldown`, seconds).
- `reactions`: answers to Mute, the speaker, looking away, 0 and other keys.
- `wear`: after how many seconds the music sounds worn, and very worn.

Then render the sound; only changed lines are made again:

```bash
.cache/venv/bin/python tools/render.py
```

`npm test` fails if you forget this, or if the code for a phone number in `phone/` is out of date (`node phone/build.js`).

## Use your own voice

```bash
.cache/venv/bin/python tools/record.py      # http://localhost:5085, only on this computer
```

Pick a language and a character, press Space, say the line, press Space again. "Hear the scene" plays it with the other voices, the background noise and the telephone sound. Lines without a recording keep the computer voice. `?redo=martin-1-2,dinner-1-9` shows only those lines. Then run `tools/render.py`. It stops if a line has changed since it was recorded, and says which.

The recordings are in `recordings/`, which stays out of git, so keep a copy. The finished sound is public: use other people's voices only if they agree.

## Set up the renderer

The renderer needs `ffmpeg` on the system. `.cache/` is not in git. It holds a Python 3.13 environment with `kokoro-onnx==0.6.1` and `piper-tts==1.9.2`, the voices in `.cache/models` (`kokoro-v1.0.onnx`, `voices-v1.0.bin` from the kokoro-onnx release `model-files-v1.0`; `hu_HU-{anna,berta,imre}-medium.onnx` with their `.json` from `rhasspy/piper-voices`) and the music in `.cache/music`, named as in `script.json` (`local-forecast.mp3`, `lobby-time.mp3`, `bossa-antigua.mp3`).

## Credits

Music by Kevin MacLeod (incompetech.com): "Local Forecast - Elevator", "Lobby Time", "Bossa Antigua". Licensed under Creative Commons: By Attribution 4.0, https://creativecommons.org/licenses/by/4.0/. Cut down to telephone quality. Computer voices: Kokoro (Apache 2.0) and Piper anna, berta, imre (CC0). The other voices are recorded.
