import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Call, clipsOf, isEmergency } from '../src/call.js';

const script = JSON.parse(readFileSync(new URL('../script.json', import.meta.url)));
const audio = name => new URL(`../audio/${name}.mp3`, import.meta.url);

/** Same numbers every run. */
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32;
  };
}

/**
 * Runs a call in made-up time, events in order. `caller(clip, call, now)` acts when a clip starts, and with '♪' when music does.
 * `at` = [[second, action(call)]].
 */
async function simulate({ hours = 1, seed = 1, caller = () => {}, at = [], load = 0 } = {}) {
  let now = 0;
  let over = false;
  const queue = [];
  const sleep = s => new Promise(done => { queue.push({ at: now + s, done }); });
  const played = [];
  const player = {
    lang: 'en', wear: [], hushed: 0, prepared: [], musicOn: false,
    play(clip) {
      assert.ok(!this.musicOn, `music under ${clip}`);
      played.push({ clip, now });
      caller(clip, call, now);
      return sleep(6);
    },
    music(on, wear) { this.musicOn = on; if (on) { this.wear.push([now, wear]); caller('♪', call, now); } },
    hush() { this.hushed++; },
    stop() { this.stopped = now; },
    load: () => sleep(load),
    cue() {},
    prepare(clips, lang = this.lang) { this.prepared.push(...clips.map(c => `${lang}/${c}`)); return sleep(load); },
  };
  const call = new Call({ number: '5551234', script, player, clock: { now: () => now, sleep }, rng: seeded(seed) });
  for (const [s, act] of [...at, [hours * 3600, c => c.hangUp()]]) queue.push({ at: s, done: () => act(call) });
  const running = call.run().finally(() => { over = true; });
  while (!over) {
    const next = queue.reduce((a, e, i) => (e.at < queue[a].at ? i : a), 0);
    const [event] = queue.splice(next, 1);
    now = event.at;
    event.done();
    await new Promise(setImmediate);
  }
  await running;
  return { played, call, now, player, clips: played.map(p => p.clip) };
}

const allSteps = [script.opening, ...script.scenes.map(s => s.steps), ...Object.values(script.reactions).map(r => r.steps)];

test('a call of 24 hours never ends by itself, and plays every scene within its cooldown rules', async () => {
  const { played, now, player } = await simulate({ hours: 24 });
  assert.ok(now >= 24 * 3600);
  assert.equal(player.stopped, now);
  for (const scene of script.scenes) {
    // a clip only this scene plays; ringing, for one, is shared
    const own = clipsOf(scene.steps).find(c => allSteps.filter(steps => clipsOf(steps).includes(c)).length === 1);
    const at = played.filter(p => p.clip === own).map(p => p.now);
    assert.ok(at.length > (scene.cooldown > 86400 ? 0 : 5), `${scene.id} played ${at.length} times`);
    at.slice(1).forEach((t, i) => assert.ok(t - at[i] >= scene.cooldown - 60, `${scene.id} came back after ${t - at[i]} s`));
  }
});

test('something happens at least every 6 minutes', async () => {
  const { played } = await simulate({ hours: 24 });
  played.slice(1).forEach((p, i) => assert.ok(p.now - played[i].now < 360, `quiet for ${p.now - played[i].now} s`));
});

test('nobody ever gets to be number one, and every queue number has a clip', async () => {
  for (let seed = 1; seed < 20; seed++) {
    const { clips } = await simulate({ hours: 3, seed });
    const spoken = clips.filter((c, i) => /^n\d+$/.test(c) && clips[i + 1] === 'queue-tail').map(c => +c.slice(1));
    assert.ok(spoken.length);
    for (const n of spoken) assert.ok(n >= 2 && n < script.numbers.en.length, `number ${n}`);
  }
});

test('typing the right reference number does not help', async () => {
  const type = (clip, call) => { if (clip === 'ref-ask') [...call.vars.ref].forEach(d => call.press(d)); };
  const { clips } = await simulate({ hours: 6, caller: type });
  assert.ok(clips.includes('ref-right'));
  assert.ok(!clips.includes('ref-wrong'));
});

test('a wrong reference number is read back', async () => {
  const { clips } = await simulate({ hours: 6, caller: (clip, call) => { if (clip === 'ref-ask') [...'447#'].forEach(d => call.press(d)); } });
  const i = clips.indexOf('typed');
  assert.deepEqual(clips.slice(i, i + 5), ['typed', 'n4', 'n4', 'n7', 'ref-wrong']);
});

test('menu: 9 reads it again, 4 asks for a floor, nothing is respected', async () => {
  const answers = ['9', '4', null];
  const caller = (clip, call) => {
    if (clip === 'menu-list') { const a = answers.shift(); if (a) call.press(a); }
    if (clip === 'menu-inside') call.press('6');
  };
  const { clips } = await simulate({ hours: 6, caller });
  const i = clips.indexOf('menu-list');
  assert.deepEqual(clips.slice(i, i + 6), ['menu-list', 'menu-list', 'menu-inside', 'menu-inside-go', 'n6', 'menu-inside-end']);
  assert.ok(clips.includes('menu-silent'));
});

test('a caller who presses anything, or nothing, gets to hear every clip', async () => {
  const heard = new Set();
  for (const seed of [1, 2, 3]) {
    const random = seeded(seed + 100);
    const caller = (clip, call) => {
      if (!/-(ask|yes|list|inside|how|pressed)$/.test(clip) || random() < 0.3) return;
      for (let n = 1 + Math.floor(random() * 3); n--;) call.press('123456789#'[Math.floor(random() * 10)]);
    };
    for (const clip of (await simulate({ hours: 24, seed, caller })).clips) heard.add(clip);
  }
  const missed = script.scenes.flatMap(s => clipsOf(s.steps)).filter(c => !heard.has(c) && c !== 'ref-right');
  assert.deepEqual(missed, []);
});

test('the ring is fetched alone, then the opening, then Hungarian, then the music', async () => {
  const asked = [];
  const arrive = {};
  const wait = name => { asked.push(name); return new Promise(done => { arrive[name] = done; }); };
  const player = {
    load: wait,
    prepare: (clips, lang = 'en') => wait(lang),
    play: clip => new Promise(done => { arrive[`end of ${clip}`] = done; }),
    cue: () => { asked.push('music'); },
    stop() {},
  };
  const call = new Call({ number: '5551234', script, player, clock: { now: () => 0 } });
  const running = call.run();
  for (const [name, expected] of [
    ['ring', ['ring', 'en']],
    ['end of ring', ['ring', 'en', 'hu']],
    ['hu', ['ring', 'en', 'hu']],
    ['en', ['ring', 'en', 'hu', 'music']],
  ]) {
    arrive[name]();
    await new Promise(setImmediate);
    assert.deepEqual(asked, expected);
  }
  call.hangUp();
  await running;
});

test('mute gets an answer', async () => {
  const { clips } = await simulate({ caller: (clip, call) => { if (clip === 'welcome') call.notice('mute'); } });
  assert.equal(clips[clips.indexOf('welcome') + 1], 'react-mute');
});

test('2 switches the whole call to Hungarian, and nothing English-only plays after that', async () => {
  const { clips, player } = await simulate({ hours: 6, caller: (clip, call) => { if (clip === 'lang') call.press('2'); } });
  assert.equal(player.lang, 'hu');
  assert.ok(player.prepared.includes('hu/welcome'), 'or there is a silence after pressing 2');
  assert.deepEqual(clips.slice(2).filter(c => script.clips[c]?.only), []);
});

test('a story goes in order: part 2 never before part 1', async () => {
  for (let seed = 1; seed < 20; seed++) {
    const { clips } = await simulate({ hours: 3, seed });
    for (const [a, b] of [['martin-1', 'martin-2'], ['martin-2', 'martin-3'], ['carol-1', 'carol-2'], ['dinner-1', 'dinner-2'], ['nora-1-ask', 'nora-2-ask'], ['nora-1-ask', 'handover'], ['nora-2-ask', 'goat-man'], ['records-1-ask', 'records-2']]) {
      if (clips.includes(b)) assert.ok(clips.includes(a) && clips.indexOf(a) < clips.indexOf(b), `${a} before ${b}, seed ${seed}`);
    }
  }
});

test('the music wears out, and never recovers', async () => {
  const { player } = await simulate({ hours: 1 });
  const levels = player.wear.map(([, w]) => w);
  assert.deepEqual([...new Set(levels)], [0, 1, 2]);
  assert.deepEqual(levels, [...levels].sort());
  assert.ok(player.wear.find(([, w]) => w === 1)[0] >= script.wear[0]);
});

test('every reaction can be set off and answers once, not every time', async () => {
  for (const what of ['mute', 'unmute', 'speaker', 'away']) {
    const { clips } = await simulate({ hours: 0.1, caller: (clip, call, now) => { if (now < 100) call.notice(what); } });
    assert.equal(clips.filter(c => c === `react-${what}`).length, 1, what);
  }
});

test('keys during the music get an answer, 0 costs places', async () => {
  for (const [key, answer] of [['0', 'react-zero'], ['5', 'react-keys']]) {
    const { clips } = await simulate({ hours: 0.1, at: [[45, call => call.press(key)]] }); // music from second 32 to at least 52
    assert.ok(clips.includes(answer), key);
  }
});

test('Speaker during a question does not cut the question or its waiting time short', async () => {
  const { played } = await simulate({ hours: 0.1, at: [[7, call => call.notice('speaker')], [14, call => call.notice('mute')]] });
  const when = clip => played.find(p => p.clip === clip)?.now;
  assert.equal(when('lang'), 6);
  assert.equal(when('lang-silent'), 6 + 6 + 7);
  assert.ok(played.some(p => p.clip === 'react-mute'));
});

test('a key pressed during a question silences the question', async () => {
  const { player, played } = await simulate({ hours: 0.1, at: [[7, call => call.press('1')]] });
  assert.equal(player.hushed, 1);
  assert.equal(played.find(p => p.clip === 'welcome').now, 7.5);
});

test('hanging up at any moment stops at once and nothing plays after it', async () => {
  for (let s = 1; s < 600; s += 2.3) {
    const { played, player, now } = await simulate({ at: [[s, call => call.hangUp()]], load: 3 });
    assert.equal(now, s);
    assert.equal(player.stopped, s);
    assert.ok(played.every(p => p.now <= s));
  }
});

test('emergency and other short numbers never connect', () => {
  for (const n of ['112', '104', '105', '107', '911', '999', '1830', '+36112', '+36 107', '116117', '1 1 2', '116123', '+36 116 111', '06112', '0036112', '+1911', '+44 999']) assert.ok(isEmergency(n), n);
  for (const n of ['+36 30 123 4567', '06301234567', '5551234', '*#06#123456']) assert.ok(!isEmergency(n), n);
  assert.throws(() => new Call({ number: '112', script }), /never connect/);
});

test('the sound was rendered after the last change to script.json', () => {
  const { music, wear, voices, numbers, clips } = script;
  assert.deepEqual(JSON.parse(readFileSync(new URL('../audio/made-from.json', import.meta.url))), { music, wear, voices, numbers, clips }, 'run tools/render.py');
});

test('every clip is used somewhere', () => {
  const used = new Set(['ring', ...allSteps.flatMap(clipsOf)]);
  assert.deepEqual(Object.keys(script.clips).filter(c => !used.has(c)), []);
});

test('every clip a step plays exists and is rendered, and every track too', () => {
  for (const clip of ['ring', ...allSteps.flatMap(clipsOf)]) assert.ok(script.clips[clip], `${clip} is not in script.json`);
  for (const lang of Object.keys(script.numbers)) {
    const clips = Object.keys(script.clips).filter(c => (script.clips[c].only ?? lang) === lang);
    for (const clip of [...clips, ...script.numbers[lang].map((_, i) => `n${i}`)]) {
      assert.ok(existsSync(audio(`${lang}/${clip}`)), `run tools/render.py: ${lang}/${clip}.mp3 is missing`);
    }
  }
  for (const { file } of script.music) for (const w of ['', '-worn1', '-worn2']) assert.ok(existsSync(audio(`music/${file}${w}`)), file + w);
});
