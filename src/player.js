const NUMBERS = Array.from({ length: 31 }, (_, n) => `n${n}`); // all that script.json has

/** Two <audio> elements: one for clips, one for hold music, so the music carries on where it stopped. */
export class Player {
  #voice = new Audio();
  #music = new Audio();
  #files = new Map();
  #playing = null;
  #live = false;
  #wear = 0;
  #turn = 0;
  lang = 'en';

  constructor({ tracks }) {
    this.tracks = tracks;
    this.#music.loop = true;
    // A real phone call, Siri or taking out headphones pauses the page's sound.
    // Pick it up again when the caller comes back to the page or touches it.
    const resume = () => {
      if (!document.hidden && this.#playing?.paused && !this.#playing.ended) this.#playing.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', resume);
    document.addEventListener('pointerdown', resume);
  }

  /** Must run inside the tap on the call button: phones allow sound only from there. */
  unlock() {
    this.#live = true;
    // The ring unlocks the music too: a whole track now would hold up the first words on a slow connection.
    this.#music.src = this.#voice.src = `audio/${this.lang}/ring.mp3`;
    this.#wear = null; // no track yet, see cue
    this.#music.muted = true;
    this.#music.play().catch(() => {}).then(() => {
      if (this.#playing !== this.#music) this.#music.pause();
      this.#music.muted = false;
    });
    this.#voice.play().catch(() => {});
  }

  set loud(on) { this.#voice.volume = this.#music.volume = on ? 1 : 0.6; } // iPhones ignore this

  /** Fetch clips early so there is no gap between them. The numbers come along: any scene may read them out. */
  prepare(clips, lang = this.lang) { return Promise.all([...clips, ...NUMBERS].map(c => this.load(c, lang))); }

  /** Fetch one clip, once. */
  load(clip, lang = this.lang) {
    const url = `audio/${lang}/${clip}.mp3`;
    if (!this.#files.has(url)) {
      this.#files.set(url, fetch(url, { signal: AbortSignal.timeout(10_000) })
        .then(r => (r.ok ? r.blob() : Promise.reject(new Error(`${r.status} ${url}`))))
        .then(b => URL.createObjectURL(b))
        .catch(() => { this.#files.delete(url); return url; }));
    }
    return this.#files.get(url);
  }

  async play(clip) {
    const turn = ++this.#turn;
    const src = await this.load(clip);
    if (!this.#live || turn !== this.#turn) return; // hung up, or something newer plays by now
    const v = this.#playing = this.#voice;
    await new Promise(done => {
      v.onended = done;
      // A missing clip must not end a call that never ends: wait a second and go on.
      v.onerror = () => { console.warn('no sound for', clip); setTimeout(done, 1000); };
      v.src = src;
      v.play().catch(e => { if (e.name !== 'AbortError') setTimeout(done, 1000); });
    });
  }

  /** wear: 0 = clean, higher = more worn out. */
  music(on, wear = 0) {
    this.#voice.pause();
    if (!on) {
      this.#playing = null;
      return this.#music.pause();
    }
    if (wear !== this.#wear || Math.random() < 0.35) this.#nextTrack(wear);
    this.#playing = this.#music;
    this.#music.play().catch(() => {});
  }

  /** Start fetching the first track, unless a hold already did. */
  cue() { if (this.#live && this.#wear === null) this.#nextTrack(0); }

  #nextTrack(wear) {
    this.#wear = wear;
    const others = this.tracks.filter(t => !this.#music.src.includes(t.file));
    this.#music.src = `audio/music/${others[Math.floor(Math.random() * others.length)].file}${wear ? `-worn${wear}` : ''}.mp3`;
  }

  hush() {
    this.#turn++;
    this.#playing = null;
    this.#voice.pause();
  }

  stop() {
    this.#live = false;
    this.hush();
    this.#music.pause();
    // Without a source, the play button on a headset has nothing to start again.
    for (const a of [this.#voice, this.#music]) { a.removeAttribute('src'); a.load(); }
  }
}
