import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const audios = [];
const listeners = {};
globalThis.document = { hidden: false, addEventListener: (type, f) => { listeners[type] = f; } };
globalThis.Audio = class {
  paused = true;
  ended = false;
  src = '';
  fails = false;
  constructor() { audios.push(this); }
  play() { if (this.fails) return Promise.reject(new Error('offline')); this.paused = false; this.ended = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  removeAttribute() { this.src = ''; }
  load() {}
  finish() { this.paused = true; this.ended = true; this.onended(); }
};
URL.createObjectURL = blob => blob.name;
const loading = {};
globalThis.fetch = url => new Promise(done => { loading[url.split('/').pop()] = () => done({ ok: true, blob: async () => ({ name: url }) }); });
const settle = () => new Promise(setImmediate);

const { Player } = await import('../src/player.js');
let player, voice, music;
beforeEach(async () => {
  audios.length = 0;
  player = new Player({ tracks: [{ file: 'one' }, { file: 'two' }] });
  [voice, music] = audios;
  player.unlock();
  await settle();
});

test('a clip that loads late does not take over from a newer one', async () => {
  let done = false;
  player.play('old');
  player.play('new').then(() => { done = true; });
  loading['new.mp3'](); await settle();
  loading['old.mp3'](); await settle();
  assert.match(voice.src, /new/);
  voice.finish(); await settle();
  assert.ok(done);
});

test('every number is fetched before a scene starts', () => {
  const { numbers } = JSON.parse(readFileSync(new URL('../script.json', import.meta.url)));
  player.prepare([]);
  for (const lang of ['en', 'hu']) numbers[lang].forEach((_, n) => assert.ok(loading[`n${n}.mp3`], `n${n}`));
});

test('a clip still loading at hang-up does not play in the next call', async () => {
  player.play('slow');
  player.stop();
  player.unlock();
  const ringing = voice.src;
  loading['slow.mp3'](); await settle();
  assert.equal(voice.src, ringing);
});

test('coming back to the page resumes what was playing, and never old music under a voice', async () => {
  player.music(true);
  music.pause(); // a real call came in
  listeners.visibilitychange();
  assert.equal(music.paused, false);
  player.music(false);
  listeners.pointerdown();
  assert.equal(music.paused, true);
});

test('hold music still sounds after its first load failed', async () => {
  player.stop();
  music.fails = true;
  player.unlock(); await settle();
  music.fails = false;
  player.music(true); await settle();
  assert.equal(music.muted, false);
  assert.equal(music.paused, false);
});

test('no hold music is fetched before it is cued or needed, in any call', () => {
  for (let call = 0; call < 2; call++) {
    assert.match(music.src, /ring/);
    if (call) player.cue(); else player.music(true);
    assert.match(music.src, /music\/(one|two)\.mp3/);
    player.stop();
    player.cue(); // too late, the caller is gone
    assert.equal(music.src, '');
    player.unlock();
  }
});

test('after hang-up there is nothing left to play', () => {
  player.music(true);
  player.stop();
  assert.ok(voice.paused && music.paused);
  assert.equal(voice.src + music.src, '');
});
