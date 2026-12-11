// The H map, shared by the room view (tap a room next to you to move there) and the laptop (tap to switch camera).
// Map rectangles in content.js are in laptop-screen space, inside PANEL; other placements scale from it.
import { ROOMS } from './content.js';
import * as ui from './ui.js';

const PANEL = { x: 870, y: 84, w: 392, h: 468 };

// opts: { x, y, scale, mode: 'move' | 'cams' }
export function drawMap(ctx, n, { x, y, scale, mode }) {
  const tx = v => x + (v - PANEL.x) * scale, ty = v => y + (v - PANEL.y) * scale;
  ui.panel(ctx, x, y, PANEL.w * scale, PANEL.h * scale, { fill: mode === 'cams' ? ui.THEME.boxFill : 'rgba(26,12,22,.85)', lw: mode === 'cams' ? 3 : 2 });
  ui.heading(ctx, 'MAP', x + 12, y + 18 * scale, { align: 'left', size: Math.round(18 * scale), ow: 3, shadow: 0 });

  const size = Math.max(11, Math.round(17 * scale));
  const canMove = mode === 'move' && !n.hidden && !n.transit;
  for (const [id, r] of Object.entries(ROOMS)) {
    if (!r.map || r.noPlayer) continue;
    const bx = tx(r.map.x), by = ty(r.map.y), bw = r.map.w * scale, bh = r.map.h * scale;
    if (mode === 'cams') {
      ui.button(ctx, `cam${r.cam}`, bx, by, bw, bh, `${r.cam}`, { active: r.cam === n.cam, size });
      continue;
    }
    const here = id === n.room;
    const open = canMove && ROOMS[n.room].links.includes(id);
    const over = open && ui.hover === `go:${id}`;
    ctx.globalAlpha = here || open ? 1 : 0.3;
    ui.panel(ctx, bx, by, bw, bh, {
      fill: here ? ui.THEME.pink : over ? ui.THEME.boxHover : open ? 'rgba(70,28,58,.95)' : 'rgba(40,30,38,.9)',
      border: open || here ? ui.THEME.border : 'rgba(244,166,207,.5)',
      lw: open ? 3 : 2,
    });
    if (here) ui.heading(ctx, r.short ?? r.name, bx + bw / 2, by + bh / 2, { size, ow: 2, shadow: 0, outline: '#6a2050' });
    else ui.text(ctx, r.short ?? r.name, bx + bw / 2, by + bh / 2, { size, weight: 'bold', outline: false, color: over ? '#fff' : open ? ui.THEME.text : '#aaa' });
    ctx.globalAlpha = 1;
    if (open) ui.hit(`go:${id}`, bx, by, bw, bh);
  }

  for (const r of Object.values(ROOMS)) {
    if (r.kind !== 'offmap' || !r.map) continue;
    ui.text(ctx, `↓ ${r.name}`, tx(r.map.x + r.map.w / 2), ty(r.map.y + r.map.h / 2), { size: Math.max(10, Math.round(13 * scale)), color: ui.THEME.border, outline: false });
  }
  const me = ROOMS[n.room].map;
  ctx.beginPath();
  ctx.arc(tx(me.x + me.w / 2), ty(me.y + me.h - 12), 7 * scale, 0, Math.PI * 2);
  ctx.fillStyle = ui.THEME.pink;
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
}
