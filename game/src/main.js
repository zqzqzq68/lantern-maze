// The Sunken Lantern — game state, movement, tools and the run loop.
// Carry your lantern through six sunken mazes: chart the map as you go,
// gather every ember key, and reach the glowing exit gate before the oil
// runs dry. Flares reveal the chart, a pick breaks cracked walls, chalk
// marks your forks, and gloom wisps hunt the deep corridors.
import { LEVELS, levelConfig } from "./levels.js";
import { DIRS, breakWall, cellKey, findPath, generateMaze, neighbours } from "./maze.js";
import { drawGame, mazeGeometry } from "./render.js";
import { chartedShare, drawMinimap } from "./minimap.js";
import { LanternAudio } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const mapCanvas = document.getElementById("minimap");
const mapCtx = mapCanvas.getContext("2d");
const audio = new LanternAudio();

const game = {
  mode: "title", // title | playing | paused | clear | over | won
  levelIndex: 0,
  maze: null,
  player: { x: 0, y: 0 },
  cell: { x: 0, y: 0 },
  target: null,
  facing: { dx: 1, dy: 0 },
  moving: false,
  walkPath: [],
  explored: new Set(),
  chalkMarks: [],
  collectedKeys: new Set(),
  collectedFlasks: new Set(),
  sprungSnares: new Set(),
  wisps: [],
  particles: [],
  keysHeld: 0,
  keysTotal: 1,
  oil: 100,
  oilMax: 100,
  flares: 3,
  picks: 1,
  steps: 0,
  elapsed: 0,
  score: 0,
  levelScore: 0,
  flareUntil: 0,
  slowUntil: 0,
  hurtUntil: 0,
  gateWarnedAt: 0,
};

const held = new Set();
let lastFrame = performance.now();
let toastTimer = null;

function el(id) { return document.getElementById(id); }

function toast(text, ms = 2600) {
  const node = el("toast");
  node.textContent = text;
  node.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.add("hidden"), ms);
}

function showBanner(html) {
  const banner = el("banner");
  banner.innerHTML = html;
  banner.classList.remove("hidden");
  const button = banner.querySelector("[data-action]");
  if (button) button.addEventListener("click", () => handleBannerAction(button.dataset.action));
}

function hideBanner() { el("banner").classList.add("hidden"); }

function handleBannerAction(action) {
  audio.ensure();
  audio.click();
  if (action === "start") startRun(0);
  else if (action === "next") startLevel(game.levelIndex + 1);
  else if (action === "retry") startLevel(game.levelIndex);
  else if (action === "again") startRun(0);
  else if (action === "resume") { game.mode = "playing"; hideBanner(); }
}

function revealAround(cx, cy, radius) {
  for (let y = Math.max(0, cy - radius); y <= Math.min(game.maze.rows - 1, cy + radius); y++) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(game.maze.cols - 1, cx + radius); x++) {
      if (Math.abs(x - cx) + Math.abs(y - cy) <= radius + 1) game.explored.add(cellKey(x, y));
    }
  }
}

function burst(x, y, color, count = 16) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.6 + Math.random() * 1.8;
    game.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.6,
      life: 0.7 + Math.random() * 0.5, color, size: 2 + Math.random() * 3,
    });
  }
}

function startLevel(index) {
  const config = levelConfig(index);
  game.levelIndex = index;
  game.maze = generateMaze(config);
  game.player = { x: 0, y: 0 };
  game.cell = { x: 0, y: 0 };
  game.target = null;
  game.facing = { dx: 1, dy: 0 };
  game.walkPath = [];
  game.explored = new Set();
  game.chalkMarks = [];
  game.collectedKeys = new Set();
  game.collectedFlasks = new Set();
  game.sprungSnares = new Set();
  game.particles = [];
  game.keysHeld = 0;
  game.keysTotal = config.keys;
  game.oil = config.oil;
  game.oilMax = config.oil;
  game.flares = config.flares;
  game.picks = config.picks;
  game.steps = 0;
  game.elapsed = 0;
  game.levelScore = 0;
  game.wisps = game.maze.wispSpawns.map((spawn, i) => ({
    x: spawn.x, y: spawn.y, cell: { x: spawn.x, y: spawn.y },
    target: null, phase: i * 1.7, wait: 0,
  }));
  revealAround(0, 0, 2);
  game.mode = "playing";
  hideBanner();
  el("ticker").textContent = `Level ${index + 1} — ${config.name}. ${config.note}`;
  toast(`Level ${index + 1}: ${config.name} — find ${config.keys} ember key${config.keys > 1 ? "s" : ""}, then the exit gate`);
  updateHud();
}

function startRun(fromLevel) {
  game.score = 0;
  startLevel(fromLevel);
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

function updateHud() {
  el("hud-level").textContent = `${game.levelIndex + 1} / ${LEVELS.length}`;
  el("hud-time").textContent = formatTime(game.elapsed);
  el("hud-steps").textContent = String(game.steps);
  el("hud-keys").textContent = `🔑 ${game.keysHeld}/${game.keysTotal}`;
  el("hud-tools").textContent = `✨${game.flares} ⛏${game.picks}`;
  el("hud-score").textContent = String(game.score + game.levelScore);
  const share = Math.max(0, Math.min(1, game.oil / game.oilMax));
  const fill = el("oilfill");
  fill.style.width = `${share * 100}%`;
  fill.classList.toggle("low", share < 0.25);
  el("map-pct").textContent = `${Math.round(chartedShare(game) * 100)}% charted`;
}

function tryStep(dir) {
  const cell = game.maze.cells[game.cell.y][game.cell.x];
  game.facing = { dx: dir.dx, dy: dir.dy };
  if (cell.walls[dir.wall]) {
    audio.bump();
    return false;
  }
  game.target = { x: game.cell.x + dir.dx, y: game.cell.y + dir.dy };
  return true;
}

function arriveAtCell() {
  game.cell = { x: game.target.x, y: game.target.y };
  game.target = null;
  game.steps += 1;
  game.levelScore += 2;
  revealAround(game.cell.x, game.cell.y, 2);
  const key = cellKey(game.cell.x, game.cell.y);
  const { maze } = game;

  if (maze.keys.some((k) => cellKey(k.x, k.y) === key) && !game.collectedKeys.has(key)) {
    game.collectedKeys.add(key);
    game.keysHeld += 1;
    game.levelScore += 250;
    audio.key();
    burst(game.cell.x, game.cell.y, "#ffb02e", 22);
    if (game.keysHeld >= game.keysTotal) {
      audio.gateOpen();
      toast("Every ember key found — the exit gate is open! Follow the green beacon.");
    } else {
      toast(`Ember key ${game.keysHeld} of ${game.keysTotal}. The gate still sleeps.`);
    }
  }
  if (maze.flasks.some((f) => cellKey(f.x, f.y) === key) && !game.collectedFlasks.has(key)) {
    game.collectedFlasks.add(key);
    game.oil = Math.min(game.oilMax, game.oil + 40);
    game.levelScore += 60;
    audio.flask();
    burst(game.cell.x, game.cell.y, "#4fc3ff", 14);
    toast("Oil flask — lantern refilled +40.");
  }
  if (maze.snares.some((s) => cellKey(s.x, s.y) === key) && !game.sprungSnares.has(key)) {
    game.sprungSnares.add(key);
    game.oil = Math.max(0, game.oil - 12);
    game.slowUntil = performance.now() + 2200;
    audio.snare();
    burst(game.cell.x, game.cell.y, "#ff5c5c", 18);
    toast("A snare! Oil spills (−12) and your boots drag.");
  }
  if (game.cell.x === maze.exit.x && game.cell.y === maze.exit.y) {
    if (game.keysHeld >= game.keysTotal) finishLevel();
    else if (performance.now() - game.gateWarnedAt > 3000) {
      game.gateWarnedAt = performance.now();
      audio.gateLocked();
      toast(`The gate is locked — ${game.keysTotal - game.keysHeld} ember key(s) still hidden in the dark.`);
    }
  }
  updateHud();
}

function finishLevel() {
  const config = levelConfig(game.levelIndex);
  const oilBonus = Math.round(game.oil) * 5;
  const chartBonus = Math.round(chartedShare(game) * 400);
  const par = game.maze.solutionLength * 2.2;
  const timeBonus = Math.max(0, Math.round((par - game.elapsed) * 4));
  const gained = game.levelScore + 500 + oilBonus + chartBonus + timeBonus;
  game.score += gained;
  game.levelScore = 0;
  game.mode = "clear";
  audio.levelClear();
  burst(game.maze.exit.x, game.maze.exit.y, "#3fe08c", 42);
  const stars = gained > 1500 ? "★★★" : gained > 1000 ? "★★☆" : "★☆☆";
  const last = game.levelIndex >= LEVELS.length - 1;
  showBanner(`
    <h2>${last ? "🏮 THE LANTERN COMES HOME" : "LEVEL CLEAR"}</h2>
    <div class="stars">${stars}</div>
    <p>${config.name} charted. ${last
      ? "Every key found, every gate opened — the sunken deep gives up its light."
      : "The gate sighs open and the stair descends deeper."}</p>
    <table>
      <tr><td>Time</td><td>${formatTime(game.elapsed)}</td></tr>
      <tr><td>Steps</td><td>${game.steps}</td></tr>
      <tr><td>Map charted</td><td>${Math.round(chartedShare(game) * 100)}%</td></tr>
      <tr><td>Oil to spare</td><td>+${oilBonus}</td></tr>
      <tr><td>Charting bonus</td><td>+${chartBonus}</td></tr>
      <tr><td>Swift feet bonus</td><td>+${timeBonus}</td></tr>
      <tr><td>Total score</td><td>${game.score}</td></tr>
    </table>
    <button class="big-btn" data-action="${last ? "again" : "next"}">${last ? "Play again" : "Descend to level " + (game.levelIndex + 2)}</button>
  `);
  updateHud();
}

function oilRanOut() {
  game.mode = "over";
  audio.oilOut();
  showBanner(`
    <h2>🕯️ THE LANTERN DIES</h2>
    <p>Darkness takes the corridor. Somewhere above, a gate stays shut —
    but the chart you drew remains, and the next lantern burns brighter.</p>
    <table>
      <tr><td>Level reached</td><td>${game.levelIndex + 1} — ${levelConfig(game.levelIndex).name}</td></tr>
      <tr><td>Time</td><td>${formatTime(game.elapsed)}</td></tr>
      <tr><td>Steps</td><td>${game.steps}</td></tr>
      <tr><td>Map charted</td><td>${Math.round(chartedShare(game) * 100)}%</td></tr>
      <tr><td>Score</td><td>${game.score + game.levelScore}</td></tr>
    </table>
    <button class="big-btn" data-action="retry">Relight and retry level ${game.levelIndex + 1}</button>
  `);
}

function wispTouch() {
  game.oil = Math.max(0, game.oil - 15);
  game.hurtUntil = performance.now() + 1200;
  audio.wispHit();
  burst(game.cell.x, game.cell.y, "#b06bff", 26);
  game.cell = { x: 0, y: 0 };
  game.player = { x: 0, y: 0 };
  game.target = null;
  game.walkPath = [];
  revealAround(0, 0, 2);
  toast("A gloom wisp snuffs your flame — back to the entrance, oil −15!");
  updateHud();
}

function useFlare() {
  if (game.mode !== "playing") return;
  if (game.flares <= 0) { toast("No flares left. The dark keeps its secrets."); return; }
  game.flares -= 1;
  game.flareUntil = performance.now() + 3500;
  revealAround(game.cell.x, game.cell.y, 6);
  audio.flare();
  burst(game.cell.x, game.cell.y, "#ffe98a", 30);
  toast("Flare! The chart fills in around you.");
  updateHud();
}

function usePick() {
  if (game.mode !== "playing") return;
  const dir = DIRS.find((d) => d.dx === game.facing.dx && d.dy === game.facing.dy);
  const cell = game.maze.cells[game.cell.y][game.cell.x];
  if (!cell.walls[dir.wall]) { toast("No wall that way — the corridor is already open."); return; }
  const cracked = game.maze.cracked.has(game.cell.x + "," + game.cell.y + "," + dir.wall);
  if (!cracked) { toast("Solid stone. Only cracked walls (pale seams) break."); audio.bump(); return; }
  if (game.picks <= 0) { toast("No picks left — walk the long way round."); return; }
  game.picks -= 1;
  breakWall(game.maze, game.cell.x, game.cell.y, dir.wall);
  revealAround(game.cell.x + dir.dx, game.cell.y + dir.dy, 2);
  audio.crack();
  burst(game.cell.x + dir.dx * 0.5, game.cell.y + dir.dy * 0.5, "#e8c98a", 24);
  toast("Cracked wall broken — a shortcut is yours.");
  updateHud();
}

function toggleChalk() {
  if (game.mode !== "playing") return;
  const index = game.chalkMarks.findIndex((m) => m.x === game.cell.x && m.y === game.cell.y);
  if (index >= 0) game.chalkMarks.splice(index, 1);
  else game.chalkMarks.push({ x: game.cell.x, y: game.cell.y });
  audio.chalk();
}

function movePlayer(dt, now) {
  game.moving = false;
  if (!game.target) {
    if (game.walkPath.length) {
      const next = game.walkPath.shift();
      const dir = DIRS.find((d) => game.cell.x + d.dx === next.x && game.cell.y + d.dy === next.y);
      if (dir && !tryStep(dir)) game.walkPath = [];
    } else {
      for (const dir of DIRS) {
        if (held.has(dir.name)) { tryStep(dir); break; }
      }
    }
  }
  if (!game.target) return;
  game.moving = true;
  const sprinting = held.has("sprint") && game.oil > 1;
  let speed = sprinting ? 8.2 : 5.0;
  if (now < game.slowUntil) speed *= 0.45;
  if (sprinting) game.oil = Math.max(0, game.oil - dt * 1.6);
  const dx = game.target.x - game.player.x;
  const dy = game.target.y - game.player.y;
  const distance = Math.hypot(dx, dy);
  const step = speed * dt;
  if (step >= distance) {
    game.player.x = game.target.x;
    game.player.y = game.target.y;
    arriveAtCell();
  } else {
    game.player.x += (dx / distance) * step;
    game.player.y += (dy / distance) * step;
  }
}

function moveWisps(dt, now) {
  for (const wisp of game.wisps) {
    if (!wisp.target) {
      const nearPlayer = Math.abs(wisp.cell.x - game.cell.x) + Math.abs(wisp.cell.y - game.cell.y) <= 5;
      let next = null;
      if (nearPlayer) {
        const path = findPath(game.maze, wisp.cell.x, wisp.cell.y, game.cell.x, game.cell.y);
        if (path && path.length) next = path[0];
      }
      if (!next) {
        const options = neighbours(game.maze, wisp.cell.x, wisp.cell.y);
        if (options.length) next = options[Math.floor(Math.random() * options.length)];
      }
      if (next) wisp.target = { x: next.x, y: next.y };
    }
    if (wisp.target) {
      const dx = wisp.target.x - wisp.x, dy = wisp.target.y - wisp.y;
      const distance = Math.hypot(dx, dy);
      const step = 1.7 * dt;
      if (step >= distance) {
        wisp.x = wisp.target.x; wisp.y = wisp.target.y;
        wisp.cell = { x: wisp.target.x, y: wisp.target.y };
        wisp.target = null;
      } else {
        wisp.x += (dx / distance) * step;
        wisp.y += (dy / distance) * step;
      }
    }
    if (now > game.hurtUntil &&
        Math.hypot(wisp.x - game.player.x, wisp.y - game.player.y) < 0.45) {
      wispTouch();
      return;
    }
  }
}

function tick(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (game.mode === "playing") {
    game.elapsed += dt;
    game.oil -= dt * (game.levelIndex >= 4 ? 1.25 : 1.0);
    if (game.oil <= 0) { game.oil = 0; oilRanOut(); }
    movePlayer(dt, now);
    if (game.mode === "playing") moveWisps(dt, now);
    updateHud();
  }
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 2.2 * dt; p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  drawGame(ctx, game, now);
  drawMinimap(mapCtx, game, now);
  requestAnimationFrame(tick);
}

function titleScreen() {
  game.levelIndex = 2;
  game.maze = generateMaze(levelConfig(2));
  game.cell = { x: 6, y: 7 };
  game.player = { x: 6, y: 7 };
  game.keysTotal = 2;
  game.keysHeld = 1;
  game.oil = 140; game.oilMax = 185;
  game.explored = new Set();
  revealAround(6, 7, 5);
  revealAround(0, 0, 3);
  game.wisps = game.maze.wispSpawns.map((s, i) => ({ x: s.x, y: s.y, cell: s, target: null, phase: i }));
  game.mode = "title";
  showBanner(`
    <h1>🏮 THE SUNKEN LANTERN</h1>
    <p>Six mazes drowned beneath the harbour, one lantern between you and the dark.
    Chart the map as you walk, gather every <b>ember key</b>, and reach the
    <b>glowing exit gate</b> before your oil runs dry.</p>
    <p>Flares reveal the chart &middot; a pick breaks cracked walls &middot; chalk marks your forks &middot;
    snares spill your oil &middot; gloom wisps hunt the deep.</p>
    <p><b>WASD / arrows</b> move &middot; <b>click</b> to walk &middot; <b>Shift</b> sprint &middot; <b>F</b> flare &middot; <b>B</b> break &middot; <b>C</b> chalk</p>
    <button class="big-btn" data-action="start">Light the lantern</button>
  `);
  updateHud();
}

// Screenshot staging: ?shot=title|cover|play|clear renders a real mid-run
// state of the game's own code so the maker's screenshots show true play.
function stageShot(kind) {
  if (kind === "title") { titleScreen(); return; }
  const level = kind === "cover" ? 3 : kind === "play" ? 1 : 4;
  startLevel(level);
  const path = findPath(game.maze, 0, 0, game.maze.exit.x, game.maze.exit.y) || [];
  const walkTo = kind === "clear" ? path.length : Math.floor(path.length * (kind === "cover" ? 0.62 : 0.45));
  for (let i = 0; i < walkTo; i++) {
    game.cell = path[i];
    revealAround(path[i].x, path[i].y, 2);
  }
  // Detour to a key so the run shows progress, then flare the chart open.
  const keyPath = findPath(game.maze, game.cell.x, game.cell.y, game.maze.keys[0].x, game.maze.keys[0].y) || [];
  for (const step of keyPath) revealAround(step.x, step.y, 2);
  game.collectedKeys.add(cellKey(game.maze.keys[0].x, game.maze.keys[0].y));
  game.keysHeld = Math.min(game.keysTotal, 1 + (kind === "clear" ? game.keysTotal : 0));
  if (kind === "clear") {
    for (const key of game.maze.keys) game.collectedKeys.add(cellKey(key.x, key.y));
    game.keysHeld = game.keysTotal;
    game.cell = { x: game.maze.exit.x, y: game.maze.exit.y };
    revealAround(game.cell.x, game.cell.y, 4);
  }
  game.player = { x: game.cell.x, y: game.cell.y };
  game.facing = { dx: 1, dy: 0 };
  game.steps = walkTo + keyPath.length + 23;
  game.elapsed = 74.6 + level * 31;
  game.oil = game.oilMax * 0.68;
  game.levelScore = 640;
  game.score = level * 1350;
  game.chalkMarks = path.filter((_, i) => i % 9 === 4).slice(0, 4);
  game.flareUntil = performance.now() + 60000;
  revealAround(game.cell.x, game.cell.y, 6);
  if (kind === "clear") finishLevel();
  else { game.mode = "playing"; hideBanner(); toast(kind === "cover"
    ? `Ember key found — ${game.keysTotal - game.keysHeld} to go, then the exit gate!`
    : "Flare! The chart fills in around you."); }
  updateHud();
}

const KEY_DIRS = {
  KeyW: "north", ArrowUp: "north", KeyS: "south", ArrowDown: "south",
  KeyA: "west", ArrowLeft: "west", KeyD: "east", ArrowRight: "east",
};

window.addEventListener("keydown", (event) => {
  audio.ensure();
  if (KEY_DIRS[event.code]) {
    held.add(KEY_DIRS[event.code]);
    game.walkPath = [];
    event.preventDefault();
  } else if (event.code === "ShiftLeft" || event.code === "ShiftRight") held.add("sprint");
  else if (event.code === "KeyF") useFlare();
  else if (event.code === "KeyB") usePick();
  else if (event.code === "KeyC") toggleChalk();
  else if (event.code === "KeyM") el("btn-sound").textContent = audio.toggleMute() ? "🔇" : "🔊";
  else if (event.code === "KeyR" && game.mode !== "title") startLevel(game.levelIndex);
  else if (event.code === "KeyP" || event.code === "Escape") togglePause();
  else if (event.code === "Enter" || event.code === "Space") {
    const button = el("banner").querySelector("[data-action]");
    if (button && !el("banner").classList.contains("hidden")) handleBannerAction(button.dataset.action);
  }
});
window.addEventListener("keyup", (event) => {
  if (KEY_DIRS[event.code]) held.delete(KEY_DIRS[event.code]);
  if (event.code === "ShiftLeft" || event.code === "ShiftRight") held.delete("sprint");
});

function togglePause() {
  if (game.mode === "playing") {
    game.mode = "paused";
    showBanner(`<h2>⏸ PAUSED</h2><p>The lantern waits. Oil, wisps and time hold their breath.</p>
      <button class="big-btn" data-action="resume">Keep walking</button>`);
  } else if (game.mode === "paused") {
    game.mode = "playing";
    hideBanner();
  }
}

canvas.addEventListener("click", (event) => {
  audio.ensure();
  if (game.mode !== "playing") return;
  const rect = canvas.getBoundingClientRect();
  const geo = mazeGeometry(canvas, game.maze);
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  const tx = Math.floor((px - geo.ox) / geo.cell);
  const ty = Math.floor((py - geo.oy) / geo.cell);
  if (tx < 0 || ty < 0 || tx >= game.maze.cols || ty >= game.maze.rows) return;
  const path = findPath(game.maze, game.cell.x, game.cell.y, tx, ty);
  if (path && path.length) {
    game.walkPath = path;
    audio.click();
  } else if (tx === game.cell.x && ty === game.cell.y) {
    toggleChalk();
  }
});
canvas.addEventListener("contextmenu", (event) => {
  event.preventDefault();
  toggleChalk();
});

el("btn-pause").addEventListener("click", togglePause);
el("btn-restart").addEventListener("click", () => { if (game.mode !== "title") startLevel(game.levelIndex); });
el("btn-sound").addEventListener("click", () => {
  el("btn-sound").textContent = audio.toggleMute() ? "🔇" : "🔊";
});

const shot = new URLSearchParams(location.search).get("shot");
if (shot) stageShot(shot);
else titleScreen();
requestAnimationFrame(tick);
