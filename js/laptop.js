// Laptop: camera feed, static, H map. Tapping the map switches cameras; MOVE HERE walks to a linked room.
import { ROOMS } from './content.js';
import { drawRoomBg, drawSeeker, drawItem } from './room.js';
import { drawMap } from './map.js';
import * as ui from './ui.js';

const { W, H } = ui;
const FEED = { x: 24, y: 84, w: 832, h: 468 };
const CAMS = Object.entries(ROOMS).filter(([, r]) => r.cam).map(([id, r]) => ({ id, ...r }));

export function drawLaptop(ctx, n) {
  ui.darkBg(ctx);
  ui.panel(ctx, FEED.x - 6, FEED.y - 6, FEED.w + 12, FEED.h + 12, { lw: 3 });
  const cam = CAMS.find(c => c.cam === n.cam);

  // Feed, drawn in 1280x720 camera space and scaled into the feed box.
  ctx.save();
  ctx.beginPath();
  ctx.rect(FEED.x, FEED.y, FEED.w, FEED.h);
  ctx.clip();
  ctx.translate(FEED.x, FEED.y);
  ctx.scale(FEED.w / W, FEED.h / H);
  drawRoomBg(ctx, cam);
  if (n.items[cam.id]) drawItem(ctx, n.items[cam.id]);
  const here = n.director.at(cam.id);
  here.forEach((a, i) => drawSeeker(ctx, a, cam.spot, i - (here.length - 1) / 2));
  ctx.fillStyle = 'rgba(30,70,55,.18)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.min(1, 0.1 + Math.max(0, n.disrupt) * 1.2);
  ctx.drawImage(ui.noiseFrame(), FEED.x, FEED.y, FEED.w, FEED.h);
  ctx.restore();
  if (n.disrupt > 0.35) ui.heading(ctx, 'SIGNAL LOST', FEED.x + FEED.w / 2, FEED.y + FEED.h / 2, { size: 44 });

  ui.heading(ctx, `CAM ${cam.cam}  ${cam.name}`, FEED.x + 16, FEED.y + 28, { align: 'left', size: 24, ow: 3 });
  if ((performance.now() / 600 | 0) % 2) {
    ctx.fillStyle = '#e0475b';
    ctx.beginPath();
    ctx.arc(FEED.x + FEED.w - 28, FEED.y + 26, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Move to the watched room, if it's next to the player.
  if (cam.id === n.room) ui.heading(ctx, 'YOU ARE HERE', FEED.x + FEED.w - 16, 584, { align: 'right', size: 22, ow: 3 });
  else if (!n.hidden && ROOMS[n.room].links.includes(cam.id)) ui.button(ctx, `go:${cam.id}`, FEED.x + FEED.w - 240, 560, 240, 50, 'MOVE HERE');

  drawMap(ctx, n, { x: 870, y: 84, scale: 1, mode: 'cams' });
}
