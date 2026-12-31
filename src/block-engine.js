/**
 * Scratch-Style Block Palette & Deterministic 8-Bit Puzzle Interpreter.
 * Grid symbols:
 *   '#' = Wall, '.' = Floor, 'S' = Start (facing East), 'E' = Exit Star,
 *   'M' = Silly Monster (cleared by toss_burger), 'G' = Gem (collected by stepping or collect_gem)
 */

export const BLOCK_CATALOG = {
  move: { type: "move", label: "⬆️ Move Forward", color: "#2563eb", category: "Motion" },
  turn_left: { type: "turn_left", label: "↺ Turn Left", color: "#3b82f6", category: "Motion" },
  turn_right: { type: "turn_right", label: "↻ Turn Right", color: "#3b82f6", category: "Motion" },
  toss_burger: { type: "toss_burger", label: "🍔 Toss Burger Ahead", color: "#10b981", category: "Action" },
  repeat_2: { type: "repeat_2", label: "🔁 Repeat 2×: Move Forward", color: "#d97706", category: "Loops" },
  repeat_3: { type: "repeat_3", label: "🔁 Repeat 3×: Move Forward", color: "#d97706", category: "Loops" },
  repeat_4: { type: "repeat_4", label: "🔁 Repeat 4×: Move Forward", color: "#d97706", category: "Loops" },
  if_monster_burger: { type: "if_monster_burger", label: "🌿 If Monster Ahead → Toss 🍔", color: "#059669", category: "Logic" },
  if_wall_right: { type: "if_wall_right", label: "🌿 If Wall Ahead → Turn Right", color: "#059669", category: "Logic" },
  if_wall_left: { type: "if_wall_left", label: "🌿 If Wall Ahead → Turn Left", color: "#059669", category: "Logic" },
  fn_stair: { type: "fn_stair", label: "✨ Call [Stair-Step] (⬆ ↻ ⬆ ↺)", color: "#7c3aed", category: "Functions" }
};

const DIRS = [
  { dx: 1, dy: 0, name: "right" }, // 0 = East
  { dx: 0, dy: 1, name: "down" },  // 1 = South
  { dx: -1, dy: 0, name: "left" }, // 2 = West
  { dx: 0, dy: -1, name: "up" }    // 3 = North
];

export function executeBlockProgram(puzzle, program) {
  const grid = puzzle.grid.map((row) => row.split(""));
  const H = grid.length;
  const W = grid[0].length;
  let sx = 0, sy = 0, ex = 0, ey = 0, totalGems = 0;

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y][x] === "S") { sx = x; sy = y; }
      if (grid[y][x] === "E") { ex = x; ey = y; }
      if (grid[y][x] === "G") totalGems++;
    }
  }

  let x = sx, y = sy, dir = puzzle.startDir ?? 0;
  let gems = 0;
  const trace = [{ x, y, dir: DIRS[dir].name, blockIdx: -1, msg: "Ready!", grid: grid.map((r) => r.join("")) }];

  function cellAhead() {
    const nx = x + DIRS[dir].dx;
    const ny = y + DIRS[dir].dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) return "#";
    return grid[ny][nx];
  }

  function stepMove(blockIdx) {
    const prevX = x, prevY = y;
    const dx = DIRS[dir].dx, dy = DIRS[dir].dy;
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H || grid[ny][nx] === "#") {
      trace.push({ x, y, fromX: x, fromY: y, dir: DIRS[dir].name, blockIdx, bump: true, bumpDx: dx, bumpDy: dy, action: "bump", msg: "Ouch! Bumped into a wall!", grid: grid.map((r) => r.join("")) });
      return { error: `Block #${blockIdx + 1} bumped into a wall! Try turning before moving.` };
    }
    if (grid[ny][nx] === "M") {
      trace.push({ x, y, fromX: x, fromY: y, dir: DIRS[dir].name, blockIdx, bump: true, bumpDx: dx, bumpDy: dy, action: "bump", msg: "A silly monster is blocking the path!", grid: grid.map((r) => r.join("")) });
      return { error: `Block #${blockIdx + 1} ran into a monster! Toss a 🍔 Burger ahead first!` };
    }
    x = nx;
    y = ny;
    let msg = "Moved forward!";
    let action = "move";
    let gemPos = null;
    if (grid[y][x] === "G") {
      grid[y][x] = ".";
      gems++;
      action = "gem";
      gemPos = { x, y };
      msg = `Collected Gem (${gems}/${totalGems})!`;
    }
    trace.push({ x, y, fromX: prevX, fromY: prevY, dir: DIRS[dir].name, blockIdx, action, gemPos, msg, grid: grid.map((r) => r.join("")) });
    return null;
  }

  function doBurger(blockIdx) {
    const nx = x + DIRS[dir].dx;
    const ny = y + DIRS[dir].dy;
    if (nx >= 0 && ny >= 0 && nx < W && ny < H && grid[ny][nx] === "M") {
      const beforeGrid = grid.map((r) => r.join(""));
      grid[ny][nx] = ".";
      trace.push({
        x, y, fromX: x, fromY: y, dir: DIRS[dir].name, blockIdx,
        action: "burger",
        burgerTarget: { x: nx, y: ny, hitMonster: true },
        beforeGrid,
        msg: "🍔 Monster caught the burger and ran off happily!",
        grid: grid.map((r) => r.join(""))
      });
    } else {
      trace.push({
        x, y, fromX: x, fromY: y, dir: DIRS[dir].name, blockIdx,
        action: "burger",
        burgerTarget: { x: Math.max(0, Math.min(W - 1, nx)), y: Math.max(0, Math.min(H - 1, ny)), hitMonster: false },
        msg: "Tossed a burger into empty air!",
        grid: grid.map((r) => r.join(""))
      });
    }
  }

  for (let i = 0; i < program.length; i++) {
    const b = program[i];
    if (b === "move") {
      const err = stepMove(i);
      if (err) return { won: false, reason: err.error, trace, gems, totalGems };
    } else if (b === "turn_left") {
      dir = (dir + 3) % 4;
      trace.push({ x, y, dir: DIRS[dir].name, blockIdx: i, msg: "Turned Left ↺", grid: grid.map((r) => r.join("")) });
    } else if (b === "turn_right") {
      dir = (dir + 1) % 4;
      trace.push({ x, y, dir: DIRS[dir].name, blockIdx: i, msg: "Turned Right ↻", grid: grid.map((r) => r.join("")) });
    } else if (b === "toss_burger") {
      doBurger(i);
    } else if (b === "repeat_2" || b === "repeat_3" || b === "repeat_4") {
      const count = Number(b.split("_")[1]);
      for (let k = 0; k < count; k++) {
        const err = stepMove(i);
        if (err) return { won: false, reason: err.error, trace, gems, totalGems };
      }
    } else if (b === "if_monster_burger") {
      if (cellAhead() === "M") doBurger(i);
      else trace.push({ x, y, dir: DIRS[dir].name, blockIdx: i, msg: "No monster ahead — skipped!", grid: grid.map((r) => r.join("")) });
    } else if (b === "if_wall_right") {
      if (cellAhead() === "#") {
        dir = (dir + 1) % 4;
        trace.push({ x, y, dir: DIRS[dir].name, blockIdx: i, msg: "Wall ahead! Turned Right ↻", grid: grid.map((r) => r.join("")) });
      }
    } else if (b === "if_wall_left") {
      if (cellAhead() === "#") {
        dir = (dir + 3) % 4;
        trace.push({ x, y, dir: DIRS[dir].name, blockIdx: i, msg: "Wall ahead! Turned Left ↺", grid: grid.map((r) => r.join("")) });
      }
    } else if (b === "fn_stair") {
      // Reusable Stair-Step function: Move -> Turn Right -> Move -> Turn Left
      let err = stepMove(i);
      if (err) return { won: false, reason: err.error, trace, gems, totalGems };
      dir = (dir + 1) % 4;
      trace.push({ x, y, dir: DIRS[dir].name, blockIdx: i, msg: "Stair-Step: Turn Right ↻", grid: grid.map((r) => r.join("")) });
      err = stepMove(i);
      if (err) return { won: false, reason: err.error, trace, gems, totalGems };
      dir = (dir + 3) % 4;
      trace.push({ x, y, dir: DIRS[dir].name, blockIdx: i, msg: "Stair-Step: Turn Left ↺", grid: grid.map((r) => r.join("")) });
    }
  }

  if (x === ex && y === ey) {
    if (gems < totalGems) {
      return { won: false, reason: `You reached the Exit, but collected ${gems}/${totalGems} 💎 Gems! Grab all gems first!`, trace, gems, totalGems };
    }
    return { won: true, reason: "🎉 Mission Accomplished! Your code reached the glowing Exit Star!", trace, gems, totalGems };
  }
  return { won: false, reason: "Almost! Your hero stopped before reaching the glowing Exit Star ★. Add a few more blocks!", trace, gems, totalGems };
}
