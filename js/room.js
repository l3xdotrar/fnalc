// The player's view of their current room, and the view from inside its closet.
// drawRoomBg is shared with the cameras, so one background image serves both.
import { ROOMS, LAYOUT, IMAGES } from './content.js';
import { img } from './assets.js';
import * as ui from './ui.js';
import { drawMap } from './map.js';

const { W, H } = ui;

export function drawRoomView(ctx, n) {
  const room = ROOMS[n.room];
  drawRoomBg(ctx, room);

  if (n.hidden) {
    // Seekers in the room stay visible through the slats; one opening the closet fills the view.
    const here = n.director.at(n.room);
    const checker = here.find(a => a.checking);
    here.filter(a => a !== checker).forEach((a, i, all) => drawSeeker(ctx, a, room.spot, i - (all.length - 1) / 2));
    if (checker) {
      const im = img(checker.slot.images?.closet);
      if (im) ui.cover(ctx, im, 0, 0, W, H);
      else drawSeeker(ctx, checker, { x: W / 2, y: H + 380, h: 1300 });
    }
    const over = img(IMAGES.closet);
    if (over) ctx.drawImage(over, 0, 0, W, H);
    else slatsPlaceholder(ctx);
    ui.button(ctx, 'hide', 530, 580, 220, 52, 'LEAVE CLOSET');
  } else if (room.closet) {
    const c = room.closetRect || LAYOUT.closet;
    ui.button(ctx, 'hide', c.x, c.y, c.w, c.h, '', { invisible: true });
    ui.button(ctx, 'hide', c.x + c.w / 2 - 80, c.y + c.h - 70, 160, 50, 'HIDE');
  }

  // Always-on map, bottom left: rooms next to you are lit and tappable, the rest dimmed.
  drawMap(ctx, n, { x: 16, y: 376, scale: 0.7, mode: 'move' });
}

export function drawRoomBg(ctx, r) {
  const bg = img(r.image);
  if (bg) return ctx.drawImage(bg, 0, 0, W, H);
  ctx.fillStyle = '#2a2d34';
  ctx.fillRect(0, 0, W, 430);
  ctx.fillStyle = '#1a1c21';
  ctx.fillRect(0, 430, W, H - 430);
  ctx.strokeStyle = '#4a505c';
  ctx.lineWidth = 4;
  if (r.kind === 'class') {
    ctx.fillStyle = '#1f3a2c';
    ctx.fillRect(180, 90, 600, 200);
    ctx.fillStyle = '#4a4036';
    for (let row = 0; row < 3; row++) {
      const s = 1 + row * 0.25;
      for (let c = 0; c < 4; c++) ctx.fillRect(480 + (c - 1.5) * (190 + row * 40) - 55 * s, 470 + row * 75, 110 * s, 28 * s);
    }
    if (r.closet) {
      const c = r.closetRect || LAYOUT.closet;
      ctx.fillStyle = '#4b3d30';
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = '#2b2219';
      ctx.strokeRect(c.x + 4, c.y + 4, c.w - 8, c.h - 8);
      ctx.beginPath();
      ctx.moveTo(c.x + c.w / 2, c.y + 8);
      ctx.lineTo(c.x + c.w / 2, c.y + c.h - 8);
      ctx.stroke();
      ctx.fillStyle = '#7a6548';
      for (let y = c.y + 30; y < c.y + 150; y += 14) {
        ctx.fillRect(c.x + 20, y, c.w / 2 - 34, 5);
        ctx.fillRect(c.x + c.w / 2 + 14, y, c.w / 2 - 34, 5);
      }
    }
  } else if (r.kind === 'hall') {
    ctx.fillStyle = '#20232a';
    ctx.fillRect(560, 280, 160, 120);
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of [[0, 0, 560, 280], [W, 0, 720, 280], [0, H, 560, 400], [W, H, 720, 400]]) {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    for (const x of [140, 300, 440]) {
      ctx.moveTo(x, x * 0.5); ctx.lineTo(x, H - x * 0.45);
      ctx.moveTo(W - x, x * 0.5); ctx.lineTo(W - x, H - x * 0.45);
    }
    ctx.stroke();
  }
  ui.text(ctx, r.name.toUpperCase(), W / 2, 200, { size: 64, weight: 'bold', color: 'rgba(255,255,255,.08)' });
}

function slatsPlaceholder(ctx) {
  ctx.fillStyle = 'rgba(6,5,9,.94)';
  for (let x = 0; x < W; x += 64) ctx.fillRect(x + 32, 0, 32, H); // half bars, half gaps, so the room shows through
  ctx.fillRect(0, 0, W, 120);
  ctx.fillRect(0, 600, W, H - 600);
}

// Which sprite state a seeker is in. See SLOTS in content.js.
export function spriteState(a) {
  const leave = a.rareLeave ? 'leavingRare' : 'leaving';
  if (a.mode === 'entering' && a.departing) return leave; // waiting out the entry warning right after a stay
  if (a.mode !== 'search') return 'moving';
  if (a.stay - a.t <= (a.slot.leavingTime ?? 2)) return leave;
  return a.t >= a.stay / 2 ? 'staying' : 'moving';
}

// One seeker standing at `spot` (x center, y bottom, h height), shifted sideways by `offset` places.
export function drawSeeker(ctx, a, spot, offset = 0) {
  const x = spot.x + offset * 170;
  const s = a.slot.sprites || {};
  const im = img(s[spriteState(a)]) || img(s.moving);
  if (im) {
    const w = im.width * spot.h / im.height;
    ctx.drawImage(im, x - w / 2, spot.y - spot.h, w, spot.h);
  } else ui.drawFigure(ctx, x, spot.y, spot.h, a.slot.color, a.id);
}
