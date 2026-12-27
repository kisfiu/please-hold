// node phone/build.js: cuts the hold music and writes twilio-function.cjs, the one file to paste into Twilio.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = path => fileURLToPath(new URL(path, import.meta.url));
const read = path => readFileSync(at(path), 'utf8');
const BYTES_A_SECOND = 4000; // render.py makes every mp3 32 kbit/s
const secondsOf = path => statSync(at(path)).size / BYTES_A_SECOND;

/** <Play> cannot stop halfway, so the music has to come in pieces of 20 to 90 seconds. */
function cutMusic({ music, wear }) {
  const lengths = [35, 62, 48, 80, 27, 55, 71];
  let turn = 0;
  rmSync(at('music'), { recursive: true, force: true });
  mkdirSync(at('music'));
  for (const { file } of music) {
    for (let w = 0; w <= wear.length; w++) {
      const source = `../audio/music/${file}${w ? `-worn${w}` : ''}.mp3`;
      const total = Math.floor(secondsOf(source));
      for (let from = 0, part = 0; total - from >= 20; part++) {
        let length = lengths[turn++ % lengths.length];
        if (total - from - length < 20) length = Math.min(total - from, 89);
        execFileSync('ffmpeg', ['-v', 'error', '-ss', from, '-t', length, '-i', at(source),
          '-af', `afade=t=in:d=0.3,afade=t=out:st=${length - 0.5}:d=0.5`,
          '-ar', '16000', '-ac', '1', '-b:a', '32k', at(`music/${file}.${w}.${part}.mp3`)].map(String));
        from += length;
      }
    }
  }
}

export function bundle() {
  const { opening, scenes, reactions: { zero, keys }, wear } = JSON.parse(read('../script.json'));
  const cuts = readdirSync(at('music')).sort().map(file => {
    const [track, worn, part] = file.split('.');
    return { file, track, wear: +worn, part: +part, seconds: Math.round(secondsOf(`music/${file}`)) };
  });
  const director = read('../src/director.js').replace(/^export /gm, '');
  if (/^(import|export)\b/m.test(director)) throw new Error('src/director.js now imports something: build.js cannot join that');
  return `// Made by phone/build.js. Do not edit: change script.json, src/director.js or phone/answer.cjs and build again.
const script = ${JSON.stringify({ opening, scenes, reactions: { zero, keys }, wear })};
const cuts = ${JSON.stringify(cuts)};

${director}
${read('answer.cjs')}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  cutMusic(JSON.parse(read('../script.json')));
  writeFileSync(at('twilio-function.cjs'), bundle());
  console.log(`${readdirSync(at('music')).length} pieces of music, twilio-function.cjs ready`);
}
