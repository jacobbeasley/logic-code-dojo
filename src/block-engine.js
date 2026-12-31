/**
 * Composable Scratch-Style Nested Block AST & Deterministic 8-Bit Puzzle Interpreter.
 * Supports:
 * - Motion & Action: move, turn_left, turn_right, toss_burger
 * - Loops (C-Blocks): repeat (N times), repeat_until (condition), repeat_var (steps times)
 * - Logic (C-Blocks): if_then, if_else (monster_ahead, wall_ahead, path_clear, gem_ahead)
 * - Variables: set_var (steps = N), change_var (steps += delta)
 * - Functions: user-defined fnBody ("Define [My Spell]") + call_fn ("Call [My Spell]")
 */

export const CONDITIONS = [
  { id: "monster_ahead", label: "Monster Ahead 👾" },
  { id: "wall_ahead", label: "Wall Ahead 🧱" },
  { id: "path_clear", label: "Path Clear 🛣️" },
  { id: "gem_ahead", label: "Gem Ahead 💎" }
];

export const UNTIL_CONDITIONS = [
  { id: "at_exit", label: "At Exit ★" },
  { id: "wall_ahead", label: "Wall Ahead 🧱" },
  { id: "monster_ahead", label: "Monster Ahead 👾" }
];

export const BLOCK_CATALOG = {
  move: { type: "move", label: "⬆️ Move Forward", color: "#2563eb", category: "Motion" },
  turn_left: { type: "turn_left", label: "↺ Turn Left", color: "#3b82f6", category: "Motion" },
  turn_right: { type: "turn_right", label: "↻ Turn Right", color: "#3b82f6", category: "Motion" },
  toss_burger: { type: "toss_burger", label: "🍔 Toss Burger", color: "#10b981", category: "Action" },
  repeat: { type: "repeat", label: "🔁 Repeat N×", color: "#d97706", category: "Loops", isContainer: true },
  repeat_until: { type: "repeat_until", label: "🔄 Repeat Until", color: "#b45309", category: "Loops", isContainer: true },
  if_then: { type: "if_then", label: "🌿 If … Then", color: "#059669", category: "Logic", isContainer: true },
  if_else: { type: "if_else", label: "🌿 If … Then / Else", color: "#047857", category: "Logic", isContainer: true },
  set_var: { type: "set_var", label: "📦 Set steps =", color: "#0284c7", category: "Variables" },
  change_var: { type: "change_var", label: "📦 Change steps", color: "#0369a1", category: "Variables" },
  repeat_var: { type: "repeat_var", label: "🔁 Repeat [steps]×", color: "#0ea5e9", category: "Variables", isContainer: true },
  call_fn: { type: "call_fn", label: "✨ Call [My Spell]", color: "#7c3aed", category: "Functions" }
};

let nextBlockSeq = 1;
export function createBlock(type, overrides = {}) {
  const id = overrides.id || `blk_${nextBlockSeq++}_${Math.floor(Math.random() * 9999)}`;
  const base = { id, type };
  if (type === "repeat") {
    return { ...base, times: overrides.times ?? 3, body: cloneBlocks(overrides.body || []) };
  }
  if (type === "repeat_until") {
    return { ...base, cond: overrides.cond || "at_exit", body: cloneBlocks(overrides.body || []) };
  }
  if (type === "if_then") {
    return { ...base, cond: overrides.cond || "monster_ahead", thenBody: cloneBlocks(overrides.thenBody || []) };
  }
  if (type === "if_else") {
    return {
      ...base,
      cond: overrides.cond || "wall_ahead",
      thenBody: cloneBlocks(overrides.thenBody || []),
      elseBody: cloneBlocks(overrides.elseBody || [])
    };
  }
  if (type === "set_var") {
    return { ...base, value: overrides.value ?? 2 };
  }
  if (type === "change_var") {
    return { ...base, delta: overrides.delta ?? 1 };
  }
  if (type === "repeat_var") {
    return { ...base, body: cloneBlocks(overrides.body || []) };
  }
  return base;
}

export function normalizeBlock(item) {
  if (!item) return createBlock("move");
  if (typeof item === "string") return createBlock(item);
  return createBlock(item.type, item);
}

export function cloneBlocks(list) {
  return (list || []).map((b) => normalizeBlock(b));
}

export function countBlocks(list, fnBody = []) {
  let total = 0;
  const walk = (arr) => {
    for (const raw of arr || []) {
      const b = typeof raw === "string" ? { type: raw } : raw;
      total += 1;
      if (Array.isArray(b.body)) walk(b.body);
      if (Array.isArray(b.thenBody)) walk(b.thenBody);
      if (Array.isArray(b.elseBody)) walk(b.elseBody);
    }
  };
  walk(list);
  walk(fnBody);
  return total;
}

const DIRS = [
  { dx: 1, dy: 0, name: "right" }, // 0 = East
  { dx: 0, dy: 1, name: "down" },  // 1 = South
  { dx: -1, dy: 0, name: "left" }, // 2 = West
  { dx: 0, dy: -1, name: "up" }    // 3 = North
];

export function executeBlockProgram(puzzle, rawProgram, rawFnBody = []) {
  const program = (rawProgram || []).map((b) => (typeof b === "string" ? createBlock(b) : b));
  const fnBody = (rawFnBody || []).map((b) => (typeof b === "string" ? createBlock(b) : b));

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
  let varSteps = 1;
  let execOps = 0;
  const MAX_OPS = 200;
  let fatalError = null;

  const trace = [{ x, y, dir: DIRS[dir].name, blockId: null, blockIdx: -1, varSteps, msg: "Ready!", grid: grid.map((r) => r.join("")) }];

  function cellAhead() {
    const nx = x + DIRS[dir].dx;
    const ny = y + DIRS[dir].dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) return "#";
    return grid[ny][nx];
  }

  function evalCond(cond) {
    if (cond === "at_exit") return x === ex && y === ey;
    const ahead = cellAhead();
    if (cond === "monster_ahead") return ahead === "M";
    if (cond === "wall_ahead") return ahead === "#";
    if (cond === "gem_ahead") return ahead === "G";
    if (cond === "path_clear") return ahead !== "#" && ahead !== "M";
    return false;
  }

  function pushStep(block, topIdx, extra) {
    trace.push({
      x, y,
      dir: DIRS[dir].name,
      blockId: block?.id || null,
      blockIdx: topIdx,
      varSteps,
      grid: grid.map((r) => r.join("")),
      ...extra
    });
  }

  function stepMove(block, topIdx) {
    const prevX = x, prevY = y;
    const dx = DIRS[dir].dx, dy = DIRS[dir].dy;
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H || grid[ny][nx] === "#") {
      pushStep(block, topIdx, { fromX: x, fromY: y, bump: true, bumpDx: dx, bumpDy: dy, action: "bump", msg: "Ouch! Bumped into a wall!" });
      fatalError = "Ouch! Your hero bumped into a wall — check your turns or loops!";
      return false;
    }
    if (grid[ny][nx] === "M") {
      pushStep(block, topIdx, { fromX: x, fromY: y, bump: true, bumpDx: dx, bumpDy: dy, action: "bump", msg: "A silly monster is blocking the path!" });
      fatalError = "A silly monster is blocking the way! Toss a 🍔 Burger ahead first!";
      return false;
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
    pushStep(block, topIdx, { fromX: prevX, fromY: prevY, action, gemPos, msg });
    return true;
  }

  function doBurger(block, topIdx) {
    const nx = x + DIRS[dir].dx;
    const ny = y + DIRS[dir].dy;
    if (nx >= 0 && ny >= 0 && nx < W && ny < H && grid[ny][nx] === "M") {
      const beforeGrid = grid.map((r) => r.join(""));
      grid[ny][nx] = ".";
      pushStep(block, topIdx, {
        fromX: x, fromY: y,
        action: "burger",
        burgerTarget: { x: nx, y: ny, hitMonster: true },
        beforeGrid,
        msg: "🍔 Monster caught the burger and ran off happily!"
      });
    } else {
      pushStep(block, topIdx, {
        fromX: x, fromY: y,
        action: "burger",
        burgerTarget: { x: Math.max(0, Math.min(W - 1, nx)), y: Math.max(0, Math.min(H - 1, ny)), hitMonster: false },
        msg: "Tossed a burger into empty air!"
      });
    }
  }

  function runList(blocks, topIdx, depth = 0) {
    if (depth > 14) {
      fatalError = "Whoa! Function called itself too many times (infinite recursion)!";
      return;
    }
    for (let i = 0; i < blocks.length; i++) {
      if (fatalError) return;
      if (++execOps > MAX_OPS) {
        fatalError = "Infinite loop guard stopped your script after 200 steps! Check your loop condition.";
        return;
      }
      const b = blocks[i];
      const idx = topIdx >= 0 ? topIdx : i;

      if (b.type === "move") {
        if (!stepMove(b, idx)) return;
      } else if (b.type === "turn_left") {
        dir = (dir + 3) % 4;
        pushStep(b, idx, { msg: "Turned Left ↺" });
      } else if (b.type === "turn_right") {
        dir = (dir + 1) % 4;
        pushStep(b, idx, { msg: "Turned Right ↻" });
      } else if (b.type === "toss_burger") {
        doBurger(b, idx);
      } else if (b.type === "set_var") {
        varSteps = Math.max(0, Math.min(12, Number(b.value ?? 1)));
        pushStep(b, idx, { msg: `📦 Set steps = ${varSteps}` });
      } else if (b.type === "change_var") {
        varSteps = Math.max(0, Math.min(12, varSteps + Number(b.delta ?? 1)));
        pushStep(b, idx, { msg: `📦 steps is now ${varSteps}` });
      } else if (b.type === "repeat") {
        const times = Math.max(1, Math.min(12, Number(b.times ?? 2)));
        for (let k = 0; k < times; k++) {
          runList(b.body || [], idx, depth + 1);
          if (fatalError) return;
        }
      } else if (b.type === "repeat_var") {
        const times = Math.max(0, Math.min(12, varSteps));
        for (let k = 0; k < times; k++) {
          runList(b.body || [], idx, depth + 1);
          if (fatalError) return;
        }
      } else if (b.type === "repeat_until") {
        let guard = 0;
        while (!evalCond(b.cond || "at_exit")) {
          if (++guard > 40) {
            fatalError = "Repeat Until loop ran too long! Make sure your blocks reach the goal condition.";
            return;
          }
          runList(b.body || [], idx, depth + 1);
          if (fatalError) return;
          if ((b.body || []).length === 0) break;
        }
      } else if (b.type === "if_then") {
        if (evalCond(b.cond || "monster_ahead")) {
          runList(b.thenBody || [], idx, depth + 1);
        } else {
          pushStep(b, idx, { msg: `Checked If (${b.cond}): false — skipped!` });
        }
      } else if (b.type === "if_else") {
        if (evalCond(b.cond || "wall_ahead")) {
          runList(b.thenBody || [], idx, depth + 1);
        } else {
          runList(b.elseBody || [], idx, depth + 1);
        }
      } else if (b.type === "call_fn") {
        if (fnBody.length === 0) {
          pushStep(b, idx, { msg: "✨ [My Spell] is empty — add blocks inside DEFINE [My Spell]!" });
        } else {
          runList(fnBody, idx, depth + 1);
        }
      }
    }
  }

  runList(program, -1, 0);

  if (fatalError) {
    return { won: false, reason: fatalError, trace, gems, totalGems };
  }
  if (x === ex && y === ey) {
    if (gems < totalGems) {
      return { won: false, reason: `You reached the Exit, but collected ${gems}/${totalGems} 💎 Gems! Grab all gems first!`, trace, gems, totalGems };
    }
    return { won: true, reason: "🎉 Mission Accomplished! Your code reached the glowing Exit Star!", trace, gems, totalGems };
  }
  return { won: false, reason: "Almost! Your hero stopped before reaching the glowing Exit Star ★. Adjust your blocks and try again!", trace, gems, totalGems };
}
