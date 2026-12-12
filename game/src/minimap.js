// The chart that fills in as you walk. Only explored cells are inked;
// the exit, keys and flasks appear once your lantern has seen them.
import { cellKey } from "./maze.js";

export function chartedShare(game) {
  return game.explored.size / (game.maze.cols * game.maze.rows);
}

export function drawMinimap(ctx, game, now) {
  const { maze } = game;
  const pad = 8;
  const cell = Math.min((ctx.canvas.width - pad * 2) / maze.cols, (ctx.canvas.height - pad * 2) / maze.rows);
  const ox = (ctx.canvas.width - cell * maze.cols) / 2;
  const oy = (ctx.canvas.height - cell * maze.rows) / 2;
  ctx.fillStyle = "#060a14";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!game.explored.has(cellKey(x, y))) continue;
      ctx.fillStyle = (x + y) % 2 === 0 ? "#46587a" : "#3d4f6e";
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
    }
  }
  ctx.strokeStyle = "#0b1220";
  ctx.lineWidth = Math.max(1.4, cell * 0.22);
  ctx.lineCap = "round";
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!game.explored.has(cellKey(x, y))) continue;
      const walls = maze.cells[y][x].walls;
      const px = ox + x * cell, py = oy + y * cell;
      ctx.beginPath();
      if (walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (walls.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      if (walls.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      ctx.stroke();
    }
  }

  const dot = (x, y, color, r, square = false) => {
    const px = ox + (x + 0.5) * cell, py = oy + (y + 0.5) * cell;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
    if (square) ctx.fillRect(px - r, py - r, r * 2, r * 2);
    else { ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.shadowBlur = 0;
  };

  for (const flask of maze.flasks) {
    if (game.collectedFlasks.has(cellKey(flask.x, flask.y))) continue;
    if (game.explored.has(cellKey(flask.x, flask.y))) dot(flask.x, flask.y, "#4fc3ff", cell * 0.22);
  }
  for (const key of maze.keys) {
    if (game.collectedKeys.has(cellKey(key.x, key.y))) continue;
    if (game.explored.has(cellKey(key.x, key.y))) dot(key.x, key.y, "#ffb02e", cell * 0.3);
  }
  for (const mark of game.chalkMarks) dot(mark.x, mark.y, "#f2f2f2", cell * 0.18, true);
  for (const wisp of game.wisps) {
    if (game.explored.has(cellKey(Math.round(wisp.x), Math.round(wisp.y)))) {
      dot(wisp.x, wisp.y, "#b06bff", cell * 0.3);
    }
  }
  if (game.explored.has(cellKey(maze.exit.x, maze.exit.y))) {
    const pulse = cell * (0.34 + 0.08 * Math.sin(now / 300));
    dot(maze.exit.x, maze.exit.y, "#3fe08c", pulse, true);
  }
  // Start flag
  dot(maze.start.x, maze.start.y, "#8fa3c8", cell * 0.18, true);
  // You, with a soft halo
  const px = ox + (game.player.x + 0.5) * cell, py = oy + (game.player.y + 0.5) * cell;
  const halo = ctx.createRadialGradient(px, py, 1, px, py, cell * 1.6);
  halo.addColorStop(0, "rgba(255, 217, 138, 0.55)");
  halo.addColorStop(1, "rgba(255, 217, 138, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(px - cell * 1.6, py - cell * 1.6, cell * 3.2, cell * 3.2);
  dot(game.player.x, game.player.y, "#ffe98a", Math.max(3, cell * 0.34));
}
