import { GAME_CONFIG } from "./config.js";
import { HEROES, getHero } from "./data/heroes.js";
import { PUZZLES } from "./data/dojo-puzzles.js";
import { loadState, getActiveProfile, selectProfile, updateSettings, setResumeScene } from "./storage.js";
import { gameAudio } from "./audio.js";
import { gameTts } from "./tts.js";
import { preloadSprites, assetUrl } from "./sprites.js";
import { initPwa } from "./pwa.js";
import { renderProfileScreen } from "./screens/profile-screen.js";
import { renderDojoMapScreen } from "./screens/dojo-map-screen.js";
import { renderDojoPuzzleScreen } from "./screens/dojo-puzzle-screen.js";
import { renderCutsceneScreen, DAD_SPRITE, MOM_SPRITE } from "./screens/cutscene-screen.js";

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const appEl = document.getElementById("app");
const modalRoot = document.getElementById("modalRoot");
let state = loadState();
let currentCleanup = null;

gameAudio.applySettings(state.settings);
gameTts.setEnabled(state.settings.voiceEnabled !== false);
initPwa();
window.addEventListener("pointerdown", () => gameAudio.unlock(), { once: true, passive: true });
window.addEventListener("keydown", () => gameAudio.unlock(), { once: true, passive: true });

preloadSprites([
  DAD_SPRITE,
  MOM_SPRITE,
  "./assets/sprites/monsters/sleepy-teddy.png",
  ...HEROES.flatMap((h) => [h.sprite, h.sheet].filter(Boolean))
]);

function mount(fn, ...args) {
  gameTts.stop();
  if (typeof currentCleanup === "function") { currentCleanup(); currentCleanup = null; }
  modalRoot.innerHTML = "";
  currentCleanup = fn(appEl, ctx, ...args) || null;
}

function openHallOfFameModal() {
  state = loadState();
  const medals = ["🥇", "🥈", "🥉"];
  modalRoot.innerHTML = `
    <div class="modal-backdrop" id="hofBackdrop">
      <div class="modal-card" style="max-width:580px;">
        <div class="section-head">
          <h2>🏆 Dojo Hall of Fame (${state.hallOfFame.length})</h2>
          <button type="button" class="btn btn-sm" id="btnCloseHof">✕ Close</button>
        </div>
        <div class="hof-list" style="max-height:54dvh;overflow-y:auto;">
          ${
            state.hallOfFame.length === 0
              ? `<div class="pixel-panel-soft" style="padding:16px;text-align:center;color:var(--ink-muted);font-size:13px;">Solve 3+ puzzles and visit the Graduation Cutscene to record your entry!</div>`
              : state.hallOfFame.map((e, idx) => `
                  <div class="hof-row${idx === 0 ? " hof-top1" : ""}">
                    <div class="hof-rank">${medals[idx] || `#${idx + 1}`}</div>
                    <img class="sprite-avatar-sm" src="${assetUrl(getHero(e.heroId).sprite)}" alt="" />
                    <div class="hof-info"><div class="hof-name">${esc(e.name)}</div><div class="hof-sub">🥋 ${e.puzzlesSolved || 0}/${PUZZLES.length} Puzzles</div></div>
                    <div class="hof-stars">★ ${e.stars}</div>
                  </div>
                `).join("")
          }
        </div>
      </div>
    </div>
  `;
  modalRoot.querySelector("#btnCloseHof")?.addEventListener("click", () => { gameAudio.playBack(); modalRoot.innerHTML = ""; });
  modalRoot.querySelector("#hofBackdrop")?.addEventListener("click", (e) => { if (e.target.id === "hofBackdrop") modalRoot.innerHTML = ""; });
}

const ctx = {
  config: GAME_CONFIG,
  getState: () => state,
  refreshState: () => { state = loadState(); gameAudio.applySettings(state.settings); gameTts.setEnabled(state.settings.voiceEnabled !== false); return state; },
  getActiveProfile: () => getActiveProfile(state),
  toggleVoice: () => { const next = state.settings.voiceEnabled === false; state = updateSettings({ voiceEnabled: next }); gameTts.setEnabled(next); if (next) gameAudio.playClick(); return state; },
  toggleSfx: () => { state = updateSettings({ sfxMuted: !state.settings.sfxMuted }); gameAudio.applySettings(state.settings); if (!state.settings.sfxMuted) gameAudio.playClick(); return state; },
  toggleBgm: (url) => { const next = !state.settings.bgmEnabled; state = updateSettings({ bgmEnabled: next }); gameAudio.applySettings(state.settings); if (next && url) gameAudio.playBgm(url); return state; },
  goHome: () => { state = setResumeScene({ screen: "home" }); mount(renderProfileScreen); },
  goMap: () => { const p = getActiveProfile(state); if (!p) return ctx.goHome(); state = setResumeScene({ screen: "map", profileId: p.id }); mount(renderDojoMapScreen); },
  goWorldMap: () => ctx.goMap(),
  goPuzzle: (puzzleId) => { const p = getActiveProfile(state); if (!p) return ctx.goHome(); state = setResumeScene({ screen: "puzzle", profileId: p.id, puzzleId }); mount(renderDojoPuzzleScreen, puzzleId); },
  goCutscene: () => { const p = getActiveProfile(state); if (!p) return ctx.goHome(); state = setResumeScene({ screen: "cutscene", profileId: p.id }); mount(renderCutsceneScreen, { number: Object.keys(p.solvedPuzzles || {}).length, name: "Grand Sensei Dojo" }); },
  openHallOfFameModal
};

function boot() {
  const rs = state.resumeScene;
  if (!rs || rs.screen === "home" || !rs.profileId) return ctx.goHome();
  const prof = state.profiles.find((p) => p.id === rs.profileId);
  if (!prof) return ctx.goHome();
  state = selectProfile(prof.id);
  if (rs.screen === "puzzle" && rs.puzzleId) return mount(renderDojoPuzzleScreen, rs.puzzleId);
  if (rs.screen === "map") return mount(renderDojoMapScreen);
  if (rs.screen === "cutscene") return mount(renderCutsceneScreen, { number: Object.keys(prof.solvedPuzzles || {}).length, name: "Grand Sensei Dojo" });
  ctx.goHome();
}

boot();
