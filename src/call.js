import { Director } from './director.js';

const LOWEST = 2; // nobody is ever number one
const HIGHEST = 30; // number clips stop here

/** Short numbers are emergency and help lines somewhere (112, 911, 1830, 116 123), with or without a country code. They never connect. */
export const isEmergency = number => /^(\+\d{1,3}|00\d{1,3}|06)?(\d{1,4}|116\d{3})$/.test(number.replace(/[^\d+]/g, ''));

/** Every clip a list of steps can play, its branches included. */
export const clipsOf = steps => steps.flatMap(s => [s.play ?? [], ...Object.values(s.on ?? {}).map(clipsOf)].flat());

/**
 * One phone call. It only ends when hangUp() is called.
 * number: what was dialled; an emergency number is refused here too, whatever the page does.
 * player: load, play, hush, music, cue, prepare and stop, see player.js; clock: now() and sleep(s), both in seconds.
 */
export class Call {
  #keys = [];
  #wake = () => {};
  #hangUp;
  #gone = new Promise((_, reject) => { this.#hangUp = () => reject(HUNG_UP); });
  #reacted = {};
  #pending = null;
  #holding = false;
  vars = { queue: 7 };
  answeredAt = null;

  constructor({ number, script, player, clock, rng = Math.random, fast = false, only = null, held = 0, onAnswer = () => {} }) {
    if (isEmergency(number)) throw new Error('emergency numbers never connect');
    Object.assign(this, { script, player, clock, rng, fast, only, held, onAnswer });
    this.director = new Director(script.scenes, rng);
    this.#gone.catch(() => {});
  }

  async run() {
    try {
      // The ring comes alone and the music last, or a slow connection shares itself between all of them.
      const opening = this.only || this.player.load('ring').then(() => this.player.prepare(clipsOf(this.script.opening)));
      await this.#play('ring');
      if (!this.only) {
        const hungarian = this.player.prepare(['welcome'], 'hu'); // in case the caller presses 2
        Promise.all([opening, hungarian]).then(() => this.player.cue());
      }
      this.answeredAt = this.clock.now() - this.held;
      this.onAnswer();
      if (this.only) {
        const { steps } = this.script.scenes.find(s => s.id === this.only);
        this.vars.ref = '123456789';
        await this.#steps(steps);
      } else {
        await this.#steps(this.script.opening);
      }
      for (;;) {
        await this.#hold();
        const scene = this.director.next(this.seconds, this.vars);
        if (!scene) continue;
        await this.#perform(scene.steps);
        this.vars[scene.id] = true; // lets a later scene follow on from this one
      }
    } catch (e) {
      if (e !== HUNG_UP) throw e;
    } finally {
      this.player.stop();
    }
  }

  get seconds() { return this.answeredAt === null ? 0 : this.clock.now() - this.answeredAt; }

  hangUp() { this.#hangUp(); }

  press(key) {
    this.#keys.push(key);
    this.#wake();
  }

  /** The caller did something other than press a key: mute, unmute, speaker, away. */
  notice(what) { this.#react(what); }

  #react(name) {
    const { cooldown } = this.script.reactions[name];
    if (this.seconds - (this.#reacted[name] ?? -Infinity) < cooldown) return;
    this.#reacted[name] = this.seconds;
    this.#pending = name;
    if (this.#holding) this.#wake(); // anywhere else it waits its turn, or it would cut a question short
  }

  /** Waits for p, but not past a hang-up, nor past a key press if wakeable. */
  #until(p, wakeable = false) {
    const woken = wakeable ? [new Promise(r => { this.#wake = r; })] : [];
    return Promise.race([p, this.#gone, ...woken]);
  }

  /** Hold music, until its time is up or something needs a reaction. It is still playing when this returns. */
  async #hold() {
    this.#keys = [];
    const end = this.clock.now() + (this.fast ? 4 : 20 + this.rng() * 70);
    // the longer you hold, the more worn out the music
    this.player.music(true, this.script.wear.filter(from => this.seconds >= from).length);
    this.#holding = true;
    while (this.clock.now() < end && !this.#pending) {
      await this.#until(this.clock.sleep(end - this.clock.now()), true);
      const key = this.#keys.pop();
      if (key) this.#react(key === '0' ? 'zero' : 'keys');
    }
    this.#holding = false;
    if (!this.#pending) return;
    const { steps } = this.script.reactions[this.#pending];
    this.#pending = null;
    await this.#perform(steps);
    await this.#hold();
  }

  /** The music goes on until the clips are here, so a slow connection sounds like more holding. */
  async #perform(steps) {
    await this.#until(this.player.prepare(clipsOf(steps)));
    this.player.music(false);
    await this.#steps(steps);
  }

  async #play(clip, bargeIn = false) {
    await this.#until(this.player.play(clip), bargeIn);
    if (this.#keys.length && bargeIn) this.player.hush();
  }

  async #steps(steps) {
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (step.play) {
        const asksNext = !!steps[i + 1]?.ask;
        this.#keys = [];
        await this.#play(step.play, asksNext);
      } else if (step.gap) {
        await this.#until(this.clock.sleep(step.gap));
      } else if (step.number) {
        await this.#play(`n${this.vars[step.number]}`);
      } else if (step.digits) {
        for (const d of this.vars[step.digits]) if (d >= '0' && d <= '9') await this.#play(`n${d}`);
      } else if (step.queue) {
        const [from, to] = step.queue;
        const moved = this.vars.queue + from + Math.floor(this.rng() * (to - from + 1));
        this.vars.queue = Math.min(HIGHEST, Math.max(LOWEST, moved));
      } else if (step.roll) {
        const [name, from, to] = step.roll;
        this.vars[name] = from + Math.floor(this.rng() * (to - from + 1));
      } else if (step.lang) {
        this.player.lang = step.lang;
      } else if (step.newRef) {
        this.vars.ref = Array.from({ length: 9 }, () => Math.floor(this.rng() * 10)).join('');
      } else if (step.ask) {
        if (await this.#ask(step) === 'again') i -= 2;
      } else if (step.again) {
        return 'again';
      }
    }
  }

  async #ask({ ask: { n, wait, match }, on }) {
    let typed = '';
    while (typed.length < n) {
      if (!this.#keys.length) await this.#until(this.clock.sleep(wait), true);
      const key = this.#keys.shift();
      if (!key || key === '#') break;
      typed += key;
    }
    this.vars.typed = typed;
    const answer = !typed ? on.silent : match && typed === this.vars[match] ? on.match : on[typed] ?? on.else;
    return answer && this.#steps(answer);
  }
}

const HUNG_UP = Symbol('hung up');
