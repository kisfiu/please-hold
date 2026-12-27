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

## Use your own voice

`tools/render.py --lines` lists what the people say (`--all` adds the robot). Record a clip, save it (the folder stays out of git, so keep a copy) as `recordings/en/<clip>.m4a` and render. The background noise and telephone sound are added for you.

## Set up the renderer

The renderer needs `ffmpeg` on the system. `.cache/` is not in git. It holds a Python 3.13 environment with `kokoro-onnx==0.6.1` and `piper-tts==1.9.2`, the voices in `.cache/models` (`kokoro-v1.0.onnx`, `voices-v1.0.bin` from the kokoro-onnx release `model-files-v1.0`; `hu_HU-{anna,berta,imre}-medium.onnx` with their `.json` from `rhasspy/piper-voices`) and the music in `.cache/music`, named as in `script.json` (`local-forecast.mp3`, `lobby-time.mp3`, `bossa-antigua.mp3`).

## Credits

Music by Kevin MacLeod (incompetech.com): "Local Forecast - Elevator", "Lobby Time", "Bossa Antigua". Licensed under Creative Commons: By Attribution 4.0, https://creativecommons.org/licenses/by/4.0/. Cut down to telephone quality. Voices: Kokoro (Apache 2.0) and Piper anna, berta, imre (CC0).
