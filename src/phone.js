import { Call, isEmergency } from './call.js';
import { Player } from './player.js';
import { beep } from './tones.js';

const $ = id => document.getElementById(id);
const phone = $('phone');
const options = new URLSearchParams(location.search);
const script = await (await fetch('script.json')).json();
const player = new Player({ tracks: script.music });
const clock = { now: () => performance.now() / 1000, sleep: s => new Promise(r => setTimeout(r, s * 1000)) };

const only = script.scenes.find(s => s.id === options.get('scene'))?.id ?? null;

let number = '';
let call = null;
let ticker;

const show = screen => { phone.dataset.screen = screen; };
const time = s => {
  const two = n => String(Math.floor(n)).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(s / 60 % 60)}:${two(s % 60)}` : `${two(s / 60)}:${two(s % 60)}`;
};

// ---------- keys ----------
const LETTERS = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ', 0: '+' };
for (const [pad, press] of [[$('dial-keys'), dial], [$('call-keys'), type]]) {
  for (const key of '123456789*0#') {
    const b = document.createElement('button');
    b.dataset.key = key;
    b.append(key === '*' ? '∗' : key);
    if ('*#'.includes(key)) b.className = 'sign';
    else b.append(Object.assign(document.createElement('small'), { textContent: LETTERS[key] ?? '' }));
    b.setAttribute('aria-label', { '*': 'star', '#': 'hash' }[key] ?? key);
    b.onclick = () => press(key);
    pad.append(b);
  }
}

function dial(key) {
  beep(key);
  setNumber(number + key);
}

function type(key) {
  beep(key);
  $('typed').textContent += key;
  call.press(key);
}

function setNumber(n) {
  number = n.slice(0, 20);
  $('number').textContent = number;
  $('delete').hidden = !number;
}

// Holding 0 gives +, like on the phone.
const zero = $('dial-keys').querySelector('[data-key="0"]');
let holding;
zero.onpointerdown = () => { holding = setTimeout(() => { holding = null; setNumber(`${number}+`); }, 500); };
zero.onpointerleave = () => clearTimeout(holding);
zero.onclick = e => { if (holding === null && e.detail) { holding = undefined; return; } clearTimeout(holding); dial('0'); };

$('delete').onclick = () => setNumber(number.slice(0, -1));

document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('about').open) return;
  const screen = phone.dataset.screen;
  if (/^[\d*#]$/.test(e.key)) {
    if (screen === 'keypad') dial(e.key);
    if (screen === 'in-call') { $('in-call').classList.add('typing'); type(e.key); }
  } else if (screen === 'keypad' && e.key === 'Backspace') setNumber(number.slice(0, -1));
  else if (screen === 'keypad' && e.key === 'Enter' && document.activeElement === document.body) start();
});

// ---------- the call ----------
function start() {
  const recent = recents();
  if (!number) return setNumber(recent[0]?.number ?? ''); // the phone redials the last number too
  if (isEmergency(number)) return about(true);
  call = new Call({
    number, script, player, clock,
    fast: options.has('fast'),
    only,
    held: (Number(options.get('held')) || 0) * 60,
    onAnswer: () => {
      $('status').setAttribute('role', 'timer'); // a status would be read out every second
      const tick = () => { $('status').textContent = time(call.seconds); };
      tick();
      ticker = setInterval(tick, 250);
    },
  });
  player.loud = false;
  player.lang = only && options.get('lang') === 'hu' ? 'hu' : 'en'; // a full call asks for the language itself
  player.unlock();
  $('who').textContent = number;
  $('status').setAttribute('role', 'status');
  $('status').textContent = 'calling…';
  $('typed').textContent = '';
  $('in-call').classList.remove('typing');
  for (const b of [$('mute'), $('speaker')]) b.setAttribute('aria-pressed', false);
  show('in-call');
  $('who').focus();
  call.run();
}

function end() {
  const held = call.seconds;
  clearInterval(ticker);
  call.hangUp();
  saveRecent({ number, held, at: Date.now() });
  $('held').textContent = time(held);
  $('place').textContent = held ? `You were number ${call.vars.queue} in the queue.` : 'It was still ringing.';
  show('ended');
  $('held').focus();
}

$('call').onclick = start;
$('again').onclick = start;
$('end').onclick = end;
$('done').onclick = () => { setNumber(''); show('keypad'); $('call').focus(); };
$('show-keys').onclick = () => $('in-call').classList.add('typing');
$('hide-keys').onclick = () => $('in-call').classList.remove('typing');
$('mute').onclick = () => call.notice(toggle($('mute')) ? 'mute' : 'unmute');
$('speaker').onclick = () => {
  player.loud = toggle($('speaker'));
  if ($('speaker').getAttribute('aria-pressed') === 'true') call.notice('speaker');
};

let leftAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leftAt = clock.now();
  else if (phone.dataset.screen === 'in-call' && clock.now() - leftAt > 4) call.notice('away');
});

function toggle(button) {
  const on = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed', on);
  return on;
}

// ---------- recents: kept in this browser only ----------
function recents() {
  try { return JSON.parse(localStorage.getItem('recents')) ?? []; } catch { return []; }
}

function saveRecent(entry) {
  try { localStorage.setItem('recents', JSON.stringify([entry, ...recents()].slice(0, 30))); } catch { /* private mode */ }
}

function showRecents() {
  const items = recents().map(r => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    const when = new Date(r.at).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    b.append(r.number, Object.assign(document.createElement('small'), { textContent: `held ${time(r.held)} · ${when}` }));
    b.onclick = () => { setNumber(r.number); start(); };
    li.append(b);
    return li;
  });
  $('recent-list').replaceChildren(...items);
  if (!items.length) $('recent-list').innerHTML = '<li><p>No calls yet.</p></li>';
}

document.querySelector('nav').onclick = e => {
  const tab = e.target.closest('[data-tab]')?.dataset.tab;
  if (!tab) return;
  if (tab === 'recents') showRecents();
  show(tab);
};

function about(emergency) {
  $('about-emergency').hidden = !emergency;
  $('about').setAttribute('aria-describedby', emergency ? 'about-emergency' : '');
  $('about').showModal();
}
$('about-open').onclick = () => about(false);
phone.dataset.ready = '';
