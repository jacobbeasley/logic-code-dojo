import { getPuzzle, PUZZLES } from "../data/dojo-puzzles.js";
import { BLOCK_CATALOG, executeBlockProgram } from "../block-engine.js";
import { getHero } from "../data/heroes.js";
import { gameAudio } from "../audio.js";
import { gameTts } from "../tts.js";
import { drawHeroSprite, drawMonsterSprite, drawStarIcon } from "../sprites.js";
import { updateProfile } from "../storage.js";
import { launchConfettiShower, launchFlyingStar } from "../effects.js";

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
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
  let program = [...(puzzle.initialProgram || [])];
  let running = false;
  let activeBlockIdx = -1;
  let statusMsg = puzzle.goal;
  let currentFrame = executeBlockProgram(puzzle, []).trace[0];
  let stepStartedAt = performance.now();
  let runTimers = [];
  let rafId = null;
  let floatingEffects = []; // { x, y, icon, startedAt, dur }

  function clearTimers() {
    runTimers.forEach((id) => clearTimeout(id));
    runTimers = [];
    running = false;
    activeBlockIdx = -1;
  }

  function render() {
    const state = ctx.getState();
    const prof = ctx.getActiveProfile();
    rootEl.innerHTML = `
      <div class="hud-bar">
        <div class="hud-group">
          <button type="button" class="btn btn-sm" id="btnBackDojo">◀ Dojo Map</button>
          <span class="hud-title">🥋 ${esc(puzzle.title.toUpperCase())}</span>
        </div>
        <div class="hud-group">
          <span class="hud-pill">Par ≤ ${puzzle.par} blocks</span>
          <span class="hud-pill hud-star-pill" id="hudStarCounter">★ ${prof.totalStars}</span>
          <button type="button" class="btn btn-icon" id="btnVoice" title="Toggle Voice Read-Aloud">${state.settings.voiceEnabled !== false ? "🗣️ON" : "🗣️OFF"}</button>
          <button type="button" class="btn btn-icon" id="btnSfx">${state.settings.sfxMuted ? "🔇" : "🔊"}</button>
          <button type="button" class="btn btn-icon" id="btnBgm">${state.settings.bgmEnabled ? "🎵ON" : "🎵OFF"}</button>
        </div>
      </div>

      <div class="pixel-panel" style="padding:12px;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <div id="dojoStatusMsg" style="font-family:var(--font-mono);font-size:13.5px;font-weight:900;color:var(--ink);">${esc(statusMsg)}</div>
          <div class="hud-group">
            <button type="button" class="btn btn-sm" id="btnHintCode">💡 Hint</button>
            <button type="button" class="btn btn-sm" id="btnResetCode">↺ Clear</button>
            <button type="button" class="btn btn-primary btn-sm" id="btnRunCode" ${running ? "disabled" : ""} style="font-size:14px;">▶ RUN CODE</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:12px;align-items:start;">
          <div>
            <canvas id="dojoCanvas" class="chase-canvas" width="380" height="260" style="width:100%;height:auto;max-height:260px;"></canvas>
            <div style="font-family:var(--font-mono);font-size:12px;font-weight:900;margin:10px 0 6px;color:var(--ink-muted);">
              🧱 SCRATCH BLOCK PALETTE (Drag or Tap to Snap!)
            </div>
            <div id="blockPalette" style="display:flex;flex-wrap:wrap;gap:6px;">
              ${puzzle.palette
                .map((type) => {
                  const b = BLOCK_CATALOG[type];
                  return `<button type="button" draggable="true" data-add-block="${type}" class="btn btn-sm" style="background:${b.color};color:#fff;border-color:#1b2a4a;cursor:grab;">${esc(b.label)}</button>`;
                })
                .join("")}
            </div>
          </div>

          <div id="codeWorkspace" class="pixel-panel-soft" style="padding:10px;min-height:240px;border:3px dashed #3b82f6;">
            <div style="font-family:var(--font-mono);font-size:12px;font-weight:900;margin-bottom:8px;display:flex;justify-content:space-between;">
              <span>⚡ YOUR SCRIPT (${program.length} blocks)</span>
              <span style="color:var(--ink-muted);">Drop blocks here!</span>
            </div>
            <div style="background:#f59e0b;color:#1b2a4a;font-family:var(--font-mono);font-weight:900;font-size:12px;padding:6px 10px;border-radius:10px 10px 4px 4px;border:2px solid #1b2a4a;margin-bottom:6px;">
              🏁 WHEN [▶ RUN CODE] CLICKED
            </div>
            <div id="codeStack" style="display:flex;flex-direction:column;gap:6px;">
              ${
                program.length === 0
                  ? `<div style="padding:18px;text-align:center;color:var(--ink-muted);font-size:13px;">Drag or tap blocks from the palette to snap them here!</div>`
                  : program
                      .map((type, idx) => {
                        const b = BLOCK_CATALOG[type] || BLOCK_CATALOG.move;
                        const activeStyle = idx === activeBlockIdx ? "outline:4px solid #facc15;transform:scale(1.02);" : "";
                        return `
                          <div data-stack-idx="${idx}" style="display:flex;align-items:center;justify-content:space-between;gap:6px;background:${b.color};color:#fff;padding:7px 10px;border-radius:8px;border:2px solid #1b2a4a;font-family:var(--font-mono);font-size:12.5px;font-weight:900;${activeStyle}">
                            <span>${idx + 1}. ${esc(b.label)}</span>
                            <span style="display:flex;gap:4px;">
                              <button type="button" data-up="${idx}" class="btn btn-sm" style="padding:2px 6px;font-size:11px;" ${idx === 0 || running ? "disabled" : ""}>▲</button>
                              <button type="button" data-down="${idx}" class="btn btn-sm" style="padding:2px 6px;font-size:11px;" ${idx === program.length - 1 || running ? "disabled" : ""}>▼</button>
                              <button type="button" data-del="${idx}" class="btn btn-danger btn-sm" style="padding:2px 6px;font-size:11px;" ${running ? "disabled" : ""}>✕</button>
                            </span>
                          </div>
                        `;
                      })
                      .join("")
              }
            </div>
          </div>
        </div>
      </div>
    `;

    rootEl.querySelector("#btnBackDojo")?.addEventListener("click", () => { clearTimers(); gameAudio.playBack(); ctx.goMap(); });
    rootEl.querySelector("#btnVoice")?.addEventListener("click", () => { ctx.toggleVoice(); render(); });
    rootEl.querySelector("#btnSfx")?.addEventListener("click", () => { ctx.toggleSfx(); render(); });
    rootEl.querySelector("#btnBgm")?.addEventListener("click", () => { ctx.toggleBgm("./assets/music/nursery.mp3"); render(); });
    rootEl.querySelector("#btnResetCode")?.addEventListener("click", () => {
      clearTimers();
      gameAudio.playBack();
      program = [...(puzzle.initialProgram || [])];
      currentFrame = executeBlockProgram(puzzle, []).trace[0];
      statusMsg = puzzle.goal;
      render();
    });
    rootEl.querySelector("#btnHintCode")?.addEventListener("click", () => {
      gameAudio.playClick();
      const firstBlock = BLOCK_CATALOG[puzzle.solution[0]]?.label || "";
      statusMsg = `💡 Hint: Try starting with "${firstBlock}" (Par: ${puzzle.par} blocks)!`;
      gameTts.speak(`Hint: Try starting with ${firstBlock}`);
      render();
    });
    rootEl.querySelector("#btnRunCode")?.addEventListener("click", runProgram);

    // Palette tap + drag
    rootEl.querySelectorAll("[data-add-block]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (running) return;
        gameAudio.playClick();
        program.push(btn.dataset.addBlock);
        render();
      });
      btn.addEventListener("dragstart", (e) => {
        e.dataTransfer?.setData("text/plain", btn.dataset.addBlock);
      });
    });

    // Drop zone
    const ws = rootEl.querySelector("#codeWorkspace");
    ws?.addEventListener("dragover", (e) => { e.preventDefault(); ws.style.background = "#eff6ff"; });
    ws?.addEventListener("dragleave", () => { ws.style.background = ""; });
    ws?.addEventListener("drop", (e) => {
      e.preventDefault();
      ws.style.background = "";
      if (running) return;
      const type = e.dataTransfer?.getData("text/plain");
      if (type && BLOCK_CATALOG[type]) {
        gameAudio.playClick();
        program.push(type);
        render();
      }
    });

    // Reorder & remove
    rootEl.querySelectorAll("[data-up]").forEach((b) => b.addEventListener("click", () => {
      const i = Number(b.dataset.up);
      if (i > 0) { [program[i - 1], program[i]] = [program[i], program[i - 1]]; gameAudio.playClick(); render(); }
    }));
    rootEl.querySelectorAll("[data-down]").forEach((b) => b.addEventListener("click", () => {
      const i = Number(b.dataset.down);
      if (i < program.length - 1) { [program[i + 1], program[i]] = [program[i], program[i + 1]]; gameAudio.playClick(); render(); }
    }));
    rootEl.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => {
      program.splice(Number(b.dataset.del), 1);
      gameAudio.playBack();
      render();
    }));
  }

  function syncRunHud() {
    const statusEl = rootEl.querySelector("#dojoStatusMsg");
    if (statusEl) statusEl.textContent = statusMsg;
    rootEl.querySelectorAll("[data-stack-idx]").forEach((el) => {
      const i = Number(el.dataset.stackIdx);
      if (i === activeBlockIdx) {
        el.style.outline = "4px solid #facc15";
        el.style.transform = "scale(1.02)";
      } else {
        el.style.outline = "";
        el.style.transform = "";
      }
    });
  }

  function runProgram() {
    if (running) return;
    if (program.length === 0) {
      statusMsg = "Snap at least one block into your script before clicking RUN CODE!";
      gameAudio.playKeyMiss();
      render();
      return;
    }
    clearTimers();
    running = true;
    floatingEffects = [];
    render();
    const result = executeBlockProgram(puzzle, program);
    result.trace.forEach((step, idx) => {
      const tid = setTimeout(() => {
        currentFrame = step;
        stepStartedAt = performance.now();
        activeBlockIdx = step.blockIdx;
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
            setTimeout(() => {
              gameAudio.playStarDing?.(4);
              floatingEffects.push({ x: step.burgerTarget.x, y: step.burgerTarget.y, icon: "💖😋", startedAt: performance.now(), dur: 700 });
            }, Math.floor(STEP_MS * 0.55));
          }
        } else if (idx > 0) {
          gameAudio.playStep();
        }
        syncRunHud();

        if (idx === result.trace.length - 1) {
          const endTid = setTimeout(() => {
            running = false;
            activeBlockIdx = -1;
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
    const stars = program.length <= puzzle.par ? 3 : 2;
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
          <p style="font-size:14px;margin:0 0 10px;">Solved <strong>${esc(puzzle.title)}</strong> in <strong>${program.length} blocks</strong> (Par ≤ ${puzzle.par})!</p>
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

      // During a burger hit, keep showing the monster until the burger lands at 55%!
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

      // Monster happily hopping away after catching the tossed burger!
      if (currentFrame.action === "burger" && currentFrame.burgerTarget?.hitMonster && stepP >= 0.55) {
        const fleeP = (stepP - 0.55) / 0.45;
        const mx = ox + (currentFrame.burgerTarget.x + 0.5 + fleeP * 1.4) * tile;
        const my = oy + (currentFrame.burgerTarget.y + 0.85) * tile - Math.abs(Math.sin(fleeP * Math.PI * 3)) * 16;
        gctx.save();
        gctx.globalAlpha = Math.max(0, 1 - fleeP * 0.85);
        drawMonsterSprite(gctx, monsterSprite, mx, my, tile * 0.86, { time: t, chasing: true });
        gctx.restore();
      }

      // Smoothly interpolate hero walking position (or bump bounce!)
      const fx = currentFrame.fromX ?? currentFrame.x;
      const fy = currentFrame.fromY ?? currentFrame.y;
      let drawX = fx + (currentFrame.x - fx) * ease;
      let drawY = fy + (currentFrame.y - fy) * ease;
      if (currentFrame.bump) {
        const bounce = Math.sin(stepP * Math.PI) * 0.34;
        drawX += (currentFrame.bumpDx || 0) * bounce;
        drawY += (currentFrame.bumpDy || 0) * bounce;
      }

      // Tiny walking dust puffs behind hero when moving between tiles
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

      // Parabolic flying 🍔 Hamburger toss animation!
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

      // Floating celebration/impact effects (✨+1💎, 💖😋, 💥)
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
  return () => { clearTimers(); if (rafId) cancelAnimationFrame(rafId); };
}
