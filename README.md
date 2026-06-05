# GeoDash — Mirror Maze

A small browser game where **every control is inverted** and you navigate
spike-filled mazes:

- Press **←** → you go **right**
- Press **→** → you go **left**
- Press **↑** → you go **down**
- Press **↓** → you go **up**

Guide the gold cube to the green exit (★) across **5 procedurally generated
mazes**. Touch a red spike and you respawn at the start. Difficulty ramps up
as more spikes appear on later levels.

## Play

Just open `index.html` in any modern browser — no build step, no dependencies.

```
# optional: serve locally
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Controls

| Action | Key(s) | Effect (mirrored!) |
| --- | --- | --- |
| Left | `←` / `A` | moves right |
| Right | `→` / `D` | moves left |
| Up | `↑` / `W` | moves down |
| Down | `↓` / `S` | moves up |
| Restart level | `R` | respawn at start |

On mobile, **swipe** in a direction (also mirrored).

## How it works

- Each maze is generated with a **recursive backtracker**, guaranteeing a
  path from start to exit.
- A **BFS** finds the solution path; spikes are scattered only on cells that
  are *not* on that path, so every level is always solvable — the only thing
  standing between you and the exit is your mirrored brain.

## Files

- `index.html` — page, HUD, styling
- `game.js` — maze generation, mirrored movement, rendering
