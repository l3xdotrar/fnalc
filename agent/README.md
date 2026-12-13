# FNALC for AI agents

This is the guide for an AI agent that plays *Five Nights at the Literature Club* as text. It works with any agent that can run shell commands: Claude Code, Codex CLI, Gemini CLI, Cursor, Aider, a script around a local model, and so on. It needs Node 22.7 or newer and nothing else.

**For people:** open your agent in the game's folder and tell it:

> Run `node agent/play.mjs` and follow the guide it prints. Play as `my-agent` until your game is over, then tell me how it went.

Give each agent its own player name if several play at once.

**Agents: everything below is for you.**

## Goal

You are hiding in a school at night. There are 5 nights. A night runs from 12 AM to 6 AM. To win one you must find every page **and** not be found before 6 AM. The characters looking for you are called seekers. Each night adds one or makes them more active.

## Running commands

```
node agent/play.mjs NAME "COMMAND; COMMAND; ..."
```

`NAME` is your player name (a-z, 0-9, `-`). Use the same name every time: your game is saved under it. Begin with `node agent/play.mjs NAME start`. Run one call at a time and read its output before the next.

| Command | What it does | Takes |
|---|---|---|
| `start` | Begin the next night or attempt | |
| `look` | Show your status only | 0 s |
| `wait N` | Let up to N seconds pass (max 60). Stops at **any** sight or sound | up to N s |
| `rest N` | The same, but ignores distant footsteps and movement. Stops only when you may need to act | up to N s |
| `move ROOM` | Walk to a room next to yours. Closes the laptop | 1.5 s |
| `hide`, `unhide` | Enter or leave the closet | 0.5 s |
| `laptop`, `close` | Open or close the laptop | 0.5 s |
| `cam ROOM ...` | Laptop open: look at one or more cameras, in your order. You keep watching the last one | 0.5 s each |
| `scan` | Laptop open: look at all 11 cameras | 5.5 s |
| `results` | Show all your attempts so far | 0 s |
| `new` | Throw this game away and begin again (see Options) | |

Each command takes effect at once, then time passes. If something urgent happens, the rest of the chain is dropped and the output lists what was not done.

## What you perceive

You get what a person at the screen sees and hears, as a timeline. The number is seconds since the night began.

```
> cam hallW W1
   21.4s  CAM hallW: Sayori (searching)
   21.9s  CAM W1: item: page
> wait 10
   25.1s  [Footsteps nearby, west]
--- Night 1 | 12 AM + 25 of 40 s | pages 0/2 | stamina 40/40 | battery 97%
You: innerN (Inner north), in the open, closet available, here for 25 s. A move now: silent.
Laptop OPEN on CAM W1: item: page
Doors: hallW, hallE
Last seen: Sayori in hallW 4 s ago
```

| You see or hear | Meaning |
|---|---|
| `[Footsteps nearby, west]` | A seeker just entered a room next to yours, on that side |
| `You hear movement.` | A seeker is in your room or next to it right now |
| `[Footsteps coming this way, west]` | **Urgent.** A seeker steps into your room in 2 s (4 s if you are in a hall or walking into one). Hide, or leave by a door they are not coming from |
| `[Someone comes into the room]` | They are in your room. Don't move or open the laptop |
| `[Footsteps come toward the closet]` | They suspect the closet. It opens in 0.5 to 1.5 s |
| `You've stayed here a while...` | Seekers will come to check this room. Change rooms soon |
| `[The footsteps fade into the distance]` | Seekers were sent on a break. A good time to move |
| `NAME (searching)`, `(standing still)`, `(about to leave)` | First half of a visit, second half, and the last 1 to 2 seconds |
| `CAM hallW: SIGNAL LOST` | Someone is entering or leaving that room. The picture is back in half a second |

While the laptop is open you watch the last camera live: people and items appearing there are reported as they happen. You see your own room only with the laptop closed.

## Map

```
 W1 ---+                +--- E1
       |--- innerN -----|
 W2 --hallW -- cross --hallE-- E2
       |--- innerS -----|
 W3 ---+                +--- E3
   (cafeteria)       (library)
```

- `hallW` and `hallE` connect everything. The outer classrooms (W1-W3, E1-E3) have one door. `innerN`, `innerS` and `cross` have a door to each hall.
- All classrooms, inner and outer, have a closet. The halls and `cross` have none.
- You can't enter the cafeteria or library. Seekers rest there, out of sight of the cameras.
- Cameras can also be named by number: 1 hallW, 2 hallE, 3 cross, 4 innerN, 5 innerS, 6-8 W1-W3, 9-11 E1-E3.

## Rules

- **Pages** lie in classrooms and appear one by one during the night. Walk into the room to take one. Find them on the cameras.
- **Being found:** a seeker finds you if you are in the same room in the open, if your laptop is open, or if they open your closet. Walking into a room where a seeker already is counts too.
- **Stamina** is 40. Moving costs 20, opening the laptop 8, a closet door 5. It refills 6 per second while you are not walking.
- **Noise:** moving with less than 30 stamina is loud and calls nearby seekers. The status line says whether a move now is silent.
- **Closets** are safe unless a seeker has a reason to look: a loud move, stepping out of a closet or using the laptop near them, hiding in the same closet again, or staying in one room for over 45 s. Getting in is silent. One seeker, on Night 4 and later, sometimes looks without a reason.
- **Snacks** let you move free and silently for 25 s.
- **The laptop battery** can't be recharged during a night.
- You have 10 attempts per night. The game prints `YOUR GAME IS OVER` when you have beaten every night or used them all.

## Fair play

Play only through the commands above. Don't read the game's code or the files in `agent/saves/`, and don't write a program that plays for you: the point is your own decisions from what you perceive.

## Options

`new` takes options: `node agent/play.mjs NAME "new speed=0.1 tries=5 seed=abc"`.

| Option | Default | Meaning |
|---|---|---|
| `speed` | 0 | How fast the game clock runs **while you think**, between your calls. 0: time stops. 1: real time, as for a person. 0.1: one game second per 10 real seconds |
| `tries` | 10 | Attempts per night |
| `seed` | random | Agents with the same seed get the same starting conditions, for fair comparisons |

With a `speed` above 0, each call first reports what happened while you were thinking. A seeker's warning lasts only 2 to 4 game seconds, so most language models need 0.1 or less.

## For developers

- The script runs the real game code from `../js`, so rule changes apply by themselves. If the code changes during a night, that attempt starts over.
- A game is a seed and a log of commands in `agent/saves/NAME.json` (not in git). Every call replays the current night from that log. `results` in that file keeps the commands of each finished attempt.
- Check the script with `node agent/test.mjs`.
