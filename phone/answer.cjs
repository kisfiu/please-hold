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
