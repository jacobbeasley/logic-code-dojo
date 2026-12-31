/**
 * Logic & Code Dojo — 7 Coding Worlds (14 Verified-Solvable Scratch Block Puzzles)
 */

export const WORLDS = [
  { id: "sequence", number: 1, name: "Sequence Courtyard", badge: "CSTA 2-AP-10", color: "#2563eb", bg: "#dbeafe", desc: "Order step-by-step motion blocks!" },
  { id: "loops", number: 2, name: "Loop Garden", badge: "CSTA 2-AP-12", color: "#d97706", bg: "#fef3c7", desc: "Use Repeat loops to write short, clean code!" },
  { id: "conditionals", number: 3, name: "If-Else Bridge", badge: "CSTA 2-AP-12", color: "#059669", bg: "#d1fae5", desc: "Check for walls & toss burgers at monsters!" },
  { id: "debug", number: 4, name: "Debug Dungeon", badge: "CSTA 2-AP-17", color: "#dc2626", bg: "#fee2e2", desc: "Fix pre-loaded buggy Scratch scripts!" },
  { id: "variables", number: 5, name: "Variable Vault", badge: "CSTA 2-AP-11", color: "#0284c7", bg: "#e0f2fe", desc: "Collect every gem counter before exiting!" },
  { id: "functions", number: 6, name: "Function Forge", badge: "CSTA 2-AP-14", color: "#7c3aed", bg: "#f3e8ff", desc: "Call reusable custom [Stair-Step] spells!" },
  { id: "master", number: 7, name: "Grand Sensei Dojo", badge: "Master CS", color: "#9333ea", bg: "#fae8ff", desc: "Combine loops, logic, gems & functions!" }
];

export const PUZZLES = [
  // World 1: Sequence
  {
    id: "seq-1", world: "sequence", title: "First Steps", par: 3,
    goal: "Snap 3 Move Forward blocks to reach the glowing Star ★!",
    palette: ["move", "turn_left", "turn_right"],
    initialProgram: [],
    solution: ["move", "move", "move"],
    grid: ["#####", "#S..E", "#####"]
  },
  {
    id: "seq-2", world: "sequence", title: "Around the Corner", par: 5,
    goal: "Move forward twice, Turn Right ↻, then move twice to the Star!",
    palette: ["move", "turn_left", "turn_right"],
    initialProgram: [],
    solution: ["move", "move", "turn_right", "move", "move"],
    grid: ["#####", "#S..#", "###.#", "###E#", "#####"]
  },
  // World 2: Loops
  {
    id: "loop-1", world: "loops", title: "Long Hallway Sprint", par: 1,
    goal: "Use ONE Repeat 4× block instead of 4 separate Move blocks!",
    palette: ["move", "repeat_2", "repeat_3", "repeat_4"],
    initialProgram: [],
    solution: ["repeat_4"],
    grid: ["#######", "#S...E#", "#######"]
  },
  {
    id: "loop-2", world: "loops", title: "Square Courtyard", par: 3,
    goal: "Use Repeat 3×, Turn Right ↻, and Repeat 2× to reach the Star!",
    palette: ["move", "turn_right", "turn_left", "repeat_2", "repeat_3"],
    initialProgram: [],
    solution: ["repeat_3", "turn_right", "repeat_2"],
    grid: ["######", "#S...#", "####.#", "####E#", "######"]
  },
  // World 3: Conditionals
  {
    id: "cond-1", world: "conditionals", title: "Hungry Monster Guard", par: 3,
    goal: "Use If Monster Ahead → Toss 🍔 so you can walk past the monster!",
    palette: ["move", "repeat_2", "repeat_3", "if_monster_burger"],
    initialProgram: [],
    solution: ["move", "if_monster_burger", "repeat_2"],
    grid: ["######", "#S.ME#", "######"]
  },
  {
    id: "cond-2", world: "conditionals", title: "Smart Wall Sensor", par: 3,
    goal: "Walk to the wall, use If Wall Ahead → Turn Right, then sprint to the Star!",
    palette: ["move", "repeat_2", "repeat_3", "if_wall_right", "if_wall_left"],
    initialProgram: [],
    solution: ["repeat_2", "if_wall_right", "repeat_2"],
    grid: ["#####", "#S..#", "###.#", "###E#", "#####"]
  },
  // World 4: Debugging
  {
    id: "dbg-1", world: "debug", title: "Wrong Turn Bug!", par: 3,
    goal: "DEBUG THIS SCRIPT! One block turns the wrong way — remove it and fix it!",
    palette: ["move", "turn_left", "turn_right", "repeat_2", "repeat_3"],
    initialProgram: ["repeat_2", "turn_left", "repeat_2"],
    solution: ["repeat_2", "turn_right", "repeat_2"],
    grid: ["#####", "#S..#", "###.#", "###E#", "#####"]
  },
  {
    id: "dbg-2", world: "debug", title: "Forgot the Burger!", par: 4,
    goal: "DEBUG THIS SCRIPT! Your hero bumps into a monster — insert a Burger block!",
    palette: ["move", "toss_burger", "repeat_2", "if_monster_burger"],
    initialProgram: ["move", "move", "move"],
    solution: ["move", "toss_burger", "move", "move"],
    grid: ["######", "#S.ME#", "######"]
  },
  // World 5: Variables & Gem Counters
  {
    id: "var-1", world: "variables", title: "Gem Collector", par: 3,
    goal: "Collect ALL 2 💎 Gems along the hall before reaching the Exit Star!",
    palette: ["move", "repeat_2", "repeat_4", "turn_right"],
    initialProgram: [],
    solution: ["repeat_4"],
    grid: ["#######", "#SG.GE#", "#######"]
  },
  {
    id: "var-2", world: "variables", title: "Treasure L-Turn", par: 3,
    goal: "Grab both 💎 Gems around the corner and finish at the Exit Star!",
    palette: ["move", "turn_right", "turn_left", "repeat_2", "repeat_3"],
    initialProgram: [],
    solution: ["repeat_2", "turn_right", "repeat_2"],
    grid: ["#####", "#SG.#", "###G#", "###E#", "#####"]
  },
  // World 6: Functions
  {
    id: "fn-1", world: "functions", title: "Staircase Spell", par: 2,
    goal: "Call [Stair-Step] twice to glide down the pixel staircase!",
    palette: ["move", "turn_right", "turn_left", "fn_stair"],
    initialProgram: [],
    solution: ["fn_stair", "fn_stair"],
    grid: ["#####", "#S.##", "##..#", "###E#", "#####"]
  },
  {
    id: "fn-2", world: "functions", title: "Staircase + Gem Sprint", par: 3,
    goal: "Combine [Stair-Step] with Repeat 2× to collect the gem and exit!",
    palette: ["move", "repeat_2", "fn_stair", "turn_right"],
    initialProgram: [],
    solution: ["fn_stair", "repeat_2"],
    grid: ["######", "#S.###", "##G.E#", "######"]
  },
  // World 7: Grand Sensei Mastery
  {
    id: "mst-1", world: "master", title: "Monster Staircase", par: 4,
    goal: "Use [Stair-Step], toss a 🍔 Burger at the guard, and grab the gem to exit!",
    palette: ["move", "repeat_2", "repeat_3", "fn_stair", "if_monster_burger", "toss_burger"],
    initialProgram: [],
    solution: ["fn_stair", "if_monster_burger", "repeat_3"],
    grid: ["#######", "#S.####", "##.MGE#", "#######"]
  },
  {
    id: "mst-2", world: "master", title: "Grand Sensei Finale", par: 5,
    goal: "Master Challenge! Clear the monster, climb the stair, grab the gem & reach the Star!",
    palette: ["move", "repeat_2", "fn_stair", "if_monster_burger", "if_wall_right"],
    initialProgram: [],
    solution: ["if_monster_burger", "fn_stair", "repeat_2"],
    grid: ["######", "#SM###", "##G.E#", "######"]
  }
];

export function getPuzzle(id) {
  return PUZZLES.find((p) => p.id === id) || PUZZLES[0];
}
