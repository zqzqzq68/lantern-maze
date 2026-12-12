// Drawing the maze: stone corridors under lantern light. Unexplored cells sit
// in blue gloom, explored cells stay charted and warm, and the exit gate
// throws a green beacon you can steer by long before you can reach it.
import { cellKey } from "./maze.js";

export function mazeGeometry(canvas, maze) {
  const pad = 26;
  const cell = Math.min((canvas.width - pad * 2) / maze.cols, (canvas.height - pad * 2) / maze.rows);
  return {
    cell,
    ox: (canvas.width - cell * maze.cols) / 2,
    oy: (canvas.height - cell * maze.rows) / 2,
  };
}

export function cellCenter(geo, x, y) {
  return { px: geo.ox + (x + 0.5) * geo.cell, py: geo.oy + (y + 0.5) * geo.cell };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFloor(ctx, game, geo, now) {
  const { maze } = game;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const seen = game.explored.has(cellKey(x, y));
      const px = geo.ox + x * geo.cell, py = geo.oy + y * geo.cell;
      const checker = (x + y) % 2 === 0;
      ctx.fillStyle = seen ? (checker ? "#3d4a63" : "#35425a") : (checker ? "#131c2e" : "#101827");
      ctx.fillRect(px, py, geo.cell + 0.5, geo.cell + 0.5);
      if (seen) {
        ctx.fillStyle = "rgba(255, 201, 92, 0.05)";
        ctx.fillRect(px, py, geo.cell, geo.cell * 0.4);
      }
    }
  }
  // The exit beacon: a shaft of green light over the gate, visible in fog.
  const gate = cellCenter(geo, maze.exit.x, maze.exit.y);
  const pulse = 0.16 + 0.07 * Math.sin(now / 380);
  const beam = ctx.createRadialGradient(gate.px, gate.py, 2, gate.px, gate.py, geo.cell * 2.6);
  beam.addColorStop(0, `rgba(63, 224, 140, ${pulse + 0.22})`);
  beam.addColorStop(1, "rgba(63, 224, 140, 0)");
  ctx.fillStyle = beam;
  ctx.fillRect(gate.px - geo.cell * 2.6, gate.py - geo.cell * 2.6, geo.cell * 5.2, geo.cell * 5.2);
}

function drawWalls(ctx, game, geo) {
  const { maze } = game;
  ctx.lineCap = "round";
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const cell = maze.cells[y][x];
      const seen = game.explored.has(cellKey(x, y));
      const px = geo.ox + x * geo.cell, py = geo.oy + y * geo.cell, s = geo.cell;
      const segments = [];
      if (cell.walls.n) segments.push([px, py, px + s, py, "n"]);
      if (cell.walls.w) segments.push([px, py, px, py + s, "w"]);
      if (y === maze.rows - 1 && cell.walls.s) segments.push([px, py + s, px + s, py + s, "s"]);
      if (x === maze.cols - 1 && cell.walls.e) segments.push([px + s, py, px + s, py + s, "e"]);
      for (const [x1, y1, x2, y2, wall] of segments) {
        const cracked = maze.cracked.has(x + "," + y + "," + wall);
        ctx.strokeStyle = seen ? "#0b1220" : "#060a14";
        ctx.lineWidth = Math.max(5, s * 0.24);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = cracked ? "#8a6a4a" : seen ? "#5b6f96" : "#26344f";
        ctx.lineWidth = Math.max(3, s * 0.15);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        if (cracked && seen) {
          ctx.strokeStyle = "#e8c98a";
          ctx.lineWidth = 1.6;
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
          ctx.beginPath();
          ctx.moveTo(mx - s * 0.14, my - s * 0.1);
          ctx.lineTo(mx - s * 0.02, my + s * 0.02);
          ctx.lineTo(mx + s * 0.12, my - s * 0.06);
          ctx.lineTo(mx + s * 0.05, my + s * 0.13);
          ctx.stroke();
        }
      }
    }
  }
}

function drawKey(ctx, px, py, s, now) {
  const bob = Math.sin(now / 300 + px) * s * 0.05;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.strokeStyle = "#ffb02e";
  ctx.fillStyle = "#ffd98a";
  ctx.lineWidth = Math.max(2, s * 0.09);
  ctx.shadowColor = "#ff9d2e";
  ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.arc(-s * 0.12, 0, s * 0.16, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s * 0.02, 0); ctx.lineTo(s * 0.3, 0);
  ctx.moveTo(s * 0.18, 0); ctx.lineTo(s * 0.18, s * 0.14);
  ctx.moveTo(s * 0.3, 0); ctx.lineTo(s * 0.3, s * 0.18);
  ctx.stroke();
  ctx.restore();
}

function drawFlask(ctx, px, py, s, now) {
  const bob = Math.sin(now / 340 + py) * s * 0.04;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.shadowColor = "#4fc3ff";
  ctx.shadowBlur = 9;
  ctx.fillStyle = "#2b7fb8";
  roundRect(ctx, -s * 0.13, -s * 0.05, s * 0.26, s * 0.3, s * 0.08); ctx.fill();
  ctx.fillStyle = "#9fe0ff";
  ctx.fillRect(-s * 0.07, -s * 0.2, s * 0.14, s * 0.16);
  ctx.fillStyle = "#e8f7ff";
  ctx.beginPath(); ctx.arc(0, s * 0.1, s * 0.06, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawGate(ctx, game, geo, now) {
  const { maze } = game;
  const { px, py } = cellCenter(geo, maze.exit.x, maze.exit.y);
  const s = geo.cell;
  const unlocked = game.keysHeld >= game.keysTotal;
  ctx.save();
  ctx.translate(px, py);
  ctx.shadowColor = unlocked ? "#3fe08c" : "#ffb02e";
  ctx.shadowBlur = 16;
  ctx.fillStyle = unlocked ? "#14532d" : "#4a3410";
  roundRect(ctx, -s * 0.34, -s * 0.4, s * 0.68, s * 0.8, s * 0.3); ctx.fill();
  ctx.strokeStyle = unlocked ? "#3fe08c" : "#ffb02e";
  ctx.lineWidth = Math.max(2.5, s * 0.1);
  roundRect(ctx, -s * 0.34, -s * 0.4, s * 0.68, s * 0.8, s * 0.3); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = unlocked ? "#baffd9" : "#ffe1a8";
  ctx.font = `bold ${Math.max(11, s * 0.34)}px Verdana, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(unlocked ? "EXIT" : "🔒", 0, s * 0.13);
  ctx.restore();
  if (!unlocked) {
    ctx.fillStyle = "#ffe1a8";
    ctx.font = `bold ${Math.max(10, s * 0.3)}px Verdana, sans-serif`;
    ctx.textAlign = "center";
    const labelY = maze.exit.y === 0 ? py + s * 0.78 : py - s * 0.55;
    ctx.fillText(`${game.keysHeld}/${game.keysTotal} keys`, px, labelY);
  }
}

function drawItems(ctx, game, geo, now) {
  const { maze } = game;
  for (const key of maze.keys) {
    if (game.collectedKeys.has(cellKey(key.x, key.y))) continue;
    if (!game.explored.has(cellKey(key.x, key.y))) continue;
    const { px, py } = cellCenter(geo, key.x, key.y);
    drawKey(ctx, px, py, geo.cell, now);
  }
  for (const flask of maze.flasks) {
    if (game.collectedFlasks.has(cellKey(flask.x, flask.y))) continue;
    if (!game.explored.has(cellKey(flask.x, flask.y))) continue;
    const { px, py } = cellCenter(geo, flask.x, flask.y);
    drawFlask(ctx, px, py, geo.cell, now);
  }
  for (const snare of maze.snares) {
    if (game.sprungSnares.has(cellKey(snare.x, snare.y))) continue;
    if (!game.explored.has(cellKey(snare.x, snare.y))) continue;
    const { px, py } = cellCenter(geo, snare.x, snare.y);
    const s = geo.cell;
    ctx.strokeStyle = "rgba(255, 92, 92, 0.85)";
    ctx.lineWidth = Math.max(2, s * 0.08);
    ctx.beginPath();
    ctx.moveTo(px - s * 0.2, py - s * 0.2); ctx.lineTo(px + s * 0.2, py + s * 0.2);
    ctx.moveTo(px + s * 0.2, py - s * 0.2); ctx.lineTo(px - s * 0.2, py + s * 0.2);
    ctx.stroke();
  }
  for (const mark of game.chalkMarks) {
    const { px, py } = cellCenter(geo, mark.x, mark.y);
    const s = geo.cell;
    ctx.strokeStyle = "rgba(245,245,245,0.95)";
    ctx.lineWidth = Math.max(2, s * 0.09);
    ctx.beginPath();
    ctx.moveTo(px, py - s * 0.24);
    ctx.lineTo(px + s * 0.2, py);
    ctx.lineTo(px, py + s * 0.24);
    ctx.lineTo(px - s * 0.2, py);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = "rgba(245,245,245,0.95)";
    ctx.beginPath(); ctx.arc(px, py, s * 0.05, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWisps(ctx, game, geo, now) {
  for (const wisp of game.wisps) {
    if (!game.explored.has(cellKey(Math.round(wisp.x), Math.round(wisp.y)))) continue;
    const px = geo.ox + (wisp.x + 0.5) * geo.cell;
    const py = geo.oy + (wisp.y + 0.5) * geo.cell + Math.sin(now / 260 + wisp.phase) * geo.cell * 0.07;
    const s = geo.cell;
    const glow = ctx.createRadialGradient(px, py, 1, px, py, s * 0.85);
    glow.addColorStop(0, "rgba(196, 130, 255, 0.85)");
    glow.addColorStop(0.45, "rgba(140, 70, 255, 0.4)");
    glow.addColorStop(1, "rgba(140, 70, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(px - s, py - s, s * 2, s * 2);
    ctx.fillStyle = "#e9d5ff";
    ctx.beginPath(); ctx.arc(px - s * 0.1, py - s * 0.04, s * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + s * 0.1, py - s * 0.04, s * 0.055, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPlayer(ctx, game, geo, now) {
  const px = geo.ox + (game.player.x + 0.5) * geo.cell;
  const py = geo.oy + (game.player.y + 0.5) * geo.cell;
  const s = geo.cell;
  const flicker = 1 + Math.sin(now / 90) * 0.05 + Math.sin(now / 37) * 0.03;
  const radius = s * (game.flareUntil > now ? 7.5 : 3.4) * flicker * (0.55 + 0.45 * Math.min(1, game.oil / 40));
  const light = ctx.createRadialGradient(px, py, s * 0.2, px, py, radius);
  light.addColorStop(0, "rgba(255, 214, 130, 0.5)");
  light.addColorStop(0.55, "rgba(255, 160, 60, 0.18)");
  light.addColorStop(1, "rgba(255, 140, 40, 0)");
  ctx.fillStyle = light;
  ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);

  const bob = game.moving ? Math.abs(Math.sin(now / 95)) * s * 0.06 : 0;
  ctx.save();
  ctx.translate(px, py - bob);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath(); ctx.ellipse(0, s * 0.34 + bob, s * 0.24, s * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak
  ctx.fillStyle = "#b3402e";
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.34);
  ctx.quadraticCurveTo(s * 0.3, -s * 0.05, s * 0.24, s * 0.34);
  ctx.lineTo(-s * 0.24, s * 0.34);
  ctx.quadraticCurveTo(-s * 0.3, -s * 0.05, 0, -s * 0.34);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = "#8c2f20";
  ctx.beginPath(); ctx.arc(0, -s * 0.22, s * 0.19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd9b0";
  ctx.beginPath(); ctx.arc(0, -s * 0.2, s * 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#33241a";
  const lookX = game.facing.dx * s * 0.04, lookY = game.facing.dy * s * 0.03;
  ctx.beginPath(); ctx.arc(-s * 0.045 + lookX, -s * 0.2 + lookY, s * 0.022, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.045 + lookX, -s * 0.2 + lookY, s * 0.022, 0, Math.PI * 2); ctx.fill();
  // Lantern in the facing hand
  const lx = game.facing.dx * s * 0.3 + s * 0.16, ly = s * 0.08 + game.facing.dy * s * 0.14;
  ctx.shadowColor = "#ffc93c";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#ffe98a";
  roundRect(ctx, lx - s * 0.09, ly - s * 0.12, s * 0.18, s * 0.24, s * 0.05); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#5a3a10";
  ctx.lineWidth = Math.max(1.5, s * 0.045);
  roundRect(ctx, lx - s * 0.09, ly - s * 0.12, s * 0.18, s * 0.24, s * 0.05); ctx.stroke();
  ctx.restore();
}

function drawPathDots(ctx, game, geo) {
  if (!game.walkPath.length) return;
  ctx.fillStyle = "rgba(255, 233, 138, 0.75)";
  for (const step of game.walkPath) {
    const { px, py } = cellCenter(geo, step.x, step.y);
    ctx.beginPath(); ctx.arc(px, py, Math.max(2.5, geo.cell * 0.09), 0, Math.PI * 2); ctx.fill();
  }
}

function drawParticles(ctx, game, geo) {
  for (const p of game.particles) {
    const px = geo.ox + (p.x + 0.5) * geo.cell;
    const py = geo.oy + (p.y + 0.5) * geo.cell;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(px, py, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawGame(ctx, game, now) {
  const geo = mazeGeometry(ctx.canvas, game.maze);
  ctx.fillStyle = "#070b16";
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  drawFloor(ctx, game, geo, now);
  drawPathDots(ctx, game, geo);
  drawItems(ctx, game, geo, now);
  drawGate(ctx, game, geo, now);
  drawWalls(ctx, game, geo);
  drawWisps(ctx, game, geo, now);
  drawPlayer(ctx, game, geo, now);
  drawParticles(ctx, game, geo);
  // Vignette to seat the lantern light
  const v = ctx.createRadialGradient(
    ctx.canvas.width / 2, ctx.canvas.height / 2, ctx.canvas.height * 0.42,
    ctx.canvas.width / 2, ctx.canvas.height / 2, ctx.canvas.height * 0.95,
  );
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  return geo;
}
