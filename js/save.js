window.MH = window.MH || {};

MH.defaultSave = function () {
  const stats = {};
  MH.TOPICS.forEach(function (t) {
    stats[t.id] = { correct: 0, wrong: 0, asked: 0 };
  });
  return {
    difficulty: "easy",
    customTopics: ["add", "sub", "missing", "compare", "pattern"],
    customBase: "easy",
    volume: 0.7,
    muted: false,
    relaxed: false,
    answers: "Below",
    typed: false,
    skin: "pip",
    unlockedSkins: ["pip"],
    wallet: 0, boosts: [],
    worldsUnlocked: 1,
    levels: {},
    stats: stats,
    totals: { correct: 0, wrong: 0, coins: 0, bestScore: 0, playSeconds: 0 },
    seenHelp: false
  };
};

MH.loadSave = function () {
  const base = MH.defaultSave();
  try {
    const raw = localStorage.getItem(MH.SAVE_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw);
    const out = Object.assign(base, data);
    out.stats = Object.assign(base.stats, data.stats || {});
    MH.TOPICS.forEach(function (t) {
      if (!out.stats[t.id]) out.stats[t.id] = { correct: 0, wrong: 0, asked: 0 };
    });
    out.totals = Object.assign(base.totals, data.totals || {});
    out.wallet = Math.max(0,Math.floor(data.wallet ?? out.totals.coins ?? 0));
    out.boosts = Array.isArray(data.boosts)?data.boosts:[];
    out.levels = data.levels || {};
    out.unlockedSkins = data.unlockedSkins || ["pip"];
    if (out.unlockedSkins.indexOf("pip") < 0) out.unlockedSkins.unshift("pip");
    return out;
  } catch (e) {
    return base;
  }
};

MH.writeSave = function (save) {
  try { localStorage.setItem(MH.SAVE_KEY, JSON.stringify(save));return true; } catch (e) {return false}
};

MH.levelKey = function (worldId, index) {
  return worldId + "-" + index;
};

MH.recordAnswer = function (save, topic, correct) {
  if (!save.stats[topic]) save.stats[topic] = { correct: 0, wrong: 0, asked: 0 };
  save.stats[topic].asked += 1;
  if (correct) {
    save.stats[topic].correct += 1;
    save.totals.correct += 1;
  } else {
    save.stats[topic].wrong += 1;
    save.totals.wrong += 1;
  }
};

MH.activeTopics = function (save) {
  if (save.difficulty === "custom") {
    const t = (save.customTopics || []).filter(Boolean);
    return t.length ? t : ["add", "sub"];
  }
  return (MH.PRESETS[save.difficulty] || MH.PRESETS.easy).topics.slice();
};

MH.baseDiff = function (save) {
  if (save.difficulty === "custom") {
    const p = MH.PRESETS[save.customBase] || MH.PRESETS.medium;
    return p.baseDiff;
  }
  return (MH.PRESETS[save.difficulty] || MH.PRESETS.easy).baseDiff;
};

// Elevate combat pressure independently of the selected arithmetic band.
MH.limitMath = function(save,diff){
  const base=MH.baseDiff(save);
  return Math.min(diff,base<=3?3:base<=6?6:10);
};

MH.skinById = function (id) {
  for (let i = 0; i < MH.SKINS.length; i++) if (MH.SKINS[i].id === id) return MH.SKINS[i];
  return MH.SKINS[0];
};
