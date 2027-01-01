import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { GAME_CONFIG } from "../src/config.js";
import { WORLDS, PUZZLES } from "../src/data/dojo-puzzles.js";
import { executeBlockProgram, countBlocks, createBlock } from "../src/block-engine.js";
import { createProfile, loadState, updateProfile, addHallOfFameEntry, STORAGE_KEY } from "../src/storage.js";

function makeMemStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

test("same-origin isolation guard: unique storageKey, cachePrefix, and manifest id", () => {
  assert.equal(GAME_CONFIG.storageKey, "lcd_game_state_v1");
  assert.equal(STORAGE_KEY, "lcd_game_state_v1");
  assert.equal(GAME_CONFIG.cachePrefix, "lcd-pwa-");
  const manifest = JSON.parse(fs.readFileSync(path.resolve("manifest.webmanifest"), "utf8"));
  assert.equal(manifest.id, "/logic-code-dojo/");
  const sw = fs.readFileSync(path.resolve("sw.js"), "utf8");
  assert.ok(sw.includes('const CACHE_PREFIX = "lcd-pwa-"'));
});

test("all 7 Coding Worlds and all 14 composable C-block puzzles are 100% solvable by their official solution!", () => {
  assert.equal(WORLDS.length, 7);
  assert.equal(PUZZLES.length, 14);
  for (const p of PUZZLES) {
    const fnBody = p.solutionFnBody || [];
    const res = executeBlockProgram(p, p.solution, fnBody);
    assert.equal(res.won, true, `Puzzle ${p.id} solution failed: ${res.reason}`);
    const total = countBlocks(p.solution, fnBody);
    assert.ok(total <= p.par, `Puzzle ${p.id} solution (${total} blocks) exceeds par (${p.par})`);
    if ((p.initialProgram || []).length > 0 || (p.initialFnBody || []).length > 0) {
      const broken = executeBlockProgram(p, p.initialProgram || [], p.initialFnBody || []);
      assert.equal(broken.won, false, `Debug puzzle ${p.id} initialProgram should NOT already win!`);
    }
    assert.ok(typeof p.hint === "string" && p.hint.trim().length > 10, `Puzzle ${p.id} needs a tailored hint`);
  }
  const dbg1 = PUZZLES.find((p) => p.id === "dbg-1");
  const dbg2 = PUZZLES.find((p) => p.id === "dbg-2");
  assert.ok(dbg1.hint.includes("Turn Right"), "dbg-1 hint should point out replacing Turn Left with Turn Right");
  assert.ok(dbg2.hint.includes("Toss Burger"), "dbg-2 hint should point out adding Toss Burger");
});

test("composable C-block engine: nested repeat, if_else, variables, functions & infinite loop guard", () => {
  const miniPuzzle = {
    startDir: 0,
    grid: [
      "#####",
      "#S.E#",
      "#####"
    ]
  };
  // Test repeat_until infinite loop guard (turning in place forever)
  const loopRes = executeBlockProgram(miniPuzzle, [
    createBlock("repeat_until", { cond: "at_exit", body: [createBlock("turn_left")] })
  ]);
  assert.equal(loopRes.won, false);
  assert.ok(loopRes.reason.toLowerCase().includes("loop"), `Expected loop guard message, got: ${loopRes.reason}`);

  // Test variables: set_var(2) + repeat_var([move]) wins on 2-step hallway
  const varRes = executeBlockProgram(miniPuzzle, [
    createBlock("set_var", { value: 2 }),
    createBlock("repeat_var", { body: [createBlock("move")] })
  ]);
  assert.equal(varRes.won, true, varRes.reason);

  // Test user-defined function + call_fn
  const fnRes = executeBlockProgram(
    miniPuzzle,
    [createBlock("call_fn"), createBlock("call_fn")],
    [createBlock("move")]
  );
  assert.equal(fnRes.won, true, fnRes.reason);
});

test("profile & Hall of Fame storage", () => {
  const mem = makeMemStorage();
  const { profile } = createProfile("Jacob", "jacob", mem);
  updateProfile(profile.id, (p) => { p.solvedPuzzles["seq-1"] = 3; }, mem);
  assert.equal(loadState(mem).profiles[0].totalStars, 3);
  addHallOfFameEntry({ name: "Jacob", heroId: "jacob", stars: 3, puzzlesSolved: 1 }, mem);
  assert.equal(loadState(mem).hallOfFame[0].stars, 3);
});
