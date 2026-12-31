import { WORLDS, PUZZLES } from "../data/dojo-puzzles.js";
import { getHero } from "../data/heroes.js";
import { gameAudio } from "../audio.js";
import { assetUrl } from "../sprites.js";

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function renderDojoMapScreen(rootEl, ctx) {
  const prof0 = ctx.getActiveProfile();
  if (!prof0) { ctx.goHome(); return () => {}; }
  let activeWorld = WORLDS[0].id;
  gameAudio.playBgm("./assets/music/menu.mp3");

  function render() {
    const state = ctx.getState();
    const prof = ctx.getActiveProfile();
    if (!prof) return ctx.goHome();
    const hero = getHero(prof.heroId);
    const solved = prof.solvedPuzzles || {};
    const solvedCount = Object.keys(solved).length;
    const worldObj = WORLDS.find((w) => w.id === activeWorld) || WORLDS[0];
    const puzzles = PUZZLES.filter((p) => p.world === activeWorld);

    rootEl.innerHTML = `
      <div class="hud-bar">
        <div class="hud-group">
          <button type="button" class="btn btn-sm" id="btnBackHome">◀ Profiles</button>
          <img class="sprite-avatar-sm" src="${assetUrl(hero.sprite)}" alt="${esc(hero.name)}" />
          <span class="hud-title">${esc(prof.name)}</span>
        </div>
        <div class="hud-group">
          <span class="hud-pill">🥋 ${solvedCount}/${PUZZLES.length}</span>
          <span class="hud-pill hud-star-pill">★ ${prof.totalStars}</span>
          <button type="button" class="btn btn-icon" id="btnVoice" title="Toggle Voice Read-Aloud">${state.settings.voiceEnabled !== false ? "🗣️ON" : "🗣️OFF"}</button>
          <button type="button" class="btn btn-icon" id="btnSfx">${state.settings.sfxMuted ? "🔇" : "🔊"}</button>
          <button type="button" class="btn btn-icon" id="btnBgm">${state.settings.bgmEnabled ? "🎵ON" : "🎵OFF"}</button>
        </div>
      </div>

      <div class="pixel-panel" style="padding:14px;margin-bottom:12px;">
        <div class="section-head">
          <h2>🥋 Logic & Code Dojo — 7 Coding Worlds</h2>
          <div class="hud-group">
            ${solvedCount >= 3 ? `<button type="button" class="btn btn-gold btn-sm" id="btnDojoCutscene">👑 Graduation Cutscene</button>` : ""}
            <button type="button" class="btn btn-sm" id="btnOpenHof">🏆 Hall of Fame</button>
          </div>
        </div>

        <div class="hud-group" style="margin-bottom:12px;flex-wrap:wrap;">
          ${WORLDS.map((w) => `<button type="button" class="btn btn-sm${w.id === activeWorld ? " btn-primary" : ""}" data-world="${w.id}">Lv.${w.number} ${esc(w.name)}</button>`).join("")}
        </div>

        <div class="pixel-panel-soft" style="padding:10px 12px;margin-bottom:12px;font-size:13px;">
          <strong>${esc(worldObj.name)}</strong> (${esc(worldObj.badge)}): ${esc(worldObj.desc)}
        </div>

        <div class="world-grid">
          ${puzzles.map((p) => {
            const st = solved[p.id] || 0;
            return `
              <div class="world-card${st > 0 ? " is-selected" : ""}" data-puzzle="${p.id}" style="cursor:pointer;">
                <span class="world-num" style="background:${worldObj.bg};color:${worldObj.color};">${st ? "★".repeat(st) : "PUZZLE"} · Par ≤ ${p.par} blocks</span>
                <div class="world-name">${esc(p.title)}</div>
                <div class="world-meta" style="margin-top:4px;">${esc(p.goal)}</div>
                <div style="margin-top:8px;">
                  <span class="btn btn-primary btn-sm" style="display:inline-flex;">${st ? "▶ Replay Puzzle" : "▶ Open Blocks"}</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;

    rootEl.querySelector("#btnBackHome")?.addEventListener("click", () => { gameAudio.playBack(); ctx.goHome(); });
    rootEl.querySelector("#btnVoice")?.addEventListener("click", () => { ctx.toggleVoice(); render(); });
    rootEl.querySelector("#btnSfx")?.addEventListener("click", () => { ctx.toggleSfx(); render(); });
    rootEl.querySelector("#btnBgm")?.addEventListener("click", () => { ctx.toggleBgm("./assets/music/menu.mp3"); render(); });
    rootEl.querySelector("#btnOpenHof")?.addEventListener("click", () => { gameAudio.playClick(); ctx.openHallOfFameModal(); });
    rootEl.querySelector("#btnDojoCutscene")?.addEventListener("click", () => { gameAudio.playClick(); ctx.goCutscene(); });
    rootEl.querySelectorAll("[data-world]").forEach((b) => b.addEventListener("click", () => { gameAudio.playClick(); activeWorld = b.dataset.world; render(); }));
    rootEl.querySelectorAll("[data-puzzle]").forEach((c) => c.addEventListener("click", () => { gameAudio.playClick(); ctx.goPuzzle(c.dataset.puzzle); }));
  }

  render();
  return () => {};
}
