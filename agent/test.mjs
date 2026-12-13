// Self-check for play.mjs. Run: node agent/test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const name = 'selftest', file = path.join(dir, 'saves', name + '.json');
const play = cmds => execFileSync(process.execPath, [path.join(dir, 'play.mjs'), name, cmds], { encoding: 'utf8' });
const saved = () => JSON.parse(fs.readFileSync(file, 'utf8'));

try {
  // The same seed and commands give the same night, whether sent in one call or several.
  const cmds = ['start', 'laptop', 'scan', 'close', 'hide', 'rest 30', 'rest 30', 'unhide', 'move hallw', 'move w1'];
  play('new seed=check'); cmds.forEach(play);
  const last = play('look');
  play('new seed=check'); cmds.forEach(c => play(c));
  assert.equal(play('look'), last);

  // A full game of hiding ends, with every attempt on record.
  play('new seed=camper tries=2');
  let text = '';
  for (let i = 0; i < 200 && !text.includes('YOUR GAME IS OVER'); i++) text = play(saved().cmds ? 'rest 60' : 'start; hide');
  assert.match(text, /YOUR GAME IS OVER/);
  assert.equal(saved().results.length, 2);
  assert.match(play('results'), /Night 1 #2: lost/);

  // Mistakes cost no time and drop the rest of the chain.
  play('new seed=check'); play('start');
  text = play('move w1; hide');
  assert.match(text, /no door from innerN to "w1"/);
  assert.match(text, /Not done: hide/);
  assert.match(text, /12 AM \+ 0 of/);

  // With a speed, the clock runs between calls.
  play('new seed=check speed=10'); play('start');
  await new Promise(r => setTimeout(r, 300));
  assert.match(play('look'), /s went by while you were thinking/);

  // New game code restarts the attempt instead of replaying it wrongly.
  fs.writeFileSync(file, JSON.stringify({ ...saved(), engine: 'old' }));
  assert.match(play('look'), /this attempt starts over/);
  console.log('ok');
} finally {
  fs.rmSync(file, { force: true });
}
