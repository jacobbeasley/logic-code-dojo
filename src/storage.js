import { GAME_CONFIG } from "./config.js";

export const STORAGE_KEY = GAME_CONFIG.storageKey;

function getStore(customStorage) {
  if (customStorage) return customStorage;
  if (typeof globalThis !== "undefined" && globalThis.localStorage) return globalThis.localStorage;
  return null;
}

export function defaultState() {
  return {
    version: 1,
    activeProfileId: null,
    resumeScene: { screen: "home" },
    settings: { sfxMuted: false, bgmEnabled: false, voiceEnabled: true },
    profiles: [],
    hallOfFame: []
  };
}

export function loadState(customStorage) {
  const store = getStore(customStorage);
  if (!store) return defaultState();
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    return {
      ...base,
      ...parsed,
      resumeScene: parsed.resumeScene || { screen: "home" },
      settings: { ...base.settings, ...(parsed.settings || {}) },
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      hallOfFame: Array.isArray(parsed.hallOfFame) ? parsed.hallOfFame : []
    };
  } catch {
    return defaultState();
  }
}

export function saveState(state, customStorage) {
  const store = getStore(customStorage);
  if (!store) return state;
  try { store.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  return state;
}

export function setResumeScene(scene, customStorage) {
  const state = loadState(customStorage);
  state.resumeScene = scene || { screen: "home" };
  saveState(state, customStorage);
  return state;
}

export function createProfile(name, heroId, customStorage) {
  const state = loadState(customStorage);
  const cleanName = String(name || "Coder").trim().slice(0, 18) || "Coder";
  const profile = {
    id: `prof_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    name: cleanName,
    heroId: heroId || "jacob",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    totalStars: 0,
    solvedPuzzles: {}
  };
  state.profiles.unshift(profile);
  state.activeProfileId = profile.id;
  saveState(state, customStorage);
  return { state, profile };
}

export function getActiveProfile(state) {
  return state?.profiles?.find((p) => p.id === state.activeProfileId) || null;
}

export function selectProfile(profileId, customStorage) {
  const state = loadState(customStorage);
  if (state.profiles.some((p) => p.id === profileId)) {
    state.activeProfileId = profileId;
    saveState(state, customStorage);
  }
  return state;
}

export function deleteProfile(profileId, customStorage) {
  const state = loadState(customStorage);
  state.profiles = state.profiles.filter((p) => p.id !== profileId);
  if (state.activeProfileId === profileId) state.activeProfileId = state.profiles[0]?.id || null;
  if (state.resumeScene?.profileId === profileId) state.resumeScene = { screen: "home" };
  saveState(state, customStorage);
  return state;
}

function appendFamilyStarEvent(profile, prevStars, gameId, activity, customStorage) {
  const delta = Number(profile.totalStars || 0) - Number(prevStars || 0);
  if (delta <= 0) return;
  const ts = new Date().toISOString();
  if (!Array.isArray(profile.starHistory)) profile.starHistory = [];
  profile.starHistory.push({ ts, delta, totalAfter: profile.totalStars, activity: activity || "Quest Milestone" });
  if (profile.starHistory.length > 150) profile.starHistory = profile.starHistory.slice(-150);
  const store = customStorage || (typeof globalThis !== "undefined" ? globalThis.localStorage : null);
  if (!store) return;
  try {
    const raw = store.getItem("fqa_star_ledger_v1");
    const parsed = raw ? JSON.parse(raw) : [];
    const arr = Array.isArray(parsed) ? parsed : [];
    arr.push({
      ts,
      player: profile.name || "Player",
      heroId: profile.heroId || "erica",
      gameId,
      delta,
      totalAfter: profile.totalStars,
      activity: activity || "Quest Milestone"
    });
    store.setItem("fqa_star_ledger_v1", JSON.stringify(arr.slice(-600)));
  } catch {}
}

export function updateProfile(profileId, updater, customStorage) {
  const state = loadState(customStorage);
  const profile = state.profiles.find((p) => p.id === profileId);
  if (!profile) return { state, profile: null };
  const prevStars = Number(profile.totalStars || 0);
  updater(profile, state);
  profile.updatedAt = new Date().toISOString();
  profile.totalStars = Object.values(profile.solvedPuzzles || {}).reduce((s, v) => s + Number(v || 0), 0);
  const solvedCount = Object.keys(profile.solvedPuzzles || {}).length;
  appendFamilyStarEvent(profile, prevStars, "logic-code-dojo", `Coding Puzzle #${solvedCount}`, customStorage);
  saveState(state, customStorage);
  return { state, profile };
}

export function updateSettings(patch, customStorage) {
  const state = loadState(customStorage);
  state.settings = { ...state.settings, ...patch };
  saveState(state, customStorage);
  return state;
}

export function addHallOfFameEntry(entry, customStorage) {
  const state = loadState(customStorage);
  const record = {
    id: `hof_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    name: String(entry.name || "Coder").trim().slice(0, 18) || "Coder",
    heroId: entry.heroId || "jacob",
    stars: Math.max(0, Number(entry.stars || 0)),
    puzzlesSolved: Number(entry.puzzlesSolved || 0),
    date: new Date().toISOString()
  };
  state.hallOfFame.push(record);
  state.hallOfFame.sort((a, b) => (b.stars - a.stars) || (b.puzzlesSolved - a.puzzlesSolved));
  state.hallOfFame = state.hallOfFame.slice(0, 50);
  saveState(state, customStorage);
  return { state, record };
}
