import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { GAME_CONFIG } from "../src/config.js";
import { WORLDS, PUZZLES } from "../src/data/dojo-puzzles.js";
import { executeBlockProgram } from "../src/block-engine.js";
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

test("all 7 Coding Worlds and all 14 Scratch block puzzles are 100% solvable by their official solution!", () => {
  assert.equal(WORLDS.length, 7);
  assert.equal(PUZZLES.length, 14);
  for (const p of PUZZLES) {
    const res = executeBlockProgram(p, p.solution);
    assert.equal(res.won, true, `Puzzle ${p.id} solution failed: ${res.reason}`);
    assert.ok(p.solution.length <= p.par, `Puzzle ${p.id} solution (${p.solution.length}) exceeds par (${p.par})`);
    if (p.initialProgram.length > 0) {
      const broken = executeBlockProgram(p, p.initialProgram);
      assert.equal(broken.won, false, `Debug puzzle ${p.id} initialProgram should NOT already win!`);
    }
  }
});

test("profile & Hall of Fame storage", () => {
  const mem = makeMemStorage();
  const { profile } = createProfile("Jacob", "jacob", mem);
  updateProfile(profile.id, (p) => { p.solvedPuzzles["seq-1"] = 3; }, mem);
  assert.equal(loadState(mem).profiles[0].totalStars, 3);
  addHallOfFameEntry({ name: "Jacob", heroId: "jacob", stars: 3, puzzlesSolved: 1 }, mem);
  assert.equal(loadState(mem).hallOfFame[0].stars, 3);
});
