/**
 * Logic & Code Dojo — 7 Coding Worlds (14 Verified-Solvable Nested Scratch Block Puzzles)
 * Uses real composable C-blocks: Repeat N×, Repeat Until, If-Then, If-Then-Else, Variables, and Custom Functions!
 */

export const WORLDS = [
  { id: "sequence", number: 1, name: "Sequence Courtyard", badge: "CSTA 2-AP-10", color: "#2563eb", bg: "#dbeafe", desc: "Order step-by-step motion blocks!" },
  { id: "loops", number: 2, name: "Loop Garden", badge: "CSTA 2-AP-12", color: "#d97706", bg: "#fef3c7", desc: "Drag blocks INSIDE Repeat & Repeat Until loops!" },
  { id: "conditionals", number: 3, name: "If-Else Bridge", badge: "CSTA 2-AP-12", color: "#059669", bg: "#d1fae5", desc: "Build real If-Then and If-Then-Else decisions!" },
  { id: "debug", number: 4, name: "Debug Dungeon", badge: "CSTA 2-AP-17", color: "#dc2626", bg: "#fee2e2", desc: "Fix buggy nested Scratch scripts!" },
  { id: "variables", number: 5, name: "Variable Vault", badge: "CSTA 2-AP-11", color: "#0284c7", bg: "#e0f2fe", desc: "Use the [steps] variable to control loops & collect gems!" },
  { id: "functions", number: 6, name: "Function Forge", badge: "CSTA 2-AP-14", color: "#7c3aed", bg: "#f3e8ff", desc: "Define your own [My Spell] function & call it!" },
  { id: "master", number: 7, name: "Grand Sensei Dojo", badge: "Master CS", color: "#9333ea", bg: "#fae8ff", desc: "Combine loops, If-Else, variables & custom functions!" }
];

export const PUZZLES = [
  // World 1: Sequence
  {
    id: "seq-1", world: "sequence", title: "First Steps", par: 3,
    goal: "Drag 3 Move Forward blocks into your script to reach the glowing Star ★!",
    hint: "Snap 3 Move Forward blocks into MAIN SCRIPT so your hero walks straight to the Star!",
    palette: ["move", "turn_left", "turn_right"],
    initialProgram: [],
    solution: [{ type: "move" }, { type: "move" }, { type: "move" }],
    grid: ["#####", "#S..E", "#####"]
  },
  {
    id: "seq-2", world: "sequence", title: "Around the Corner", par: 5,
    goal: "Move forward twice, Turn Right ↻, then move twice to the Star!",
    hint: "Snap 2 Move Forward blocks, then 1 Turn Right ↻ block, then 2 more Move Forward blocks!",
    palette: ["move", "turn_left", "turn_right"],
    initialProgram: [],
    solution: [{ type: "move" }, { type: "move" }, { type: "turn_right" }, { type: "move" }, { type: "move" }],
    grid: ["#####", "#S..#", "###.#", "###E#", "#####"]
  },
  // World 2: Loops (Real Nested Repeat & Repeat Until!)
  {
    id: "loop-1", world: "loops", title: "Long Hallway Loop", par: 2,
    goal: "Drag a Repeat 4× block, then drag Move Forward INSIDE it!",
    hint: "Add a Repeat block, set it to 4×, and drop 1 Move Forward block INSIDE the Repeat slot!",
    palette: ["move", "repeat", "turn_right"],
    initialProgram: [],
    solution: [{ type: "repeat", times: 4, body: [{ type: "move" }] }],
    grid: ["#######", "#S...E#", "#######"]
  },
  {
    id: "loop-2", world: "loops", title: "Repeat Until the Star!", par: 4,
    goal: "Use Repeat Until [At Exit ★] with If [Wall Ahead] Then Turn Right, and Move Forward!",
    hint: "Put Repeat Until [At Exit ★] in Main, then put If [Wall Ahead] → Turn Right and Move Forward inside it!",
    palette: ["move", "turn_right", "turn_left", "repeat", "repeat_until", "if_then"],
    initialProgram: [],
    solution: [
      {
        type: "repeat_until",
        cond: "at_exit",
        body: [
          { type: "if_then", cond: "wall_ahead", thenBody: [{ type: "turn_right" }] },
          { type: "move" }
        ]
      }
    ],
    grid: ["######", "#S...#", "####.#", "####E#", "######"]
  },
  // World 3: Conditionals (Real If-Then & If-Then-Else!)
  {
    id: "cond-1", world: "conditionals", title: "Smart Monster Guard", par: 4,
    goal: "Inside Repeat Until [At Exit ★], check If [Monster Ahead] Then Toss Burger, then Move Forward!",
    hint: "Inside Repeat Until [At Exit ★], put If [Monster Ahead] → Toss Burger BEFORE Move Forward!",
    palette: ["move", "toss_burger", "repeat_until", "if_then"],
    initialProgram: [],
    solution: [
      {
        type: "repeat_until",
        cond: "at_exit",
        body: [
          { type: "if_then", cond: "monster_ahead", thenBody: [{ type: "toss_burger" }] },
          { type: "move" }
        ]
      }
    ],
    grid: ["######", "#S.ME#", "######"]
  },
  {
    id: "cond-2", world: "conditionals", title: "If-Then-Else Pathfinder", par: 4,
    goal: "Inside Repeat Until [At Exit ★], use If [Wall Ahead] Then Turn Right Else Move Forward!",
    hint: "Put Repeat Until [At Exit ★] in Main, then snap If [Wall Ahead] Then Turn Right Else Move Forward inside it!",
    palette: ["move", "turn_right", "turn_left", "repeat_until", "if_else"],
    initialProgram: [],
    solution: [
      {
        type: "repeat_until",
        cond: "at_exit",
        body: [
          {
            type: "if_else",
            cond: "wall_ahead",
            thenBody: [{ type: "turn_right" }],
            elseBody: [{ type: "move" }]
          }
        ]
      }
    ],
    grid: ["#####", "#S..#", "###.#", "###E#", "#####"]
  },
  // World 4: Debugging
  {
    id: "dbg-1", world: "debug", title: "Wrong Turn Bug!", par: 4,
    goal: "DEBUG THIS LOOP! It turns Left into a wall — fix the block inside the If-Else!",
    hint: "Bug spotted! Inside the If-Else THEN slot, delete Turn Left ↺ and replace it with Turn Right ↻!",
    palette: ["move", "turn_left", "turn_right", "repeat_until", "if_else"],
    initialProgram: [
      {
        type: "repeat_until",
        cond: "at_exit",
        body: [
          {
            type: "if_else",
            cond: "wall_ahead",
            thenBody: [{ type: "turn_left" }],
            elseBody: [{ type: "move" }]
          }
        ]
      }
    ],
    solution: [
      {
        type: "repeat_until",
        cond: "at_exit",
        body: [
          {
            type: "if_else",
            cond: "wall_ahead",
            thenBody: [{ type: "turn_right" }],
            elseBody: [{ type: "move" }]
          }
        ]
      }
    ],
    grid: ["#####", "#S..#", "###.#", "###E#", "#####"]
  },
  {
    id: "dbg-2", world: "debug", title: "Forgot the Burger!", par: 4,
    goal: "DEBUG THIS LOOP! Your hero walks straight into a monster — add If [Monster Ahead] → Toss Burger!",
    hint: "Bug spotted! Your loop only moves forward—add If [Monster Ahead] → Toss Burger ABOVE Move Forward inside Repeat Until!",
    palette: ["move", "toss_burger", "repeat_until", "if_then"],
    initialProgram: [
      { type: "repeat_until", cond: "at_exit", body: [{ type: "move" }] }
    ],
    solution: [
      {
        type: "repeat_until",
        cond: "at_exit",
        body: [
          { type: "if_then", cond: "monster_ahead", thenBody: [{ type: "toss_burger" }] },
          { type: "move" }
        ]
      }
    ],
    grid: ["######", "#S.ME#", "######"]
  },
  // World 5: Variables & Gem Counters
  {
    id: "var-1", world: "variables", title: "Variable Sprint", par: 3,
    goal: "Set steps = 4, then use Repeat [steps]× with Move Forward inside to grab both 💎 Gems!",
    hint: "First snap Set steps = 4, then add Repeat [steps]× with Move Forward inside it!",
    palette: ["move", "set_var", "change_var", "repeat_var", "turn_right"],
    initialProgram: [],
    solution: [
      { type: "set_var", value: 4 },
      { type: "repeat_var", body: [{ type: "move" }] }
    ],
    grid: ["#######", "#SG.GE#", "#######"]
  },
  {
    id: "var-2", world: "variables", title: "Growing Steps Counter", par: 7,
    goal: "Set steps = 2, Repeat [steps]× Move, Turn Right, Change steps +1, Repeat [steps]× Move!",
    hint: "Set steps = 2, Repeat [steps]× Move, Turn Right, Change steps by +1, then Repeat [steps]× Move again!",
    palette: ["move", "turn_right", "set_var", "change_var", "repeat_var"],
    initialProgram: [],
    solution: [
      { type: "set_var", value: 2 },
      { type: "repeat_var", body: [{ type: "move" }] },
      { type: "turn_right" },
      { type: "change_var", delta: 1 },
      { type: "repeat_var", body: [{ type: "move" }] }
    ],
    grid: ["#####", "#SG.#", "###G#", "###.#", "###E#", "#####"]
  },
  // World 6: Functions (Real User-Defined Function!)
  {
    id: "fn-1", world: "functions", title: "Build a Stair-Step Spell!", par: 6,
    showFunctionBox: true,
    goal: "Define [My Spell] as (Move → Turn Right → Move → Turn Left), then Repeat 2× Call [My Spell]!",
    hint: "Put Move, Turn Right, Move, Turn Left inside DEFINE [My Spell], then in Main use Repeat 2× Call [My Spell]!",
    palette: ["move", "turn_right", "turn_left", "repeat", "call_fn"],
    initialProgram: [],
    initialFnBody: [],
    solutionFnBody: [{ type: "move" }, { type: "turn_right" }, { type: "move" }, { type: "turn_left" }],
    solution: [{ type: "repeat", times: 2, body: [{ type: "call_fn" }] }],
    grid: ["#####", "#S.##", "##..#", "###E#", "#####"]
  },
  {
    id: "fn-2", world: "functions", title: "Function + Gem Dash", par: 7,
    showFunctionBox: true,
    goal: "Define [My Spell] as a Stair-Step, call it once, then Repeat 2× Move to grab the gem & exit!",
    hint: "Define [My Spell] as Move → Turn Right → Move → Turn Left, then in Main Call [My Spell] once and Repeat 2× Move!",
    palette: ["move", "turn_right", "turn_left", "repeat", "call_fn"],
    initialProgram: [],
    initialFnBody: [],
    solutionFnBody: [{ type: "move" }, { type: "turn_right" }, { type: "move" }, { type: "turn_left" }],
    solution: [
      { type: "call_fn" },
      { type: "repeat", times: 2, body: [{ type: "move" }] }
    ],
    grid: ["######", "#S.###", "##G.E#", "######"]
  },
  // World 7: Grand Sensei Mastery
  {
    id: "mst-1", world: "master", title: "Monster Staircase", par: 9,
    showFunctionBox: true,
    goal: "Define [My Spell] (Stair-Step), call it, then Repeat Until [At Exit] with If Monster → Burger & Move!",
    hint: "Define [My Spell] as Move → Turn Right → Move → Turn Left, Call [My Spell], then Repeat Until [At Exit ★] with If [Monster Ahead] → Toss Burger and Move!",
    palette: ["move", "turn_right", "turn_left", "toss_burger", "repeat", "repeat_until", "if_then", "call_fn"],
    initialProgram: [],
    initialFnBody: [],
    solutionFnBody: [{ type: "move" }, { type: "turn_right" }, { type: "move" }, { type: "turn_left" }],
    solution: [
      { type: "call_fn" },
      {
        type: "repeat_until",
        cond: "at_exit",
        body: [
          { type: "if_then", cond: "monster_ahead", thenBody: [{ type: "toss_burger" }] },
          { type: "move" }
        ]
      }
    ],
    grid: ["#######", "#S.####", "##.MGE#", "#######"]
  },
  {
    id: "mst-2", world: "master", title: "Grand Sensei Finale", par: 9,
    showFunctionBox: true,
    goal: "Master Challenge! Clear the monster, use your custom Stair-Step function, grab the gem & exit!",
    hint: "Define [My Spell] as a Stair-Step! In Main: If [Monster Ahead] → Toss Burger, then Call [My Spell], then Repeat 2× Move!",
    palette: ["move", "turn_right", "turn_left", "toss_burger", "repeat", "repeat_until", "if_then", "if_else", "call_fn"],
    initialProgram: [],
    initialFnBody: [],
    solutionFnBody: [{ type: "move" }, { type: "turn_right" }, { type: "move" }, { type: "turn_left" }],
    solution: [
      { type: "if_then", cond: "monster_ahead", thenBody: [{ type: "toss_burger" }] },
      { type: "call_fn" },
      { type: "repeat", times: 2, body: [{ type: "move" }] }
    ],
    grid: ["######", "#SM###", "##G.E#", "######"]
  }
];

export function getPuzzle(id) {
  return PUZZLES.find((p) => p.id === id) || PUZZLES[0];
}
