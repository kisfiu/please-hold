// Picks what happens next. Pure: same rng and clock in, same scenes out.
export class Director {
  #last = new Map();
  #lastKind = null;

  constructor(scenes, rng = Math.random) {
    this.scenes = scenes;
    this.rng = rng;
  }

  /** now = seconds into the call; vars = what the caller has been given so far. Null means: more music. */
  next(now, vars = {}) {
    const ready = this.scenes.filter(s =>
      now >= s.minAt &&
      now - (this.#last.get(s.id) ?? -Infinity) >= s.cooldown &&
      (!s.needs || vars[s.needs]) &&
      s.kind !== this.#lastKind);
    let roll = this.rng() * ready.reduce((sum, s) => sum + s.weight, 0);
    const scene = ready.find(s => (roll -= s.weight) < 0) ?? null;
    if (scene) {
      this.#last.set(scene.id, now);
      this.#lastKind = scene.kind;
    }
    return scene;
  }
}
