/* Math Hero — shared constants and content tables. */
window.MH = window.MH || {};

MH.VIEW_W = 480;
MH.VIEW_H = 272;
MH.TILE = 16;
MH.SAVE_KEY = "mathhero.save.v1";

MH.TOPICS = [
  { id: "add", name: "Addition" },
  { id: "sub", name: "Subtraction" },
  { id: "mul", name: "Multiplication" },
  { id: "div", name: "Division" },
  { id: "missing", name: "Missing Numbers" },
  { id: "frac", name: "Fractions" },
  { id: "dec", name: "Decimals" },
  { id: "order", name: "Order of Ops" },
  { id: "neg", name: "Negatives" },
  { id: "alg", name: "Simple Algebra" },
  { id: "word", name: "Word Problems" },
  { id: "compare", name: "Comparisons" },
  { id: "pattern", name: "Patterns" }
];

MH.PRESETS = {
  easy: {
    id: "easy",
    name: "Easy",
    ages: "Ages 6–8",
    baseDiff: 2,
    timer: 22,
    topics: ["add", "sub", "missing", "compare", "pattern", "word"]
  },
  medium: {
    id: "medium",
    name: "Medium",
    ages: "Ages 9–11",
    baseDiff: 5,
    timer: 16,
    topics: ["add", "sub", "mul", "div", "missing", "frac", "dec", "order", "word", "compare", "pattern"]
  },
  hard: {
    id: "hard",
    name: "Hard",
    ages: "Ages 12+",
    baseDiff: 8,
    timer: 13,
    topics: ["add", "sub", "mul", "div", "missing", "frac", "dec", "order", "neg", "alg", "word", "compare", "pattern"]
  },
  custom: {
    id: "custom",
    name: "Custom",
    ages: "Pick topics",
    baseDiff: 5,
    timer: 16,
    topics: ["add", "sub", "mul", "div"]
  }
};

MH.SKINS = [
  { id: "pip", name: "Pip", perk: "Balanced hero", unlock: "Start", body: "#e85d4c", cape: "#c4453a", accent: "#f4d7a8", speed: 1, timeBonus: 0, shieldStart: false },
  { id: "nia", name: "Nia", perk: "A bit quicker on foot", unlock: "Clear Sunny Meadow", body: "#3d9be9", cape: "#2b6cb0", accent: "#f7e7c6", speed: 1.08, timeBonus: 0, shieldStart: false },
  { id: "bram", name: "Bram", perk: "Extra protection while retrying", unlock: "Clear Crystal Caves", body: "#7c5cbf", cape: "#5a3d99", accent: "#f0d9a0", speed: 1, timeBonus: 0, shieldStart: false, crossOut: true },
  { id: "tess", name: "Tess", perk: "Starts with a 12s shield", unlock: "Clear Frostpeak", body: "#d4a017", cape: "#8a6a12", accent: "#ffe9b0", speed: 0.98, timeBonus: 0, shieldStart: true },
  { id: "orion", name: "Orion", perk: "Coin magnet", unlock: "Clear Ember Keep", body: "#2ec4b6", cape: "#1a8a80", accent: "#e8fff8", speed: 1.02, timeBonus: 0, shieldStart: false, magnet: true }
];

MH.SKINS.push(
  {id:"nova",name:"Nova",perk:"Dash recharges 25% faster",row:2,companion:"#71faff",speed:1},
  {id:"sol",name:"Sol",perk:"Heal every 4 correct stomps",row:3,companion:"#ffb348",speed:1}
);
MH.SKINS.forEach((s,i)=>s.cost=[0,80,105,145,195,150,210][i]);
MH.BOOSTS=[
  {id:"shield",name:"Shield",perk:"Block one hit in the first 12s",cost:15},
  {id:"magnet",name:"Coin magnet",perk:"Pull coins closer all stage",cost:25},
  {id:"life",name:"Extra life",perk:"Add one spare life",cost:35}
];

MH.POWERS = {
  shield: { id: "shield", name: "Shield", color: "#6ecbff", letter: "S" },
  time: { id: "time", name: "Focus", color: "#ffd166", letter: "F" },
  magnet: { id: "magnet", name: "Magnet", color: "#c77dff", letter: "M" },
  heart: { id: "heart", name: "Heart", color: "#ff6b8a", letter: "♥" },
  star: { id: "star", name: "Star ×2", color: "#ffe082", letter: "★" },
  fifty: { id: "magnet", name: "Magnet", color: "#c77dff", letter: "M" },
  double: { id: "star", name: "Star ×2", color: "#ffe082", letter: "★" }
};

MH.WORLD_META = [
  { id: "meadow", name: "Sunny Meadow", theme: "grass", blurb: "Green hills and first foes" },
  { id: "caves", name: "Crystal Caves", theme: "cave", blurb: "Dark tunnels and flyers" },
  { id: "frost", name: "Frostpeak", theme: "ice", blurb: "Slippery ledges and chill winds" },
  { id: "ember", name: "Ember Keep", theme: "castle", blurb: "Lava halls and armored guards" },
  { id: "star", name: "Starlane", theme: "space", blurb: "Low gravity among the stars" }
];

