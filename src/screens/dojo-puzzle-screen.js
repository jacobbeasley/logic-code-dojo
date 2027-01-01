import { getPuzzle, PUZZLES } from "../data/dojo-puzzles.js";
import {
  BLOCK_CATALOG,
  CONDITIONS,
  UNTIL_CONDITIONS,
  createBlock,
  cloneBlocks,
  countBlocks,
  executeBlockProgram
} from "../block-engine.js";
import { getHero } from "../data/heroes.js";
import { gameAudio } from "../audio.js";
import { gameTts } from "../tts.js";
import { drawHeroSprite, drawMonsterSprite, drawStarIcon } from "../sprites.js";
import { updateProfile } from "../storage.js";
import { launchConfettiShower } from "../effects.js";

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function getDefaultInnerZone(block) {
  if (!block) return null;
  if (block.type === "repeat" || block.type === "repeat_until" || block.type === "repeat_var") {
    return `${block.id}:body`;
  }
  if (block.type === "if_then" || block.type === "if_else") {
    return `${block.id}:thenBody`;
  }
  return null;
}

export function renderDojoPuzzleScreen(rootEl, ctx, puzzleId) {
  const profile = ctx.getActiveProfile();
  if (!profile) { ctx.goHome(); return () => {}; }
  const puzzle = getPuzzle(puzzleId);
  const hero = getHero(profile.heroId);
  const monsterSprite = { sprite: "./assets/sprites/monsters/sleepy-teddy.png", color: "#a86b3e", accent: "#5e9ed6" };

  gameAudio.playBgm("./assets/music/nursery.mp3");
  gameTts.speak(`${puzzle.title}. ${puzzle.goal}`);

  const STEP_MS = 440;
  let program = cloneBlocks(puzzle.initialProgram || []);
  let fnBody = cloneBlocks(puzzle.initialFnBody || []);
  const showFnBox = Boolean(puzzle.showFunctionBox || (puzzle.palette || []).includes("call_fn") || fnBody.length > 0);
  const showVarHud = (puzzle.palette || []).some((t) => t === "set_var" || t === "change_var" || t === "repeat_var");

  let activeTarget = "main";
  let running = false;
  let activeBlockId = null;
  let liveSteps = 1;
  let statusMsg = puzzle.goal;
  let currentFrame = executeBlockProgram(puzzle, [], []).trace[0];
  let stepStartedAt = performance.now();
  let runTimers = [];
  let rafId = null;
  let floatingEffects = [];
  let activeDragCleanup = null;

  function clearTimers() {
    runTimers.forEach((id) => clearTimeout(id));
    runTimers = [];
    running = false;
    activeBlockId = null;
  }

  // ===== Recursive AST tree helpers =====
  function findBlockLocation(id, list) {
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.id === id) return { block: b, list, index: i };
      if (Array.isArray(b.body)) {
        const hit = findBlockLocation(id, b.body);
        if (hit) return hit;
      }
      if (Array.isArray(b.thenBody)) {
        const hit = findBlockLocation(id, b.thenBody);
        if (hit) return hit;
      }
      if (Array.isArray(b.elseBody)) {
        const hit = findBlockLocation(id, b.elseBody);
        if (hit) return hit;
      }
    }
    return null;
  }

  function findBlockAnywhere(id) {
    return findBlockLocation(id, program) || findBlockLocation(id, fnBody);
  }

  function containsBlockId(block, targetId) {
    if (!block) return false;
    if (block.id === targetId) return true;
    const kids = [...(block.body || []), ...(block.thenBody || []), ...(block.elseBody || [])];
    return kids.some((k) => containsBlockId(k, targetId));
  }

  function getZoneList(zoneKey) {
    if (zoneKey === "main") return program;
    if (zoneKey === "fn") return fnBody;
    const [blkId, prop] = String(zoneKey || "").split(":");
    if (!blkId || !prop) return null;
    const loc = findBlockAnywhere(blkId);
    if (!loc || !Array.isArray(loc.block[prop])) return null;
    return loc.block[prop];
  }

  function ensureValidTarget() {
    if (!getZoneList(activeTarget)) {
      activeTarget = "main";
    }
  }

  function isZoneInsideBlock(zoneKey, blockId) {
    if (zoneKey === "main" || zoneKey === "fn") return false;
    const [ownerId] = String(zoneKey).split(":");
    const loc = findBlockAnywhere(blockId);
    if (!loc) return false;
    return containsBlockId(loc.block, ownerId);
  }

  function insertIntoZone(zoneKey, block, insertIdx = -1) {
    const list = getZoneList(zoneKey) || program;
    if (insertIdx >= 0 && insertIdx <= list.length) {
      list.splice(insertIdx, 0, block);
    } else {
      list.push(block);
    }
  }

  // ===== Render recursive C-block HTML =====
  function renderDropZone(zoneKey, blocks, emptyText) {
    const isTarget = activeTarget === zoneKey;
    return `
      <div class="dojo-drop-zone ${isTarget ? "dojo-zone-active" : ""}" data-drop-zone="${esc(zoneKey)}">
        ${
          blocks.length === 0
            ? `<div class="dojo-zone-empty">${esc(emptyText)}</div>`
            : blocks.map((b, i) => renderBlockNode(b, i, blocks.length)).join("")
        }
      </div>
    `;
  }

  function renderBlockNode(b, idx, siblingCount) {
    const def = BLOCK_CATALOG[b.type] || BLOCK_CATALOG.move;
    const activeCls = b.id === activeBlockId ? "dojo-block-active" : "";

    let headerControls = `<span>${esc(def.label)}</span>`;
    if (b.type === "repeat") {
      const opts = [2, 3, 4, 5, 6, 7, 8]
        .map((n) => `<option value="${n}" ${Number(b.times) === n ? "selected" : ""}>${n}×</option>`)
        .join("");
      headerControls = `<span>🔁 Repeat</span><select class="dojo-block-select" data-param="times" data-blk="${b.id}" ${running ? "disabled" : ""}>${opts}</select><span>times</span>`;
    } else if (b.type === "repeat_until") {
      const opts = UNTIL_CONDITIONS
        .map((c) => `<option value="${c.id}" ${b.cond === c.id ? "selected" : ""}>${esc(c.label)}</option>`)
        .join("");
      headerControls = `<span>🔄 Repeat Until</span><select class="dojo-block-select" data-param="cond" data-blk="${b.id}" ${running ? "disabled" : ""}>${opts}</select>`;
    } else if (b.type === "if_then" || b.type === "if_else") {
      const opts = CONDITIONS
        .map((c) => `<option value="${c.id}" ${b.cond === c.id ? "selected" : ""}>${esc(c.label)}</option>`)
        .join("");
      headerControls = `<span>🌿 If</span><select class="dojo-block-select" data-param="cond" data-blk="${b.id}" ${running ? "disabled" : ""}>${opts}</select><span>Then</span>`;
    } else if (b.type === "set_var") {
      const opts = [1, 2, 3, 4, 5, 6]
        .map((n) => `<option value="${n}" ${Number(b.value) === n ? "selected" : ""}>${n}</option>`)
        .join("");
      headerControls = `<span>📦 Set steps =</span><select class="dojo-block-select" data-param="value" data-blk="${b.id}" ${running ? "disabled" : ""}>${opts}</select>`;
    } else if (b.type === "change_var") {
      const opts = [
        { v: 1, l: "+1" },
        { v: 2, l: "+2" },
        { v: -1, l: "-1" }
      ]
        .map((o) => `<option value="${o.v}" ${Number(b.delta) === o.v ? "selected" : ""}>${o.l}</option>`)
        .join("");
      headerControls = `<span>📦 Change steps by</span><select class="dojo-block-select" data-param="delta" data-blk="${b.id}" ${running ? "disabled" : ""}>${opts}</select>`;
    }

    const actions = `
      <span class="dojo-block-actions">
        <button type="button" data-up="${b.id}" class="btn" title="Move Up" ${idx === 0 || running ? "disabled" : ""}>▲</button>
        <button type="button" data-down="${b.id}" class="btn" title="Move Down" ${idx === siblingCount - 1 || running ? "disabled" : ""}>▼</button>
        <button type="button" data-del="${b.id}" class="btn btn-danger" title="Remove Block" ${running ? "disabled" : ""}>✕</button>
      </span>
    `;

    // Container C-blocks
    if (b.type === "repeat" || b.type === "repeat_until" || b.type === "repeat_var") {
      const zoneKey = `${b.id}:body`;
      return `
        <div class="dojo-block ${activeCls}" data-block-id="${b.id}" style="background:${def.color};">
          <div class="dojo-block-head">
            <span class="dojo-block-title">
              <span class="dojo-drag-handle" data-drag-block="${b.id}" title="Drag block">⋮⋮</span>
              ${headerControls}
            </span>
            ${actions}
          </div>
          <div class="dojo-c-body">
            ${renderDropZone(zoneKey, b.body || [], "+ Drop or Tap blocks to repeat!")}
          </div>
          <div class="dojo-c-foot">🔁 END REPEAT</div>
        </div>
      `;
    }

    if (b.type === "if_then") {
      const thenKey = `${b.id}:thenBody`;
      return `
        <div class="dojo-block ${activeCls}" data-block-id="${b.id}" style="background:${def.color};">
          <div class="dojo-block-head">
            <span class="dojo-block-title">
              <span class="dojo-drag-handle" data-drag-block="${b.id}" title="Drag block">⋮⋮</span>
              ${headerControls}
            </span>
            ${actions}
          </div>
          <div class="dojo-c-body">
            ${renderDropZone(thenKey, b.thenBody || [], "+ Drop or Tap blocks for THEN!")}
          </div>
          <div class="dojo-c-foot">🌿 END IF</div>
        </div>
      `;
    }

    if (b.type === "if_else") {
      const thenKey = `${b.id}:thenBody`;
      const elseKey = `${b.id}:elseBody`;
      return `
        <div class="dojo-block ${activeCls}" data-block-id="${b.id}" style="background:${def.color};">
          <div class="dojo-block-head">
            <span class="dojo-block-title">
              <span class="dojo-drag-handle" data-drag-block="${b.id}" title="Drag block">⋮⋮</span>
              ${headerControls}
            </span>
            ${actions}
          </div>
          <div class="dojo-c-body">
            ${renderDropZone(thenKey, b.thenBody || [], "+ Drop or Tap blocks for THEN!")}
          </div>
          <div class="dojo-c-mid">
            <span>🔀 ELSE</span>
            <button type="button" class="dojo-target-badge" data-select-zone="${elseKey}">${activeTarget === elseKey ? "🎯 Target" : "+ Tap here"}</button>
          </div>
          <div class="dojo-c-body">
            ${renderDropZone(elseKey, b.elseBody || [], "+ Drop or Tap blocks for ELSE!")}
          </div>
          <div class="dojo-c-foot">🌿 END IF-ELSE</div>
        </div>
      `;
    }

    // Simple statement block
    return `
      <div class="dojo-block ${activeCls}" data-block-id="${b.id}" style="background:${def.color};">
        <div class="dojo-block-head">
          <span class="dojo-block-title">
            <span class="dojo-drag-handle" data-drag-block="${b.id}" title="Drag block">⋮⋮</span>
            ${headerControls}
          </span>
          ${actions}
        </div>
      </div>
    `;
  }

  function render() {
    ensureValidTarget();
    const state = ctx.getState();
    const prof = ctx.getActiveProfile();
    const totalBlocks = countBlocks(program, fnBody);

    rootEl.innerHTML = `
      <div class="hud-bar">
        <div class="hud-group">
          <button type="button" class="btn btn-sm" id="btnBackDojo">◀ Dojo Map</button>
          <span class="hud-title">🥋 ${esc(puzzle.title.toUpperCase())}</span>
        </div>
        <div class="hud-group">
          <span class="hud-pill">Par ≤ ${puzzle.par} blocks</span>
          ${showVarHud ? `<span class="hud-pill" id="hudVarSteps" style="background:#e0f2fe;border-color:#0284c7;">📦 steps = ${liveSteps}</span>` : ""}
          <span class="hud-pill hud-star-pill" id="hudStarCounter">★ ${prof.totalStars}</span>
          <button type="button" class="btn btn-icon" id="btnVoice" title="Toggle Voice Read-Aloud">${state.settings.voiceEnabled !== false ? "🗣️ON" : "🗣️OFF"}</button>
          <button type="button" class="btn btn-icon" id="btnSfx">${state.settings.sfxMuted ? "🔇" : "🔊"}</button>
          <button type="button" class="btn btn-icon" id="btnBgm">${state.settings.bgmEnabled ? "🎵ON" : "🎵OFF"}</button>
        </div>
      </div>

      <div class="pixel-panel" style="padding:12px;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <div id="dojoStatusMsg" style="font-family:var(--font-mono);font-size:13px;font-weight:900;color:var(--ink);">${esc(statusMsg)}</div>
          <div class="hud-group">
            <button type="button" class="btn btn-gold btn-sm" id="btnReadGoal">🔊 Read</button>
            <button type="button" class="btn btn-sm" id="btnHintCode">💡 Hint</button>
            <button type="button" class="btn btn-sm" id="btnResetCode">↺ Reset</button>
            <button type="button" class="btn btn-primary btn-sm" id="btnRunCode" ${running ? "disabled" : ""} style="font-size:14px;">▶ RUN CODE</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(285px,1fr));gap:12px;align-items:start;">
          <div>
            <canvas id="dojoCanvas" class="chase-canvas" width="380" height="260" style="width:100%;height:auto;max-height:260px;"></canvas>
            <div style="font-family:var(--font-mono);font-size:12px;font-weight:900;margin:10px 0 6px;color:var(--ink-muted);">
              🧱 SCRATCH BLOCK PALETTE (Drag into any slot or Tap!)
            </div>
            <div id="blockPalette" style="display:flex;flex-wrap:wrap;gap:6px;">
              ${puzzle.palette
                .map((type) => {
                  const b = BLOCK_CATALOG[type];
                  if (!b) return "";
                  return `<button type="button" data-palette-type="${type}" class="dojo-palette-btn" style="background:${b.color};">${esc(b.label)}</button>`;
                })
                .join("")}
            </div>
            <div style="font-size:11.5px;color:var(--ink-muted);margin-top:8px;line-height:1.4;">
              💡 <strong>Tip:</strong> Drag blocks from the palette (or by their <code>⋮⋮</code> handle) right into <strong>Repeat</strong>, <strong>If/Else</strong>, or <strong>My Spell</strong> slots — or click any slot to make it the 🎯 Tap Target!
            </div>
          </div>

          <div>
            ${
              showFnBox
                ? `
              <div class="dojo-workspace-box" style="border-color:#7c3aed;background:#f5f3ff;">
                <div class="dojo-hat" style="background:#7c3aed;color:#fff;">
                  <span>✨ DEFINE [My Spell]</span>
                  <button type="button" class="dojo-target-badge" data-select-zone="fn">${activeTarget === "fn" ? "🎯 Tap Target" : "+ Select Slot"}</button>
                </div>
                ${renderDropZone("fn", fnBody, "Drop or Tap blocks here to define [My Spell]!")}
              </div>
            `
                : ""
            }

            <div id="codeWorkspace" class="dojo-workspace-box">
              <div style="font-family:var(--font-mono);font-size:12px;font-weight:900;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <span>⚡ MAIN SCRIPT (${totalBlocks} block${totalBlocks === 1 ? "" : "s"})</span>
                <button type="button" class="dojo-target-badge" data-select-zone="main">${activeTarget === "main" ? "🎯 Tap Target" : "+ Select Main"}</button>
              </div>
              <div class="dojo-hat" style="background:#f59e0b;color:#1b2a4a;">
                <span>🏁 WHEN [▶ RUN CODE] CLICKED</span>
              </div>
              ${renderDropZone("main", program, "Drag or tap blocks from the palette to snap them here!")}
            </div>
          </div>
        </div>
      </div>
    `;

    // ===== Toolbar Listeners =====
    rootEl.querySelector("#btnBackDojo")?.addEventListener("click", () => { clearTimers(); gameAudio.playBack(); ctx.goMap(); });
    rootEl.querySelector("#btnVoice")?.addEventListener("click", () => { ctx.toggleVoice(); render(); });
    rootEl.querySelector("#btnSfx")?.addEventListener("click", () => { ctx.toggleSfx(); render(); });
    rootEl.querySelector("#btnBgm")?.addEventListener("click", () => { ctx.toggleBgm("./assets/music/nursery.mp3"); render(); });
    rootEl.querySelector("#btnResetCode")?.addEventListener("click", () => {
      clearTimers();
      gameAudio.playBack();
      program = cloneBlocks(puzzle.initialProgram || []);
      fnBody = cloneBlocks(puzzle.initialFnBody || []);
      activeTarget = "main";
      liveSteps = 1;
      currentFrame = executeBlockProgram(puzzle, [], []).trace[0];
      statusMsg = puzzle.goal;
      render();
    });
    rootEl.querySelector("#btnReadGoal")?.addEventListener("click", () => {
      gameAudio.playClick();
      gameTts.speak(statusMsg || `${puzzle.title}. ${puzzle.goal}`, { force: true });
    });
    rootEl.querySelector("#btnHintCode")?.addEventListener("click", () => {
      gameAudio.playClick();
      const firstDef = puzzle.solutionFnBody?.length
        ? `DEFINE [My Spell] with ${BLOCK_CATALOG[puzzle.solutionFnBody[0].type || puzzle.solutionFnBody[0]]?.label || "blocks"}`
        : BLOCK_CATALOG[puzzle.solution[0]?.type || puzzle.solution[0]]?.label || "Move Forward";
      const hintText = puzzle.hint || `Try using ${firstDef}!`;
      statusMsg = `💡 Hint: ${hintText} (Par: ≤ ${puzzle.par} total blocks)`;
      gameTts.speak(`Hint: ${hintText}`);
      render();
    });
    rootEl.querySelector("#btnRunCode")?.addEventListener("click", runProgram);

    // ===== Zone Selection (click any drop zone or target badge to make it activeTarget) =====
    rootEl.querySelectorAll("[data-select-zone]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        activeTarget = btn.dataset.selectZone;
        gameAudio.playClick();
        render();
      });
    });
    rootEl.querySelectorAll("[data-drop-zone]").forEach((zoneEl) => {
      zoneEl.addEventListener("click", (e) => {
        // Only change target if user clicked the zone itself or its empty placeholder
        if (e.target.closest("button, select, .dojo-drag-handle")) return;
        e.stopPropagation();
        const zKey = zoneEl.dataset.dropZone;
        if (zKey && activeTarget !== zKey) {
          activeTarget = zKey;
          render();
        }
      });
    });

    // ===== Inline Block Parameter Selects (times, cond, value, delta) =====
    rootEl.querySelectorAll("[data-param]").forEach((sel) => {
      sel.addEventListener("change", (e) => {
        e.stopPropagation();
        const loc = findBlockAnywhere(sel.dataset.blk);
        if (!loc) return;
        const param = sel.dataset.param;
        const val = param === "cond" ? sel.value : Number(sel.value);
        loc.block[param] = val;
        gameAudio.playClick();
      });
    });

    // ===== Reorder & Delete Buttons =====
    rootEl.querySelectorAll("[data-up]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (running) return;
        const loc = findBlockAnywhere(btn.dataset.up);
        if (loc && loc.index > 0) {
          [loc.list[loc.index - 1], loc.list[loc.index]] = [loc.list[loc.index], loc.list[loc.index - 1]];
          gameAudio.playClick();
          render();
        }
      });
    });
    rootEl.querySelectorAll("[data-down]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (running) return;
        const loc = findBlockAnywhere(btn.dataset.down);
        if (loc && loc.index < loc.list.length - 1) {
          [loc.list[loc.index + 1], loc.list[loc.index]] = [loc.list[loc.index], loc.list[loc.index + 1]];
          gameAudio.playClick();
          render();
        }
      });
    });
    rootEl.querySelectorAll("[data-del]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (running) return;
        const loc = findBlockAnywhere(btn.dataset.del);
        if (loc) {
          loc.list.splice(loc.index, 1);
          ensureValidTarget();
          gameAudio.playBack();
          render();
        }
      });
    });

    // ===== Universal Pointer-Event Drag-and-Drop (Desktop Mouse + Mobile Touch) =====
    function beginPointerDrag(e, opts) {
      if (running) return;
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();

      const startX = e.clientX;
      const startY = e.clientY;
      let dragging = false;
      let ghostEl = null;
      let hoveredZoneEl = null;
      const sourceBlockEl = opts.mode === "move" ? rootEl.querySelector(`[data-block-id="${opts.blockId}"]`) : null;

      function clearHover() {
        if (hoveredZoneEl) {
          hoveredZoneEl.classList.remove("dojo-zone-over");
          hoveredZoneEl = null;
        }
      }

      function onMove(ev) {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!dragging && Math.hypot(dx, dy) >= 8) {
          dragging = true;
          ghostEl = document.createElement("div");
          ghostEl.className = "dojo-drag-ghost";
          ghostEl.style.background = opts.color;
          ghostEl.textContent = opts.label;
          document.body.appendChild(ghostEl);
          if (sourceBlockEl) sourceBlockEl.classList.add("dojo-block-dragging");
        }
        if (!dragging) return;
        ev.preventDefault();
        ghostEl.style.left = `${ev.clientX}px`;
        ghostEl.style.top = `${ev.clientY}px`;

        // Find the innermost valid [data-drop-zone] under the pointer
        const els = document.elementsFromPoint(ev.clientX, ev.clientY);
        let targetZone = null;
        for (const el of els) {
          const z = el.closest?.("[data-drop-zone]");
          if (!z) continue;
          const zKey = z.dataset.dropZone;
          if (opts.mode === "move" && isZoneInsideBlock(zKey, opts.blockId)) continue;
          targetZone = z;
          break;
        }
        if (targetZone !== hoveredZoneEl) {
          clearHover();
          if (targetZone) {
            hoveredZoneEl = targetZone;
            hoveredZoneEl.classList.add("dojo-zone-over");
          }
        }
      }

      function cleanupDrag() {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        if (ghostEl) { ghostEl.remove(); ghostEl = null; }
        if (sourceBlockEl) sourceBlockEl.classList.remove("dojo-block-dragging");
        clearHover();
        activeDragCleanup = null;
      }

      function computeDropIndex(zoneEl, clientY) {
        const children = [...zoneEl.children].filter((c) => c.matches?.("[data-block-id]"));
        for (let i = 0; i < children.length; i++) {
          const rect = children[i].getBoundingClientRect();
          if (clientY < rect.top + rect.height / 2) return i;
        }
        return children.length;
      }

      function onUp(ev) {
        const dropZoneEl = hoveredZoneEl;
        const wasDragging = dragging;
        cleanupDrag();

        if (wasDragging) {
          if (!dropZoneEl) return;
          const zKey = dropZoneEl.dataset.dropZone;
          const dropIdx = computeDropIndex(dropZoneEl, ev.clientY);
          if (opts.mode === "palette") {
            const blk = createBlock(opts.type);
            insertIntoZone(zKey, blk, dropIdx);
            const inner = getDefaultInnerZone(blk);
            activeTarget = inner || zKey;
            gameAudio.playClick();
            render();
          } else if (opts.mode === "move") {
            if (isZoneInsideBlock(zKey, opts.blockId)) return;
            const loc = findBlockAnywhere(opts.blockId);
            const targetList = getZoneList(zKey);
            if (!loc || !targetList) return;
            let adjIdx = dropIdx;
            if (loc.list === targetList && loc.index < adjIdx) adjIdx -= 1;
            const [moved] = loc.list.splice(loc.index, 1);
            targetList.splice(Math.max(0, Math.min(targetList.length, adjIdx)), 0, moved);
            activeTarget = zKey;
            gameAudio.playClick();
            render();
          }
        } else if (opts.mode === "palette") {
          // Quick tap on palette button -> snap into activeTarget!
          const blk = createBlock(opts.type);
          insertIntoZone(activeTarget, blk);
          const inner = getDefaultInnerZone(blk);
          if (inner) activeTarget = inner;
          gameAudio.playClick();
          render();
        }
      }

      function onCancel() {
        cleanupDrag();
      }

      activeDragCleanup = cleanupDrag;
      window.addEventListener("pointermove", onMove, { passive: false });
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    }

    rootEl.querySelectorAll("[data-palette-type]").forEach((btn) => {
      btn.addEventListener("pointerdown", (e) => {
        const type = btn.dataset.paletteType;
        const def = BLOCK_CATALOG[type];
        if (!def) return;
        beginPointerDrag(e, { mode: "palette", type, label: def.label, color: def.color });
      });
    });

    rootEl.querySelectorAll("[data-drag-block]").forEach((handle) => {
      handle.addEventListener("pointerdown", (e) => {
        const blkId = handle.dataset.dragBlock;
        const loc = findBlockAnywhere(blkId);
        if (!loc) return;
        const def = BLOCK_CATALOG[loc.block.type] || BLOCK_CATALOG.move;
        beginPointerDrag(e, { mode: "move", blockId: blkId, label: def.label, color: def.color });
      });
    });
  }

  function syncRunHud() {
    const statusEl = rootEl.querySelector("#dojoStatusMsg");
    if (statusEl) statusEl.textContent = statusMsg;
    const varEl = rootEl.querySelector("#hudVarSteps");
    if (varEl) varEl.textContent = `📦 steps = ${liveSteps}`;
    rootEl.querySelectorAll("[data-block-id]").forEach((el) => {
      if (activeBlockId && el.dataset.blockId === activeBlockId) {
        el.classList.add("dojo-block-active");
      } else {
        el.classList.remove("dojo-block-active");
      }
    });
  }

  function runProgram() {
    if (running) return;
    if (program.length === 0) {
      statusMsg = "Snap at least one block into MAIN SCRIPT before clicking RUN CODE!";
      gameAudio.playKeyMiss();
      render();
      return;
    }
    clearTimers();
    running = true;
    floatingEffects = [];
    liveSteps = 1;
    render();
    const result = executeBlockProgram(puzzle, program, fnBody);
    result.trace.forEach((step, idx) => {
      const tid = setTimeout(() => {
        currentFrame = step;
        stepStartedAt = performance.now();
        activeBlockId = step.blockId || null;
        if (typeof step.varSteps === "number") liveSteps = step.varSteps;
        statusMsg = step.msg;
        if (step.bump) {
          gameAudio.playBump();
          floatingEffects.push({ x: step.x + (step.bumpDx || 0) * 0.4, y: step.y + (step.bumpDy || 0) * 0.4, icon: "💥", startedAt: stepStartedAt, dur: 460 });
        } else if (step.action === "gem" && step.gemPos) {
          gameAudio.playKeyHit(3);
          floatingEffects.push({ x: step.gemPos.x, y: step.gemPos.y, icon: "✨+1💎", startedAt: stepStartedAt, dur: 650 });
        } else if (step.action === "burger") {
          gameAudio.playClick();
          if (step.burgerTarget?.hitMonster) {
            const burgerTid = setTimeout(() => {
              gameAudio.playStarDing?.(4);
              floatingEffects.push({ x: step.burgerTarget.x, y: step.burgerTarget.y, icon: "💖😋", startedAt: performance.now(), dur: 700 });
            }, Math.floor(STEP_MS * 0.55));
            runTimers.push(burgerTid);
          }
        } else if (idx > 0) {
          gameAudio.playStep();
        }
        syncRunHud();

        if (idx === result.trace.length - 1) {
          const endTid = setTimeout(() => {
            running = false;
            activeBlockId = null;
            statusMsg = result.reason;
            gameTts.speak(result.reason);
            if (result.won) {
              syncRunHud();
              handleWin();
            } else {
              gameAudio.playKeyMiss();
              render();
            }
          }, STEP_MS);
          runTimers.push(endTid);
        }
      }, idx * STEP_MS);
      runTimers.push(tid);
    });
  }

  function handleWin() {
    gameAudio.playEscapeFanfare();
    launchConfettiShower(45);
    const totalUsed = countBlocks(program, fnBody);
    const stars = totalUsed <= puzzle.par ? 3 : 2;
    updateProfile(profile.id, (p) => {
      if (!p.solvedPuzzles) p.solvedPuzzles = {};
      p.solvedPuzzles[puzzle.id] = Math.max(p.solvedPuzzles[puzzle.id] || 0, stars);
    });
    ctx.refreshState();

    const pIdx = PUZZLES.findIndex((p) => p.id === puzzle.id);
    const nextPuzzle = PUZZLES[pIdx + 1] || null;
    const modalRoot = document.getElementById("modalRoot");
    modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card" style="text-align:center;">
          <h2 style="font-family:var(--font-mono);color:var(--teal-dark);margin:0 0 6px;">${"★".repeat(stars)} CODE EXECUTED! ${"★".repeat(stars)}</h2>
          <p style="font-size:14px;margin:0 0 10px;">Solved <strong>${esc(puzzle.title)}</strong> in <strong>${totalUsed} blocks</strong> (Par ≤ ${puzzle.par})!</p>
          <div class="modal-actions" style="justify-content:center;">
            <button type="button" class="btn" id="btnWinMap">🥋 Dojo Map</button>
            ${
              nextPuzzle
                ? `<button type="button" class="btn btn-primary" id="btnWinNext" style="font-size:14px;">▶ NEXT: ${esc(nextPuzzle.title.toUpperCase())}</button>`
                : `<button type="button" class="btn btn-gold" id="btnWinGrad" style="font-size:14px;">👑 GRAND GRADUATION!</button>`
            }
          </div>
        </div>
      </div>
    `;
    modalRoot.querySelector("#btnWinMap")?.addEventListener("click", () => { modalRoot.innerHTML = ""; ctx.goMap(); });
    modalRoot.querySelector("#btnWinNext")?.addEventListener("click", () => { modalRoot.innerHTML = ""; ctx.goPuzzle(nextPuzzle.id); });
    modalRoot.querySelector("#btnWinGrad")?.addEventListener("click", () => { modalRoot.innerHTML = ""; ctx.goCutscene(); });
  }

  function drawCanvas(ts) {
    const t = ts / 1000;
    const canvas = rootEl.querySelector("#dojoCanvas");
    if (canvas && currentFrame) {
      const gctx = canvas.getContext("2d");
      const now = performance.now();
      const stepP = Math.min(1, Math.max(0, (now - stepStartedAt) / STEP_MS));
      const ease = 1 - Math.pow(1 - stepP, 3);

      const useBeforeGrid = currentFrame.action === "burger" && currentFrame.burgerTarget?.hitMonster && stepP < 0.55 && currentFrame.beforeGrid;
      const grid = useBeforeGrid ? currentFrame.beforeGrid : currentFrame.grid;
      const rows = grid.length, cols = grid[0].length;
      const W = canvas.width, H = canvas.height;
      gctx.fillStyle = "#1b2a4a";
      gctx.fillRect(0, 0, W, H);
      const tile = Math.min(Math.floor((W - 24) / cols), Math.floor((H - 24) / rows));
      const ox = Math.floor((W - tile * cols) / 2);
      const oy = Math.floor((H - tile * rows) / 2);

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const ch = grid[y][x];
          const px = ox + x * tile, py = oy + y * tile;
          if (ch === "#") {
            gctx.fillStyle = "#475569";
            gctx.fillRect(px, py, tile, tile);
            gctx.strokeStyle = "#1e293b";
            gctx.strokeRect(px, py, tile, tile);
          } else {
            gctx.fillStyle = (x + y) % 2 === 0 ? "#fef9c3" : "#fef3c7";
            gctx.fillRect(px, py, tile, tile);
            if (ch === "E") {
              drawStarIcon(gctx, px + tile / 2, py + tile / 2 + Math.sin(t * 4) * 2.5, tile * 0.34);
            } else if (ch === "G") {
              gctx.font = `${Math.floor(tile * 0.58)}px sans-serif`;
              gctx.textAlign = "center";
              gctx.textBaseline = "middle";
              gctx.fillText("💎", px + tile / 2, py + tile / 2 + Math.sin(t * 4.5 + x) * 2.5);
            } else if (ch === "M") {
              drawMonsterSprite(gctx, monsterSprite, px + tile / 2, py + tile * 0.85, tile * 0.88, { time: t, chasing: false });
            }
          }
        }
      }

      if (currentFrame.action === "burger" && currentFrame.burgerTarget?.hitMonster && stepP >= 0.55) {
        const fleeP = (stepP - 0.55) / 0.45;
        const mx = ox + (currentFrame.burgerTarget.x + 0.5 + fleeP * 1.4) * tile;
        const my = oy + (currentFrame.burgerTarget.y + 0.85) * tile - Math.abs(Math.sin(fleeP * Math.PI * 3)) * 16;
        gctx.save();
        gctx.globalAlpha = Math.max(0, 1 - fleeP * 0.85);
        drawMonsterSprite(gctx, monsterSprite, mx, my, tile * 0.86, { time: t, chasing: true });
        gctx.restore();
      }

      const fx = currentFrame.fromX ?? currentFrame.x;
      const fy = currentFrame.fromY ?? currentFrame.y;
      let drawX = fx + (currentFrame.x - fx) * ease;
      let drawY = fy + (currentFrame.y - fy) * ease;
      if (currentFrame.bump) {
        const bounce = Math.sin(stepP * Math.PI) * 0.34;
        drawX += (currentFrame.bumpDx || 0) * bounce;
        drawY += (currentFrame.bumpDy || 0) * bounce;
      }

      const isMovingStep = (fx !== currentFrame.x || fy !== currentFrame.y) && stepP < 0.9;
      if (isMovingStep) {
        gctx.fillStyle = "rgba(255, 255, 255, 0.72)";
        const dustX = ox + (drawX + 0.5 - (currentFrame.x - fx) * 0.35) * tile;
        const dustY = oy + (drawY + 0.82) * tile;
        gctx.beginPath();
        gctx.arc(dustX, dustY, 4 * (1 - stepP * 0.5), 0, Math.PI * 2);
        gctx.fill();
      }

      drawHeroSprite(gctx, hero, ox + (drawX + 0.5) * tile, oy + (drawY + 0.88) * tile, tile * 0.92, {
        time: t,
        mode: isMovingStep ? "run" : running ? "walk" : "idle",
        dir: currentFrame.dir || "right"
      });

      if (currentFrame.action === "burger" && currentFrame.burgerTarget && stepP < 0.7) {
        const bp = Math.min(1, stepP / 0.58);
        const bx = ox + (currentFrame.x + 0.5 + (currentFrame.burgerTarget.x - currentFrame.x) * bp) * tile;
        const arcY = Math.sin(bp * Math.PI) * (tile * 0.75);
        const by = oy + (currentFrame.y + 0.55 + (currentFrame.burgerTarget.y - currentFrame.y) * bp) * tile - arcY;
        gctx.save();
        gctx.translate(bx, by);
        gctx.rotate(bp * Math.PI * 3);
        gctx.font = `${Math.floor(tile * 0.62)}px sans-serif`;
        gctx.textAlign = "center";
        gctx.textBaseline = "middle";
        gctx.fillText("🍔", 0, 0);
        gctx.restore();
      }

      floatingEffects = floatingEffects.filter((ef) => now - ef.startedAt < ef.dur);
      for (const ef of floatingEffects) {
        const p = (now - ef.startedAt) / ef.dur;
        gctx.save();
        gctx.globalAlpha = Math.max(0, 1 - p);
        gctx.font = `bold ${Math.floor(tile * 0.48)}px sans-serif`;
        gctx.textAlign = "center";
        gctx.textBaseline = "middle";
        gctx.fillText(ef.icon, ox + (ef.x + 0.5) * tile, oy + (ef.y + 0.35) * tile - p * 26);
        gctx.restore();
      }
    }
    rafId = requestAnimationFrame(drawCanvas);
  }

  render();
  rafId = requestAnimationFrame(drawCanvas);
  return () => {
    clearTimers();
    if (activeDragCleanup) activeDragCleanup();
    if (rafId) cancelAnimationFrame(rafId);
  };
}
