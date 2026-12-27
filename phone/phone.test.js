// Plays Twilio against twilio-function.cjs, the file that gets pasted there. Nothing here touches the network.
import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { clipsOf } from '../src/call.js';
import { bundle } from './build.js';

const { handler, signatureOf } = createRequire(import.meta.url)('./twilio-function.cjs');
const script = JSON.parse(readFileSync(new URL('../script.json', import.meta.url)));
const SITE = 'https://kisfiu.github.io/please-hold/';
const CALLER = '+36301234567';
const ENV = { DOMAIN_NAME: 'hold-1234.twil.io', PATH: '/call', ACCOUNT_SID: 'ACtest', AUTH_TOKEN: 'test-token' };

globalThis.Twilio = {
  Response: class {
    headers = {};
    setStatusCode(code) { this.status = code; }
    appendHeader(name, value) { this.headers[name] = value; }
    setBody(body) { this.body = body; }
  },
};

const realRandom = Math.random;
let asked, inProgress, printed;
beforeEach(() => {
  asked = [];
  printed = [];
  inProgress = async () => Response.json({ calls: [] });
  mock.method(globalThis, 'fetch', (...request) => { asked.push(request); return inProgress(); });
  for (const name of ['log', 'info', 'warn', 'error']) mock.method(console, name, (...line) => { printed.push(line.join(' ')); });
  mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 });
});
afterEach(() => { mock.timers.reset(); mock.restoreAll(); Math.random = realRandom; });

/** Same numbers every run. */
function seed(n) {
  Math.random = () => {
    n = (n + 0x6d2b79f5) | 0;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32;
  };
}

const pack = state => Buffer.from(JSON.stringify(state)).toString('base64url');
const unpack = action => JSON.parse(Buffer.from(new URL(action, SITE).searchParams.get('s'), 'base64url'));

async function send(path, { digits, env = {}, headers, change = {} } = {}) {
  const context = { ...ENV, ...env };
  const form = { CallSid: 'CAtest', From: CALLER, To: '+3615550123', CallStatus: 'in-progress', FromCity: '', ...(digits === undefined ? {} : { Digits: digits }) };
  const url = `https://${context.DOMAIN_NAME}${path}`;
  const signature = createHmac('sha1', ENV.AUTH_TOKEN)
    .update(url + Object.keys(form).sort().map(k => k + form[k]).join('')).digest('base64');
  const query = Object.fromEntries(new URL(url).searchParams);
  const event = { ...query, ...form, ...change, request: { headers: headers ?? { 'x-twilio-signature': signature }, cookies: {} } };
  let answer;
  await handler(context, event, (error, response) => { assert.ifError(error); answer = response; });
  assert.ok(answer, 'the callback was never called');
  return answer;
}

const ALLOWED = {
  Play: [], Hangup: [], Pause: ['length'], Reject: ['reason'],
  Gather: ['input', 'numDigits', 'timeout', 'finishOnKey', 'actionOnEmptyResult', 'action'],
};

/** Reads TwiML into [{ verb, attributes, text, children }] and refuses anything Twilio's docs do not allow. */
function parse({ status, headers, body }) {
  assert.equal(status, 200);
  assert.equal(headers['Content-Type'], 'text/xml');
  assert.ok(Buffer.byteLength(body) < 64 * 1024, 'TwiML may be 64 KB at most');
  const xml = body.match(/^<\?xml version="1\.0" encoding="UTF-8"\?><Response>(.*)<\/Response>$/s)?.[1];
  assert.ok(xml, body);
  const root = { children: [] };
  const open = [root];
  let end = 0;
  for (const m of xml.matchAll(/<(\/?)([A-Z]\w+)((?: \w+="[^"<&]*")*)(\/?)>|([^<>&]+)/g)) {
    assert.equal(m.index, end, `broken XML near ${xml.slice(end, end + 60)}`);
    end += m[0].length;
    const [, closes, verb, attributes, empty, text] = m;
    if (text) { open[0].text = text; continue; }
    if (closes) { assert.equal(open.shift().verb, verb); continue; }
    const node = { verb, attributes: Object.fromEntries([...attributes.matchAll(/(\w+)="([^"]*)"/g)].map(a => a.slice(1))), children: [] };
    assert.ok(ALLOWED[verb], `unknown verb ${verb}`);
    for (const a of Object.keys(node.attributes)) assert.ok(ALLOWED[verb].includes(a), `${verb} has no ${a}`);
    if (open[0].verb) assert.ok(open[0].verb === 'Gather' && ['Play', 'Pause'].includes(verb), `${verb} inside ${open[0].verb}`);
    open[0].children.push(node);
    if (!empty) open.unshift(node);
  }
  assert.equal(end, xml.length, `broken XML near ${xml.slice(end, end + 60)}`);
  assert.equal(open.length, 1, 'a verb is not closed');
  const verbs = root.children;
  for (const v of verbs.flatMap(v => [v, ...v.children])) {
    if (v.verb === 'Play') fileOf(v.text);
    if (v.verb === 'Pause') assert.match(v.attributes.length, /^[1-9]\d*$/);
    if (v.verb === 'Gather') {
      assert.match(v.attributes.timeout, /^[1-9]\d*$/);
      assert.match(v.attributes.numDigits, /^[1-9]\d*$/);
      assert.match(v.attributes.action, /^\/call\?s=[\w-]+$/);
      assert.ok(v.attributes.action.length < 2000, `the state is ${v.attributes.action.length} characters`);
      assert.equal(v.attributes.actionOnEmptyResult, 'true', 'without this a silent caller falls off the end');
    }
  }
  assert.ok(['Gather', 'Hangup', 'Reject'].includes(verbs.at(-1).verb), 'the call would end by itself');
  assert.equal(verbs.filter(v => v.verb === 'Gather').length, verbs.at(-1).verb === 'Gather' ? 1 : 0);
  return verbs;
}

function fileOf(url) {
  assert.ok(url.startsWith(SITE), url);
  const file = new URL(`../${url.slice(SITE.length)}`, import.meta.url);
  assert.ok(existsSync(file), `${url} has no file`);
  return file;
}
const secondsOf = url => statSync(fileOf(url)).size / 4000;
const nameOf = url => url.match(/([^/]+)\.mp3$/)[1];
const isMusic = url => url.includes('/phone/music/');

/** One whole call. press(clip or 'music', gather) says what the caller types, and after how many seconds of that sound. */
async function call({ press = () => null, env = {}, n = 1, hops = Infinity } = {}) {
  seed(n);
  const started = Date.now();
  const now = () => (Date.now() - started) / 1000;
  const played = [];
  let path = '/call';
  let digits;
  for (let hop = 0; hop < hops; hop++) {
    const verbs = parse(await send(path, { digits, env }));
    for (const v of verbs) {
      if (v.verb === 'Play') { played.push({ name: nameOf(v.text), url: v.text, at: now() }); mock.timers.tick(Math.ceil(secondsOf(v.text) * 1000)); }
      if (v.verb === 'Pause') mock.timers.tick(v.attributes.length * 1000);
      if (v.verb === 'Hangup') return { played, seconds: now(), hops: hop + 1, hungUp: true };
      if (v.verb === 'Reject') return { played, seconds: 0, hops: 1, rejected: true };
      if (v.verb === 'Gather') {
        const url = v.children[0].text;
        const sound = { name: nameOf(url), url, at: now(), music: isMusic(url), action: v.attributes.action };
        played.push(sound);
        const { type, after = secondsOf(url) } = press(sound.music ? 'music' : sound.name, sound) ?? {};
        sound.heard = Math.min(after, secondsOf(url));
        mock.timers.tick(Math.ceil((sound.heard + (type ? 0.5 : +v.attributes.timeout)) * 1000));
        digits = type ?? '';
        path = v.attributes.action;
      }
    }
  }
  return { played, seconds: now(), hops };
}

test('a silent caller is held until the maximum length, never shorter, and not much longer', async () => {
  for (let n = 1; n <= 25; n++) {
    const { seconds, hungUp, played } = await call({ n });
    assert.ok(hungUp);
    assert.ok(seconds >= 3600, `ended after ${seconds} s`);
    assert.ok(seconds < 3600 + 240, `ended after ${seconds} s`);
    assert.equal(played.at(-1).name, 'goodbye');
  }
  assert.ok((await call({ env: { MAX_MINUTES: '230' } })).seconds >= 230 * 60);
});

test('a caller who presses random keys all the time is held just as long', async () => {
  for (let n = 1; n <= 25; n++) {
    let k = n;
    const press = () => { k = (k * 7919 + 13) % 10007; return k % 4 ? { type: '0123456789*#'[k % 12].replace('#', ''), after: k % 9 } : null; };
    const { seconds, hungUp } = await call({ n, press });
    assert.ok(hungUp && seconds >= 3600 && seconds < 3600 + 240, `ended after ${seconds} s`);
  }
});

test('the music stops after 20 to 90 seconds and wears out', async () => {
  for (let n = 1; n <= 10; n++) {
    const { played } = await call({ n });
    const music = played.filter(p => p.music);
    assert.ok(music.length > 20);
    for (const { heard, name, at } of music) {
      assert.ok(heard >= 19.5 && heard <= 90, `${heard} s of music`);
      const wear = +name.split('.')[1];
      // the scene before the music has already been played by now, so allow for it
      assert.ok(wear <= script.wear.filter(from => at >= from).length && wear >= script.wear.filter(from => at >= from + 120).length, `${name} at ${at}`);
    }
  }
});

test('hammering keys does not stretch the music past 90 seconds', async () => {
  for (let n = 1; n <= 10; n++) {
    const { played } = await call({ n, press: what => (what === 'music' ? { type: '5', after: 15 } : null) });
    let run = 0;
    let room = 0;
    for (const p of played) {
      // a hold with all 90 seconds still to give is a new one: the Director had no scene ready and asked for more music
      const isNew = p.music && unpack(p.action).room + Math.round(secondsOf(p.url)) === 90;
      if (isNew && run) assert.ok(room < 40, `a new hold with ${room} s left in the old one`);
      room = p.music ? unpack(p.action).room : 0;
      run = !p.music ? 0 : isNew ? p.heard : run + p.heard;
      assert.ok(run <= 90, `${run} s of music`);
    }
  }
});

test('every scene comes up, none inside its cooldown, no two of a kind in a row, stories in order', async () => {
  const missing = new Set(script.scenes.map(s => s.id));
  for (let n = 1; n <= 30; n++) {
    const { played } = await call({ n, env: { MAX_MINUTES: '230' } });
    let before = {};
    let kind;
    for (const { action, at } of played.filter(p => p.action)) {
      const { seen, vars } = unpack(action);
      const picked = Object.keys(seen).filter(id => seen[id] !== before[id]);
      assert.ok(picked.length <= 1, `${picked} at once`);
      for (const id of picked) {
        const scene = script.scenes.find(s => s.id === id);
        assert.ok(seen[id] <= at + 1 && seen[id] >= scene.minAt, `${id} at ${seen[id]}`);
        assert.ok(seen[id] - (before[id] ?? -Infinity) >= scene.cooldown, `${id} came back after ${seen[id] - before[id]} s`);
        if (scene.needs) assert.ok(scene.needs in before || scene.needs in vars, `${id} before ${scene.needs}`);
        assert.notEqual(scene.kind, kind, `${id} after another ${kind}`);
        kind = scene.kind;
        const clips = clipsOf(scene.steps);
        assert.ok(played.some(p => clips.includes(p.name) && p.at >= seen[id] - 1), `${id} was picked but not played`);
        missing.delete(id);
      }
      before = seen;
    }
  }
  assert.deepEqual([...missing], []);
});

test('every branch of every question gives valid TwiML in both languages, and plays only files that exist', async () => {
  const state = { start: Date.now() - 600_000, vars: { queue: 7, ref: '123456789' }, seen: {}, reacted: {}, music: [], room: 0 };
  let branches = 0;
  const questions = function* (steps, at) {
    for (const [i, step] of steps.entries()) {
      assert.ok(['play', 'gap', 'number', 'digits', 'queue', 'roll', 'lang', 'newRef', 'ask', 'again'].some(k => k in step), JSON.stringify(step));
      if (!step.ask) continue;
      yield { at: [...at, i], step };
      for (const [name, branch] of Object.entries(step.on)) yield* questions(branch, [...at, i, name]);
    }
  };
  const roots = [['opening', script.opening], ...script.scenes.map(s => [s.id, s.steps]), ...['zero', 'keys'].map(k => [k, script.reactions[k].steps])];
  for (const [id, steps] of roots) {
    for (const { at, step } of questions(steps, [id])) {
      for (const lang of ['en', 'hu']) {
        if (id === 'opening' && lang === 'hu') continue; // the call always starts in English
        for (const [name, first] of Object.entries({ silent: '', match: state.vars.ref, else: '*', ...Object.fromEntries(Object.keys(step.on).filter(k => /^\d$/.test(k)).map(k => [k, k])) })) {
          const verbs = parse(await send(`/call?s=${pack({ ...state, lang, at })}`, { digits: first }));
          const heard = verbs.flatMap(v => [v, ...v.children]).filter(v => v.verb === 'Play').map(v => nameOf(v.text));
          const expected = (step.on[name] ?? (name === 'silent' ? null : step.on.else) ?? []).find(s => s.play)?.play;
          if (expected) assert.ok(heard.includes(expected), `${at} ${name}: ${heard}`);
          branches++;
        }
      }
    }
  }
  assert.ok(branches > 50, `${branches} branches`);
  // and every scene and number from the start, in both languages
  for (const lang of ['en', 'hu']) {
    for (const clip of [...script.scenes.flatMap(s => clipsOf(s.steps)), ...['zero', 'keys'].flatMap(k => clipsOf(script.reactions[k].steps)), ...Array.from({ length: 31 }, (_, i) => `n${i}`)]) {
      fileOf(`${SITE}audio/${lang}/${clip}.mp3`);
    }
  }
});

test('menu: 9 reads it again, 4 asks for a floor and then finishes the scene', async () => {
  const state = { start: Date.now() - 600_000, lang: 'en', vars: { queue: 7 }, seen: {}, reacted: {}, music: [], room: 0, at: ['menu', 1] };
  const names = verbs => verbs.flatMap(v => [v, ...v.children]).filter(v => v.verb === 'Play').map(v => nameOf(v.text));
  assert.deepEqual(names(parse(await send(`/call?s=${pack(state)}`, { digits: '9' }))), ['menu-list']);
  const floor = parse(await send(`/call?s=${pack(state)}`, { digits: '4' }));
  assert.deepEqual(names(floor), ['menu-inside']);
  const end = names(parse(await send(floor.at(-1).attributes.action, { digits: '6' })));
  assert.deepEqual(end.slice(0, 3), ['menu-inside-go', 'n6', 'menu-inside-end']);
});

test('the right reference number does not help, a wrong one is read back', async () => {
  const type = right => (what, { action }) => (what === 'ref-ask' ? { type: right ? unpack(action).vars.ref : '447' } : null);
  const names = async right => {
    for (let n = 1; ; n++) {
      const list = (await call({ n, press: type(right) })).played.map(p => p.name);
      if (list.includes('ref-ask')) return list;
    }
  };
  const right = await names(true);
  assert.ok(right.includes('ref-right') && !right.includes('ref-wrong'));
  const wrong = await names(false);
  const i = wrong.indexOf('typed', wrong.indexOf('ref-ask'));
  assert.deepEqual(wrong.slice(i, i + 5), ['typed', 'n4', 'n4', 'n7', 'ref-wrong']);
});

test('0 during the music moves the caller back, other keys are noticed, and neither right away again', async () => {
  const { played } = await call({ hops: 30, press: what => (what === 'music' ? { type: '0', after: 3 } : null) });
  const zeros = played.filter(p => p.name === 'react-zero').map(p => p.at);
  assert.ok(zeros.length > 1);
  zeros.slice(1).forEach((t, i) => assert.ok(t - zeros[i] >= script.reactions.zero.cooldown - 1));
  const other = await call({ hops: 10, press: what => (what === 'music' ? { type: '#', after: 3 } : null) });
  assert.equal(other.played.filter(p => p.name === 'react-keys').length, 1);
});

test('2 makes the whole call Hungarian; nothing about Mute, Speaker or the page is ever said', async () => {
  const pageOnly = Object.keys(script.reactions).filter(k => !['zero', 'keys'].includes(k)).flatMap(k => clipsOf(script.reactions[k].steps));
  const { played } = await call({ press: what => (what === 'lang' ? { type: '2' } : null) });
  assert.equal(played[0].name, 'lang'); // no ringing first
  assert.ok(played.slice(1).every(p => p.music || p.url.includes('/audio/hu/')));
  assert.deepEqual(played.filter(p => pageOnly.includes(p.name)), []);
});

test('the signature matches the example Twilio publishes', () => {
  const form = { CallSid: 'CA1234567890ABCDE', Caller: '+14158675309', Digits: '1234', From: '+14158675309', To: '+18005551212' };
  assert.equal(signatureOf('12345', 'https://mycompany.com/myapp.php?foo=1&bar=2', form), 'RSOYDt4T1cUTdK1PDd93/VVr8B8=');
});

test('requests that are not from Twilio are refused, and cost no question to Twilio', async () => {
  const s = pack({ start: Date.now(), lang: 'en', vars: { queue: 7 }, seen: {}, reacted: {}, music: [], room: 0, at: null });
  const bad = {
    'no signature': { headers: {} },
    'wrong signature': { headers: { 'x-twilio-signature': 'RSOYDt4T1cUTdK1PDd93/VVr8B8=' } },
    'short signature': { headers: { 'x-twilio-signature': 'x' } },
    'changed keys': { digits: '1', change: { Digits: '2' } },
    'changed state': { change: { s } },
    'no secret set': { env: { AUTH_TOKEN: undefined } },
    'another secret': { env: { AUTH_TOKEN: 'other' } },
  };
  for (const path of ['/call', `/call?s=${s}`]) {
    for (const [why, options] of Object.entries(bad)) {
      if (why === 'changed state' && path !== '/call') options.change.s = `${s.slice(0, -4)}AAAA`;
      const { status, body } = await send(path, options);
      assert.equal(status, 403, why);
      assert.ok(!body.includes('Play'), why);
    }
  }
  assert.equal(asked.length, 0);
});

test('a full line gets a busy tone, and so does everybody when the calls cannot be counted', async () => {
  const calls = n => async () => Response.json({ calls: Array(n).fill({}) });
  const cases = [
    [calls(1), {}, false], [calls(2), {}, true],
    [calls(2), { MAX_CALLS: '3' }, false], [calls(3), { MAX_CALLS: '3' }, true],
    [async () => new Response('', { status: 401 }), {}, true],
    [async () => { throw new Error('timeout'); }, {}, true],
  ];
  for (const [answer, env, full] of cases) {
    inProgress = answer;
    assert.equal(!!(await call({ env, hops: 1 })).rejected, full);
  }
  const [url, { headers }] = asked[0];
  assert.equal(url, 'https://api.twilio.com/2010-04-01/Accounts/ACtest/Calls.json?Status=in-progress&To=%2B3615550123&PageSize=2');
  assert.equal(headers.Authorization, `Basic ${Buffer.from('ACtest:test-token').toString('base64')}`);
});

test('calls are counted once, when they come in', async () => {
  await call();
  assert.equal(asked.length, 1);
});

test('no caller number and no typed number is kept or printed', async () => {
  const { played } = await call({ press: what => (what === 'ref-ask' ? { type: '987654321' } : what === 'weight-ask' ? { type: '8642' } : null) });
  for (const { action } of played.filter(p => p.action)) {
    const state = JSON.stringify(unpack(action));
    for (const secret of [CALLER.slice(1), '987654321', '8642', 'CAtest']) assert.ok(!state.includes(secret), state);
  }
  assert.deepEqual(printed, []);
});

test('twilio-function.cjs is up to date and holds no secret', () => {
  const file = readFileSync(new URL('./twilio-function.cjs', import.meta.url), 'utf8');
  assert.ok(file === bundle(), 'run: node phone/build.js');
  assert.doesNotMatch(file, /\b(AC|SK)?[0-9a-f]{32}\b/);
});
