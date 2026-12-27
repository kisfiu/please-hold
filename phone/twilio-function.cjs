// Made by phone/build.js. Do not edit: change script.json, src/director.js or phone/answer.cjs and build again.
const script = {"opening":[{"play":"lang"},{"ask":{"n":1,"wait":7},"on":{"1":[],"2":[{"lang":"hu"}],"silent":[{"play":"lang-silent"}],"else":[{"play":"lang-other"}]}},{"gap":0.5},{"play":"welcome"}],"scenes":[{"id":"queue-down","kind":"queue","weight":3,"minAt":0,"cooldown":420,"steps":[{"queue":[-3,-1]},{"play":"queue-down"},{"number":"queue"},{"play":"queue-tail"}]},{"id":"queue-up","kind":"queue","weight":2,"minAt":150,"cooldown":540,"steps":[{"queue":[4,9]},{"play":"queue-up"},{"number":"queue"},{"play":"queue-tail"}]},{"id":"swap","kind":"queue","weight":2,"minAt":400,"cooldown":2100,"steps":[{"play":"swap-ask"},{"ask":{"n":1,"wait":7},"on":{"1":[{"queue":[5,9]},{"play":"swap-yes"},{"number":"queue"},{"play":"queue-tail"}],"silent":[{"queue":[5,9]},{"play":"swap-silent"},{"number":"queue"},{"play":"queue-tail"}],"else":[{"play":"swap-no"}]}}]},{"id":"floors","kind":"queue","weight":2,"minAt":200,"cooldown":900,"steps":[{"roll":["floors",3,28]},{"play":"floors"},{"number":"floors"},{"play":"floors-tail"}]},{"id":"ref-give","kind":"robot","weight":5,"minAt":40,"cooldown":2100,"steps":[{"newRef":true},{"play":"ref-give"},{"digits":"ref"},{"play":"ref-given"}]},{"id":"ref-ask","kind":"robot","weight":6,"minAt":300,"cooldown":1200,"needs":"ref","steps":[{"play":"ref-ask"},{"ask":{"n":9,"wait":10,"match":"ref"},"on":{"match":[{"newRef":true},{"play":"ref-right"},{"digits":"ref"},{"play":"ref-given"}],"silent":[{"play":"ref-silent"}],"else":[{"play":"typed"},{"digits":"typed"},{"play":"ref-wrong"}]}}]},{"id":"rate","kind":"robot","weight":3,"minAt":120,"cooldown":2100,"steps":[{"play":"rate-ask"},{"ask":{"n":1,"wait":7},"on":{"1":[{"play":"rate-good"}],"2":[{"play":"rate-good"}],"silent":[{"play":"rate-silent"}],"else":[{"play":"rate-wait"}]}}]},{"id":"weight","kind":"robot","weight":2,"minAt":240,"cooldown":2100,"steps":[{"play":"weight-ask"},{"ask":{"n":4,"wait":8},"on":{"silent":[{"play":"weight-silent"}],"else":[{"play":"typed"},{"digits":"typed"},{"play":"weight-over"}]}}]},{"id":"callback","kind":"robot","weight":4,"minAt":200,"cooldown":2100,"steps":[{"play":"back-ask"},{"ask":{"n":1,"wait":7},"on":{"1":[{"play":"back-go"}],"silent":[{"play":"back-no"}],"else":[{"play":"back-no"}]}}]},{"id":"online","kind":"robot","weight":2,"minAt":60,"cooldown":2100,"steps":[{"play":"online"}]},{"id":"recorded","kind":"robot","weight":2,"minAt":360,"cooldown":2100,"steps":[{"play":"recorded"}]},{"id":"ten","kind":"time","weight":20,"minAt":600,"cooldown":1000000,"steps":[{"play":"ten"}]},{"id":"thirty","kind":"time","weight":20,"minAt":1800,"cooldown":1000000,"steps":[{"play":"thirty"}]},{"id":"menu","kind":"menu","weight":4,"minAt":30,"cooldown":1500,"steps":[{"play":"menu-list"},{"ask":{"n":1,"wait":7},"on":{"4":[{"play":"menu-inside"},{"ask":{"n":1,"wait":6},"on":{"else":[{"play":"menu-inside-go"},{"digits":"typed"}]}},{"play":"menu-inside-end"}],"5":[{"play":"menu-mirror"}],"6":[{"play":"menu-smell"}],"7":[{"play":"menu-buttons"}],"9":[{"again":true}],"silent":[{"play":"menu-silent"}],"else":[{"play":"menu-other"}]}}]},{"id":"stairs","kind":"menu","weight":3,"minAt":300,"cooldown":2100,"steps":[{"play":"stairs-ask"},{"ask":{"n":1,"wait":7},"on":{"1":[{"play":"stairs-go"}],"silent":[{"play":"stairs-no"}],"else":[{"play":"stairs-no"}]}}]},{"id":"still-there","kind":"menu","weight":3,"minAt":240,"cooldown":2100,"steps":[{"play":"there-ask"},{"ask":{"n":1,"wait":7},"on":{"2":[{"play":"there-no"}],"silent":[{"play":"there-silent"}],"else":[{"play":"there-yes"}]}}]},{"id":"martin-1","kind":"person","weight":5,"minAt":60,"cooldown":2100,"steps":[{"play":"martin-1"}]},{"id":"martin-2","kind":"person","weight":5,"minAt":240,"cooldown":2100,"needs":"martin-1","steps":[{"play":"martin-2"}]},{"id":"martin-3","kind":"person","weight":5,"minAt":480,"cooldown":2100,"needs":"martin-2","steps":[{"play":"martin-3"}]},{"id":"carol-1","kind":"person","weight":4,"minAt":120,"cooldown":2100,"steps":[{"play":"carol-1"}]},{"id":"carol-2","kind":"person","weight":4,"minAt":420,"cooldown":2100,"needs":"carol-1","steps":[{"play":"carol-2"}]},{"id":"carol-3","kind":"person","weight":3,"minAt":300,"cooldown":2100,"steps":[{"play":"carol-3"}]},{"id":"trainee-1","kind":"person","weight":3,"minAt":180,"cooldown":2100,"steps":[{"play":"trainee-1"}]},{"id":"engineer-1","kind":"wrong","weight":4,"minAt":420,"cooldown":2100,"steps":[{"play":"engineer-1"}]},{"id":"crossed-1","kind":"wrong","weight":3,"minAt":270,"cooldown":2100,"steps":[{"play":"crossed-1"}]},{"id":"dinner-1","kind":"wrong","weight":4,"minAt":90,"cooldown":2100,"steps":[{"play":"dinner-1"}]},{"id":"dinner-2","kind":"wrong","weight":5,"minAt":480,"cooldown":2100,"needs":"dinner-1","steps":[{"play":"dinner-2"}]},{"id":"office-1","kind":"wrong","weight":3,"minAt":90,"cooldown":2100,"steps":[{"play":"office-1"}]},{"id":"office-2","kind":"wrong","weight":3,"minAt":360,"cooldown":2100,"steps":[{"play":"office-2"}]},{"id":"pocket-1","kind":"wrong","weight":3,"minAt":300,"cooldown":2100,"steps":[{"play":"pocket-1"}]},{"id":"doors","kind":"false-end","weight":3,"minAt":100,"cooldown":1200,"steps":[{"gap":1.5},{"play":"ring"},{"play":"pickup"},{"gap":1.5},{"play":"doors-open"},{"gap":4},{"play":"doors-close"},{"gap":0.6}]},{"id":"goodbye","kind":"false-end","weight":3,"minAt":360,"cooldown":2100,"steps":[{"play":"goodbye"}]},{"id":"connect","kind":"false-end","weight":4,"minAt":210,"cooldown":2100,"steps":[{"play":"connect"},{"play":"ring"},{"play":"pickup"},{"gap":2},{"play":"connect-tail"}]},{"id":"nora-1","kind":"ai","weight":25,"minAt":45,"cooldown":2100,"steps":[{"play":"nora-1-ask"},{"ask":{"n":1,"wait":7},"on":{"1":[{"play":"nora-1-yes"},{"ask":{"n":1,"wait":7},"on":{"silent":[{"play":"nora-1-quiet"}],"else":[{"play":"nora-1-way"}]}}],"silent":[{"play":"nora-1-quiet"}],"else":[{"play":"nora-1-no"}]}}]},{"id":"nora-2","kind":"ai","weight":25,"minAt":240,"cooldown":2100,"needs":"nora-1","steps":[{"play":"nora-2-ask"},{"ask":{"n":3,"wait":8},"on":{"silent":[{"play":"nora-2-age-silent"}],"else":[{"play":"nora-2-age"}]}},{"play":"nora-2-how"},{"ask":{"n":1,"wait":7},"on":{"2":[{"play":"nora-2-fitted"}],"silent":[],"else":[{"play":"nora-2-walked"}]}},{"play":"nora-2-end"}]},{"id":"handover","kind":"ai","weight":4,"minAt":200,"cooldown":2100,"needs":"nora-1","steps":[{"play":"handover"}]},{"id":"proof","kind":"ai","weight":4,"minAt":260,"cooldown":2100,"needs":"nora-1","steps":[{"play":"proof-ask"},{"ask":{"n":1,"wait":7},"on":{"2":[{"play":"proof-right"}],"silent":[{"play":"proof-silent"}],"else":[{"play":"proof-wrong"}]}}]},{"id":"calm","kind":"ai","weight":3,"minAt":150,"cooldown":2100,"needs":"nora-1","steps":[{"play":"calm-ask"},{"ask":{"n":1,"wait":7},"on":{"1":[{"play":"calm-hard"}],"silent":[{"play":"calm-silent"}],"else":[{"play":"calm-other"}]}}]},{"id":"summary","kind":"ai","weight":3,"minAt":450,"cooldown":2100,"needs":"nora-1","steps":[{"play":"summary-ask"},{"ask":{"n":1,"wait":7},"on":{"2":[{"play":"summary-add"}],"silent":[{"play":"summary-silent"}],"else":[{"play":"summary-yes"}]}}]},{"id":"interpreter","kind":"ai","weight":4,"minAt":360,"cooldown":2100,"needs":"nora-1","steps":[{"play":"interpreter"}]},{"id":"training","kind":"ai","weight":3,"minAt":500,"cooldown":2100,"needs":"nora-1","steps":[{"play":"training"}]},{"id":"together","kind":"ai","weight":4,"minAt":380,"cooldown":2100,"needs":"nora-1","steps":[{"play":"together"}]},{"id":"appointment","kind":"ai","weight":3,"minAt":170,"cooldown":2100,"needs":"nora-1","steps":[{"play":"appointment-ask"},{"ask":{"n":1,"wait":7},"on":{"1":[{"play":"appointment-yes"}],"silent":[{"play":"appointment-silent"}],"else":[{"play":"appointment-no"}]}}]},{"id":"goat-man","kind":"person","weight":30,"minAt":420,"cooldown":2100,"needs":"nora-2","steps":[{"play":"goat-man"}]},{"id":"records-1","kind":"person","weight":4,"minAt":130,"cooldown":2100,"steps":[{"play":"records-1-ask"},{"ask":{"n":3,"wait":8},"on":{"silent":[{"play":"records-1-silent"}],"else":[{"play":"records-1-pressed"},{"ask":{"n":3,"wait":8},"on":{"silent":[{"play":"records-1-more"}],"else":[{"play":"records-1-more"}]}}]}}]},{"id":"records-2","kind":"person","weight":4,"minAt":480,"cooldown":2100,"needs":"records-1","steps":[{"play":"records-2"}]},{"id":"incidents-1","kind":"person","weight":4,"minAt":290,"cooldown":2100,"steps":[{"play":"incidents-1"}]}],"reactions":{"zero":{"cooldown":60,"steps":[{"queue":[3,7]},{"play":"react-zero"},{"number":"queue"},{"play":"queue-tail"}]},"keys":{"cooldown":240,"steps":[{"play":"react-keys"}]}},"wear":[480,1200]};
const cuts = [{"file":"bossa-antigua.0.0.mp3","track":"bossa-antigua","wear":0,"part":0,"seconds":62},{"file":"bossa-antigua.0.1.mp3","track":"bossa-antigua","wear":0,"part":1,"seconds":48},{"file":"bossa-antigua.0.2.mp3","track":"bossa-antigua","wear":0,"part":2,"seconds":80},{"file":"bossa-antigua.0.3.mp3","track":"bossa-antigua","wear":0,"part":3,"seconds":27},{"file":"bossa-antigua.0.4.mp3","track":"bossa-antigua","wear":0,"part":4,"seconds":66},{"file":"bossa-antigua.1.0.mp3","track":"bossa-antigua","wear":1,"part":0,"seconds":89},{"file":"bossa-antigua.2.0.mp3","track":"bossa-antigua","wear":2,"part":0,"seconds":35},{"file":"bossa-antigua.2.1.mp3","track":"bossa-antigua","wear":2,"part":1,"seconds":62},{"file":"bossa-antigua.2.2.mp3","track":"bossa-antigua","wear":2,"part":2,"seconds":24},{"file":"elise.0.0.mp3","track":"elise","wear":0,"part":0,"seconds":46},{"file":"elise.1.0.mp3","track":"elise","wear":1,"part":0,"seconds":46},{"file":"elise.2.0.mp3","track":"elise","wear":2,"part":0,"seconds":55},{"file":"elise.2.1.mp3","track":"elise","wear":2,"part":1,"seconds":23},{"file":"lobby-time.0.0.mp3","track":"lobby-time","wear":0,"part":0,"seconds":62},{"file":"lobby-time.0.1.mp3","track":"lobby-time","wear":0,"part":1,"seconds":48},{"file":"lobby-time.0.2.mp3","track":"lobby-time","wear":0,"part":2,"seconds":83},{"file":"lobby-time.1.0.mp3","track":"lobby-time","wear":1,"part":0,"seconds":27},{"file":"lobby-time.1.1.mp3","track":"lobby-time","wear":1,"part":1,"seconds":63},{"file":"lobby-time.2.0.mp3","track":"lobby-time","wear":2,"part":0,"seconds":71},{"file":"lobby-time.2.1.mp3","track":"lobby-time","wear":2,"part":1,"seconds":50},{"file":"local-forecast.0.0.mp3","track":"local-forecast","wear":0,"part":0,"seconds":35},{"file":"local-forecast.0.1.mp3","track":"local-forecast","wear":0,"part":1,"seconds":62},{"file":"local-forecast.0.2.mp3","track":"local-forecast","wear":0,"part":2,"seconds":48},{"file":"local-forecast.0.3.mp3","track":"local-forecast","wear":0,"part":3,"seconds":44},{"file":"local-forecast.1.0.mp3","track":"local-forecast","wear":1,"part":0,"seconds":27},{"file":"local-forecast.1.1.mp3","track":"local-forecast","wear":1,"part":1,"seconds":63},{"file":"local-forecast.2.0.mp3","track":"local-forecast","wear":2,"part":0,"seconds":71},{"file":"local-forecast.2.1.mp3","track":"local-forecast","wear":2,"part":1,"seconds":50}];

// Picks what happens next. Pure: same rng and clock in, same scenes out.
class Director {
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

// Answers one Twilio Voice request. Not complete by itself: build.js puts `script`, `cuts` and the Director from
// src/director.js above it and writes twilio-function.cjs. The call's state travels in the URL Twilio asks for next,
// so nothing is stored here, and Twilio's signature covers it.
const { createHmac, timingSafeEqual } = require('node:crypto');

const LOWEST = 2; // queue numbers, the same as in src/call.js
const HIGHEST = 30;
const LONGEST_HOLD = 90; // seconds of music
const OTHER_TRACK = 0.35;

exports.handler = async (context, event, callback) => {
  const { request, ...params } = event;
  const url = `https://${context.DOMAIN_NAME}${context.PATH}${params.s ? `?s=${params.s}` : ''}`;
  const reply = (status, twiml) => {
    const response = new Twilio.Response();
    response.setStatusCode(status);
    response.appendHeader('Content-Type', 'text/xml');
    response.setBody(`<?xml version="1.0" encoding="UTF-8"?><Response>${twiml}</Response>`);
    return callback(null, response);
  };

  const { s, ...form } = params;
  if (!isFromTwilio(context.AUTH_TOKEN, url, form, request?.headers?.['x-twilio-signature'])) return reply(403, '');
  if (!s && await isFull(context, form.To)) return reply(200, '<Reject reason="busy"/>'); // a rejected call is free

  const state = s ? JSON.parse(Buffer.from(s, 'base64url')) : {
    start: Date.now(), lang: 'en', vars: { queue: 7 }, seen: {}, reacted: {}, music: [], room: 0, at: null,
  };
  const typed = /^[\d*#]*$/.test(form.Digits ?? '') ? form.Digits ?? '' : '';
  return reply(200, answer(state, typed, !s, {
    base: context.AUDIO_BASE || 'https://kisfiu.github.io/please-hold',
    path: context.PATH,
    maxSeconds: (Number(context.MAX_MINUTES) || 60) * 60,
  }));
};

/** https://www.twilio.com/docs/usage/webhooks/webhooks-security */
const signatureOf = (token, url, form) => createHmac('sha1', token)
  .update(url + Object.keys(form).sort().map(k => k + form[k]).join('')).digest('base64');
exports.signatureOf = signatureOf;

function isFromTwilio(token, url, form, signature) {
  if (!token) console.error('AUTH_TOKEN is not set, so every request is refused');
  if (!token || !signature) return false;
  const [want, got] = [signatureOf(token, url, form), signature].map(x => Buffer.from(x));
  return want.length === got.length && timingSafeEqual(want, got);
}

/** Asks Twilio how many calls are going on. No answer counts as full: better a busy tone than an open bill. */
async function isFull({ ACCOUNT_SID, AUTH_TOKEN, MAX_CALLS }, to) {
  const max = Number(MAX_CALLS) || 2;
  const query = new URLSearchParams({ Status: 'in-progress', To: to, PageSize: max });
  try {
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT_SID}/Calls.json?${query}`, {
      headers: { Authorization: `Basic ${Buffer.from(`${ACCOUNT_SID}:${AUTH_TOKEN}`).toString('base64')}` },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    return (await response.json()).calls.length >= max;
  } catch (e) {
    console.error('could not count the calls:', e.message);
    return true;
  }
}

/** The TwiML up to the next moment the caller can press something. */
function answer(state, typed, isFirst, { base, path, maxSeconds }) {
  const now = Math.round((Date.now() - state.start) / 1000);
  const out = [];
  const clip = name => `<Play>${base}/audio/${state.lang}/${name}.mp3</Play>`;
  const gather = (attributes, sound) => out.push(`<Gather input="dtmf" ${attributes} actionOnEmptyResult="true" action="${path}?s=${
    Buffer.from(JSON.stringify(state)).toString('base64url')}">${sound}</Gather>`);
  const random = (from, to) => from + Math.floor(Math.random() * (to - from + 1));

  /** Returns 'ask' when the answer ends in a question, 'again' when the question around these steps must be repeated. */
  function run(steps, at, i = 0) {
    for (; i < steps.length; i++) {
      const step = steps[i];
      if (step.play) {
        if (!steps[i + 1]?.ask) out.push(clip(step.play)); // a question plays inside its Gather, so a key cuts it short
      } else if (step.gap) {
        if (Math.round(step.gap)) out.push(`<Pause length="${Math.round(step.gap)}"/>`); // whole seconds only
      } else if (step.number) {
        out.push(clip(`n${state.vars[step.number]}`));
      } else if (step.digits) {
        const digits = step.digits === 'typed' ? typed : state.vars[step.digits];
        for (const d of digits.replace(/\D/g, '')) out.push(clip(`n${d}`));
      } else if (step.queue) {
        state.vars.queue = Math.min(HIGHEST, Math.max(LOWEST, state.vars.queue + random(...step.queue)));
      } else if (step.roll) {
        const [name, from, to] = step.roll;
        state.vars[name] = random(from, to);
      } else if (step.lang) {
        state.lang = step.lang;
      } else if (step.newRef) {
        state.vars.ref = Array.from({ length: 9 }, () => random(0, 9)).join('');
      } else if (step.ask) {
        state.at = [...at, i];
        gather(`numDigits="${step.ask.n}" timeout="${step.ask.wait}"`, steps[i - 1]?.play ? clip(steps[i - 1].play) : '');
        return 'ask';
      } else if (step.again) {
        return 'again';
      } else {
        throw new Error(`unknown step ${JSON.stringify(step)}`);
      }
    }
  }

  /** state.at is the way to the question just asked: [scene, step, branch, step, …]. Take the branch, then finish the rest. */
  function resume() {
    const [name, ...way] = state.at;
    state.at = null;
    const levels = [];
    let steps = name === 'opening' ? script.opening : (script.scenes.find(s => s.id === name) ?? script.reactions[name]).steps;
    let at = [name];
    for (let k = 0; k < way.length; k += 2) {
      levels.unshift({ steps, at, i: way[k] });
      if (k + 1 < way.length) {
        at = [...at, way[k], way[k + 1]];
        steps = steps[way[k]].on[way[k + 1]];
      }
    }
    const { ask: { match }, on } = steps[way.at(-1)];
    const branch = !typed ? 'silent' : match && typed === state.vars[match] ? 'match' : on[typed] ? typed : 'else';
    let result = run(on[branch] ?? [], [...at, way.at(-1), branch]);
    for (const level of levels) {
      if (result === 'ask') break;
      result = run(level.steps, level.at, result === 'again' ? level.i : level.i + 1);
    }
    return result;
  }

  /** A track goes on where it stopped, or another one starts. False when no cut is short enough for the room left. */
  function hold(room = LONGEST_HOLD) {
    const wear = script.wear.filter(from => now >= from).length;
    const fitting = cuts.filter(c => c.wear === wear && c.seconds <= room);
    if (!fitting.length) return false;
    const [track, part] = state.music;
    const next = fitting.find(c => c.track === track && c.part === part + 1);
    const others = fitting.filter(c => c.track !== track);
    const from = others.length ? others : fitting;
    const cut = next && Math.random() >= OTHER_TRACK ? next : from[random(0, from.length - 1)];
    state.music = [cut.track, cut.part];
    state.room = room - cut.seconds;
    gather('numDigits="1" finishOnKey="" timeout="1"', `<Play>${base}/phone/music/${cut.file}</Play>`);
    return true;
  }

  function scene() {
    const next = nextScene(state.seen, now, state.vars);
    if (!next) return; // none is ready, so more music, as on the page
    state.seen[next.id] = now;
    return run(next.steps, [next.id]);
  }

  if (now >= maxSeconds) return `${clip('goodbye')}<Hangup/>`;
  let result;
  if (isFirst) {
    result = run(script.opening, ['opening']);
  } else if (state.at) {
    result = resume();
  } else if (typed) { // a key during the music
    const name = typed === '0' ? 'zero' : 'keys';
    const { cooldown, steps } = script.reactions[name];
    if (now - (state.reacted[name] ?? -Infinity) >= cooldown) {
      state.reacted[name] = now;
      result = run(steps, [name]);
    } else if (hold(state.room)) {
      return out.join('');
    } else {
      result = scene();
    }
  } else {
    result = scene();
  }
  if (result !== 'ask') hold();
  return out.join('');
}

/** The Director keeps its memory to itself, so give it back by letting it pick every earlier scene once more. */
function nextScene(seen, now, vars) {
  const director = new Director([]);
  const earlier = Object.entries(seen).sort((a, b) => a[1] - b[1]);
  earlier.forEach(([id, at], i) => {
    // only the last kind matters; the others need to differ from each other to be picked
    const kind = i === earlier.length - 1 ? script.scenes.find(s => s.id === id)?.kind : i;
    director.scenes = [{ id, kind, weight: 1, minAt: 0, cooldown: 0 }];
    director.next(at);
  });
  director.scenes = script.scenes;
  return director.next(now, { ...vars, ...seen });
}
