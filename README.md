# FNALC

A browser hide-and-seek horror game. After hours, the cast searches the school for you. Move between rooms, hide in closets, and track the cast on the security cameras. Survive from 12 AM to 6 AM.

Plain HTML, JavaScript and Canvas 2D. No build step. Runs on PC and mobile (touch).

> **Unofficial fan game.** Not affiliated with or endorsed by the original rights holders. The code in this repository does not cover third-party characters, art, music or text. Those stay under their owners' terms.

## Run it locally

On Windows, double-click **`Play FNALC.bat`**. It starts a local server and opens the game in your browser. Close its window to stop the server. It needs Python on your PATH.

Browsers block ES modules on `file://`, so the game needs a server. To start one by hand:

```powershell
python serve.py 8123
```

`serve.py` is Python's built-in server plus a `no-cache` header, so the browser picks up code changes on a normal reload. Plain `python -m http.server` also works, but then the browser may keep old files: press Ctrl+Shift+R after updating.

Open <http://localhost:8123>. To test a whole night quickly, open <http://localhost:8123/?speed=10> (10× game time).

## iPhone and iPad

- Safari on iPhone can't put a web page in fullscreen. To play without the browser bars, tap **Share**, then **Add to Home Screen**, and open FNALC from the new icon. The Fullscreen button on the title screen explains this.
- Sound plays even with the silent switch on (Safari 17 and later).
- If something breaks, the error shows in a red box at the bottom of the screen. Tap the box to hide it.
- To test on your own iPhone before publishing, run `python serve.py 8123 lan` and open the address it prints on the phone. The phone must be on the same Wi-Fi. Anyone on that network can reach the game while the server runs.

## How to play

- **Goal:** find the missing pages (2 on Nights 1–2, 3 on Nights 3–5) and stay hidden until 6 AM. Walk into a room to pick up what lies there. Pages appear one by one (at 12 and 2 AM, or at 12, 1 and 3 AM), and the cameras show where they are. At 6 AM without every page, you lose the night.
- **Stamina:** You have 40. Changing rooms costs 20, opening the laptop costs 8 (closing is free), entering or leaving a closet costs 5. It refills at 6 per second while you aren't moving.
- **Winded:** below 30 stamina, moving is loud. Anyone in your room or next to it hears it and comes to search. With 30 or more, moving is silent.
- **Snacks:** one snack is out at a time, in a random room; a new one appears on the hour if none is left. It gives a second wind: for 25 s moving costs nothing and is always silent.
- **Don't stay put:** after 45 s in one room you're warned, and every seeker slowly grows suspicious of it, faster while you hide there. They come to look, and are likely to open the closet. The clock for this pauses while a seeker stands behind every way out.
- **You're found when:**
  - a seeker comes into your room while you're in the open, or you walk into theirs
  - a seeker comes into your room while your laptop is open: the screen glows
  - you walk into a hall and stay there after hearing someone approach: you have up to 4 s to leave
  - you leave through the door a seeker is coming in by. Any other way out is safe
  - a seeker opens your closet. S never checks closets; N, Y and M do, if they're suspicious
- **Suspicion:** N, Y and M open a closet only sometimes. Each one remembers what it heard, room by room, and forgets slowly. They get more suspicious when you:
  - stumble while winded, or get out of a closet near them (getting in is silent)
  - open the laptop near them, or leave it open while they're next door
  - hide in the same closet more than once
  - stay in one room too long

  With none of these, N and Y never open a closet. The game-over screen says what gave you away.

  M is more likely to check than the others, and searches each classroom for 20 s. Seekers that meet share what they suspect.
- **Breathers:** when seekers stay close to you for a while, the nearest ones leave on a break, but never in the middle of a visit. S goes to the cafeteria; N and Y go to the library, sometimes together. M never leaves. On Night 4, S, N and Y also take longer breaks of their own, so you have time to move.
- **Laptop:** cameras in all 11 rooms. Battery drains while it's open (about 4 min 45 s of use per night) and can't be recharged.

## Controls

| Action | Mouse / keyboard | Touch |
|---|---|---|
| Move | Click a lit room on the map (bottom left), or MOVE HERE on a camera next to you | Tap |
| Hide / leave the closet | Click the closet, or H | Tap |
| Laptop | ▲ LAPTOP bar, or Tab | Tap the bar |
| Switch camera | Click on the map, or 1–9, 0, - | Tap on the map |
| Pause | Escape, or the II button | Tap II |

The game also pauses when you switch tabs or turn your phone upright. From the pause screen you can go back to the title.

**Options** (title screen): rename the characters. Names are saved in the browser and used on the game-over screen and in night intros. Leave a box empty for the default name.

## Let an AI agent play

Any AI agent that can run shell commands can play a text version of the game. You need [Node](https://nodejs.org) 22.7 or newer. Open the agent in this folder and tell it:

> Run `node agent/play.mjs` and follow the guide it prints. Play as `my-agent` until your game is over, then tell me how it went.

Afterwards, `node agent/play.mjs my-agent results` lists every attempt. The guide, with options such as a clock that runs while the agent thinks, is [agent/README.md](agent/README.md).

## Adding your assets

All content goes through **`js/content.js`**. The engine never names a character. It only knows slot ids `S`, `N`, `Y`, `M` (and `X` later).

1. Put the file in `assets/`, for example `assets/img/rooms/west-hall.webp`.
2. Put its path in `js/content.js`, starting with `./`, for example `image: './assets/img/rooms/west-hall.webp'`.
3. Reload the page. A missing or misspelled file shows in red at the top-left of the title screen, and the game uses the placeholder.

Paths are case-sensitive on GitHub Pages: `Hall.webp` and `hall.webp` are different files.

### Formats

- **Images:** `.webp` (best) or `.png`. Use transparent PNG/WebP for cutouts and overlays.
- **Sounds:** `.mp3` (works everywhere, including Safari). Mono is fine for effects.

### Images

| Where in `content.js` | Size | What it is |
|---|---|---|
| `ROOMS.<room>.image` | 1280×720 | Room background, **without characters**. Used both for your view of the room and for its camera. Rooms: `hallW`, `hallE`, `cross`, `innerN`, `innerS`, `W1`–`W3`, `E1`–`E3`. Classrooms can share one image |
| `IMAGES.closet` | 1280×720, transparent | View from inside the closet: dark slats, transparent gaps where the room shows through |
| `IMAGES.title` | 1280×720 | Title screen background |
| `IMAGES.page`, `IMAGES.snack` | Any size, transparent | Pick-ups lying on the floor, seen on cameras (drawn about 70 px tall) |
| `SLOTS.<id>.sprites.moving` | Any size, transparent | Shown on cameras while walking, and for the first half of a stay |
| `SLOTS.<id>.sprites.staying` | Same | From halfway through a stay |
| `SLOTS.<id>.sprites.leaving` | Same | The last second before leaving |
| `SLOTS.<id>.sprites.leavingRare` | Same | Replaces `leaving` with chance `leavingRareChance` (for example `0.1`) |
| `SLOTS.<id>.sprites.found` | Same | The jumpscare when this character finds you. Keeps its shape and fills the screen height. `images.jumpscare` overrides it |
| `SLOTS.<id>.images.closet` | 1280×720 | What you see through the slats while that character checks your closet (a close-up works well) |
| `SLOTS.<id>.images.jumpscare` | 1280×720, transparent | Jumpscare. The game zooms and shakes it |

- **Backgrounds:** set `HALL`, `INNER` and `OUTER` near the top of `ROOMS` to give all halls, inner classes or outer classes one shared image. Images are stretched to 1280×720.
- **Closet position:** `INNER_CLOSET` and `OUTER_CLOSET` (or a room's own `closetRect`) say where the closet sits in the image, in 1280×720 pixels. It is also the tap area for hiding. `LAYOUT.closet` is the fallback.
- **Sprite position:** `ROOMS.<room>.spot` is where a character stands on that camera: `x` is the center, `y` the bottom edge, `h` the height in pixels. Sprites cut off at the waist or thighs look right with `y: 720`.
- Any missing sprite state falls back to `moving`, then to the placeholder figure.

### Sounds

| Where in `content.js` | What it is |
|---|---|
| `AUDIO.titleMusic` | Title screen loop |
| `AUDIO.ambience` | Night loop, plays the whole night |
| `AUDIO.gameOver` | Game-over screen loop |
| `AUDIO.uiHover`, `AUDIO.uiSelect` | Mouse moving onto a button; pressing a button |
| `AUDIO.closetLoop` | Loops while you hide in a closet |
| `AUDIO.nearby` | Now and then while a seeker is in or next to your room, with the caption "You hear movement." (`TUNING.nearby` sets how often) |
| `AUDIO.footsteps` | A seeker in a room next to yours. Played left or right by map position |
| `AUDIO.doorOpen` | A seeker comes into your room |
| `AUDIO.playerStep` | You change rooms |
| `AUDIO.closetOpen`, `AUDIO.closetClose` | Closet doors (yours and a seeker's check) |
| `AUDIO.gasp` | A winded move |
| `AUDIO.laptopOpen`, `AUDIO.laptopClose`, `AUDIO.camSwitch`, `AUDIO.batteryDead` | Laptop |
| `AUDIO.chime` | 6 AM |
| `AUDIO.pickup` | You pick up a page or a snack |
| `AUDIO.jumpscare` | Default jumpscare sound |
| `SLOTS.<id>.sounds.jumpscare` | Per-character jumpscare. Overrides the default |

### Fonts

The interface is a dark take on DDLC's menus: white headings with pink outlines, dark boxes with pink borders, polka dots. DDLC uses **Riffic Free Bold** for headings and **Aller** for body text. Put the font files in `assets/fonts/` and set their paths in `FONTS` in `js/content.js`:

```js
export const FONTS = {
  heading: './assets/fonts/RifficFree-Bold.ttf',
  body: './assets/fonts/Aller_Rg.ttf',
};
```

Left `null`, similar system fonts are used. Colors are in `THEME` at the top of `js/ui.js`.

### Names and text

In `NIGHTS[].intro`, write `{S}`, `{N}`, `{Y}` or `{M}` where a character's name should go. It shows the player's custom name from Options, or `SLOTS.<id>.name`.

- `SLOTS.<id>.name`: the name on the game-over screen.
- `ROOMS.<room>.name`: room names on buttons, the HUD and cameras.
- `NIGHTS[i].intro`: text before each night.
- `TEXT`: title, disclaimer, captions and end text.

### Suggested folders

```
assets/
  img/
    ui/          title.webp, closet.webp
    rooms/       west-hall.webp, east-hall.webp, cross-hall.webp, class.webp, ...
    cast/S/      cam.webp, closet.webp, jumpscare.webp
  audio/
    music/       title.mp3, ambience.mp3
    sfx/         footsteps.mp3, door-open.mp3, ...
    cast/S/      jumpscare.mp3
```

## Tuning

- `TUNING` in `content.js`: night length, stamina costs, battery, move time, closet timing.
- `NIGHTS`: each slot's aggression (0–20) and start delay.
- `SLOTS.<id>`: move interval, hall speed, search time, closet checks (`closetBias`), breaks (`breakRoom`, `breakChance`, `breakStay`, `breakWith`).
- `TUNING.suspicion` and `TUNING.tension`: how suspicion builds and fades, and when seekers are sent away.
- `TUNING.stale`: when staying in one room starts to draw seekers. `TUNING.snack`: how long a snack lasts. A night's `pages` sets how many pages it hides, and `slots` changes slot fields for that night only.

## Testing a night

While `TESTING.nightSelect` in `js/content.js` is `true`, the title screen shows **TEST: start at** with a button per night. Set it to `false` before publishing.

## Publishing on GitHub Pages

1. Create a repository named `fnalc` and push this folder to its `main` branch.
2. In the repository, open **Settings → Pages**. Set **Source** to *Deploy from a branch*, then pick `main` and `/ (root)`.
3. The game is live at `https://<your-username>.github.io/fnalc/` after a minute or two.

All paths are relative (`./...`), so the game works under `/fnalc/`.

## Code map

| File | Job |
|---|---|
| `js/content.js` | All content and tuning |
| `js/main.js` | Boot, main loop, screens |
| `js/night.js` | One night: clock, stamina, battery, moving, hiding, laptop |
| `js/room.js` | Your room view, the closet view, and room backgrounds |
| `js/laptop.js` | Cameras |
| `js/map.js` | The H map: always on in rooms (tap to move), camera picker on the laptop |
| `js/ai/director.js` | Moves the seekers, runs searches and noise, decides when you're found, validates `content.js` |
| `js/ai/behaviors/` | One file per behavior (`patrol.js` for `S`, `classes.js` for `N`). Register new ones in `index.js` |
| `js/audio.js` | Web Audio, with synthesized placeholder sounds |
| `js/assets.js` | Loads the files named in `content.js` |
| `js/input.js`, `js/ui.js`, `js/save.js` | Input, drawing helpers, save data |
| `agent/` | Text version for AI agents: `play.mjs`, its guide and its self-check |
