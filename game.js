/* GeoDash — Mirror Maze
 * A spike-maze game where every control is inverted:
 *   press LEFT  -> move RIGHT
 *   press RIGHT -> move LEFT
 *   press UP    -> move DOWN
 *   press DOWN  -> move UP
 * Mazes are generated with a recursive backtracker, so a path from the
 * start to the exit is always guaranteed. Spikes are scattered only on
 * cells that are NOT on the solution path, so every level stays solvable
 * — the difficulty comes entirely from your mirrored brain.
 */
(() => {
  "use strict";

  // ---- Tile constants -------------------------------------------------
  const EMPTY = 0, WALL = 1, SPIKE = 2;
  const COLS = 15, ROWS = 15;          // odd dimensions for a clean maze
  const TOTAL_LEVELS = 5;

  // ---- Canvas ---------------------------------------------------------
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;
  const CELL = Math.min(W / COLS, H / ROWS);
  const OX = (W - CELL * COLS) / 2;     // centering offsets
  const OY = (H - CELL * ROWS) / 2;

  // ---- HUD ------------------------------------------------------------
  const elLevel  = document.getElementById("levelNum");
  const elTotal  = document.getElementById("levelTotal");
  const elDeaths = document.getElementById("deaths");
  const elTime   = document.getElementById("time");
  const overlay  = document.getElementById("overlay");
  const startBtn = document.getElementById("startBtn");
  elTotal.textContent = TOTAL_LEVELS;

  // ---- Game state -----------------------------------------------------
  let grid = [];
  let start = { r: 1, c: 1 };
  let goal  = { r: ROWS - 2, c: COLS - 2 };
  let player = { r: 1, c: 1, x: 0, y: 0 };   // x,y are pixel positions
  let target = { r: 1, c: 1 };
  let moving = false;
  let level = 1;
  let deaths = 0;
  let running = false;
  let elapsed = 0;        // total seconds this run
  let lastTs = 0;
  const keysDown = new Set();

  // ====================================================================
  //  Maze generation (recursive backtracker)
  // ====================================================================
  function genMaze() {
    const g = Array.from({ length: ROWS }, () => Array(COLS).fill(WALL));
    const stack = [[1, 1]];
    g[1][1] = EMPTY;
    const dirs = [[0, 2], [0, -2], [2, 0], [-2, 0]];

    while (stack.length) {
      const [r, c] = stack[stack.length - 1];
      const opts = [];
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr > 0 && nr < ROWS - 1 && nc > 0 && nc < COLS - 1 && g[nr][nc] === WALL) {
          opts.push([nr, nc, dr, dc]);
        }
      }
      if (opts.length) {
        const [nr, nc, dr, dc] = opts[(Math.random() * opts.length) | 0];
        g[r + dr / 2][c + dc / 2] = EMPTY;
        g[nr][nc] = EMPTY;
        stack.push([nr, nc]);
      } else {
        stack.pop();
      }
    }
    return g;
  }

  // BFS solution path from start to goal, returns a Set of "r,c" keys.
  function solvePath(g) {
    const key = (r, c) => r + "," + c;
    const prev = new Map();
    const q = [[start.r, start.c]];
    const seen = new Set([key(start.r, start.c)]);
    const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];

    while (q.length) {
      const [r, c] = q.shift();
      if (r === goal.r && c === goal.c) break;
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        if (g[nr][nc] === WALL || seen.has(key(nr, nc))) continue;
        seen.add(key(nr, nc));
        prev.set(key(nr, nc), key(r, c));
        q.push([nr, nc]);
      }
    }

    const path = new Set();
    let cur = key(goal.r, goal.c);
    while (cur) {
      path.add(cur);
      cur = prev.get(cur);
    }
    return path;
  }

  // Scatter spikes on open, off-path cells. Density grows with the level.
  function addSpikes(g, path) {
    const density = Math.min(0.12 + (level - 1) * 0.07, 0.42);
    for (let r = 1; r < ROWS - 1; r++) {
      for (let c = 1; c < COLS - 1; c++) {
        if (g[r][c] !== EMPTY) continue;
        if (path.has(r + "," + c)) continue;
        if (Math.random() < density) g[r][c] = SPIKE;
      }
    }
  }

  function buildLevel() {
    grid = genMaze();
    const path = solvePath(grid);
    addSpikes(grid, path);
    grid[start.r][start.c] = EMPTY;
    grid[goal.r][goal.c] = EMPTY;
    respawn();
  }

  function respawn() {
    player.r = target.r = start.r;
    player.c = target.c = start.c;
    player.x = OX + start.c * CELL;
    player.y = OY + start.r * CELL;
    moving = false;
  }

  // ====================================================================
  //  Movement  (controls are inverted here on purpose)
  // ====================================================================
  function tryMove(dr, dc) {
    if (moving || !running) return;
    const nr = player.r + dr, nc = player.c + dc;
    if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) return;
    if (grid[nr][nc] === WALL) return;
    target.r = nr;
    target.c = nc;
    moving = true;
  }

  // Map a logical (intended) direction to its mirrored movement.
  function mirroredMove(dir) {
    switch (dir) {
      case "left":  tryMove(0,  1); break;  // left  -> right
      case "right": tryMove(0, -1); break;  // right -> left
      case "up":    tryMove(1,  0); break;  // up    -> down
      case "down":  tryMove(-1, 0); break;  // down  -> up
    }
  }

  const keyToDir = {
    ArrowLeft: "left",  a: "left",  A: "left",
    ArrowRight: "right", d: "right", D: "right",
    ArrowUp: "up",     w: "up",    W: "up",
    ArrowDown: "down", s: "down",  S: "down",
  };

  function heldDirection() {
    for (const k of keysDown) {
      if (keyToDir[k]) return keyToDir[k];
    }
    return null;
  }

  // ====================================================================
  //  Update + render loop
  // ====================================================================
  function update(dt) {
    if (!running) return;
    elapsed += dt;

    if (moving) {
      const tx = OX + target.c * CELL;
      const ty = OY + target.r * CELL;
      const speed = CELL * 9; // px/sec
      const step = speed * dt;
      const dx = tx - player.x, dy = ty - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= step) {
        player.x = tx; player.y = ty;
        player.r = target.r; player.c = target.c;
        moving = false;
        onArrive();
      } else {
        player.x += (dx / dist) * step;
        player.y += (dy / dist) * step;
      }
    } else {
      const dir = heldDirection();
      if (dir) mirroredMove(dir);
    }
  }

  function onArrive() {
    const cell = grid[player.r][player.c];
    if (cell === SPIKE) {
      deaths++;
      elDeaths.textContent = deaths;
      flash = 0.25;
      respawn();
    } else if (player.r === goal.r && player.c === goal.c) {
      nextLevel();
    }
  }

  function nextLevel() {
    if (level >= TOTAL_LEVELS) {
      running = false;
      showOverlay(
        "You escaped! 🎉",
        `All ${TOTAL_LEVELS} mirror mazes cleared in <b>${elapsed.toFixed(1)}s</b> ` +
        `with <b>${deaths}</b> death${deaths === 1 ? "" : "s"}.`,
        "Play again"
      );
      return;
    }
    level++;
    elLevel.textContent = level;
    buildLevel();
  }

  let flash = 0; // red flash timer on death

  function draw() {
    ctx.clearRect(0, 0, W, H);

    // grid background
    ctx.fillStyle = "#10151d";
    ctx.fillRect(OX, OY, CELL * COLS, CELL * ROWS);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = OX + c * CELL, y = OY + r * CELL;
        const t = grid[r][c];
        if (t === WALL) {
          ctx.fillStyle = "#2d3748";
          ctx.fillRect(x, y, CELL, CELL);
          ctx.fillStyle = "rgba(255,255,255,.04)";
          ctx.fillRect(x, y, CELL, 3);
        } else if (t === SPIKE) {
          drawSpike(x, y);
        }
      }
    }

    // goal
    drawGoal(OX + goal.c * CELL, OY + goal.r * CELL);

    // player
    drawPlayer(player.x, player.y);

    // death flash
    if (flash > 0) {
      ctx.fillStyle = `rgba(255,93,93,${flash})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawSpike(x, y) {
    const p = CELL * 0.16;
    ctx.fillStyle = "#ff5d5d";
    const teeth = 3;
    const tw = (CELL - p * 2) / teeth;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const bx = x + p + i * tw;
      ctx.moveTo(bx, y + CELL - p);
      ctx.lineTo(bx + tw / 2, y + p);
      ctx.lineTo(bx + tw, y + CELL - p);
    }
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,.25)";
    ctx.fillRect(x + p, y + CELL - p - 2, CELL - p * 2, 2);
  }

  function drawGoal(x, y) {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4);
    const m = CELL * 0.14;
    ctx.save();
    ctx.shadowColor = "#3fb950";
    ctx.shadowBlur = 8 + pulse * 12;
    ctx.fillStyle = "#3fb950";
    roundRect(x + m, y + m, CELL - m * 2, CELL - m * 2, 5);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.font = `bold ${CELL * 0.5}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("★", x + CELL / 2, y + CELL / 2 + 1);
  }

  function drawPlayer(x, y) {
    const m = CELL * 0.16;
    ctx.save();
    ctx.shadowColor = "#f0c040";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#f0c040";
    roundRect(x + m, y + m, CELL - m * 2, CELL - m * 2, 6);
    ctx.fill();
    ctx.restore();
    // little eyes
    const ey = y + CELL * 0.42, r = CELL * 0.06;
    ctx.fillStyle = "#07101f";
    ctx.beginPath();
    ctx.arc(x + CELL * 0.4, ey, r, 0, Math.PI * 2);
    ctx.arc(x + CELL * 0.6, ey, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function loop(ts) {
    const dt = Math.min((ts - lastTs) / 1000 || 0, 0.05);
    lastTs = ts;
    if (flash > 0) flash = Math.max(0, flash - dt * 1.5);
    update(dt);
    draw();
    if (running) elTime.textContent = elapsed.toFixed(1) + "s";
    requestAnimationFrame(loop);
  }

  // ====================================================================
  //  Input
  // ====================================================================
  window.addEventListener("keydown", (e) => {
    if (keyToDir[e.key]) {
      e.preventDefault();
      keysDown.add(e.key);
    }
    if (e.key === "r" || e.key === "R") respawn();
  });
  window.addEventListener("keyup", (e) => keysDown.delete(e.key));

  // Touch / swipe controls (also mirrored).
  let touchStart = null;
  canvas.addEventListener("touchstart", (e) => {
    touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  canvas.addEventListener("touchend", (e) => {
    if (!touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) { touchStart = null; return; }
    if (Math.abs(dx) > Math.abs(dy)) {
      mirroredMove(dx > 0 ? "right" : "left");
    } else {
      mirroredMove(dy > 0 ? "down" : "up");
    }
    touchStart = null;
  }, { passive: true });

  // ====================================================================
  //  Overlay / flow
  // ====================================================================
  function showOverlay(title, html, btn) {
    overlay.querySelector("h2").innerHTML = title;
    overlay.querySelector("p").innerHTML = html;
    startBtn.textContent = btn;
    overlay.classList.remove("hidden");
  }

  function startGame() {
    level = 1; deaths = 0; elapsed = 0;
    elLevel.textContent = level;
    elDeaths.textContent = deaths;
    buildLevel();
    overlay.classList.add("hidden");
    running = true;
  }

  startBtn.addEventListener("click", startGame);

  // first paint behind the overlay
  buildLevel();
  requestAnimationFrame(loop);
})();
