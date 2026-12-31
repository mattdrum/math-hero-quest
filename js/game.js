/* Math Hero — main game loop, physics, combat, and screens. */
(function () {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const wctx = ctx;

  const save = MH.loadSave();
  const adventure=MH.Adventure;
  adventure.restore(save);
  MH.Audio.setVolume(save.volume);
  MH.Audio.setMuted(save.muted);
  const input = new MH.Input();
  const useButton=document.querySelector("#touch .down");
  const dashButton=document.querySelector("#touch .dash");

  const G = {
    mode: "title",
    t: 0,
    save: save,
    worldIndex: 0,
    levelIndex: 0,
    menu: 0,
    settingsPage: "main",
    practice: false,
    level: null,
    secret: false,
    secretReturn: null,
    player: null,
    enemies: [],
    items: [],
    plats: [],
    shots: [],
    parts: [],
    floats: [],
    cam: { x: 0, y: 0 },
    shake: 0,
    hitstop: 0,
    score: 0,
    coins: 0,
    coinTotal: 0,
    lives: 3,
    hearts: 3,
    maxHearts: 3,
    streak: 0,
    combo: 1,
    adaptive: 2,
    asked: 0,
    correct: 0,
    time: 0,
    shield: false,
    double: false,
    fifty: 0,
    slowT: 0,
    groups: [],
    pendingPacks: [],
    activeGroup: null,
    checkpoint: null,
    spawn: { x: 32, y: 200 },
    paused: false,
    clear: null,
    toast: "",
    toastT: 0,
    mapSel: { w: 0, l: 0 },
    boss: null,
    invulnGate: 0
  };

  const PHYS = {
    accel: 1900, air: 1350, max: 156, friction: 2100, iceFric: 280,
    grav: 1040, jump: -418, cut: 0.48, coyote: 0.10, buffer: 0.12, fall: 520
  };

  function skin() { return MH.outfit(G.save.skin,G.save.designs?.[G.save.activeDesign]); }
  function worldDef() { return MH.Levels.WORLDS[G.worldIndex]; }
  function levelDef() { return G.route||worldDef().levels[G.levelIndex]; }
  function topics() { return MH.activeTopics(G.save); }
  function toast(msg) { G.toast = msg; G.toastT = 2.2; }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
  }
  window.addEventListener("resize", resize);
  resize();

  function viewScale() {
    const w = window.innerWidth, h = window.innerHeight;
    if(h/w>=1.42){
      const scale=w/320;
      if(["play","map","heroes","stats","settings"].includes(G.mode))return {s:scale,ox:0,oy:0,portrait:true,height:h/scale};
      if(["pause","clear","gameover","victory"].includes(G.mode))
        return {s:scale,ox:-80*scale,oy:(h-272*scale)/2};
    }
    const controls = input.wantTouch && G.mode==="play" ? Math.max(58,Math.min(68,h*.11+12)) : 0;
    const s = Math.min(w / MH.VIEW_W, (h-controls) / MH.VIEW_H);
    return { s: s, ox: (w - MH.VIEW_W * s) / 2, oy: (h - controls - MH.VIEW_H * s) / 2 };
  }
  function pointerLogical() {
    const v = viewScale();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    return { x: (input.pointer.x / dpr - v.ox) / v.s, y: (input.pointer.y / dpr - v.oy) / v.s };
  }

  /* ---------- particles / juice ---------- */
  function burst(x, y, color, n, spd) {
    const room = Math.max(0, 140 - G.parts.length);
    n = Math.min(n, room);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (spd || 60) * (0.4 + Math.random());
      G.parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, life: 0.4 + Math.random() * 0.3, max: 0.7, s: 2 + (Math.random() * 2 | 0), color: color, spark: true });
    }
  }
  function floater(x, y, text, color, size) {
    G.floats.push({ x: x, y: y, text: text, color: color || "#fff", life: 0.9, size: size || 8 });
  }
  function shake(n) { G.shake = Math.max(G.shake, n); }

  /* ---------- level load ---------- */
  function parseMap(rows, theme) {
    const h = rows.length, w = rows[0].length;
    const grid = rows.map(function (r) { return r.split(""); });
    const items = [], enemies = [], plats = [];
    let spawn = { x: 32, y: 180 };
    let bossSpawn = null;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ch = grid[y][x];
        const px = x * 16, py = y * 16;
        if (ch === "P") { spawn = { x: px, y: py }; grid[y][x] = "."; }
        else if(ch==="O"){
          const bridge=levelDef().bridges?.find(b=>b.ring===x);
          items.push({kind:"ring",x:px,y:py,w:16,h:16,taken:false,bridge});
          grid[y][x]=".";
        }
        else if (ch === "C") { items.push({ kind: "coin", x: px, y: py, w: 16, h: 16, taken: false }); grid[y][x] = "."; }
        else if (ch === "H") { items.push({ kind: "heart", x: px, y: py, w: 16, h: 16, taken: false }); grid[y][x] = "."; }
        else if (ch === "*") { items.push({ kind: "check", x: px, y: py, w: 16, h: 16, on: false }); grid[y][x] = "."; }
        else if (ch === "Y") { items.push({ kind: "star", x: px, y: py, w: 16, h: 16, taken: false }); grid[y][x] = "."; }
        else if (ch === "n") { grid[y][x] = "n"; }
        else if (ch === "G") { items.push({ kind: "goal", x: px, y: py - 32, w: 16, h: 48 }); grid[y][x] = "."; }
        else if (ch === "X") { items.push({ kind: "exit", x: px, y: py, w: 16, h: 16 }); grid[y][x] = "."; }
        else if (ch === "o" || ch === "u" || ch === "f" || ch === "d") {
          const map = { o: "shield", u: "time", f: "magnet", d: "star" };
          items.push({ kind: "power", power: map[ch], x: px, y: py, w: 16, h: 16, taken: false });
          grid[y][x] = ".";
        } else if (ch === "E" || ch === "J" || ch === "F" || ch === "S" || ch === "A" || ch === "R") {
          const type = { E: "walker", J: "jumper", F: "flyer", S: "shooter", A: "armored", R: "charger" }[ch];
          const hp = type === "armored" ? (G.worldIndex >= 3 ? 3 : 2) : 1;
          let ey = type === "flyer" ? py - 36 : py - 8;
          if (type !== "flyer" && grid[y + 1] && (grid[y + 1][x] === "=" || grid[y + 1][x] === "n")) ey = (y + 1) * 16 - 24;
          enemies.push(makeEnemy(type, px, ey, hp));
          grid[y][x] = ".";
        } else if (ch === "B") {
          bossSpawn = { x: px, y: py };
          grid[y][x] = ".";
        } else if (ch === "M" || ch === "V") {
          plats.push({x:px,y:py,w:48,h:8,ox:px,oy:py,axis:ch==="M"?"x":"y",
            rail:true,travel:0,returnIn:0,dx:0,dy:0,t:0});
          grid[y][x] = ".";
        } else if (ch === "L") {
          plats.push({
            x: px, y: py, w: 32, h: 8,
            ox: px, oy: py,
            axis: "y", range: 0, spd: 0, t: 0, dx: 0, dy: 0,
            fall: true, fallT: 0, gone: false
          });
          grid[y][x] = ".";
        }
      }
    }
    // grass tops
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (grid[y][x] === "#" && (y === 0 || grid[y - 1][x] === "." || grid[y - 1][x] === "C")) {
          const above = y > 0 ? grid[y - 1][x] : ".";
          if (above === "." || above === "^") grid[y][x] = "T";
        }
      }
    }
    return { grid: grid, w: w, h: h, items: items, enemies: enemies, plats: plats, spawn: spawn, bossSpawn: bossSpawn, theme: theme, pxW: w * 16, pxH: h * 16 };
  }

  let enemySeq = 1;
  function makeEnemy(type, x, y, hp) {
    return {
      id: enemySeq++,
      type: type, x: x, y: y, w: 24, h: 24,
      vx: type === "walker" || type === "armored" || type === "charger" ? -28 : 0,
      vy: 0, hp: hp, maxHp: hp, alive: true,
      dir: -1, t: Math.random() * 3, shoot: 1.2 + Math.random(),
      homeX: x, homeY: y, hurtFlash: 0,
      charge: 0, answer: null, correct: false, answerLocked: false,
      group: null, minion: false, popping: false, popT: 0, hint: 0,
      shielded: type === "armored" || type === "shooter",
      telegraph: 0, swapHop: false, freezeT: 0,
      dormant: false, prevX: x
    };
  }

  function setAnswer(e, answer, problemAnswer) {
    if (e.answerLocked) return;
    e.answer = String(answer);
    e.correct = String(e.answer) === String(problemAnswer);
    e.answerLocked = true;
  }

  function makeBoss(spawn, def) {
    const flying = def.id === "bat" || def.id === "wyrm";
    return {
      type: "boss", boss: true, bossId: def.id, name: def.name, color: def.color,
      x: spawn.x, y: flying ? 80 : spawn.y - 16, w: 32, h: 32,
      vx: -30, vy: 0, hp: def.hp, maxHp: def.hp, alive: true,
      t: 0, phase: "attack", attackT: 2.0, pattern: 0, hurtFlash: 0,
      homeY: flying ? 80 : spawn.y - 16, problem: null, round: 1
    };
  }

  const SHIELD_SECONDS=8, START_SECONDS=12;
  function setShield(seconds){
    G.shieldMax=seconds;
    G.shieldTime=seconds;
    G.shield=G.player.shield=seconds>0;
    G.player.shieldFade=Math.min(1,seconds/3);
  }
  function spendShield(){
    setShield(G.reserveShield?START_SECONDS:0);
    G.reserveShield=false;
  }
  function loadLevel(wi, li, keepRun) {
    if (!G._keepPractice) G.mapSel={w:wi,l:adventure.routes[wi].findIndex(stage=>stage.index===li)};
    G.worldIndex = wi;
    G.levelIndex = li;
    G.practice=!!G._keepPractice;
    G._keepPractice = false;
    const key=MH.levelKey(worldDef().id,li);
    const counter=G.save.courses??={};
    const previous=G.practice?null:G.save.runs?.[key];
    const played=Array.isArray(counter[key])?counter[key]:[];
    const edition=G.practice?0:previous?.edition??((played.at(-1)??-1)+1);
    G.route=MH.Levels.course(wi,li,edition,previous||G.practice?[]:played);
    G.totalGroups=G.route.count;
    if(!G.practice&&!previous)counter[key]=[...played.slice(-63),G.route.edition];
    G.bridge=!G.practice&&G.route.switchBridge?MH.SwitchBridge.create(G.route.switchBridge,G.save):null;
    G.atBridge=false;G.bridgeFall=null;
    G.reserveShield=false;G.recent=[];
    G.defeated=0;G.clearBurst=null;G.streakResetUntil=0;
    G.traps=G.practice?[]:levelDef().traps.map(t=>({...t,age:0,dx:0,done:false}));
    G.machines=G.practice?[]:levelDef().machines.map(spec=>MH.Machines.make(spec,G.save,wi,li));
    G.machine=null;G.locks=0;
    G.crossing=false;G.patrol=null;
    G.puzzle = null;
    G.vault = null;
    G.vaultDone = false;G.ringTip=false;
    G.bonuses = 0;
    G.bonusMagnet=0;
    G.streak=0;G.combo=1;G.adaptive=MH.baseDiff(G.save);
    G.secret = false;
    G.secretReturn = null;
    const wd = worldDef();
    const ld = levelDef();
    G.zones=MH.Trails.init(ld,G.save);G.zone=null;G.brake=false;G.vaultRide=0;
    G.vaultAfter=ld.vaultAfter;
    G.level = parseMap(ld.map, wd.theme);
    G.items = G.level.items;
    G.enemies = G.level.enemies;
    G.plats = G.level.plats;
    G.shots = [];
    G.parts = [];
    G.floats = [];
    G.spawn = G.level.spawn;
    G.checkpoint = { x: G.spawn.x, y: G.spawn.y };
    G.player = makePlayer(G.spawn.x, G.spawn.y);
    G.coinTotal = G.items.filter(function (i) { return i.kind === "coin"; }).length;
    G.asked = G.correct = G.time = G.coins = G.collected = 0;
    if (!keepRun) {
      G.score = 0; G.coins = 0; G.lives = 3; G.hearts = 3;
      G.double = false; G.fifty = 0; G.slowT = 0; G.magnet = !!skin().magnet;

    }
    G.paused = false;
    G._gameOverSoon = 0;
    setShield(skin().shieldStart?START_SECONDS:keepRun&&G.shield?G.shieldTime:0);
    G.clear = null;
    G.boss = null;
    G.groups = [];
    G.activeGroup = null;
    G.pendingPacks = [];
    setupGroups();
    G.activeGroup = nearestGroup();
    G.bannerHold = null;
    G.cam.x = 0; G.cam.y = 0;
    G.magnet = !!skin().magnet;
    G.mathStars = 0;
    G.coinPop = 0;
    G.lavaY = null;
    G.lavaDelay = null;
    G.fade = 1;
    G.mode = "play";
    G.toastT = 0;
    MH.Audio.playMusic(wd.music);
    input.showTouch(true);
    G.lesson={};G.restartConfirm=false;G.unsaved=false;
    const freshLevel=G.level;
    const saved=!G.practice&&MH.Checkpoints.read(G);
    if(saved){
      MH.Trails.resume(G,freshLevel);
      const start=G.secret?G.level.spawn:G.checkpoint;
      G.player=makePlayer(start.x,start.y);
      G.player.invuln=1.6;
      G.cam.x=MH.clamp(start.x-144,0,G.level.pxW-480);
      G.shots=[];G.activeGroup=null;
      enemySeq=Math.max(enemySeq,...(G.secret?G.secretReturn.enemies:G.enemies).map(e=>(e.id||0)+1));
      if(saved.changed){
        G.adaptive=MH.baseDiff(save);G.recent=[];
        for(const group of G.secret?G.secretReturn.groups:G.groups){
          if(group.cleared)continue;
          const misses=group.problem?.misses;
          group.members.forEach(e=>e.answerLocked=false);
          armGroup(group);
          if(misses)group.problem.misses=misses;
        }
        if(G.boss?.phase==="answers")spawnBossMinions();
      }
      if(G.boss)MH.Audio.playMusic("boss");
      if(G.secretReturn)G.secretReturn.shots=[];
      toast(G.boss?"Boss fight resumed":"Checkpoint restored • "+G.defeated+"/"+G.totalGroups+" groups");
    }
    if(!G.practice && G.save.boosts.length){
      const active=G.save.boosts;
      if(active.includes("life"))G.lives++;
      if(active.includes("magnet"))G.magnet=true;
      if(active.includes("shield")){
        G.reserveShield=!!G.shield;
        setShield(START_SECONDS);
      }
      G.save.boosts=[];MH.Checkpoints.capture(G);
      toast(MH.BOOSTS.filter(b=>active.includes(b.id)).map(b=>b.name).join(" + ")+" ready");
    }
    G.coach=!G.practice&&G.worldIndex===0&&G.levelIndex===0&&!G.save.learned;
    G.nextSave=G.time+4;G.dirty=!G.practice;
    if(G.coach&&!G.toastT)toast("Move, then jump. Watch the landing marker!");
  }

  function makePlayer(x, y) {
    return {
      x: x, y: y, w: 12, h: 16, vx: 0, vy: 0,
      facing: 1, onGround: false, coyote: 0, buffer: 0,
      jumpHeld: false, invuln: 0, drop: 0,
      shield: G.shield, airJumps: 1, wallDir: 0, pound: false,
      dash: 0, cooldown: 0, trail: [], skid: 0, dead: false, victory: false
    };
  }

  function enterSecret() {
    if (G.secret || G.vaultDone) return;
    const room=MH.Levels.secretRoom(["u","f","d","u","f"][G.worldIndex],G.levelIndex===3?G.worldIndex%3:G.levelIndex);
    const {items,enemies,plats,level,groups,pendingPacks,shots,bannerHold}=G;
    G.secretReturn={x:G.player.x,y:G.player.y,cam:G.cam.x,items,enemies,plats,level,groups,pendingPacks,shots,bannerHold};
    G.secret=true;G.clearBurst=null;G.parts=[];G.floats=[];
    G.bannerHold=null;
    G.player.trail=[];
    G.player.dash=0;
    if(!G.puzzle.lock){
      const q=MH.MathGen.forGroup(topics(),Math.min(10,MH.baseDiff(G.save)+1),3);
      const kind=(G.levelIndex+G.worldIndex)%4;
      const lock=G.puzzle.lock={q,kind,doors:q.groupChoices.map((value,i)=>({value,x:120+i*116}))};
      if(kind){
        const n=G.worldIndex+1;
        lock.pads=Array.from({length:4},(_,i)=>({x:105+i*91,on:false,value:0}));
        if(kind===1){
          const weights=MH.shuffle([1,2,4,8].map(v=>v*n));
          lock.pads.forEach((a,i)=>a.value=weights[i]);
          lock.target=MH.shuffle(weights.slice()).slice(0,n>=3?3:2).reduce((a,b)=>a+b,0);
          lock.tip="↓ Toggle weights to match the target";
        }else if(kind===2){
          // Scramble from the solved board using legal moves.
          lock.pads.forEach(a=>a.on=true);
          for(const i of [[0,2],[1,3],[0,1,3],[0,2,3],[0,1,2,3]][n-1])flipLights(lock,i);
          lock.tip="↓ Flip a lamp and its neighbors • Light all four";
        }else{
          const step=n+1,first=1+Math.floor(Math.random()*4);
          lock.pads.forEach((a,i)=>{
            a.goal=first+i*step;
            a.fixed=i<2;
            a.options=MH.shuffle([a.goal-1,a.goal,a.goal+1]);
            a.value=a.fixed?a.goal:a.goal-1;
          });
          lock.tip="↓ Turn the last two dials • Keep the same step";
        }
      }
    }
    G.vault=G.puzzle.lock;
    G.vault.room=room;
    G.cam.x=0;
    G.level=parseMap(room,worldDef().theme);
    G.enemies=[];G.groups=[];G.pendingPacks=[];G.shots=[];
    G.player.x = G.level.spawn.x;
    G.player.y = G.level.spawn.y;
    G.player.vx = G.player.vy = 0;

    G.items=[];
    G.plats=[];
    G.level.grid.forEach(row=>row.forEach((ch,i)=>{ if(ch==="=")row[i]="."; }));
    toast(G.vault.tip||"Stand at a door and press ↓. Left exit takes you back.");
    MH.Audio.sfx("power");
  }

  function exitSecret() {
    const r = G.secretReturn;
    if (!r) return;
    G.secret = false;
    G.vault = null;
    G.level = r.level;
    G.cam.x=r.cam;
    G.pendingPacks=r.pendingPacks;
    G.shots=r.shots;
    G.bannerHold=r.bannerHold;
    G.player.trail=[];
    G.player.dash=0;
    toast(G.vaultDone?"Back on the trail!  +"+G.vaultCoins+" vault coins":"Vault saved • ↓ to try again");
    MH.Audio.sfx("checkpoint");
    G.items = r.items;
    G.enemies = r.enemies;
    G.plats = r.plats;
    G.groups = r.groups || [];
    G.player.x = r.x;
    G.player.y = r.y;
    G.player.invuln=1;
    G.player.vx = G.player.vy = 0;
    G.secretReturn = null;
  }

  /* ---------- tiles / collision ---------- */
  function tileAt(tx, ty) {
    if (!G.level) return ".";
    if (ty < 0) return ".";
    if (ty >= G.level.h) return ".";
    if (tx < 0 || tx >= G.level.w) return "#";
    return G.level.grid[ty][tx];
  }
  function solidChar(ch) { return ch === "#" || ch === "K" || ch === "T" || ch === "?" || ch === "Q" || ch === "|" || ch === "D" || ch === "n" || ch === ">" || ch === "<"; }
  function hazardChar(ch) { return ch === "^" || ch === "~"; }

  function rectTiles(r, fn) {
    const x0 = Math.floor(r.x / 16), x1 = Math.floor((r.x + r.w - 0.01) / 16);
    const y0 = Math.floor(r.y / 16), y1 = Math.floor((r.y + r.h - 0.01) / 16);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) fn(tx, ty, tileAt(tx, ty));
  }

  function moveActor(a, dt, opts) {
    opts = opts || {};
    a.onGround = false;
    a.x += a.vx * dt;
    rectTiles(a, function (tx, ty, ch) {
      if (!solidChar(ch)) return;
      if (a.vx > 0) a.x = tx * 16 - a.w;
      else if (a.vx < 0) a.x = tx * 16 + 16;
      a.vx = 0;
      if (opts.turn) a.dir = -a.dir;
    });
    a.y += a.vy * dt;
    rectTiles(a, function (tx, ty, ch) {
      if (solidChar(ch)) {
        if (a.vy > 0) { a.y = ty * 16 - a.h; a.onGround = true; }
        else if (a.vy < 0) {
          a.y = ty * 16 + 16;
          if (opts.player && ch === "?") bumpBlock(tx, ty);
        }
        a.vy = 0;
      } else if (ch === "=" && a.vy > 0 && (a.y + a.h - a.vy * dt) <= ty * 16 + 4 && !(opts.player && a.drop > 0)) {
        a.y = ty * 16 - a.h; a.onGround = true; a.vy = 0;
      }
    });
    // moving platforms
    if (opts.player) {
      G.plats.forEach(function (p) {
        if (p.gone) return;
        if (a.vy >= 0 && a.x + a.w > p.x && a.x < p.x + p.w && a.y + a.h >= p.y && a.y + a.h <= p.y + 10 && a.y < p.y) {
          a.y = p.y - a.h; a.onGround = true; a.vy = 0;
          if(!p.rail){a.x+=p.dx;a.y+=p.dy}
        }
      });
    }
  }

  function bumpBlock(tx, ty) {
    if (tileAt(tx, ty) !== "?") return;
    G.level.grid[ty][tx] = "Q";
    const powers = ["shield", "time", "magnet", "heart", "star"];
    const power = MH.pick(powers);
    G.items.push({ kind: "power", power: power, x: tx * 16, y: ty * 16 - 16, w: 16, h: 16, taken: false, rise: 0.3 });
    MH.Audio.sfx("power");
    burst(tx * 16 + 8, ty * 16, "#ffca28", 8, 50);
  }

  function updateMachine(dt,select){
    const p=G.player;
    G.machine=null;
    if(G.secret||G.boss||p.dead)return;
    for(const h of G.machines){
      if(h.done){h.lift=Math.min(1,h.lift+dt*3);continue;}
      if(G.defeated<h.after)continue;
      const dx=p.x+6-h.x;
      if(dx< -348)continue;
      const event=MH.Machines.step(h,dx,p,dt,select,G.save.relaxed);
      if(!h.done)G.machine=h;
      if(event==="hit"){
        hurtPlayer(1,dx<0?-1:1);
        burst(p.x+6,p.y,"#ff8655",14,48);
      }else if(event==="clear"||event==="dodge"||event==="dash"){
        const solve=event==="clear";
        const coins=solve?(h.type==="swing"?6:8):event==="dash"?3:2;
        if(solve)G.locks++;
        G.score+=solve?150:30;collectCoins(coins);
        MH.Audio.sfx(solve?"vault":event==="dash"?"parry":"coin");
        burst(p.x+6,p.y-6,"#82ffe8",22,78);
        floater(p.x+6,p.y-30,(solve?"UNLOCKED":event.toUpperCase())+" +"+coins,"#fff188",11);
        if(solve){
          // The flag only activates once crossed, just like other checkpoints.
          G.items.push({kind:"check",x:h.x+90,y:224,w:16,h:16,on:false,machine:true});
          toast("+"+coins+" coins • Checkpoint ahead!");

          p.cooldown=0;
        }
      }else if(event)MH.Audio.sfx(event);
    }
  }

  function updateTraps(dt){
    if(G.crossing&&G.traps.some(h=>h.done&&h.tip===G.toast))G.toastT=0;
    G.crossing=!!(G.machine||G.zone||G.atBridge);
    if(G.crossing||G.secret||G.boss||inShrine()||G.patrol)return;
    const p=G.player;
    for(const trap of G.traps){
      if(trap.done||G.defeated<trap.after)continue;
      const distance=trap.x-p.x-6;
      const roll=trap.type==="roller",end=roll?47:21;
      if(distance < -end){
        trap.done=true;
        collectCoins(2);G.score+=30;MH.Audio.sfx("coin");
        floater(p.x+6,p.y-18,"DODGE +2","#b9ffbe",10);
        continue;
      }
      if(distance>190)continue;
      G.crossing=true;
      if(!trap.age){
        MH.Audio.sfx("warn");
        trap.tip=roll?"Roller! Jump over it or DASH through":"Watch the vent • Jump or wait for green";
        toast(trap.tip);
      }
      const prev=trap.age;
      trap.age+=dt*(G.save.relaxed ? .72 : 1);
      const wait=.85;
      trap.ready=Math.min(1,trap.age/wait);
      if(trap.age<wait)continue;
      if(prev<wait)MH.Audio.sfx("launch");
      const time=trap.age-wait;
      trap.dx=roll?-29*Math.sin(time*(2.65+G.worldIndex*.23)):0;
      trap.cycle=time%3.2;
      trap.height=roll?20:Math.max(0,Math.min(1,time*8,(1.15-trap.cycle)*8,trap.cycle*8))*39;
      if(!trap.height)continue;
      const cx=trap.x+trap.dx;
      if(Math.abs(p.x+6-cx)>(roll?14:17)||p.y+p.h<trap.y-trap.height+2||p.y>=trap.y)continue;
      if(p.dash>0){
        trap.done=true;collectCoins(3);G.score+=50;
        burst(cx,trap.y-10,"#81ffed",16,65);floater(cx,trap.y-32,"DASH +3","#aaffee",10);
        MH.Audio.sfx("parry");
      }else if(p.invuln<=0){
        trap.done=true;
        hurtPlayer(1,p.x+6<cx?-1:1);
        burst(cx,trap.y-8,"#ff8d50",14,54);
      }
    }
  }

  function playerHazard() {
    let hit = false;
    rectTiles(G.player, function (tx, ty, ch) { if (hazardChar(ch)) hit = true; });
    return hit;
  }

  /* ---------- answer groups ---------- */
  function livingMembers(group) {
    return group.members.filter(function (m) { return m.alive && !m.popping; });
  }

  function nextProblem(diff,count,avoid){
    const pool=topics(),last=G.recent[G.recent.length-1];
    const other=pool.filter(t=>t!==last?.topic&&t!==avoid?.topic);
    const choices=other.length?other:pool;
    let q;
    for(let i=0;i<8;i++){
      q=MH.MathGen.forGroup(choices,diff,count);
      if(q.prompt!==avoid?.prompt&&!G.recent.some(r=>r.prompt===q.prompt))break;
    }
    G.recent.push(q);
    if(G.recent.length>5)G.recent.shift();
    return q;
  }
  function armGroup(group) {
    const alive = livingMembers(group);
    if (!alive.length) return;
    const challenge = !G.practice && ((group.id===1 && group.step===1) || (group.elite && group.step===group.steps));
    const diff = MH.clamp(G.adaptive + (challenge ? 1 : 0) + (group.step - 1),1,10);
    const fresh = alive.filter(function (m) { return !m.answerLocked; });
    if (!fresh.length) return;
    const problem = nextProblem(MH.limitMath(G.save,diff),fresh.length,group.previous);
    if(challenge)problem.reward=group.id===1 && group.step===1?"magnet":"time";
    group.problem = problem;
    fresh.forEach(function (m, i) {
      // A comparison has only three possible signs.
      if (i >= problem.groupChoices.length) { m.alive = false; return; }
      setAnswer(m, problem.groupChoices[i], problem.answer);
      m.hint = 0;
      m.group = group;
    });
  }

  function setupGroups() {
    G.groups = [];
    const foes = G.enemies.filter(function (e) { return !e.boss && !e.minion; }).sort(function (a, b) { return a.x - b.x; });
    let bucket = [];
    function flush() {
      if (!bucket.length) return;
      while (bucket.length < 3) {
        const src = bucket[bucket.length - 1];
        const kind = src.type === "flyer" ? "flyer" : (G.worldIndex >= 2 && bucket.length === 2 ? "jumper" : "walker");
        const gap = kind === "flyer" ? 52 : 38;
        const foot = Math.floor((src.homeY + 24) / 16);
        let bx = src.x + gap;
        let placed = false;
        for (let step = 1; step <= 8; step++) {
          const candidates = [src.x + gap * step, src.x - gap * step];
          let found = null;
          for (let c = 0; c < candidates.length; c++) {
            const x = candidates[c];
            const taken = bucket.some(function (m) { return Math.abs(m.x - x) < 28; });
            if (taken || x < 8 || x > G.level.pxW - 24) continue;
            if (kind !== "flyer") {
              const tx = Math.floor((x + 8) / 16);
              const below = G.level.grid[foot] && G.level.grid[foot][tx];
              if (below !== "#" && below !== "T" && below !== "=") continue;
            }
            found = x;
            break;
          }
          if (found != null) { bx = found; placed = true; break; }
        }
        if (!placed) {
          bx = MH.clamp(src.x + gap, 16, G.level.pxW - 40);
        }
        const buddy = makeEnemy(kind, bx, src.type === "flyer" ? src.y : src.homeY, 1);
        buddy.homeX = buddy.x;
        buddy.homeY = buddy.y;
        G.enemies.push(buddy);
        bucket.push(buddy);
      }
      const elite=!G.practice&&G.worldIndex>=2&&G.levelIndex===2&&G.groups.length===G.totalGroups-1;
      const group = {
        id: G.groups.length,
        members: bucket.slice(),
        elite: elite,
        steps: elite ? 2 : 1,
        step: 1,
        swap: G.worldIndex >= 2 && G.groups.length === 1,
        swapT: 4.2 + Math.random(),
        swapState: null,
        freezeT: 0,
        cleared: false,
        problem: null,
        tint: PACK_TINTS[G.groups.length % PACK_TINTS.length]
      };
      bucket.forEach(function (e) { e.group = group; });
      markArena(group);
      armGroup(group);
      G.groups.push(group);
      bucket = [];
    }
    foes.forEach(function (e) {
      if (bucket.length && (e.x - bucket[bucket.length - 1].x > 96 || bucket.length >= 4)) flush();
      bucket.push(e);
    });
    flush();
    spacePacks();
    settleFoes();
    G.groups.forEach(g=>{
      markArena(g);
      g.gateX=g.arena.right+16;
    });
    syncPackDormancy();
  }

  function markArena(group) {
    let minX = 1e9, maxX = -1e9;
    group.members.forEach(function (m) {
      minX = Math.min(minX, m.homeX != null ? m.homeX : m.x);
      maxX = Math.max(maxX, (m.homeX != null ? m.homeX : m.x) + m.w);
    });
    group.floor=standSurface(Math.floor((minX+8)/16))??240;
    group.arena = {
      left: MH.clamp(minX - 56, 8, G.level.pxW - 40),
      right: MH.clamp(maxX + 56, 40, G.level.pxW - 8)
    };
  }

  function safePackSpot(group, preferX) {
    const arena = group && group.arena;
    let x = MH.clamp(preferX, arena ? arena.left : 16, arena ? arena.right - 24 : G.level.pxW - 40);
    for (let step = 0; step < 12; step++) {
      const trial = MH.clamp(x + (step % 2 ? -1 : 1) * Math.ceil(step / 2) * 20, 16, G.level.pxW - 40);
      const probe = { x: trial, y: 180, w: 24, h: 24, type: "walker" };
      if (foeHasGround(probe) || standEnemy(probe)) return probe.x;
    }
    return x;
  }

  function respawnAnswer(old) {
    if (!old || old.boss) return;
    const group = old.group;
    if (old.minion) {
      if (!G.boss || G.boss.phase !== "answers" || !G.boss.problem) return;
      const x = safePackSpot(null, old.homeX || old.x);
      const y = groundYNear(x, 216);
      const m = makeEnemy(old.type === "flyer" ? "walker" : old.type, x, y, 1);
      m.minion = true;
      m.answer = old.answer;
      m.correct = old.correct;
      m.answerLocked = true;
      m.homeX = m.x;
      m.homeY = m.y;
      m.shielded = old.shielded;
      G.enemies.push(m);
      burst(m.x + 8, m.y + 8, "#fff8e1", 14, 70);
      return;
    }
    if (!group || group.cleared || old.answer == null) return;
    const x = safePackSpot(group, old.homeX || old.x);
    const y = old.type === "flyer" ? (old.homeY || 188) : groundYNear(x, old.homeY || 216);
    const m = makeEnemy(old.type, x, y, 1);
    m.group = group;
    m.answer = old.answer;
    m.correct = !!old.correct;
    m.answerLocked = true;
    m.homeX = m.x;
    m.homeY = m.y;
    m.dormant = !!old.dormant;
    group.members.push(m);
    G.enemies.push(m);
    burst(m.x + 8, m.y + 8, "#fff8e1", 14, 70);
  }

  function loseEnemy(e) {
    if (!e || !e.alive || e.popping || e.boss) return;
    e.alive = false;
    burst(e.x + 8, e.y + 8, "#ffe0b2", 10, 60);
    respawnAnswer(e);
  }

  function maintainPacks() {
    function repair(list, problem, group) {
      const live = list.filter(function (m) { return m.alive && !m.popping; });
      const hasCorrect = problem && live.some(function (m) { return String(m.answer) === String(problem.answer); });
      if (live.length >= 2 && (!problem || hasCorrect)) return;
      const missing = [];
      if (problem) {
        const have = {};
        live.forEach(function (m) { have[String(m.answer)] = true; });
        (problem.groupChoices || []).forEach(function (choice) {
          if (!have[String(choice)]) missing.push(String(choice));
        });
        if (!hasCorrect && missing.indexOf(String(problem.answer)) < 0) missing.unshift(String(problem.answer));
      }
      while (live.length + missing.length < 2) missing.push(problem ? String(problem.answer) : "1");
      missing.forEach(function (answer) {
        const ghost = {
          type: "walker", x: group && group.arena ? group.arena.left + 20 : 80, y: 216,
          homeX: group && group.arena ? group.arena.left + 20 : 80, homeY: 216,
          answer: answer, correct: problem && String(answer) === String(problem.answer),
          group: group, minion: !group, dormant: false, shielded: false
        };
        respawnAnswer(ghost);
        live.push(ghost);
      });
    }
    G.groups.forEach(function (g) {
      if (!g.cleared) repair(g.members, g.problem, g);
    });
    if (G.boss && G.boss.alive && G.boss.phase === "answers" && G.boss.problem) {
      repair(G.enemies.filter(function (e) { return e.minion; }), G.boss.problem, null);
    }
  }

  function foeHasGround(m) {
    if (m.type === "flyer") return true;
    const tx = MH.clamp(Math.floor((m.x + 8) / 16), 0, G.level.w - 1);
    const foot = MH.clamp(Math.floor((m.y + m.h + 1) / 16), 0, G.level.h - 1);
    const ch = G.level.grid[foot] && G.level.grid[foot][tx];
    return ch === "#" || ch === "T" || ch === "=";
  }

  function settleFoes() {
    G.enemies.forEach(function (m) {
      if (m.boss || m.minion || m.type === "flyer" || foeHasGround(m)) return;
      for (let step = 1; step <= 10; step++) {
        const options = [m.x - step * 16, m.x + step * 16];
        for (let i = 0; i < options.length; i++) {
          const x = options[i];
          if (x < 8 || x > G.level.pxW - 32) continue;
          const old = m.x;
          m.x = x;
          if (foeHasGround(m)) {
            m.homeX = m.x;
            m.prevX = m.x;
            return;
          }
          m.x = old;
        }
      }
    });
  }

  function packSpan(group) {
    let minX = 1e9, maxX = -1e9;
    group.members.forEach(function (m) {
      minX = Math.min(minX, m.x);
      maxX = Math.max(maxX, m.x + m.w);
    });
    return { minX: minX, maxX: maxX };
  }

  function standEnemy(m) {
    m.x = MH.clamp(m.x, 8, G.level.pxW - 32);
    m.homeX = m.x;
    m.prevX = m.x;
    if (m.type === "flyer") return true;
    const tx = MH.clamp(Math.floor((m.x + 8) / 16), 0, G.level.w - 1);
    const start = Math.max(1, Math.floor(m.y / 16));
    for (let y = start; y < G.level.h; y++) {
      const ch = G.level.grid[y][tx];
      if (ch === "#" || ch === "T" || ch === "=") {
        m.y = y * 16 - 24;
        m.homeY = m.y;
        return true;
      }
    }
    return false;
  }

  function spacePacks() {
    const gap = 260;
    const goal = G.items.filter(function (it) { return it.kind === "goal"; })[0];
    const limit = goal ? goal.x - 56 : G.level.pxW - 40;
    for (let i = 1; i < G.groups.length; i++) {
      const prev = packSpan(G.groups[i - 1]);
      const cur = packSpan(G.groups[i]);
      let need = prev.maxX + gap - cur.minX;
      if (need <= 0) continue;
      const last = packSpan(G.groups[G.groups.length - 1]);
      need = Math.min(need, Math.max(0, limit - last.maxX));
      if (need <= 0) continue;
      const movers = [];
      for (let j = i; j < G.groups.length; j++) {
        G.groups[j].members.forEach(function (m) { movers.push(m); });
      }
      const backup = movers.map(function (m) { return { m: m, x: m.x, y: m.y, homeX: m.homeX, homeY: m.homeY }; });
      let ok = true;
      movers.forEach(function (m) {
        m.x += need;
        if (!standEnemy(m)) ok = false;
      });
      if (!ok) {
        backup.forEach(function (b) {
          b.m.x = b.x; b.m.y = b.y; b.m.homeX = b.homeX; b.m.homeY = b.homeY; b.m.prevX = b.x;
        });
      }
    }
  }

  const PACK_TINTS = ["#ffe082", "#80d8ff", "#ff8a80", "#b9f6ca", "#ea80fc"];

  function enemyInView(e, margin) {
    if (!e || !G.cam) return false;
    margin = margin == null ? 56 : margin;
    return e.x + e.w > G.cam.x - margin && e.x < G.cam.x + MH.VIEW_W + margin
      && e.y + e.h > G.cam.y - margin && e.y < G.cam.y + MH.VIEW_H + margin;
  }

  function currentPack() {
    if(G.patrol)return null;
    if (G.pendingPacks && G.pendingPacks.length) return null;
    for (let i = 0; i < G.groups.length; i++) {
      const g = G.groups[i];
      if (!g.cleared && g.elite && g.step > 1 && livingMembers(g).length) return g;
    }
    for (let i = 0; i < G.groups.length; i++) {
      const g = G.groups[i];
      if (!g.cleared && livingMembers(g).length) return g;
    }
    return null;
  }

  function packIsActive(e) {
    if (!e || e.boss) return false;
    if (e.minion) return true;
    if (!e.group) return !e.dormant;
    return currentPack() === e.group;
  }

  function syncPackDormancy() {
    if (G.boss && G.boss.alive) {
      G.enemies.forEach(function (e) { if (!e.boss) e.dormant = false; });
      return;
    }
    const cur = currentPack();
    G.groups.forEach(function (g) {
      const active = g === cur;
      g.members.forEach(function (m) {
        const was = !!m.dormant;
        m.dormant = !g.cleared && !active;
        if (was && !m.dormant) {
          m.freezeT = Math.max(m.freezeT || 0, 0.4);
          burst(m.x + 8, m.y + 8, "#fff8e1", 8, 50);
        }
      });
    });
  }

  function bannerEntries() {
    const entries = [];
    if (G.boss && G.boss.alive && G.boss.problem) {
      const seen = G.enemies.some(function (e) {
        return e.minion && e.alive && !e.popping && e.answer != null && enemyInView(e);
      });
      if (seen) entries.push({ problem: G.boss.problem, boss: true, step: G.boss.round, steps: G.boss.maxHp, elite: true, tint: "#ffe082" });
      return entries;
    }
    const g = currentPack();
    if (!g || !g.problem) return entries;
    const visible = livingMembers(g).some(function (m) { return m.answer != null && !m.dormant && enemyInView(m,-10); });
    if (!visible) return entries;
    entries.push({
      problem: g.problem, boss: false, step: g.step, steps: g.steps, elite: g.elite,
      tint: "#ffe082", group: g
    });
    return entries;
  }

  function nearestGroup() {
    const entries = bannerEntries();
    if (entries.length) return entries[0].group || entries[0];
    if (G.boss && G.boss.alive && G.boss.problem) {
      return { problem: G.boss.problem, boss: true, step: G.boss.round, steps: G.boss.maxHp, elite: true };
    }
    let best = null, bestD = 1e9;
    G.groups.forEach(function (g) {
      if (g.cleared) return;
      const alive = livingMembers(g);
      if (!alive.length) return;
      let cx = 0;
      alive.forEach(function (m) { cx += m.x; });
      cx /= alive.length;
      const d = Math.abs(cx - G.player.x);
      if (d < bestD) { bestD = d; best = g; }
    });
    return best;
  }

  function recordStomp(correct, problem) {
    G.asked++;
    MH.recordAnswer(G.save,problem.topic,correct);
    if(G.practice)MH.writeSave(G.save);else G.dirty=true;
    if(!correct){
      problem.misses=(problem.misses||0)+1;
      if(G.streak || G.double)G.streakResetUntil=G.time+1.6;
      G.streak=0;
      G.combo=1;
      G.double=false;
      G.clearBurst=null;
      return;
    }
    G.toastT=0;
    G.streakResetUntil=0;
    G.streak=problem.misses?0:G.streak+1;
    G.combo=Math.min(3,1+Math.floor(G.streak/3));

    // Progress rewards count every solved question, including a successful retry.
    G.correct++;
    if(skin().id==="sol" && G.correct%4===0 && G.hearts<G.maxHearts)applyPower("heart");
    if(G.correct%3===0){
      G.adaptive=Math.min(10,MH.baseDiff(G.save)+1);
      if(!G.shield) applyPower("shield");
      else {G.score+=100;floater(G.player.x,G.player.y-28,"+100","#ffdc55",10);}
    }
    G.player.cooldown=0;
    G.player.invuln=Math.max(G.player.invuln,.45);
    if(problem.reward) {
      if(problem.reward==="magnet"){
        G.bonusMagnet=Math.max(G.bonusMagnet,10);
        MH.Audio.sfx("power");
        toast("Power earned! Coin magnet for 10 seconds");
      }else applyPower(problem.reward);
    }
  }

  // Prefer a step back onto the same terrace, clear of the group. Check the
  // full landing strip so a miss at the edge never aims the hero into a gap.
  function reboundX(p,e,threats,limit){
    const center=e.x+e.w/2,back=-Math.sign(p.vx||p.facing);
    const floor=standSurface(Math.floor(center/16));
    let best=p.x,cost=Infinity;
    for(const dir of [back,-back])for(let d=28;d<=136;d+=4){
      const x=center+dir*d;
      if(x<12||x+12>limit)continue;
      const left=Math.floor((x-10)/16),right=Math.floor((x+10)/16);
      const y=standSurface(left);
      if(!y || y!==standSurface(right) || (floor && (y<floor-32 || y>floor+48)))continue;
      let safe=true;
      for(let tx=left;tx<=right;tx++){
        if(!"#T".includes(tileAt(tx,y/16)) || tileAt(tx,y/16-1)!=="." ||
           tileAt(tx,y/16-2)!==".")safe=false;
      }
      if(!safe)continue;
      const space=Math.min(...threats.map(m=>Math.abs(x-m.x-m.w/2)-m.w/2-p.w/2));
      const score=Math.abs(d-56)+(dir===back?0:16)+Math.max(0,32-space)*4+(floor===y?0:20);
      if(score<cost){best=x-p.w/2;cost=score;}
    }
    return best;
  }

  function tryAgain(e,q) {
    const p=G.player;
    const row=e.minion?G.enemies.filter(m=>m.minion&&m.alive&&!m.popping):livingMembers(e.group);
    const threats=e.minion&&G.boss.y>160?[...row,G.boss]:row;
    recordStomp(false,q);
    // Answer damage is independent of combat invulnerability and equipment.
    // Charge it once at commitment, before starting the protected rebound.
    if(!G.practice){
      G.hearts--;
      p.blocked=false;p.hitT=.38;p.hitDir=-p.facing;
      shake(4);
      burst(p.x+6,p.y+5,"#ff6876",13,66);
      floater(p.x+6,p.y-31,"−1 ♥","#ff8895",13);
      MH.Audio.sfx("hurt");
    }
    q.groupChoices=MH.MathGen.retryChoices(q,row.map(m=>m.answer));
    row.forEach((m,i)=>{
      m.oldAnswer=m.answer;
      m.missedBadge=m===e;
      m.flipT=.46;
      m.answerLocked=false;
      setAnswer(m,q.groupChoices[i],q.answer);
    });
    if(!G.practice&&G.hearts<=0){killPlayer();return;}
    // One attempt per jump. No dash refill, shot cancellation or resetting
    // the enemy attack clock. The brief rebound is protected until landing.
    p.retry={from:p.x,to:reboundX(p,e,threats,e.group?.gateX??G.level.pxW),t:0};
    p.onGround=p.pound=false;
    p.coyote=p.buffer=p.jumpAnt=p.airJumps=p.drop=p.dash=p.launch=0;
    p.vx=0;p.vy=-178;
    p.invuln=Math.max(p.invuln,.25);
    e.taunt=.42;
    G.hitstop=.045;
    burst(p.x+6,p.y+16,"#ffb853",10,72);
    floater(e.x+e.w/2,e.y-22,"× "+e.oldAnswer,"#ffba82",12);
    toast(MH.feedback(q,e.oldAnswer));
    G.toastT=4.4;
    MH.Audio.sfx("shuffle");
  }

  function collectCoins(n){
    if(G.practice)return;
    G.coins+=n;G.save.wallet+=n;G.save.totals.coins+=n;
    G.dirty=true;
  }

  function awardClear(x, y) {
    const pts = Math.round(100 * G.combo * (1 + G.adaptive / 12) * (G.double ? 2 : 1));
    G.score += pts;
    const coins = 3 + (G.combo > 1 ? 2 : 0);
    collectCoins(coins);
    G.score += coins * 10;
    floater(x, y - 10, "+" + pts, "#ffe082", 11);
    floater(x + 10, y - 24, "+" + coins + " coins", "#ffd54f", 10);
  }

  function defeatPack(members){
    const points=members.map(m=>({x:m.x+m.w/2,y:m.y+m.h/2})).sort((a,b)=>a.x-b.x);
    G.clearBurst={points,t:G.t,streak:G.streak};
    members.forEach(m=>{
      popMember(m,.16);
      burst(m.x+10,m.y+8,"#ffdf66",14,92);
    });
  }

  function popMember(e, delay) {
    e.popping = true;
    e.popT = delay;
    e.telegraph = 0;
    e.swapHop = false;
  }

  function clearGroup(group, origin) {
    group.cleared = true;
    if(!G.practice){
      G.defeated++;
      G.shots=[];
      for(let y=72;y<240;y+=32)burst(group.gateX,y,"#65fff2",5,68);
      floater(group.gateX-18,145,"OPEN","#93fff5",11);
    }
    const members = group.members.filter(function (m) { return m.alive; });
    defeatPack(members);
    awardClear(origin.x, origin.y);
    revealGems(group);
    MH.Audio.sfx("correct");
    G.hitstop = 0.08;
    shake(5);
    burst(origin.x + 8, origin.y, "#ffe082", 22, 120);
    for (let i = 0; i < 8; i++) {
      G.parts.push({
        x: origin.x + 8, y: origin.y, vx: (Math.random() - 0.5) * 140, vy: -40 - Math.random() * 90,
        life: 0.55, max: 0.55, s: 3, color: i % 2 ? "#ffd54f" : "#fff8e1"
      });
    }

    G.bannerHold = { problem: group.problem, elite: group.elite, step: group.step, steps: group.steps, t: 0.85 };
    if(!G.practice&&!G.secret&&!G.boss)startPatrol();
  }

  // Patrols have their own gate and no answer data. Defeating one never
  // runs the maths, group-clear, streak or adaptive difficulty handlers.
  function startPatrol(){
    const plan=levelDef().patrols.find(v=>v.after===G.defeated);
    if(!plan)return;
    const {types,left,gateX,floor}=plan;
    const guards=types.map((type,i)=>{
      const width=(gateX-left)/types.length;
      const x=left+width*(i+.63)-11;
      const e=makeEnemy(type,x,floor-22,1);
      Object.assign(e,{guard:true,w:22,h:22,dir:-1,vx:0,vy:0,onGround:true,
        start:left+i*width+3,end:left+(i+1)*width-25,age:0,wait:1+i*.28,windup:0});
      G.enemies.push(e);
      return e;
    });
    G.patrol={...plan,guards,remaining:guards.length};
    syncPackDormancy();
    if(G.coach&&!G.lesson.guard){G.lesson.guard=true;toast("Crossed swords mean a fight. No math here!");}
  }
  function guardDown(e,stomp){
    const p=G.player,g=G.patrol;
    if(stomp){
      p.y=e.y-p.h;p.onGround=false;p.airJumps=1;p.pound=false;
      p.vy=input.jumpHeld()?-342:-265;p.cooldown=0;
    }
    popMember(e,.19);
    p.invuln=Math.max(p.invuln,.26);
    G.hitstop=.052;G.score+=50;collectCoins(2);G.coinPop=.27;
    MH.Audio.sfx(stomp?"stomp":"parry");
    burst(e.x+11,e.y+9,"#ffcf55",18,90);
    floater(e.x+9,e.y-14,"+2 coins","#ffe788",11);
    if(--g.remaining===0){
      for(let y=76;y<g.floor;y+=28)burst(g.gateX,y,"#6effdc",6,78);
      MH.Audio.sfx("checkpoint");
      G.patrol=null;
      toast("Path clear!");
    }
  }
  function updateGuard(e,dt){
    const g=G.patrol,p=G.player;
    if(!g||G.secret||p.dead)return;
    const speed=(G.save.relaxed?.73:1)*(G.slowT>0?.5:1);
    const tick=dt*speed;
    e.age+=tick;e.wait-=tick;
    const dx=p.x+6-e.x-11;
    const near=Math.abs(dx)<112&&p.x>g.left-48;
    if(e.age>.42){
      if(e.type==="charger"&&e.wait<=0&&!e.charge&&!e.windup&&near){
        e.windup=.52;e.dir=dx<0?-1:1;MH.Audio.sfx("warn");
      }
      if(e.windup){
        e.windup=Math.max(0,e.windup-tick);
        if(!e.windup){e.charge=.56;e.wait=2.1;}
      }else{
        const pace=e.charge>0?122:near?44+G.worldIndex*3:28;
        e.charge=Math.max(0,e.charge-tick);
        e.x+=pace*e.dir*tick;
        if(e.x<e.start||e.x>e.end){
          e.x=MH.clamp(e.x,e.start,e.end);e.dir=e.x===e.start?1:-1;e.charge=0;
        }
        if(e.type==="jumper"&&e.wait<=0&&e.onGround&&near){
          e.vy=-237;e.onGround=false;e.wait=1.55;
        }
      }
    }
    e.vy+=PHYS.grav*dt;
    e.y=Math.min(e.y+e.vy*dt,g.floor-e.h);
    if(e.y>=g.floor-e.h){e.vy=0;e.onGround=true;}
    if(p.retry)return;
    const stomp=(p.vy>24||p.pound)&&p.y+p.h>=e.y&&p.y+p.h<=e.y+14&&
      p.x+p.w+3>e.x&&p.x-3<e.x+e.w;
    if(stomp||p.dash>0&&MH.aabb(p,e)){guardDown(e,stomp);return;}
    if(p.invuln<=0&&MH.aabb(p,e))hurtPlayer(1,dx<0?-1:1);
  }

  function inShrine(){
    return !G.secret && G.puzzle && G.player.x>=G.puzzle.base-44 && G.player.x<=G.puzzle.door+56;
  }
  function revealGems(group){
    if(G.practice || G.secret || G.defeated!==G.vaultAfter || G.puzzle || G.boss)return;
    const diff=MH.baseDiff(G.save);
    const max=diff<=3?7:diff<=6?16:35;
    const pool=MH.shuffle(Array.from({length:max},(_,i)=>i+1)).slice(0,3);
    const product=diff>=5 && topics().includes("mul") && G.worldIndex%2===1;
    if(product)for(let i=0;i<3;i++)pool[i]=pool[i]%10+2;
    if(product&&new Set(pool).size!==3)pool.splice(0,3,...MH.shuffle([2,3,4,5,6,7,8,9]).slice(0,3));
    const target=product?pool[0]*pool[1]:pool[0]+pool[1];
    const order=G.levelIndex===2;
    const values=MH.shuffle(pool);
    const base=levelDef().shrine;
    const gems=values.map((value,i)=>({value,x:base+72+64*i}));
    G.puzzle={base,door:base+264,gems,order,target,product,picks:[],done:false,rise:0};
    toast("Vault ahead! Follow the coins →");
  }

  function chooseGem(){
    const q=G.puzzle, p=G.player;
    if(q.done){
      if(!G.vaultDone && p.y>=208 && Math.abs(p.x+6-q.door)<25){
        if(G.worldIndex===1){G.vaultRide=.96;MH.Audio.sfx("liftDown");}
        else enterSecret();
      }
      return;
    }
    const gem=q.gems.find(g=>Math.abs(p.x+6-g.x)<23);
    if(!gem || p.y<208)return;
    const v=gem.value;
    if(q.picks.includes(v)){
      if(!q.order) q.picks=[];
      return;
    }
    if(q.order){
      const left=q.gems.map(g=>g.value).filter(n=>!q.picks.includes(n));
      if(v!==Math.min(...left)){toast("Look for a smaller gem first.");return;}
    }else if(q.picks.length && (q.product?q.picks[0]*v:q.picks[0]+v)!==q.target){
      const a=q.picks[0];
      toast(a+(q.product?" × ":" + ")+v+" = "+(q.product?a*v:a+v)+". Try another pair to make "+q.target+".");
      q.picks=[];
      return;
    }
    q.picks.push(v);
    MH.Audio.sfx("gem"+q.picks.length);burst(gem.x,205,"#ffed8c",12,54);
    if(q.picks.length<(q.order?3:2))return;
    q.done=true;q.rise=.001;
    G.bonuses++;G.score+=250;
    const heal=G.hearts<G.maxHearts;
    if(heal)G.hearts++;
    else setShield(Math.max(G.shieldTime,SHIELD_SECONDS));
    MH.Audio.sfx("reveal");
    toast("+250  •  "+(heal?"Heart restored":"Shield ready")+"  •  ↓ at the vault");
    G.toastT=4;
    burst(p.x+6,211,"#ffdb52",32,98);
  }

  function flipLights(v,i){
    v.pads.forEach((a,j)=>{if(Math.abs(i-j)<=1)a.on=!a.on});
  }
  function lockText(v){
    if(v.kind===1)return "Total  "+v.pads.reduce((s,a)=>s+(a.on?a.value:0),0)+" / "+v.target;
    if(v.kind===2)return "Lights on   "+v.pads.filter(a=>a.on).length+" / 4";
    return v.pads.map(a=>a.value).join("   →   ");
  }
  function chooseDoor(){
    const p=G.player, vault=G.vault;
    if(p.x<62){exitSecret();return;}
    if(vault.kind){
      const i=vault.pads.findIndex(a=>Math.abs(a.x-p.x-6)<28);
      const a=vault.pads[i];
      if(!a||a.fixed)return;
      if(vault.kind===2)flipLights(vault,i);
      else if(vault.kind===3)a.value=a.options[(a.options.indexOf(a.value)+1)%3];
      else a.on=!a.on;
      burst(a.x,212,"#88fff4",10,35);MH.Audio.sfx("coin");
      const solved=vault.kind===1?vault.pads.reduce((s,b)=>s+(b.on?b.value:0),0)===vault.target:
        vault.pads.every(b=>vault.kind===2?b.on:b.value===b.goal);
      if(!solved)return;
    }else{
    const door=vault.doors.find(d=>Math.abs(d.x-p.x-6)<23);
    if(!door||door.tried)return;
    if(door.value!==vault.q.answer){
      door.tried=true;
      MH.recordAnswer(G.save,vault.q.topic,false);
      MH.writeSave(G.save);toast(MH.hint(vault.q));G.toastT=4;
      MH.Audio.sfx("ui");return;
    }
    MH.recordAnswer(G.save,vault.q.topic,true);
    MH.writeSave(G.save);
    }
    G.vaultDone=true;
    G.bonuses++;G.score+=300;
    G.level=parseMap(vault.room,worldDef().theme);
    G.items=G.level.items;
    G.vault=null;
    G.vaultCoins=0;
    G.vaultTotal=G.items.filter(it=>it.kind==="coin").length;
    p.dash=0;p.trail=[];
    p.x=36;p.y=224;p.vx=p.vy=0;
    burst(p.x,213,"#ffe473",34,72);
    MH.Audio.sfx("vault");
    toast("+300 • Collect all 10 for a magnet boost!");
    G.toastT=4;
  }

  function standSurface(tx) {
    tx = MH.clamp(tx, 0, G.level.w - 1);
    for (let y = G.level.h - 1; y >= 1; y--) {
      const ch = G.level.grid[y][tx];
      const above = G.level.grid[y - 1][tx];
      const solid = ch === "#" || ch === "T" || ch === "K" || ch === "=" || ch === ">" || ch === "<" || ch === "n";
      const covered = above === "#" || above === "T" || above === "K";
      if (solid && !covered) return y * 16;
    }
    return null;
  }

  function groundYNear(x, fallback) {
    const surface = standSurface(Math.floor((x + 8) / 16));
    return surface == null ? fallback : surface - 24;
  }

  function spawnChainPack(pending) {
    const members = [];
    const kinds = ["walker", "jumper", "walker"];
    for (let i = 0; i < 3; i++) {
      let x = pending.center - 36 + i * 36;
      x = MH.clamp(x, 16, G.level.pxW - 32);
      const y = groundYNear(x, pending.y);
      const e = makeEnemy(kinds[i], x, y, 1);
      e.freezeT = 0.8;
      e.homeX = e.x;
      e.homeY = e.y;
      G.enemies.push(e);
      members.push(e);
      burst(e.x + 8, e.y + 8, "#80d8ff", 12, 70);
    }
    const group = {
      id: G.groups.length,
      members: members,
      elite: true,
      gateX:pending.gateX,previous:pending.previous,
      steps: pending.steps,
      step: pending.step,
      swap: false,
      swapT: 99,
      swapState: null,
      freezeT: 0.8,
      cleared: false,
      problem: null,
      tint: PACK_TINTS[pending.step % PACK_TINTS.length]
    };
    members.forEach(function (e) { e.group = group; });
    markArena(group);
    armGroup(group);
    G.groups.push(group);
    syncPackDormancy();
    G.bannerHold = null;
    toast("New pack!  step " + group.step + "/" + group.steps);
    MH.Audio.sfx("power");
  }

  function advanceElite(group, stomped) {
    recordStomp(true, group.problem);
    if (group.step >= group.steps) {
      clearGroup(group, stomped);
      return;
    }
    defeatPack(livingMembers(group));
    G.shots=[];
    group.cleared = true;
    group.swapState = null;
    if (!G.pendingPacks) G.pendingPacks = [];
    G.pendingPacks.push({
      t: 0.85,
      step: group.step + 1,previous:group.problem,
      steps: group.steps,
      gateX:group.gateX,floor:group.floor,
      center:(group.arena.left+group.arena.right)/2-12,
      x: stomped.x,
      y: stomped.homeY || stomped.y
    });
    floater(stomped.x, stomped.y - 18, "NEXT PACK", "#80d8ff", 12);
    MH.Audio.sfx("correct");
    G.player.vy = -240;
    burst(stomped.x + 8, stomped.y, "#80d8ff", 14, 80);
    G.bannerHold = { problem: group.problem, elite: true, step: group.step, steps: group.steps, t: 0.85 };
  }

  function resolveStomp(e) {
    if (!e.alive || e.popping || e.boss || G.player.retry) return;
    G.player.vy = input.jumpHeld() || G.player.pound ? -340 : -250;
    G.player.pound = false;
    G.player.y = e.y - G.player.h;
    MH.Audio.sfx("stomp");
    if (e.minion) { resolveBossStomp(e); return; }
    const group = e.group;
    if (!group || group.cleared || !group.problem) return;
    const correct = String(e.answer) === String(group.problem.answer);
    if (correct) {
      const quick=group.advance && group.advance.age<14 && !group.problem.misses;
      if(quick){
        collectCoins(2);G.coinPop=.28;

      }
      if (group.elite && group.steps > 1) advanceElite(group, e);
      else {
        recordStomp(true, group.problem);
        clearGroup(group, e);
      }
      if(quick&&G.clearBurst)G.clearBurst.quick=true;
    } else {
      tryAgain(e,group.problem);
    }
  }

  function spawnBossMinions() {
    const b = G.boss;
    if (!b || !b.alive) return;
    G.enemies.forEach(function (e) { if (e.minion) { e.alive = false; e.popping = false; } });
    G.enemies = G.enemies.filter(function (e) { return !e.minion; });
    const diff = MH.clamp(G.adaptive + 1 + (b.maxHp - b.hp), 1, 10);
    const count = 3;
    const problem = nextProblem(MH.limitMath(G.save,diff),count,b.problem);
    if (b.round%2===0) problem.reward="time";
    b.problem = problem;
    b.phase = "answers";
    b.shoot=MH.baseDiff(G.save)<=3?3:2;
    const spots=[96,224,376].map(x=>{
      if(Math.abs(x-b.x)<48)x+=x<b.x?-52:52;
      if(Math.abs(x-G.player.x)<32)x+=x<G.player.x?-36:36;
      return MH.clamp(x,28,440);
    });
    problem.groupChoices.forEach(function (choice, i) {
      const m = makeEnemy(i === 1 && (b.bossId === "bat" || b.bossId === "wyrm") ? "jumper" : "walker", spots[i], 216, 1);
      m.minion = true;
      setAnswer(m, choice, problem.answer);
      m.freezeT = 0.55;
      m.homeX = spots[i];
      burst(m.x + 8, m.y + 8, "#ffe082", 8, 50);
      m.homeY = m.y;
      m.shielded = b.bossId === "knight" || b.bossId === "wyrm";
      G.enemies.push(m);
    });
    // Boss name and round are already visible in the HUD.
  }

  function resolveBossStomp(e) {
    const b = G.boss;
    if (!b || !b.alive || !b.problem) return;
    const correct = String(e.answer) === String(b.problem.answer);
    if(!correct){tryAgain(e,b.problem);return;}
    recordStomp(true,b.problem);
    defeatPack(G.enemies.filter(m=>m.minion&&m.alive&&!m.popping));
    G.shots=[];
    b.problem=null;
    b.phase="open";
    b.vx=b.vy=0;
    b.targetX=MH.clamp(b.x,76,410);
    G.player.invuln=Math.max(G.player.invuln,.65);
    burst(b.x+16,b.y+16,"#80feff",24,100);
    MH.Audio.sfx("correct");

  }

  function strikeBoss(b){
    if(b.phase!=="open")return;
    const p=G.player;
    p.dash=0;p.cooldown=0;p.vy=-320;p.vx=p.x<b.x?-100:100;
    p.onGround=false;p.invuln=1.2;p.airJumps=1;p.pound=false;
    b.hp--;b.round++;b.hurtFlash=.4;
    awardClear(b.x,b.y);
    MH.Audio.sfx("boss");shake(6);
    burst(b.x+16,b.y+12,"#ffe082",24,120);
    if(b.hp<=0){
      b.phase="defeat";b.defeatT=0;b.startX=b.x;b.startY=b.y;
      b.launch=b.x<90?1:b.x>390?-1:p.x<b.x?1:-1;
      p.vx=-b.launch*110;
      b.shoot=99;b.hurtFlash=0;
      G.shots=[];G.floats=[];G.toastT=0;G.clearBurst=null;
      p.invuln=0;p.pound=false;p.trail=[];
      G.score+=1000;
      MH.Audio.stopMusic();
    }else{
      b.phase="attack";b.shoot=1.1;
      b.attackT=1.8+b.pattern*.15;b.pattern++;
    }
  }

  // Keep the final blow in the arena before committing the level clear.
  function updateDefeat(b,dt){
    const p=G.player,t=b.defeatT+=dt;
    b.t+=dt;
    const u=MH.clamp((t-.12)/.69,0,1);
    b.x=b.startX+b.launch*42*u;
    b.y=b.startY+(208-b.startY)*u-4*u*(1-u)*Math.min(72,b.startY*.53);
    if(t<.81){
      if(Math.floor(t*24)!==Math.floor((t-dt)*24))burst(b.x+16,b.y+14,b.color,4,62);
    }else if(!b.broken){
      b.broken=true;
      shake(4);
      burst(b.x+16,b.y+14,b.color,36,128);
      burst(b.x+16,b.y+14,"#ffe986",32,102);
      floater(b.x-4,b.y-19,"+1000","#ffea84",13);
      MH.Audio.sfx("vault");
    }
    p.vx=MH.approach(p.vx,0,220*dt);
    p.vy=Math.min(480,p.vy+PHYS.grav*dt);
    moveActor(p,dt,{player:true});
    p.victory=p.onGround;
    G.cam.x=MH.lerp(G.cam.x,MH.clamp((b.x+p.x)/2-220,0,G.level.pxW-480),.09);
    updateFx(dt);
    if(t>=1.32){
      b.alive=false;b.phase="down";finishLevel();
    }
  }

  function useFifty() {
    const g = nearestGroup();
    if (!g || g.boss || !g.members) return false;
    const members = livingMembers(g);
    if (!members.length) return false;
    members.forEach(function (m) { m.freezeT = Math.max(m.freezeT, 3); });
    g.freezeT = Math.max(g.freezeT || 0, 3);
    return true;
  }

  function hurtPlayer(n,dir) {
    if (G.player.invuln > 0 || G.player.dead) return;
    G.dirty=true;
    const p=G.player;
    p.hitT=.38;p.blocked=!!(G.shield || p.shield);
    p.hitDir=dir??-p.facing;
    G.hitstop=p.blocked ? .045 : .075;
    if(G.shield || G.player.shield){
      spendShield();
      G.player.invuln=1.4;
      MH.Audio.sfx("break");
      burst(G.player.x+6,G.player.y,"#9bfaff",14,65);
      return;
    }
    G.player.dash=0;
    G.hearts -= n;
    G.player.invuln = !G.worldIndex&&!G.levelIndex?1.95:1.4;
    G.player.vy = -180;
    // A knockback arc is not a deliberate answer. Re-arm on landing or jump.
    p.knocked=true;
    G.player.vx = p.hitDir*115;p.onGround=false;p.airJumps=1;p.pound=false;
    shake(6);
    MH.Audio.sfx("hurt");
    burst(G.player.x + 6, G.player.y + 8, "#e85d4c", 10, 70);
    if (G.hearts <= 0) killPlayer();
  }

  function killPlayer() {
    if (G.player && G.player.dead) return;
    G.shots=[];
    const a=currentPack()?.advance;if(a){a.aim=null;a.cool=4;}
    G.lives -= 1;
    G.dirty=true;
    MH.Audio.sfx("die");
    shake(8);
    if (G.player) {
      G.player.dead = true;
      G.player.deadT = 0.9;
      G.player.vy = -240;
      G.player.vx = -G.player.facing * 40;
    }
    if (G.lives <= 0) {
      G._gameOverSoon = 0.9;
      if (G.score > G.save.totals.bestScore) G.save.totals.bestScore = G.score;
      MH.writeSave(G.save);
    }
  }

  function respawnPlayer() {
    if (G.lives <= 0) {
      G.mode = "gameover";
      MH.Audio.playMusic("title");
      input.showTouch(false);
      return;
    }
    G.hearts=G.maxHearts;
    G.player = makePlayer(G.checkpoint.x, G.checkpoint.y);
    G.player.invuln = 1.6;
    G.shield = G.player.shield;
    toast("Lives left: " + G.lives);
  }

  function guardedGate(){
    if(G.secret || G.practice || G.boss)return null;
    if(G.patrol)return G.patrol;
    return G.pendingPacks[0] || currentPack() || G.groups.find(g=>!g.cleared);
  }

  function finishLevel() {
    if(G.patrol||G.defeated<G.totalGroups||G.bridge&&!G.bridge.solved || G.mode!=="play" || G.secret || G.practice || G.boss?.alive || G.pendingPacks.length || G.groups.some(g=>!g.cleared))return;
    if(levelDef().boss && !G.boss){
      const room=parseMap(levelDef().arena,worldDef().theme);
      G.level=room;G.groups=[];G.puzzle=null;
      G.items=room.items.filter(it=>it.kind!=="star");
      G.coinTotal+=G.items.filter(it=>it.kind==="coin").length;
      G.shots=[];G.parts=[];G.floats=[];G.plats=room.plats;
      G.cam.x=0;G.cam.y=0;
      G.checkpoint=room.spawn;
      G.player=makePlayer(room.spawn.x,room.spawn.y);G.player.shield=G.shield;
      G.boss=makeBoss(room.bossSpawn,{...worldDef().boss,hp:3+Math.min(2,G.worldIndex)});
      G.dirty=true;
      G.enemies=[G.boss];
      MH.Audio.playMusic("boss");toast("Boss fight • Solve, then strike!");
      return;
    }
    const acc = G.asked ? G.correct / G.asked : 0;
    const stars=starGoals(true).filter(g=>g.done).length;
    const key = MH.levelKey(worldDef().id, G.levelIndex);
    const starBonus=MH.Adventure.starBonus(G.save,key,stars);
    G.coins+=starBonus;
    const prev = G.save.levels[key] || { stars: 0, bestScore: 0, bestTime: 9999 };
    prev.stars = Math.max(prev.stars || 0, stars);
    prev.bestScore = Math.max(prev.bestScore || 0, G.score);
    prev.bestTime = Math.min(prev.bestTime || 9999, G.time);
    prev.completed = true;
    G.save.levels[key] = prev;

    if (G.score > G.save.totals.bestScore) G.save.totals.bestScore = G.score;
    // unlock next world / skins
    if (G.levelIndex === 3) {
      G.save.worldsUnlocked = Math.max(G.save.worldsUnlocked, Math.min(5, G.worldIndex + 2));
      const unlocks = ["nia", "bram", "tess", "orion"];
      const sid = unlocks[G.worldIndex];
      if (sid && G.save.unlockedSkins.indexOf(sid) < 0) {
        G.save.unlockedSkins.push(sid);
        toast("Unlocked " + MH.skinById(sid).name + "!");
      }
    }
    MH.Checkpoints.forget(G);MH.writeSave(G.save);
    G.clear = { stars, starBonus, acc: acc, time: G.time, coins: G.collected, coinTotal: G.coinTotal, score: G.score, mathStars: G.mathStars || 0 };
    G.player.victory = true;
    for (let i = 0; i < 28; i++) burst(G.player.x + 6, G.player.y, i % 2 ? "#ffe082" : "#ff8a80", 1, 90);
    G.mode = "clear";
    MH.Audio.sfx("goal");
    MH.Audio.playMusic("win");
    input.showTouch(false);
  }

  /* ---------- update play ---------- */
  function updatePlay(dt) {
    if (G.paused) return;
    if(G.bridgeFall){
      G.bridgeFall.age+=dt;
      if(G.bridgeFall.age>1.5){
        G.bridgeFall=null;
        if(!G.player.dead){
          const p=G.player;
          p.x=G.checkpoint.x;p.y=224;p.vx=p.vy=p.dash=p.pound=p.hitT=0;
          p.invuln=1;p.onGround=true;G.cam.x=MH.clamp(p.x-90,0,G.level.pxW-480);
        }
        G.shake=0;
      }
      return;
    }
    if(G.vaultRide>0){
      G.vaultRide=Math.max(0,G.vaultRide-dt);
      if(!G.vaultRide)enterSecret();
      return;
    }
    if(G.boss?.phase==="defeat"){updateDefeat(G.boss,dt);return;}
    if (G.hitstop > 0) { G.hitstop -= dt; return; }
    if (G.fade > 0) G.fade = Math.max(0, G.fade - dt * 2.4);
    if (G.coinPop > 0) G.coinPop = Math.max(0, G.coinPop - dt);
    if (G._gameOverSoon > 0) {
      G._gameOverSoon -= dt;
      if (G.player) {
        G.player.vy += PHYS.grav * dt;
        G.player.y += G.player.vy * dt;
        G.player.deadT = G._gameOverSoon;
      }
      if (G._gameOverSoon <= 0) respawnPlayer();
      return;
    }
    if (G.player && G.player.dead) {
      G.player.deadT -= dt;
      G.player.vy += PHYS.grav * dt;
      G.player.y += G.player.vy * dt;
      G.player.x += G.player.vx * dt;
      if (G.player.deadT <= 0) respawnPlayer();
      return;
    }

    const atControls=G.machine&&G.player.x+6<G.machine.x-100;
    if(!G.secret) G.time += dt;
    if (!G.secret && !atControls && G.slowT>0 && G.boss?.phase!=="open")G.slowT-=dt;
    if (G.bannerHold) {
      G.bannerHold.t -= dt;
      if (G.bannerHold.t <= 0) G.bannerHold = null;
    }
    G.activeGroup = bannerEntries()[0] || null;
    if (G.fifty > 0 && G.activeGroup && !G.activeGroup.boss && useFifty()) G.fifty -= 1;
    G.save.totals.playSeconds += dt;
    const p = G.player;
    const wd = worldDef();
    const ice = !!wd.ice && !G.secret && !inShrine() && !G.machine&&!G.atBridge;

    const puzzle=G.puzzle;
    if(inShrine() && !puzzle.seen){
      puzzle.seen=true;
      MH.Audio.sfx("discover");
      toast(puzzle.order?"Optional vault • Pick gems low to high with ↓":"Optional vault • Pick two gems with ↓");
      for(const gem of puzzle.gems)burst(gem.x,197,"#83ffea",15,55);
    }
    if(puzzle?.done && puzzle.rise<1 && !G.secret){
      puzzle.rise=Math.min(1,puzzle.rise+dt*1.7);
      if(puzzle.rise===1)burst(puzzle.door,209,"#ffe881",32,82);
    }
    const grav = PHYS.grav * (wd.lowgrav ? 0.58 : 1);
    const jumpV = PHYS.jump * (wd.lowgrav ? 0.86 : 1);
    const spd = PHYS.max * (skin().speed || 1);
    const retry=p.retry;
    const riding=G.zone?.riding;
    const ctl = retry||riding?{}:input.down();
    const action=input.special();
    if(!G.secret&&!atControls) G.bonusMagnet=Math.max(0,G.bonusMagnet-dt);
    const ringBridge=!G.secret&&!G.boss&&G.items.find(it=>it.bridge&&!it.taken&&!it.intro&&it.x>=p.x-12&&it.x<p.x+192);
    if(ringBridge&&G.toastT<=2.2){
      ringBridge.intro=true;toast("Jump to the → ring to build a bridge");
    }else if(!G.secret&&!G.boss&&!G.practice&&G.toastT<=0&&!G.ringTip&&G.items.some(it=>it.kind==="ring"&&!it.bridge&&!it.taken&&it.x>p.x&&it.x<p.x+155)){
      G.ringTip=true;toast("Gold rings • +4 coins and another jump");
    }
    if(G.coach&&!G.secret&&!p.dead){
      const jump=input.wantTouch?"JUMP":"Space";
      const tip=(key,msg)=>{
        if(G.lesson[key])return;
        G.lesson[key]=true;toast(msg);G.toastT=2.8;
      };
      const tx=Math.floor((p.x+6)/16),ty=Math.floor((p.y+17)/16);
      const gap=Array.from({length:8},(_,i)=>tx+1+i).some(x=>G.level.grid.slice(14).every(row=>row[x]==="."));
      if(G.toastT>3||G.zone||G.patrol||inShrine()||G.defeated>=G.totalGroups){ /* Keep the current challenge visible. */ }
      else if(p.onGround&&tileAt(tx,ty)==="="&&!G.lesson.drop)
        tip("drop","Hold ↓ to drop through this platform");
      else if(gap&&!G.lesson.gap)
        tip("gap","Gaps cost a life! Jump again in midair");
      else if(!p.onGround&&p.airJumps&&p.vy<0&&p.y<190&&!G.lesson.double)tip("double","Tap "+jump+" again now for a double jump");
      else if(G.toastT<=0){
        if(!G.defeated)tip("stomp","Clear the whole group with one correct stomp");
        else if(!G.lesson.double)tip("double","Tap "+jump+" again in midair for a double jump");
        else if(G.defeated>=2&&!G.save.relaxed)tip("dash","Dash through a shot to parry it for +25");
        else if(G.defeated>=3)tip("shield","Three correct stomps earn a shield • Mind the gaps!");
      }
      if(G.defeated>=G.totalGroups){G.coach=false;G.save.learned=true;MH.writeSave(G.save)}
    }
    p.hitT=Math.max(0,(p.hitT||0)-dt);
    p.cooldown=Math.max(0,p.cooldown-dt);
    p.dash=Math.max(0,p.dash-dt);
    p.trail=p.trail.filter(s=>(s.life-=dt)>0);
    if(action.dash && !p.cooldown && !retry&&!riding){
      p.dash=.145;p.cooldown=skin().id==="nova" ? .7125 : .95;
      p.dashDir=ctl.right?1:ctl.left?-1:p.facing;
      p.pound=false;
      MH.Audio.sfx("dash");
    }

    if (input.jumpPressed()&&!riding) p.buffer = PHYS.buffer;
    if(ctl.left||ctl.right)G.lesson.moved=true;
    p.buffer -= dt;
    p.drop = Math.max(0, p.drop - dt);
    p.stride = (p.stride || 0) + Math.abs(p.vx)*dt;
    p.land = Math.max(0,(p.land || 0)-dt);
    p.skid = Math.max(0, (p.skid || 0) - dt);
    const braking=ice&&ctl.down&&p.onGround&&solidChar(tileAt(Math.floor((p.x+6)/16),Math.floor((p.y+p.h+1)/16)));
    if (ctl.down && p.onGround&&!braking) p.drop = 0.18;
    if (ctl.down && !p.onGround && !p.pound && p.vy > -40) {
      p.pound = true;
      p.vy = Math.max(p.vy, 280);
    }

    let ax = 0;
    if (ctl.left) ax -= 1;
    if (ctl.right) ax += 1;
    if (ax && p.onGround && Math.sign(p.vx) && Math.sign(p.vx) !== ax && Math.abs(p.vx) > 40) p.skid = 0.16;
    if (ax) p.facing = ax;
    const accel = p.onGround ? PHYS.accel : PHYS.air;
    if(braking)p.vx=MH.approach(p.vx,0,2600*dt);
    else if (ax) p.vx = MH.approach(p.vx, ax * spd, accel * dt);
    else p.vx = MH.approach(p.vx, 0, (p.onGround ? (ice ? PHYS.iceFric : PHYS.friction) :
      G.enemies.some(e=>e.answer!=null&&e.alive&&!e.popping&&!e.dormant&&Math.abs(e.x+e.w/2-p.x-6)<50)?1650:520) * dt);

    const foot = Math.floor((p.y + p.h + 1) / 16);
    const leftWall = solidChar(tileAt(Math.floor((p.x - 1) / 16), Math.floor((p.y + 8) / 16)));
    const rightWall = solidChar(tileAt(Math.floor((p.x + p.w + 1) / 16), Math.floor((p.y + 8) / 16)));
    p.wallDir = !p.onGround && p.vy > 0 ? (leftWall ? -1 : rightWall ? 1 : 0) : 0;
    if (p.wallDir && ((p.wallDir < 0 && ctl.left) || (p.wallDir > 0 && ctl.right))) {
      p.vy = Math.min(p.vy, 70);
    }

    if (p.onGround) { p.coyote = PHYS.coyote; p.airJumps = 1; p.pound = false; }
    else p.coyote -= dt;

    const wallJump = !retry && G.worldIndex >= 1 && p.wallDir && p.buffer > 0;
    if (p.jumpAnt > 0) {
      p.jumpAnt -= dt;
      if (p.jumpAnt <= 0) {
        p.vy = jumpV;
        G.lesson.jumped=true;
        p.onGround = false;
        p.coyote = 0;
        p.buffer = 0;
        MH.Audio.sfx("jump");
        burst(p.x + 6, p.y + 16, "#fff", 4, 30);
      }
    } else if (p.buffer > 0 && p.coyote > 0) {
      p.jumpAnt = 0.05;
    } else if (wallJump) {
      p.vy = jumpV * 0.92;
      p.vx = -p.wallDir * spd * 0.95;
      p.facing = -p.wallDir;
      p.buffer = 0;
      p.wallDir = 0;
      MH.Audio.sfx("jump");
      burst(p.x + 6, p.y + 10, "#fff", 5, 40);
    } else if (p.buffer > 0 && !p.onGround && p.airJumps > 0 && p.coyote <= 0) {
      p.vy = jumpV * 0.86;
      p.airJumps -= 1;
      if(G.coach&&!G.lesson.didJump){G.lesson.didJump=G.lesson.double=true;if(!G.secret&&G.toastT<3&&!G.toast?.includes("Gaps"))toast("Double jump!");}
      p.buffer = 0;
      p.pound = false;
      MH.Audio.sfx("jump");
      burst(p.x + 6, p.y + 12, "#ffe082", 6, 40);
    }
    p.launch=Math.max(0,(p.launch||0)-dt);
    if (!retry&&!p.launch&&!input.jumpHeld() && p.vy < 0) p.vy *= Math.pow(PHYS.cut, dt * 8);

    let localGrav = grav;
    if (wd.lowgrav) localGrav = PHYS.grav * 0.58;
    if (levelDef().lowZones) {
      levelDef().lowZones.forEach(function (z) {
        if (p.x > z.x && p.x < z.x + z.w) localGrav = PHYS.grav * 0.42;
      });
    }
    if(retry){
      retry.t+=dt;
      const u=Math.min(1,retry.t/.36);
      const x=MH.lerp(retry.from,retry.to,u*u*(3-2*u));
      p.vx=MH.clamp((x-p.x)/dt,-475,475);
      localGrav=PHYS.grav;
    }
    p.vy += localGrav * dt;
    if (p.pound) p.vy = Math.max(p.vy, 340);
    if (p.vy > (p.pound ? 560 : PHYS.fall)) p.vy = p.pound ? 560 : PHYS.fall;

    const under = tileAt(Math.floor((p.x + p.w / 2) / 16), foot);
    if (p.onGround && under === ">") p.vx += 70 * dt * 8;
    if (p.onGround && under === "<") p.vx -= 70 * dt * 8;

    if(p.dash>0){
      p.vx=p.dashDir*375;
      p.facing=p.dashDir;
      if(!p.onGround&&p.vy>0)p.vy=0;
      p.trail.push({x:p.x+6,y:p.y+8,life:.14});
    }else if(!retry&&p.cooldown>.76)p.vx=MH.clamp(p.vx,-spd,spd);
    const wasGround = p.onGround;
    if(!riding)moveActor(p, dt, { player: true });
    if(p.onGround||p.vy<-240||p.pound)p.knocked=false;
    MH.Trails.step(G,dt,ctl,action,{held:input.jumpHeld(),hurt:hurtPlayer,burst,award:trailAward,
      answer:recordStomp,crash:liftImpact});
    if(p.dead)return;
    p.x=MH.clamp(p.x,0,G.level.pxW-p.w);
    if(p.y<44){p.y=44;p.vy=Math.max(0,p.vy);}
    const gate=guardedGate();
    if(gate && p.x+p.w>=gate.gateX){
      p.x=gate.gateX-p.w;
      p.vx=Math.min(0,p.vx);
      // A guard can turn around right at the gate. Resolve a dash hit there.
      if(!gate.guards)p.dash=0;
      if(!gate.notified&&gate.guards){
        gate.notified=true;toast("Defeat every guard to open the gate.");
      }else if(!gate.notified && gate.problem){
        gate.notified=true;
        toast("← Stomp the answer to open the gate");
        MH.Audio.sfx("ui");
      }
    }
    if (p.onGround && tileAt(Math.floor((p.x + 6) / 16), Math.floor((p.y + p.h + 1) / 16)) === "n") {
      p.vy = -520;p.launch=.51;p.airJumps=1;p.coyote=0;
      p.onGround = false;
      p.pound = false;
      MH.Audio.sfx("jump");
      burst(p.x + 6, p.y + 16, "#ffcc80", 8, 50);
    }
    G.items.forEach(function (it) {
      if (it.kind === "spring" && p.vy >= 0 && MH.aabb(p, { x: it.x, y: it.y + 4, w: 16, h: 12 })) {
        p.vy = -540;
        p.y = it.y - p.h;
        p.onGround = false;
        p.pound = false;
        MH.Audio.sfx("jump");
      }
    });
    if (!wasGround && p.onGround) {
      p.land = 0.085;
      p.pound = false;
      burst(p.x + 6, p.y + 16, "#ddd", 6, 40);
    }
    if (p.onGround && Math.abs(p.vx) > 30 && ((G.t * 20) | 0) % 4 === 0) {
      burst(p.x + 6, p.y + 15, "rgba(255,255,255,0.7)", 1, 16);
    }
    p.invuln = Math.max(0, p.invuln - dt);
    if(retry){
      p.invuln=Math.max(p.invuln,.25);
      if(p.onGround||retry.t>=.82){
        p.retry=null;p.vx=0;p.airJumps=1;
        if(skin().crossOut)p.invuln=Math.max(p.invuln,.7);
      }
    }
    const bridgeResult=MH.SwitchBridge.step(G,action.select);
    if(bridgeResult!==undefined){
      recordStomp(bridgeResult,G.bridge);
      if(bridgeResult){
        collectCoins(8);G.score+=150;MH.Audio.sfx("vault");
        toast("Bridge secured! +8 coins");burst(p.x+6,p.y,"#83ffe1",20,72);
      }else{
        G.hearts--;p.blocked=false;p.hitT=.38;p.hitDir=-1;
        G.bridge=MH.SwitchBridge.create(G.bridge,G.save,G.bridge);
        MH.Audio.sfx("snapLift");MH.Audio.sfx("hurt");
        if(G.hearts<=0)killPlayer();
        return;
      }
    }
    if(G.shield&&!G.secret&&!atControls&&!G.atBridge&&!inShrine()){
      const remaining=G.shieldTime-dt;
      if(remaining<=1e-6)spendShield();
      else {G.shieldTime=remaining;p.shieldFade=Math.min(1,remaining/3);}
    }

    updateMachine(dt,action.select);
    if(inShrine()||G.crossing||G.machine||G.atBridge){
      const a=currentPack()?.advance;
      if(a){a.aim=null;a.cool=2;}
      G.shots=[];
    }
    if(action.select && p.onGround&&!G.machine&&!G.atBridge){
      if(G.vault){ chooseDoor(); return; }
      if(G.secret){
        if(Math.abs(p.x+6-392)<30 && p.y>=208){ exitSecret();return; }
      }else if(G.puzzle){
        chooseGem();
        if(G.secret||G.vaultRide)return;
      }
    }

    if (wd.ice && p.onGround && ((G.t * 2) | 0) !== G._breathTick) {
      G._breathTick = (G.t * 2) | 0;
      burst(p.x + 8, p.y + 2, "rgba(255,255,255,0.8)", 1, 12);
    }
    if (!G.secret && levelDef().lavaRise) {
      G.lavaDelay = G.lavaDelay == null ? (levelDef().lavaDelay || 6) : G.lavaDelay - dt;
      if (G.lavaDelay <= 0) {
        G.lavaY = Math.max(244,(G.lavaY ?? G.level.pxH-2)-levelDef().lavaRise*dt);
        if (p.y + p.h > G.lavaY && p.invuln <= 0) hurtPlayer(1);
      }
    }
    updateTraps(dt);
    if (playerHazard() && p.invuln <= 0) hurtPlayer(1);
    if (p.y > G.level.pxH + 20) killPlayer();

    // camera
    const look = p.facing * (42 + Math.min(28, Math.abs(p.vx) * 0.12));
    const tx = MH.clamp(p.x + p.w / 2 + look - MH.VIEW_W / 2, 0, Math.max(0, G.level.pxW - MH.VIEW_W));
    const ty = MH.clamp(p.y + p.h / 2 - MH.VIEW_H / 2 - 10, 0, Math.max(0, G.level.pxH - MH.VIEW_H));
    G.cam.x = MH.lerp(G.cam.x, tx, 1 - Math.pow(0.0008, dt));
    G.cam.y = MH.lerp(G.cam.y, ty, 1 - Math.pow(0.002, dt));
    const px = p.x + p.w / 2;
    const maxCam = Math.max(0, G.level.pxW - MH.VIEW_W);
    if (px < G.cam.x + 28) G.cam.x = Math.max(0, px - 28);
    if (px > G.cam.x + MH.VIEW_W - 28) G.cam.x = Math.min(maxCam, px - (MH.VIEW_W - 28));
    framePackCamera();

    updatePlats(dt);
    updateEnemies(dt);
    if(p.dead||G.boss?.phase==="defeat")return;
    updateGroups(dt);
    updateShots(dt);
    updateItems(dt);
    updateFx(dt);

    if (G.practice && G.mode === "play" && G.groups.length && G.groups.every(function (g) { return g.cleared; })) {
      spawnPracticeWave();
    }

  }

  function playerAirborneNear(a, b) {
    const p = G.player;
    if (!p || p.onGround) return false;
    const px = p.x + p.w / 2;
    function near(e) { return Math.abs(px - (e.x + e.w / 2)) <= 48; }
    return near(a) || near(b);
  }

  function cancelSwap(g) {
    const s = g.swapState;
    if (!s) return;
    if (s.a) { s.a.telegraph = 0; s.a.swapHop = false; }
    if (s.b) { s.b.telegraph = 0; s.b.swapHop = false; }
    g.swapState = null;
    g.swapT = 1.2;
  }

  function beginSwapHop(s) {
    s.phase = "hop";
    s.t = 0.55;
    s.aFrom = s.a.x; s.bFrom = s.b.x;
    s.aFromY = s.a.y; s.bFromY = s.b.y;
    s.a.telegraph = 0; s.b.telegraph = 0;
    s.a.swapHop = true; s.b.swapHop = true;
  }

  function finishSwapHop(g, s) {
    s.a.x = s.bFrom; s.b.x = s.aFrom;
    s.a.y = s.aFromY; s.b.y = s.bFromY;
    s.a.homeX = s.a.x; s.b.homeX = s.b.x;
    s.a.homeY = s.a.y; s.b.homeY = s.b.y;
    s.a.swapHop = false; s.b.swapHop = false;
    s.a.vy = 0; s.b.vy = 0;
    g.swapState = null;
  }

  function updateSwapGroup(g, dt) {
    if (g.cleared || !g.swap || g.freezeT > 0 || g.advance?.aim) return;
    if (currentPack() !== g || inShrine()) return;
    const alive = livingMembers(g);
    const s = g.swapState;
    if (s) {
      if (!s.a.alive || !s.b.alive || s.a.popping || s.b.popping) { cancelSwap(g); return; }
      if (s.phase === "telegraph") {
        if (playerAirborneNear(s.a, s.b)) { cancelSwap(g); return; }
        s.t -= dt;
        s.a.telegraph = s.t;
        s.b.telegraph = s.t;
        s.a.hurtFlash = 0.08;
        s.b.hurtFlash = 0.08;
        if (s.t <= 0) beginSwapHop(s);
        return;
      }
      if (s.phase === "hop") {
        s.t -= dt;
        const u = MH.clamp(1 - s.t / 0.55, 0, 1);
        const arc = Math.sin(u * Math.PI) * 26;
        s.a.x = s.aFrom + (s.bFrom - s.aFrom) * u;
        s.b.x = s.bFrom + (s.aFrom - s.bFrom) * u;
        s.a.y = s.aFromY - arc;
        s.b.y = s.bFromY - arc;
        if (s.t <= 0) finishSwapHop(g, s);
      }
      return;
    }
    g.swapT -= dt;
    if (g.swapT > 0 || alive.length < 2) return;
    let a = null, b = null, best = 24;
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const d = Math.abs(alive[i].x - alive[j].x);
        if (d > best) { best = d; a = alive[i]; b = alive[j]; }
      }
    }
    if (!a || !b) { g.swapT = 1.5; return; }
    if (playerAirborneNear(a, b)) { g.swapT = 0.25; return; }
    g.swapState = { a: a, b: b, phase: "telegraph", t: 0.75 };
    g.swapT = 5.4;
    a.telegraph = 0.75;
    b.telegraph = 0.75;
  }

  function updateGroups(dt) {
    if (G.pendingPacks && G.pendingPacks.length) {
      G.pendingPacks.forEach(function (p) { p.t -= dt; });
      const ready = G.pendingPacks.filter(function (p) { return p.t <= 0; });
      G.pendingPacks = G.pendingPacks.filter(function (p) { return p.t > 0; });
      ready.forEach(spawnChainPack);
    }
    syncPackDormancy();
    G.enemies.forEach(function (e) {
      if (!e.alive || e.boss || e.popping || e.guard) return;
      if (e.y > G.level.pxH + 8) loseEnemy(e);
      else {
        let lava = false;
        rectTiles(e, function (tx, ty, ch) { if (ch === "~") lava = true; });
        if (lava) loseEnemy(e);
      }
    });
    maintainPacks();
    G.groups.forEach(function (g) {
      if (g.freezeT > 0) g.freezeT -= dt;
      updateSwapGroup(g, dt);
    });
    G.enemies.forEach(function (e) {
      if (e.hint > 0) e.hint -= dt;
      if (e.taunt > 0) e.taunt -= dt;
      if (e.flipT > 0) e.flipT -= dt;
      if (e.freezeT > 0) e.freezeT -= dt;
      if (e.telegraph > 0 && !(e.group && e.group.swapState)) e.telegraph = 0;
      if (!e.popping) return;
      e.popT -= dt;
      if (e.popT <= 0) {
        e.alive = false;
        e.popping = false;
        burst(e.x + 8, e.y + 6, "#fff", 12, 90);
      }
    });
  }

  function updatePlats(dt) {
    G.plats.forEach(function (p) {
      if (p.gone) return;
      p.t += dt;
      const prevx = p.x, prevy = p.y;
      if(p.rail){
        MH.Trails.car(p,G.player,dt);
      }else if (p.fall) {
        const rider = G.player && G.player.onGround && G.player.x + G.player.w > p.x && G.player.x < p.x + p.w && Math.abs((G.player.y + G.player.h) - p.y) < 3;
        if (rider) p.fallT += dt;
        if (p.fallT > 0.45) p.y += 90 * dt;
        if (p.y > G.level.pxH + 20) p.gone = true;
      } else if (p.axis === "x") p.x = p.ox + Math.sin(p.t * p.spd / 28) * p.range;
      else p.y = p.oy + Math.sin(p.t * p.spd / 28) * p.range;
      p.dx = p.x - prevx;
      p.dy = p.y - prevy;
    });
  }

  function updateFacing(e, dt) {
    if (!e || e.boss) return;
    const p = G.player;
    if (e.type === "flyer") {
      const motion = Math.cos(e.t * 1.15 + (e.id || 0) * 0.35);
      if (Math.abs(motion) > 0.12) e.dir = motion > 0 ? 1 : -1;
      e.vx = motion * 50;
    } else if (e.type === "jumper" && Math.abs(e.vx) > 8) {
      e.dir = e.vx > 0 ? 1 : -1;
    } else if (e.type === "shooter" && p) {
      e.dir = p.x >= e.x ? 1 : -1;
    }
  }

  // March only on the flat approach to the active question. Keep the
  // original arena fixed for the gate, gem puzzle and subsequent elite waves.
  function advancePack(dt){
    if(G.practice||G.boss||G.secret||G.save.relaxed)return null;
    const learning=G.coach&&!G.defeated&&(!G.lesson.jumped||!G.lesson.moved);
    if(G.crossing)return {group:currentPack(),grace:true};
    const g=currentPack();
    if(!g || g.swapState || g.freezeT>0 || inShrine())return null;
    const row=livingMembers(g).sort((a,b)=>a.x-b.x);
    if(!row.length)return null;
    if(!g.advance && !row.every(e=>enemyInView(e,-4))){
      if(row.some(e=>enemyInView(e,-10)))g.waiting=(g.waiting||0)+dt;
      if(!(g.waiting>2))return null;
    }
    const p=G.player;
    const lead=row[0],tail=row[row.length-1];
    if(!g.advance)g.advance={age:0,cool:0,aim:null};
    const a=g.advance;
    a.age+=dt;
    const grace=a.age<(learning?2.4:1.25);
    if(!row.some(e=>enemyInView(e,-5))){a.aim=null;a.cool=2;a.age=Math.max(0,a.age-dt);return {group:g,grace:true};}
    const left=lead.x-p.x-p.w,right=p.x-tail.x-tail.w;
    const dir=left>=0?-1:right>=0?1:0;
    let travel=grace?0:Math.min((learning?10:16+G.worldIndex*2)*dt,Math.max(0,Math.max(left,right)-(learning?68:24)));
    if(dir===0 || a.aim)travel=0;
    if(dir>0)travel=Math.min(travel,Math.max(0,g.gateX-12-tail.x-tail.w));
    if(dir<0)travel=Math.min(travel,Math.max(0,lead.x-Math.max(12,g.arena.left-136)));
    if(travel){
      const edge=dir<0?lead.x-travel:tail.x+tail.w+travel;
      const tx=Math.floor(edge/16);
      const floor=g.floor/16;
      if(!"#T".includes(tileAt(tx,floor))||tileAt(tx,floor-1)!=="."||solidChar(tileAt(tx,floor-2)))travel=0;
    }
    for(const e of row){
      e.x+=dir*travel;e.homeX=e.x;
      if(dir)e.dir=dir;
      e.vx=0;
    }
    // One telegraphed shot per pack. Lock the aim so a late jump still works.
    a.cool=Math.max(0,a.cool-dt);
    if(a.aim){
      const v=a.aim;
      if(!v.enemy.alive || !enemyInView(v.enemy,0) || p.dead){
        a.aim=null;a.cool=2;
      }else if((v.remaining-=dt)<=0){
        const d=Math.max(1,Math.hypot(v.tx-v.x,v.ty-v.y)),speed=116+G.worldIndex*8;
        G.shots.push({pulse:true,x:v.x-5,y:v.y-5,w:10,h:10,
          vx:(v.tx-v.x)*speed/d,vy:(v.ty-v.y)*speed/d,color:"#ff9855",life:d/speed+.8});
        burst(v.x,v.y,"#ffbc49",9,45);MH.Audio.sfx("launch");
        a.aim=null;a.cool=4.8-G.worldIndex*.35;
      }
    }else if(!grace && !a.cool && !G.shots.length && p.invuln<=0 && !p.dead &&
      (learning?a.age>=14:a.age>=9 || (a.age>=5.5 && Math.max(left,right)<76))){
      const enemy=row.filter(e=>enemyInView(e,-5))
        .sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x))[0];
      if(enemy){
        const x=enemy.x+enemy.w/2,y=enemy.y+enemy.h*.6;
        const tx=p.x+6,ty=p.y+9;
        if(!clearAim(x,y,tx,ty))a.cool=.3;
        else if(Math.hypot(tx-x,ty-y)>14){
          const duration=1.55-G.worldIndex*.1;
          a.aim={enemy,x,y,tx,ty,duration,remaining:duration};
          MH.Audio.sfx("warn");
        }
      }
    }
    return {group:g,grace};
  }

  function updateEnemies(dt) {
    const p = G.player;
    const slow = (G.slowT > 0 ? 0.45 : 1) * (G.save.relaxed ? 0.78 : 1);
    const march=advancePack(dt*slow);
    G.enemies.forEach(function (e) {
      if (!e.alive || e.popping) return;
      e.hurtFlash = Math.max(0, e.hurtFlash - dt);
      e.t += dt * slow;
      if(e.guard){updateGuard(e,dt);return;}
      if (e.boss) { updateBoss(e, e.phase==="open"?dt:dt*slow); }
      else if (e.dormant || (inShrine() && e.group)) {
        e.vx = 0;
      }
      else if (e.freezeT > 0 || e.swapHop || e.telegraph > 0) {
        e.vx = 0;
      }
      else if(march && e.group===march.group){
        if(e.type==="flyer")e.y=e.homeY+Math.sin(e.t*2.1+e.id)*6;
        else{
          if(!march.grace&&!e.group.advance.aim&&e.type==="jumper"&&e.onGround&&e.t>1.6&&
            (p.onGround||Math.abs(e.x-p.x)>70)){e.vy=-198;e.t=0;}
          e.vy+=PHYS.grav*dt;moveActor(e,dt,{turn:true});
        }
      }
      else if (e.type === "walker" || e.type === "armored") {
        e.vx = e.dir * (e.type === "armored" ? 22 : 30) * slow;
        e.vy += PHYS.grav * dt;
        moveActor(e, dt, { turn: true });
        // turn at edges
        const footX = e.dir > 0 ? e.x + e.w + 1 : e.x - 1;
        const below = tileAt(Math.floor(footX / 16), Math.floor((e.y + e.h + 2) / 16));
        if (e.onGround && below === "." ) e.dir *= -1;
      } else if (e.type === "jumper") {
        e.vy += PHYS.grav * dt;
        if (e.onGround && e.t > 1.05) { e.vy = -230; e.vx = 0; e.t = 0; }
        if (e.onGround) e.vx = MH.approach(e.vx, ((e.homeX || e.x) - e.x) * 2, 180 * dt);
        moveActor(e, dt, {});
        const jFoot = e.dir > 0 ? e.x + e.w + 1 : e.x - 1;
        const jBelow = tileAt(Math.floor(jFoot / 16), Math.floor((e.y + e.h + 2) / 16));
        if (e.onGround && (jBelow === "." || jBelow === "~")) e.vx = 0;
      } else if (e.type === "flyer") {
        e.x = e.homeX + Math.sin(e.t * 1.15 + (e.id || 0) * 0.35) * 10;
        e.y = e.homeY + Math.sin(e.t * 2.1 + (e.id || 0)) * 6;
        const floor = standSurface(Math.floor((e.x + 12) / 16));
        if (floor != null) {
          if (e.y + e.h > floor - 10) e.y = floor - 10 - e.h;
          if (e.y < floor - 78) e.y = floor - 78;
        }
      } else if (e.type === "shooter" && !e.group && !G.practice) {
        e.shoot -= dt;
        if (e.shoot <= 0) {
          e.shoot = 2.1;
          const dir = p.x > e.x ? 1 : -1;
          G.shots.push({ x: e.x + 6, y: e.y + 4, w: 6, h: 6, vx: dir * 70, vy: 0, color: "#ff7043", life: 3 });
        }
      } else if (e.type === "charger") {
        const dist = Math.abs(p.x - e.x);
        if (dist < 90 && e.onGround) e.charge = 0.5;
        if (e.charge > 0) { e.charge -= dt; e.dir = p.x > e.x ? 1 : -1; e.vx = e.dir * 90; }
        else e.vx = e.dir * 24;
        e.vy += PHYS.grav * dt;
        moveActor(e, dt, { turn: e.charge <= 0 });
        const cFoot = e.dir > 0 ? e.x + e.w + 1 : e.x - 1;
        const cBelow = tileAt(Math.floor(cFoot / 16), Math.floor((e.y + e.h + 2) / 16));
        if (e.onGround && (cBelow === "." || cBelow === "~" || cBelow === "^")) { e.dir *= -1; e.charge = 0; }
      }
      if (e.group && e.group.arena && e.type !== "flyer" && !e.group.advance) {
        if (e.x < e.group.arena.left) { e.x = e.group.arena.left; e.dir = 1; e.vx = Math.abs(e.vx); }
        if (e.x + e.w > e.group.arena.right) { e.x = e.group.arena.right - e.w; e.dir = -1; e.vx = -Math.abs(e.vx); }
      }

      if (!e.boss && !e.group?.advance) updateFacing(e, dt);
      if (!e.alive || e.popping) return;
      if (p.dead || p.retry || e.dormant || (inShrine() && e.group)) return;
      const overlap=MH.aabb(p,e);
      // A descending boot can catch a corner. Side contact still uses the body.
      const landing=!p.knocked&&!e.boss&&(p.vy>20||p.pound)&&p.y+p.h>e.y&&
        p.y+p.h<=e.y+e.h*.62&&p.x+p.w+6>e.x&&p.x-6<e.x+e.w;
      if(!overlap&&!landing)return;
      if(e.boss && e.phase==="open"){
        if(p.dash>0 || (p.vy>0 && p.y+p.h<=e.y+20))strikeBoss(e);
        return;
      }
      if (landing) resolveStomp(e);
      else if (e.freezeT > 0 || e.swapHop) return;
      else if (p.invuln <= 0) hurtPlayer(1,p.x<e.x?-1:1);
    });
    separatePackMembers();
  }

  function separatePackMembers() {
    function nudge(m, dx) {
      const old = m.x;
      m.x = MH.clamp(m.x + dx, 8, G.level.pxW - 32);
      if (m.type !== "flyer" && !foeHasGround(m)) {
        m.x = old;
        return;
      }
      if (m.type === "flyer") m.homeX += m.x - old;
    }
    function separate(list) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i], b = list[j];
          if (!a.alive || !b.alive || a.popping || b.popping || a.dormant || b.dormant) continue;
          const d = (b.x + b.w / 2) - (a.x + a.w / 2);
          const gap = 48;
          if (Math.abs(d) >= gap) continue;
          const push = (gap - Math.abs(d || 0.01)) * 0.5;
          const dir = d >= 0 ? 1 : -1;
          nudge(a, -dir * push);
          nudge(b, dir * push);
        }
      }
    }
    G.groups.forEach(function (g) { separate(g.members); });
    separate(G.enemies.filter(function (e) { return e.minion; }));
  }

  function updateBoss(b, dt) {
    const p = G.player;
    if(b.phase==="open"){
      b.x=MH.approach(b.x,b.targetX,120*dt);
      b.y=MH.approach(b.y,208,260*dt);
      return;
    }
    b.attackT -= dt;
    if (b.phase === "answers") {
      // Boss keeps pressure on while minions carry the answers.
      if (b.bossId === "bat" || b.bossId === "wyrm") {
        b.x = MH.clamp(b.x + Math.sin(b.t * 1.6) * 30 * dt, 24, G.level.pxW - 56);
        b.y = 64 + Math.sin(b.t * 2.2) * 16;
      }
      b.shoot = (b.shoot == null ? 1.4 : b.shoot) - dt;
      if (b.shoot <= 0) {
        b.shoot = Math.max(1, (MH.baseDiff(G.save)<=3?2.6:1.95) - b.pattern * 0.12);
        const dir = p.x > b.x ? 1 : -1;
        G.shots.push({ x: b.x + 12, y: b.y + 14, w: 6, h: 6, vx: dir * (70 + b.pattern * 8), vy: b.pattern > 1 ? 20 : 0, color: "#ff7043", life: 2.6 });
      }
      return;
    }
    if (b.phase === "attack") {
      const dir = p.x > b.x ? 1 : -1;
      if (b.shoot == null) b.shoot = 1.1;
      b.shoot -= dt;
      if (b.bossId === "sprout") {
        b.vy += PHYS.grav * dt;
        b.vx = dir * 34;
        if (b.onGround && b.shoot <= 0.2) b.vy = -250;
        moveActor(b, dt, {});
        if (b.shoot <= 0) {
          b.shoot = 1.25;
          G.shots.push({ x: b.x + 12, y: b.y + 8, w: 7, h: 7, vx: dir * 70, vy: -120, color: "#aed581", life: 2.6 });
          G.shots.push({ x: b.x + 12, y: b.y + 8, w: 7, h: 7, vx: dir * 110, vy: -70, color: "#aed581", life: 2.6 });
        }
      } else if (b.bossId === "yeti") {
        b.vy += PHYS.grav * dt;
        b.vx = dir * (b.pattern % 2 ? 78 : 46);
        moveActor(b, dt, {});
        if (b.shoot <= 0) {
          b.shoot = 1.35;
          G.shots.push({ x: b.x + 12, y: b.y + 18, w: 8, h: 6, vx: dir * 100, vy: 0, color: "#81d4fa", life: 2.8 });
          if (b.pattern > 0) G.shots.push({ x: p.x, y: 40, w: 7, h: 10, vx: 0, vy: 90, color: "#e1f5fe", life: 2.2 });
        }
      } else if (b.bossId === "knight") {
        b.vy += PHYS.grav * dt;
        b.vx = dir * 64;
        moveActor(b, dt, {});
        if (b.shoot <= 0) {
          b.shoot = 1.05;
          G.shots.push({ x: b.x + 12, y: b.y + 14, w: 8, h: 6, vx: dir * 120, vy: 0, color: "#ff7043", life: 2.4 });
          G.shots.push({ x: MH.clamp(p.x, 24, G.level.pxW - 24), y: 228, delay:.85, w: 8, h: 12, vx: 0, vy: -150, color: "#ffab40", life: 1.6 });
        }
      } else if (b.bossId === "bat") {
        b.x += Math.sin(b.t * 1.7) * 52 * dt + dir * 16 * dt;
        b.y = 62 + Math.sin(b.t * 2.4) * 28;
        b.x = MH.clamp(b.x, 24, G.level.pxW - 56);
        if (b.shoot <= 0) {
          b.shoot = 1.05;
          G.shots.push({ x: b.x + 12, y: b.y + 20, w: 6, h: 8, vx: 0, vy: 95, color: "#ce93d8", life: 2.8 });
          G.shots.push({ x: b.x + 4, y: b.y + 16, w: 6, h: 6, vx: -40, vy: 70, color: "#b39ddb", life: 2.4 });
          G.shots.push({ x: b.x + 20, y: b.y + 16, w: 6, h: 6, vx: 40, vy: 70, color: "#b39ddb", life: 2.4 });
        }
      } else {
        b.x += Math.sin(b.t * 1.15) * 46 * dt + dir * 22 * dt;
        b.y = 58 + Math.sin(b.t * 1.8) * 30;
        b.x = MH.clamp(b.x, 24, G.level.pxW - 56);
        if (b.shoot <= 0) {
          b.shoot = 0.95;
          const ang = b.t * 3;
          G.shots.push({ x: b.x + 12, y: b.y + 12, w: 7, h: 7, vx: Math.cos(ang) * 90, vy: Math.sin(ang) * 70, color: "#80d8ff", life: 2.5 });
          G.shots.push({ x: b.x + 12, y: b.y + 12, w: 7, h: 7, vx: Math.cos(ang + 2.1) * 90, vy: Math.sin(ang + 2.1) * 70, color: "#ea80fc", life: 2.5 });
        }
      }
      if (b.attackT <= 0) spawnBossMinions();
    }
  }

  function blockedShot(s){
    let hit=false;
    rectTiles(s,(_,ty,ch)=>{
      if(solidChar(ch)||(ch==="="&&s.y<ty*16+9))hit=true;
    });
    return hit||G.plats.some(p=>!p.gone&&MH.aabb(s,p));
  }
  function clearAim(x,y,tx,ty){
    const steps=Math.max(1,Math.ceil(Math.hypot(tx-x,ty-y)/4));
    const box={w:10,h:10};
    for(let i=0;i<=steps;i++){
      box.x=x-5+(tx-x)*i/steps;box.y=y-5+(ty-y)*i/steps;
      if(blockedShot(box))return false;
    }
    return true;
  }

  function updateShots(dt) {
    const p = G.player;
    if(G.slowT>0)dt*=.55;
    G.shots.forEach(function (s) {
      if(s.delay>0){s.delay-=dt;return;}
      // Small substeps keep even fast projectiles from crossing a thin ledge.
      const steps=Math.max(1,Math.ceil(Math.hypot(s.vx,s.vy)*dt/3));
      for(let i=0;i<=steps;i++){
        if(i){s.x+=s.vx*dt/steps;s.y+=s.vy*dt/steps;}
        if(blockedShot(s)){
          burst(s.x+s.w/2,s.y+s.h/2,s.color,6,38);
          s.life=0;return;
        }
      }
      s.life-=dt;
      if (s.vy !== 0 && s.color === "#ff7043") s.vy += 40 * dt;
      if (p.dash>0 && MH.aabb(p,s)){
        p.invuln=Math.max(p.invuln,.85);p.dash=0;p.vx=-p.dashDir*65;p.vy=-128;p.onGround=false;p.airJumps=1;
        s.life=0; G.score+=25; burst(s.x,s.y,"#80edff",8,65);
        floater(s.x,s.y,"PARRY +25","#adffff",10); MH.Audio.sfx("parry");
      } else if (MH.aabb(p, s) && p.invuln <= 0) { s.life = 0; hurtPlayer(1,Math.sign(s.vx)||-p.facing); }
    });
    G.shots = G.shots.filter(function (s) { return s.life > 0 && s.y < G.level.pxH + 20; });
  }

  function liftImpact(){
    const p=G.player;
    G.hearts--;p.blocked=false;p.hitT=.38;p.hitDir=-1;p.land=.16;
    shake(6);MH.Audio.sfx("hurt");
    burst(p.x+6,p.y+15,"#ff8365",23,104);
    floater(p.x+6,p.y-24,"−1 ♥","#ff8f98",14);
    if(G.hearts<=0)killPlayer();
  }
  function trailAward(x,y,n){
    collectCoins(n);G.score+=n*15;MH.Audio.sfx("parry");
    floater(x,y,"+"+n+" coins","#ffe675",11);
  }
  function updateItems(dt) {
    const p = G.player;
    const magnet = G.bonusMagnet>0 || !!skin().magnet || !!G.magnet;
    G.items.forEach(function (it) {
      if (it.taken) return;
      if (it.rise > 0) { it.rise -= dt; it.y -= 30 * dt; }
      if (it.kind === "coin" && magnet) {
        const dx = p.x - it.x, dy = p.y - it.y;
        const d = Math.hypot(dx, dy);
        const reach = G.bonusMagnet>0 ? 136 : G.magnet && !skin().magnet ? 92 : 48;
        const sealed=G.zone?.type==="hoist"&&!G.zone.open&&it.x>=G.zone.x+144;
        if (d < reach && d > 1 && !sealed) {
          const travel=Math.min(d,(G.bonusMagnet>0?280:G.magnet?120:70)*dt);
          it.x+=dx/d*travel;it.y+=dy/d*travel;
        }
      }
      // Allow a little horizontal leeway when landing on a vault shelf.
      const pad=G.secret?9:3;
      const pickup=it.kind==="coin" ? {x:it.x-pad,y:it.y,w:it.w+2*pad,h:it.h+7} : it;
      if(it.kind==="check"){
        if(it.on || p.dead || p.y>240 || p.x+p.w<it.x || p.x>it.x+32 || it.x<G.checkpoint.x)return;
      }else if(it.kind==="goal"){
        if(p.dead||p.y>240||p.x+p.w<it.x)return;
      }else if(it.kind==="ring"){
        if(Math.hypot(p.x+6-it.x-8,p.y+8-it.y-8)>20)return;
      }else if (!MH.aabb(p, pickup)) return;
      if(it.kind==="ring"){
        it.taken=true;p.airJumps=1;p.cooldown=0;collectCoins(4);G.score+=40;
        MH.Trails.ring(G,it,{award:trailAward,floater});
        burst(it.x+8,it.y+8,"#ffe878",22,66);MH.Audio.sfx("checkpoint");
        floater(it.x+8,it.y-8,"+4  •  AIR JUMP","#ffe682",9);
        if(it.bridge){
          const {x,y,width}=it.bridge;
          for(let j=0;j<width;j++){
            G.level.grid[y][x+j]="=";
            burst((x+j)*16+8,y*16,"#83fff2",5,32);
          }
          toast("Bridge open!  •  Jump again in midair");
        }
      } else if (it.kind === "coin") {
        it.taken = true; if (!G.secret) G.collected++; collectCoins(1); G.score += 10; G.coinPop = 0.28;
        if(G.secret && ++G.vaultCoins===G.vaultTotal){
          G.score+=150;
          G.bonusMagnet=Math.max(G.bonusMagnet,12);
          toast("Perfect vault! +150 • 12s magnet on return");
          burst(p.x, p.y,"#ffec84",36,90);
          MH.Audio.sfx("vault");
        }else MH.Audio.sfx("coin");
        burst(it.x + 8, it.y + 8, "#ffd54f", 8, 50);
      } else if (it.kind === "star") {
        it.taken = true; G.mathStars = (G.mathStars || 0) + 1; G.score += 150;collectCoins(5);
        MH.Audio.sfx("power"); burst(it.x + 8, it.y + 8, "#ffe082", 10, 60);
        floater(it.x, it.y - 6, "DIAMOND  +5", "#79ffff", 10);
        toast(G.mathStars===1?"Find one more blue diamond for a star":G.mathStars===2?"Two diamonds! Star earned at the finish":"All three diamonds found!");
      } else if (it.kind === "heart") {
        it.taken = true; G.hearts = Math.min(G.maxHearts, G.hearts + 1);
        MH.Audio.sfx("power"); floater(it.x, it.y, "+♥", "#ff6b8a");
      } else if (it.kind === "check") {
        if (!it.on) { it.on = true; G.checkpoint = { x: it.x, y: it.y - 2 };G.dirty=true; MH.Audio.sfx("checkpoint"); if(it.machine||G.toastT<=0)toast("Checkpoint saved!"); }
      } else if (it.kind === "goal") {
        finishLevel();

      } else if (it.kind === "power") {
        it.taken = true;
        applyPower(it.power);
      }
    });
  }

  function applyPower(id) {
    MH.Audio.sfx("power");
    if (id === "shield") { setShield(Math.max(G.shieldTime,SHIELD_SECONDS)); toast("Shield • "+Math.ceil(G.shieldTime)+" seconds"); }
    else if (id === "time") { G.slowT = Math.max(G.slowT,5); toast("Focus!"); }
    else if (id === "magnet" || id === "fifty") { G.magnet = true; toast("Magnet coins"); }
    else if (id === "heart") { G.hearts = Math.min(G.maxHearts, G.hearts + 1); toast("Heart restored"); }
    else if (id === "star" || id === "double") { G.double=true;toast("Double points until a wrong stomp"); }
    floater(G.player.x, G.player.y - 6, (MH.POWERS[id] || {}).name || id, "#fff");
  }

  function updateFx(dt) {
    G.parts.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; });
    G.parts = G.parts.filter(function (p) { return p.life > 0; });
    G.floats.forEach(function (f) { f.y -= 18 * dt; f.life -= dt; });
    G.floats = G.floats.filter(function (f) { return f.life > 0; });
    G.shake = Math.max(0, G.shake - dt * 18);
  }

  /* ---------- practice ---------- */
  function startPractice() {
    G.asked = 0; G.correct = 0; G.streak = 0; G.adaptive = MH.baseDiff(G.save);
    G._keepPractice = true;
    loadLevel(0, 0, false);
    G.practice = true;
    spawnPracticeWave();
    toast("Practice: stomp the right answer");
  }
  function spawnPracticeWave() {
    G.enemies = G.enemies.filter(function (e) { return e.boss; });
    G.groups = [];
    const kinds = ["walker", "jumper", "walker"];
    kinds.forEach(function (kind, i) {
      const e = makeEnemy(kind, 140 + i * 40, 216, 1);
      G.enemies.push(e);
    });
    setupGroups();
    syncPackDormancy();
  }

  /* ---------- drawing ---------- */
  function drawChallenges(c){
    const gold="#ffdd59", ink="#121432", teal="#7fffee";
    const px=G.player.x+6;
    function label(x,y,s,color,size=10){
      c.font="bold "+size+"px Trebuchet MS, sans-serif";
      c.textAlign="center";c.lineWidth=2.6;c.strokeStyle=ink;
      c.strokeText(s,x,y);c.fillStyle=color;c.fillText(s,x,y);
    }
    function door(x,value,tried){
      const near=Math.abs(px-x)<23;
      const trim=tried?"#899eba":near?"white":gold;
      c.save();c.translate(x,240);
      for(const [r,col] of [[22,ink],[20,trim],[17,"#954b39"],[15,ink],[13,tried?"#323445":"#483492"]]){
        c.beginPath();c.arc(0,-27,r,Math.PI,2*Math.PI);
        c.lineTo(r,0);c.lineTo(-r,0);c.fillStyle=col;c.fill();
      }
      for(const dir of [-1,1])for(let j=0;j<3;j++){
        c.fillStyle=trim;c.fillRect(dir*18-3,-j*10-4,6,2);
      }
      c.fillStyle=trim;c.fillRect(-22,-3,44,3);
      label(0,near?-33:-22,value,trim,String(value).length>=4?9:13);
      if(tried)label(0,-8,"×","#ff999e",12);
      else if(near)label(0,-54,value==="BACK"?"↓ RETURN":"↓ ENTER",gold);
      for(let i=0;i<5&&!tried;i++){
        const f=(G.t*.55+i*.2)%1;
        c.fillStyle=teal;c.fillRect(Math.sin(i*7+x+G.t)*10,-4-f*12,1.4,1.4);
      }
      c.restore();
    }
    c.save();
    if(G.vault){
      if(G.vault.kind){
        const v=G.vault;
        c.fillStyle=ink;c.fillRect(105,149,273,5);
        v.pads.forEach(a=>{
          const near=Math.abs(a.x-px)<28;
          const color=a.fixed?gold:a.on?teal:v.kind===3?"#ffacec":"#acc1ea";
          c.save();c.translate(a.x,152);
          if(a.on){c.shadowColor=teal;c.shadowBlur=16}
          c.fillStyle=ink;MH.Draw.roundRect(c,-27,-21,54,42,9);c.fill();
          c.lineWidth=near?3:1.5;c.strokeStyle=near?"white":color;c.stroke();
          label(0,5,v.kind===2?(a.on?"ON":"OFF"):a.value,color,15);
          c.shadowBlur=0;
          if(!a.fixed){
            label(0,36,near?"▼ PRESS":"▼",near?gold:color,10);
            c.fillStyle=ink;c.fillRect(-22,82,44,6);
            c.fillStyle=near?gold:color;c.fillRect(-19,a.on?82:78,38,a.on?4:8);
          }else label(0,36,"FIXED",gold,9);
          c.restore();
        });
      }else G.vault.doors.forEach(d=>door(d.x,d.value,d.tried));
      label(39,193,"↓ EXIT",gold);
    }else if(G.secret){
      door(392,"BACK",false);
    }else{

      const q=G.puzzle;
      if(q && !G.vaultDone){
        const x=q.door;
        c.save();
        const glow=c.createRadialGradient(x,207,3,x,207,68);
        glow.addColorStop(0,q.done?"#ffc440ad":"#67ffe36b");glow.addColorStop(1,"#542ec400");
        c.fillStyle=glow;c.fillRect(x-68,139,136,101);
        for(const gem of q.gems){
          const done=q.picks.includes(gem.value);
          for(const [dy,w,col] of [[14,24,ink],[12,20,"#564579"],[5,26,ink],[4,22,done?gold:teal]]){
            c.fillStyle=col;c.fillRect(gem.x-w/2,240-dy,w,dy);
          }
          c.fillStyle=done?gold:"#e7ffff";
          for(let j=0;j<4;j++)c.fillRect(gem.x-1,217-((G.t*19+j*7)%22),2,2);
        }
        if(!q.done){
          label(x,166,"VAULT",gold,11);
          const count=q.order?3:2;
          for(let i=0;i<count;i++){
            c.fillStyle=i<q.picks.length?"#74ffcf":"#526397";c.beginPath();
            c.arc(x+14*(i-(count-1)/2),181,4,0,Math.PI*2);c.fill();
          }
          for(const [dy,w,col] of [[16,52,ink],[14,48,"#575580"],[6,56,ink],[4,52,gold]]){
            c.fillStyle=col;c.fillRect(x-w/2,240-dy,w,dy);
          }
          label(x,212,"◆",teal,20);
        }else{
          c.beginPath();c.rect(x-42,140,84,100);c.clip();
          c.translate(0,60*Math.pow(1-q.rise,2));
          door(x,"VAULT",false);
        }
        c.restore();
      }
      if(q&&!q.done)q.gems.forEach(({x,value},i)=>{
        const picked=q.picks.includes(value);
        const near=Math.abs(px-x)<23;
        const y=186+Math.sin(G.t*3+i)*2;
        c.save();c.translate(x,y);
        c.beginPath();c.moveTo(-16,-5);c.lineTo(-9,-14);c.lineTo(9,-14);c.lineTo(16,-5);
        c.lineTo(10,9);c.lineTo(0,16);c.lineTo(-10,9);c.closePath();
        c.fillStyle=picked?"#ffb624":"#1698cf";c.fill();
        c.lineWidth=3;c.strokeStyle=ink;c.stroke();
        c.lineWidth=1.3;c.strokeStyle=near?"white":picked?gold:teal;c.stroke();
        c.fillStyle=picked?"#fff889":teal;c.fillRect(-8,-12,15,2);
        label(0,4,String(value),"white",13);
        if(near||picked)label(0,-20,picked?"✓":"↓ PICK",gold);
        c.restore();
      });
    }
    const b=G.boss;
    if(b?.alive && b.phase!=="defeat"){
      const x=b.x+16,y=b.y+15;
      if(b.phase==="open"){
        label(x,b.y-9+Math.sin(G.t*6)*2,"▼",gold,15);
        for(let i=0;i<3;i++)MH.Draw.star(c,x+Math.cos(G.t*4+i*2.1)*18,b.y-5+Math.sin(G.t*4+i*2.1)*4,3,true);
      }else{
        c.beginPath();c.arc(x,y,26,0,Math.PI*2);
        c.fillStyle="#6e86ff33";c.fill();c.lineWidth=1.5;c.strokeStyle="#92eaff";c.stroke();
      }
    }
    const p=G.player;
    for(const s of p.trail){
      c.globalAlpha=s.life*5;
      c.fillStyle="#74faff";c.fillRect(s.x-5,s.y-8,11,2);c.fillRect(s.x-6,s.y-3,14,2);
      c.fillStyle="#fff";c.fillRect(s.x-3,s.y+2,9,1);
    }
    c.restore();
  }

  function drawWarning(c,v){
    const f=1-v.remaining/v.duration;
    c.save();
    c.lineWidth=2;c.setLineDash([5,5]);c.lineDashOffset=-f*32;
    c.strokeStyle="#ff7b35";c.beginPath();c.moveTo(v.x,v.y);c.lineTo(v.tx,v.ty);c.stroke();
    c.setLineDash([]);
    for(const [x,y,r] of [[v.tx,v.ty,10],[v.x,v.y,15]]){
      c.strokeStyle="#621e42";c.lineWidth=4;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();
      c.strokeStyle="#ffd34c";c.lineWidth=2;c.beginPath();c.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*(x===v.x?f:1));c.stroke();
    }
    c.translate(v.x,v.y-37);c.beginPath();c.arc(0,0,9+Math.sin(f*22),0,Math.PI*2);
    c.fillStyle="#ce3525";c.fill();c.strokeStyle="#fff1a2";c.stroke();
    c.fillStyle="white";c.textAlign="center";c.font="bold 14px Trebuchet MS";c.fillText("!",0,5);
    c.restore();
  }

  function drawGate(c,x,floor){
    c.save();c.translate(x,0);
    const light=c.createLinearGradient(-9,0,9,0);
    light.addColorStop(0,"#5c33ff00");light.addColorStop(.5,"#a277ffb0");light.addColorStop(1,"#5c33ff00");
    c.fillStyle=light;c.fillRect(-9,0,18,floor);
    c.fillStyle="#ffe4ff";c.fillRect(-1,0,2,floor);
    c.fillStyle="#bd99ff";
    for(let y=floor-1-(G.t*35)%24;y>0;y-=24){
      c.beginPath();c.moveTo(0,y-5);c.lineTo(4,y);c.lineTo(0,y+5);c.lineTo(-4,y);c.fill();
    }
    const y=144+2*Math.sin(G.t*3);
    c.fillStyle="#221342";c.strokeStyle="#ffe178";c.lineWidth=1.6;
    c.beginPath();c.arc(0,y,13,0,2*Math.PI);c.fill();c.stroke();
    c.beginPath();c.arc(0,y-2,4,Math.PI,2*Math.PI);c.stroke();
    c.fillStyle="#ffe178";c.fillRect(-6,y-2,12,9);c.fillStyle="#331949";c.fillRect(-1,y,2,4);
    c.restore();
  }

  function drawTreasury(c){
    c.save();
    const wash=c.createLinearGradient(0,0,0,240);
    wash.addColorStop(0,"#100b35ee");wash.addColorStop(.65,"#25104da0");wash.addColorStop(1,"#170c38de");
    c.fillStyle=wash;c.fillRect(0,0,480,270);
    for(const x of [120,236,352]){
      for(const [r,col] of [[58,"#201438"],[55,"#72536a"],[53,"#36234b"],[48,"#180f37"],[46,"#33275880"]]){
        c.fillStyle=col;c.beginPath();c.arc(x,136,r,Math.PI,2*Math.PI);
        c.lineTo(x+r,240);c.lineTo(x-r,240);c.fill();
      }
      for(const dir of [-1,1]){
        c.fillStyle="#b78858";c.fillRect(x+dir*52-7,135,14,3);
        c.fillStyle="#604065";c.fillRect(x+dir*52-7,138,14,5);
      }
      const glow=c.createRadialGradient(x,177,1,x,177,58);
      glow.addColorStop(0,"#ffb63750");glow.addColorStop(1,"#ffb63700");
      c.fillStyle=glow;c.fillRect(x-58,119,116,116);
    }
    for(let i=0;i<50;i++){
      const x=22+(i*137)%436, y=240-((i*47+G.t*14)%175);
      c.globalAlpha=.46+.42*Math.sin(i+G.t*3);
      c.fillStyle="#ffde85";c.fillRect(x,y,1.6,1.6);
    }
    c.restore();
  }

  // Match the boot collision envelope, using only position and movement.
  // Neither the problem nor the answer key participates in the reticle.
  function landingMarker(c,enemies){
    const p=G.player;
    if(!p||p.onGround||p.dead||p.retry||p.knocked||G.secret)return null;
    const x=p.x+p.w/2,y=p.y+p.h;
    let target=null,top=Infinity;
    for(const e of enemies){
      if(e.answer==null||e.popping||e.dormant||e.flipT>0||e.swapHop||e.y<y-5||e.y>=top)continue;
      if(p.x+p.w+6<=e.x||p.x-6>=e.x+e.w)continue;
      top=e.y;target=e;
    }
    if(!target)return null;
    for(let j=y+1;j<top;j+=4){
      const ch=tileAt(Math.floor(x/16),Math.floor(j/16));
      if(solidChar(ch)||ch==="="&&!p.drop)return null;
    }
    if(G.plats.some(l=>!l.gone&&x>=l.x&&x<=l.x+l.w&&l.y>y&&l.y<top))return null;
    c.save();
    const tx=target.x+target.w/2;
    for(const [width,col] of [[4,"#10193c"],[2,"#8af4ff"]]){
      c.strokeStyle=col;c.lineWidth=width;c.beginPath();
      c.ellipse(tx,top+target.h*.48,18,16,0,0,Math.PI*2);c.stroke();
      if(top-y>17){
        c.beginPath();c.moveTo(x-5,top-15);c.lineTo(x,top-10);c.lineTo(x+5,top-15);c.stroke();
      }
    }
    c.setLineDash([3,4]);c.lineWidth=1.7;c.strokeStyle="#9dffff";
    if(top-y>25){c.beginPath();c.moveTo(x,y+4);c.lineTo(x,top-15);c.stroke();}
    c.restore();return target;
  }
  function drawWorld() {
    const theme = G.level.theme;
    wctx.clearRect(0, 0, MH.VIEW_W, MH.VIEW_H);
    MH.Draw.background(wctx, theme, G.cam.x, G.cam.y, G.t, MH.VIEW_W, MH.VIEW_H);
    if(G.secret) drawTreasury(wctx);
    const ox = -Math.round(G.cam.x) + (G.shake ? (Math.random() * G.shake - G.shake / 2) : 0);
    const oy = -Math.round(G.cam.y) + (G.shake ? (Math.random() * G.shake - G.shake / 2) : 0);
    wctx.save();
    wctx.translate(ox, oy);
    if(theme==="cave")MH.Draw.cavern(wctx,G.level.grid,G.cam.x);
    const x0 = Math.floor(G.cam.x / 16) - 1, x1 = x0 + 34;
    const y0 = Math.floor(G.cam.y / 16) - 1, y1 = y0 + 20;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if(G.bridge&&!G.secret&&!G.boss&&y>=15&&x*16>=G.bridge.edge&&x*16<G.bridge.end)continue;
        const ch = tileAt(x, y);
        if(theme==="cave"&&(ch==="#"||ch==="T"))continue;
        if (ch !== "." && ch!=="K") {
          MH.Draw.tile(wctx, theme, ch, x * 16, y * 16, G.t, {
            bottom: !solidChar(tileAt(x,y+1)),
            top: y>0 && !solidChar(tileAt(x, y - 1)),
            left: tileAt(x - 1, y) === "." || tileAt(x - 1, y) === "^",
            right: tileAt(x + 1, y) === "." || tileAt(x + 1, y) === "^"
          });
        }
      }
    }
    MH.Trails.draw(wctx,G);
    MH.SwitchBridge.draw(wctx,G);
    G.plats.forEach(function (p) { if (!p.gone) MH.Draw.platform(wctx, theme, p); });
    if (!G.secret && G.lavaY != null) MH.Draw.lavaBand(wctx, G.lavaY, G.level.pxW, G.level.pxH, G.t);
    for(const it of G.items){
      if(it.x<G.cam.x-(it.bridge?180:150)||it.x>G.cam.x+510)continue;
      if(it.kind==="ring")MH.Draw.ring(wctx,it,G.t);
      else if(!it.taken)MH.Draw.item(wctx,it,G.t);
    }
    G.enemies.forEach(function (e) { if (e.alive && e.boss && !e.broken) MH.Draw.enemy(wctx, e, G.t, theme, G.player); });
    if(!G.secret&&!G.boss)for(const h of G.machines){
      if(h.x>G.cam.x-110&&h.x<G.cam.x+800)MH.Machines.draw(wctx,h,G.player,G.t);
    }
    if(!G.secret&&!G.boss)for(const trap of G.traps){
      if(!trap.done&&trap.x>G.cam.x-60&&trap.x<G.cam.x+540)MH.Draw.trap(wctx,trap,G.t,theme);
    }
    const labeled = G.enemies.filter(function (e) { return e.alive && !e.boss && e.x > G.cam.x - 60 && e.x < G.cam.x + 510; }).sort(function (a, b) { return a.x - b.x; });
    labeled.forEach(function (e) {
      if (e.popping) {
        wctx.globalAlpha = 0.85;
        MH.Draw.enemy(wctx, e, G.t, theme, G.player);
        wctx.globalAlpha = 1;
        wctx.strokeStyle = "#fff59d";
        wctx.lineWidth = 2;
        wctx.beginPath();
        wctx.arc(e.x + e.w / 2, e.y + e.h / 2, 12 + (0.2 - Math.max(0, e.popT)) * 40, 0, Math.PI * 2);
        wctx.stroke();
      } else {
        const ox = e.x;
        if (e.telegraph > 0) e.x += Math.sin(G.t * 32) * 2;
        MH.Draw.enemy(wctx, e, G.t, theme, G.player);
        e.x = ox;
      }

    });
    const gate=guardedGate();
    if(gate && gate.gateX<G.cam.x+496 && gate.gateX>G.cam.x-16)drawGate(wctx,gate.gateX,gate.floor??240);
    drawChallenges(wctx);
    const chain=G.clearBurst;
    if(chain && G.t-chain.t<.8 && chain.points.length){
      const age=G.t-chain.t,pts=chain.points,c=wctx;
      c.save();
      c.globalAlpha=Math.min(1,(.8-age)*3);
      if(age<.34){
        c.lineJoin="round";
        c.beginPath();
        for(const pt of pts)c.lineTo(pt.x,pt.y);
        c.lineWidth=5;c.strokeStyle="#ff9537";c.stroke();
        c.lineWidth=2;c.strokeStyle="#fffcc0";c.stroke();
      }
      const x=MH.clamp((pts[0].x+pts[pts.length-1].x)/2,G.cam.x+119,G.cam.x+361);
      const y=Math.max(97,Math.min(...pts.map(p=>p.y))-62-age*19);
      c.font="900 13px Trebuchet MS";c.textAlign="center";
      const label=chain.streak>=2?"COMBO!  "+chain.streak+" IN A ROW":chain.streak?"CORRECT!":"GOT IT!";
      const msg=label+(chain.quick?"  •  +2 coins":"");
      c.strokeStyle="#301844";c.lineWidth=4;c.strokeText(msg,x,y,230);
      c.fillStyle=chain.streak>=2?"#ffef74":"#93fff5";c.fillText(msg,x,y,230);c.restore();
    }
    const occupied=[];
    for(const e of labeled)if(e.guard&&!e.popping)MH.Draw.guardMark(wctx,e.x+11,e.y-12,G.t,e.windup);
    const aimed=landingMarker(wctx,labeled);
    if(aimed)MH.Draw.answer(wctx,aimed,occupied,G.save.answers,true);
    labeled.forEach(e=>{if(e!==aimed)MH.Draw.answer(wctx,e,occupied,G.save.answers)});
    const tell=currentPack()?.advance?.aim;
    if(tell && !G.secret)drawWarning(wctx,tell);
    G.shots.forEach(s=>{
      if(s.delay>0){
        const x=s.x+4;
        wctx.save();wctx.translate(x,238);
        wctx.fillStyle="#ff5025";wctx.fillRect(-13,-3,26,3);
        wctx.fillStyle="#ffef88";wctx.fillRect(-13,-3,26*(1-s.delay/.85),3);
        wctx.font="bold 16px sans-serif";wctx.textAlign="center";
        wctx.strokeStyle="#421831";wctx.lineWidth=3;
        const y=-32+Math.sin(G.t*20)*2;
        wctx.strokeText("!",0,y);wctx.fillText("!",0,y);wctx.restore();return;
      }
      if(!s.pulse){MH.Draw.projectile(wctx,s);return;}
      const x=s.x+5,y=s.y+5;
      wctx.save();wctx.translate(x,y);wctx.rotate(Math.atan2(s.vy,s.vx));
      for(const [r,col] of [[8,"#531d4b"],[6,"#ff4726"],[4,"#ffdd52"],[2,"white"]]){
        wctx.fillStyle=col;wctx.beginPath();wctx.moveTo(-r*2.5,0);
        wctx.arc(0,0,r,-Math.PI/2,Math.PI/2);wctx.fill();
      }
      wctx.restore();
    });
    if(G.bridgeFall){
      const t=G.bridgeFall.age;
      MH.Draw.player(wctx,{...G.player,x:G.bridge.edge+Math.min(25,70*t),y:224+160*t*t,hitT:Math.max(0,.38-t)},skin(),G.t);
    }else if(G.vaultRide>0)MH.Trails.descend(wctx,G,skin());
    else if (G.player && G.mode !== "title") MH.Draw.player(wctx, G.player, skin(), G.t);
    G.parts.forEach(function (p) { MH.Draw.particle(wctx, p); });
    G.floats.forEach(function (f) {
      wctx.globalAlpha = MH.clamp(f.life / 0.9, 0, 1);
      wctx.fillStyle = f.color;
      wctx.font = "bold " + (f.size || 8) + "px Trebuchet MS";
      wctx.lineWidth = 3;
      wctx.strokeStyle = "#1a120c";
      wctx.strokeText(f.text, f.x, f.y);
      wctx.fillText(f.text, f.x, f.y);
      wctx.globalAlpha = 1;
    });
    wctx.restore();
  }

  function questionState(){
    const q=G.puzzle,nearGems=inShrine()&&!q.done;
    const bonus=!!(G.machine||G.secret||inShrine());
    if(input.wantTouch && G.mode==="play"){
      dashButton.classList.toggle("charging",G.player.cooldown>0);
      const lift=G.zone?.type==="hoist"&&!G.zone.open&&!G.zone.riding;
      const ride=lift&&G.zone.mask&&MH.Trails.aboard(G.zone,G.player);
      const use=ride?"RIDE":bonus||G.atBridge||lift?"USE":G.worldIndex===2&&G.player.onGround&&solidChar(tileAt(Math.floor((G.player.x+6)/16),Math.floor((G.player.y+17)/16)))?"BRAKE":"▼";
      if(useButton.textContent!==use){
        useButton.textContent=use;
        useButton.classList.toggle("use",use!=="▼");
        useButton.setAttribute("aria-label",use==="RIDE"?"Test counterweight and ride":use==="USE"?"Use switch or door":use==="BRAKE"?"Brake":"Drop or ground pound");
      }
    }
    let ag=bonus||G.crossing?null:bannerEntries()[0];
    if(!bonus&&G.zone)ag=MH.Trails.info(G);
    if(G.patrol&&!G.secret&&!bonus){
      const n=G.patrol.remaining;
      ag={label:"FIGHT",problem:{lines:[n+(n===1?" guard left":" guards left"),"Stomp or dash!"]}};
    }
    if(G.atBridge)ag=G.bridgeFall?{label:"DROP",problem:{lines:["Bridge fell!  −1 heart",G.bridgeFall.msg]}}:MH.SwitchBridge.question(G.bridge);
    else if(G.machine)ag={label:G.machine.type==="swing"?"PATTERN":"PADS",problem:MH.Machines.question(G.machine)};
    else if(G.vault?.kind)ag={label:["","WEIGH","LIGHT","DIAL"][G.vault.kind],problem:{prompt:lockText(G.vault)}};
    else if(G.vault) ag={label:"DOOR",problem:G.vault.q};
    else if(G.secret) ag={label:"VAULT",problem:{prompt:G.vaultCoins+" / "+G.vaultTotal+" coins  •  ↓ Back"}};
    else if(nearGems){
      const s=q.order?"Low → high  "+q.picks.length+"/3":(q.picks[0]||"?")+(q.product?" × ? = ":" + ? = ")+q.target;
      ag={label:"↓ GEMS",problem:{prompt:s}};
    }else if(G.boss?.alive&&!ag){
      ag=G.boss.phase==="defeat"?null:G.boss.phase==="open"?{label:"OPEN",problem:{prompt:"Stomp or dash!"}}:{label:"DEFEND",problem:{prompt:"Dodge the shots"}};
    }
    const liftTip=G.zone?.type==="hoist"&&!G.zone.open&&!G.zone.riding?MH.Trails.liftHint(G.zone,G.player):"";
    return {ag,bonus,liftTip};
  }

  function drawHud() {
    const c=wctx, D=MH.Draw, gold="#ffdc55", ink="#111535";
    c.save();
    c.textBaseline="middle";
    function plate(x,y,w,h,accent){
      D.roundRect(c,x,y+1.5,w,h,5);
      c.fillStyle=ink;c.fill();
      D.roundRect(c,x,y,w,h,5);
      c.fillStyle="#182951f5";c.fill();
      c.strokeStyle=ink;c.lineWidth=1.8;c.stroke();
      D.roundRect(c,x+1,y+1,w-2,h-2,4);
      c.strokeStyle=accent||"#5774ac";c.lineWidth=1;c.stroke();
    }
    function text(msg,x,y,size,color,limit,align="center"){
      c.font="bold "+size+"px Trebuchet MS, sans-serif";
      c.textAlign=align;c.fillStyle=color||"white";
      c.fillText(msg,x,y,limit);
    }
    plate(7,6,107,32);
    for(let i=0;i<G.maxHearts;i++){
      const lost=G.player.hitT>0&&!G.player.blocked&&i===G.hearts;
      D.heart(c,17+13*i,lost?20:22,lost?1.5:1.12,i<G.hearts||lost&&G.player.hitT>.22);
    }
    text("×"+G.lives,57,22,10,"white",17);
    c.save();c.translate(76,22);
    const scale=.85+(G.coinPop||0)*.65;
    c.scale(scale,scale);D.gold(c,0,0,0);c.restore();
    text(G.coins,86,22,10,gold,24,"left");
    const powers=[G.double&&"×2 pts",G.slowT>0&&"Focus",G.bonusMagnet>0?"Magnet "+Math.ceil(G.bonusMagnet)+"s":G.magnet&&"Magnet"].filter(Boolean);
    if(G.shield){
      const cyan=G.shieldTime<=3?"#ffcb68":"#89fff5";
      plate(7,42,107,15,cyan);
      text((G.reserveShield?"2× ":"")+"Shield "+Math.ceil(G.shieldTime)+"s",39,50,9,cyan,57);
      c.fillStyle="#435478";c.fillRect(70,48,37,4);
      c.fillStyle=cyan;c.fillRect(70,48,37*G.shieldTime/G.shieldMax,4);
    }
    if(powers.length){
      const y=G.shield?61:42;
      plate(7,y,107,15);text(powers.join("   "),60,y+8,9,gold,98);
    }
    const boss=G.boss&&G.boss.alive;
    plate(366,6,73,32);
    text(G.practice?"Practice":boss?G.boss.name:"Groups",402.5,15,9,"#afd6ff",63);
    text(G.practice?G.correct:boss?G.boss.hp+" / "+G.boss.maxHp+" HP":G.defeated+" / "+G.totalGroups,402.5,28,12,"white",62);
    plate(444,6,29,32,gold);
    c.fillStyle=gold;c.fillRect(452,14,4,16);c.fillRect(461,14,4,16);
    if(G.streak>=2||G.time<G.streakResetUntil){
      const color=!G.streak?"#ffc698":G.combo>1?gold:"#90fff1";
      plate(366,42,107,15,color);
      text(!G.streak?"Streak reset":"Streak "+G.streak+(G.combo>1?"    ×"+G.combo+" points":""),419,50,9,color,97);
    }
    if(!input.wantTouch&&G.player.cooldown>0)text("Charging dash",418,67,9,"white",94);
    const {ag,bonus,liftTip}=questionState();
    if(ag){
      const [lead,prompt]=MH.MathGen.lines(ag.problem);
      const label=ag.label||(ag.boss?"BOSS  "+ag.step+"/"+ag.steps:ag.elite?"ELITE  "+ag.step+"/"+ag.steps:"STOMP");
      const risk=!ag.label&&!G.practice;
      const chip=bonus||G.practice?"#79ffda":gold;
      plate(133,6,214,32,chip);
      D.roundRect(c,138,11,46,22,3);
      c.fillStyle=chip;c.fill();
      text(label,161,22.5-(risk||bonus||G.practice?4.5:0),8,ink,42);
      if(risk){
        text("Miss −1",156,27,7.4,"#73233b",30);
        D.heart(c,175,28,.88,true);
      }else if(bonus||G.practice)text(G.practice?"PRACTICE":"BONUS",161,27,7,ink,41);
      let size=lead?ag.problem.story?10.5:13:16;
      do{ c.font="bold "+size+"px Trebuchet MS, sans-serif"; }
      while(c.measureText(prompt).width>149 && --size>10);
      if(lead)text(lead,264,14.5,ag.problem.story?10:9.5,"#a9e8ff",152);
      text(prompt,264,lead?28:22.5,size,"white",152);
      const pace=ag.group?.advance;
      if(pace&&pace.age<14&&!G.save.relaxed&&!ag.problem.misses){
        c.fillStyle=gold;c.fillRect(139,36,202*(1-pace.age/14),2);
      }
      if(ag.problem.reward){
        plate(194,42,92,15);text(ag.problem.reward==="time"?"Win Focus":"Win Magnet",240,50,9,gold,120);
      }
    }
    if(liftTip||G.machine||G.atBridge){
      const hint=liftTip||(G.bridgeFall?"Try the new switches":G.atBridge?MH.SwitchBridge.hint(G.bridge,G.player):MH.Machines.hint(G.machine,G.player.x+6-G.machine.x));
      const y=liftTip?248:43;
      plate(130,y,220,17,"#8fffe4");
      text(hint,240,y+9,9.5,"#d5fff7",210);
    }else if(!G.secret&&currentPack()?.advance?.aim){
      plate(170,62,140,18,"#ff8046");
      text("JUMP OR DASH!",240,71,10,"#ffdf68",128);
    }else if(G.vault?.tip){
      plate(107,63,266,20,gold);text(G.vault.tip,240,73,10,"white",256);
    }else if(G.toastT>0){
      c.globalAlpha=Math.min(1,G.toastT*4);
      const toastY=G.boss?(G.boss.y<92?109:62):ag?.group?62:248;
      plate(127,toastY,226,18,gold);
      text(G.toast,240,toastY+9.5,9,"white",217);
    }
    c.restore();
  }

  function btn(x, y, w, h, label, hot) {
    MH.Draw.panel(wctx, x, y, w, h, hot ? "#e85d4c" : "#243656", hot ? "#ffe082" : "rgba(255,224,130,0.45)");
    wctx.fillStyle = "#fff";
    wctx.font = "bold 10px Trebuchet MS";
    wctx.textAlign = "center";
    wctx.fillText(label, x + w / 2, y + h / 2 + 3);
    wctx.textAlign = "left";
    return { x: x, y: y, w: w, h: h };
  }
  function hit(r, m) { return m && m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h; }

  const canStart=(w,l)=>adventure.canStart(save,w,l);
  const nextStage=()=>adventure.next(save);
  const tower=MH.Tower.create(save,skin,(result)=>{
    G.mode="map";G._btns=[];
    MH.Audio.playMusic("title");
    if(result){
      G.score=result.score;G.lives=result.lives;G.hearts=result.hp;
      G.shield=false;G.shieldTime=G.slowT=G.fifty=0;G.double=false;
      advance(G.mapSel.w,G.mapSel.l);
    }
  });
  const home=MH.home(save,index=>{
    G.menu=index;
    activateTitle();
    home.hidden=true;
  });
  function showHome(){
    home.hidden=false;home.refreshSound();home.refreshHero();
  }
  function pauseGame(){
    if(G.mode==="tower"){tower.pause();return;}
    if(G.mode!=="play") return;
    G.mode="pause";
    G.restartConfirm=false;MH.Checkpoints.capture(G);
    G.paused=true;
    G.menu=0;
    input.showTouch(false);
  }
  window.addEventListener("blur",pauseGame);
  window.addEventListener("pagehide",()=>MH.Checkpoints.capture(G));
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pauseGame()});

  function drawMap(){
    const D=MH.Draw,c=wctx,worlds=MH.Levels.WORLDS;
    const {w,l}=G.mapSel, world=worlds[w], locked=w>=G.save.worldsUnlocked;
    const path=adventure.routes[w],stage=path[l],blocked=!canStart(w,l);
    const gold="#ffe269", ink="#111a3e", sea="#86faff";
    const heights=[[159,108,151,99],[115,159,101,154,99],[163,119,94,144],[148,103,156,106,153],[151,97,158,108]][w];
    const step=280/(path.length-1),start=158;
    c.save();
    D.background(c,world.theme,0,0,G.t,480,272);
    c.fillStyle="#080f312d";c.fillRect(0,0,480,272);
    function title(s,x,y,size,color="white",limit=120){
      c.font="bold "+size+"px Trebuchet MS";c.textAlign="center";
      c.lineWidth=2;c.strokeStyle=ink;c.strokeText(s,x,y,limit);
      c.fillStyle=color;c.fillText(s,x,y,limit);
    }
    c.fillStyle="#0b1335eb";c.fillRect(0,0,117,272);
    title("WORLD MAP",58,22,13,gold);
    G._btns=[];
    worlds.forEach((v,i)=>{
      const y=33+40*i,here=i===w;
      D.panel(c,6,y,105,35,here?"#314986":"#18254e",here?gold:"#475c8c");
      title(v.name,58,y+14,10,here?gold:"white",98);
      title(i>=save.worldsUnlocked?"Locked":"★  "+adventure.earned(save,i)+" / "+adventure.routes[i].length*3,58,y+26,8,here?sea:"#bbc9ef");
      G._btns.push({x:6,y,w:105,h:35,wi:i});
    });
    title(world.name,219,26,17,gold,184);
    D.panel(c,340,8,127,24,ink,"#738bc4");
    title(locked?"World "+(w+1)+"   •   Locked":path.filter(v=>save.levels[v.key]?.completed).length+" of "+path.length+" stages clear",404,24,10,sea);
    c.lineCap="round";
    for(const [width,color] of [[6,ink],[3,gold]]){
      c.beginPath();c.moveTo(start,heights[0]);
      heights.slice(1).forEach((y,i)=>{
        const x=start+i*step;
        c.bezierCurveTo(x+step*.53,heights[i],x+step*.47,y,x+step,y);
      });
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    path.forEach((lv,i)=>{
      const x=start+i*step,y=heights[i],hot=i===l,open=canStart(w,i);
      const st=save.levels[lv.key]?.stars||0;
      for(let dx=-24;dx<24;dx+=16)D.terrain(c,world.theme,"T",x+dx,y+10,G.t,{left:dx===-24,right:dx===8,bottom:true});
      c.beginPath();c.arc(x,y,14,0,Math.PI*2);c.fillStyle=hot?"#ed593a":st?"#0a928a":ink;c.fill();
      c.lineWidth=2;c.strokeStyle=hot?gold:open?"white":"#afb8dc";c.stroke();
      title(!open?"LOCK":lv.boss?"B":String(i+1),x,y+4,open?12:8);
      if(lv.boss)D.enemy(c,{boss:true,x:x-16,y:y-49,w:32,h:32,t:G.t},G.t,world.theme,{x:0});
      else if(lv.kind)adventure.landmark(c,x,y-31,lv.kind,G.t);
      else if(hot)D.player(c,{x:x-6,y:y-32,facing:1,vx:0,onGround:true},skin(),G.t);
      for(let j=0;j<3;j++)D.star(c,x+12*(j-1),y+20,5,j<st);
      D.panel(c,x-step*.47,y+28,step*.94,15,ink,hot?gold:"#526599");
      title(lv.name,x,y+39,9,lv.kind?gold:"white",step*.89);
      G._btns.push({x:x-step/2+1,y:y-47,w:step-2,h:91,wi:w,li:i});
    });
    D.panel(c,124,218,348,45,"#111a3eef","#6c87c4");
    const lockHint=locked?"Beat "+worlds[w-1].boss.name+" to unlock "+world.name:"Clear "+path[adventure.firstOpen(save,w)].name+" first";
    const resume=save.runs?.[stage.key]||stage.kind&&save[stage.kind]?.run;
    title(stage.name,blocked?298:237,236,11,gold,220);
    title(blocked?lockHint:adventure.describe(save,stage),blocked?298:237,251,9.5,"white",blocked?326:212);
    if(!blocked)G._btns.push({...btn(353,228,107,24,(resume?"Resume  ":"Play  ")+stage.code,true),wi:w,li:l});
    G._back=btn(12,239,93,22,"Back",false);
    c.restore();
  }

  function drawSettings() {
    MH.Draw.background(wctx, "cave", 0, 0, G.t, MH.VIEW_W, MH.VIEW_H);
    wctx.fillStyle = "rgba(8,12,24,0.7)";
    wctx.fillRect(0, 0, MH.VIEW_W, MH.VIEW_H);
    wctx.fillStyle = "#ffe082";
    wctx.font = "bold 14px Trebuchet MS";
    wctx.fillText("SETTINGS", 20, 24);
    G._btns = [];
    const diffs = ["easy", "medium", "hard", "custom"];
    diffs.forEach(function (d, i) {
      const p = MH.PRESETS[d];
      G._btns.push(Object.assign(btn(20 + i * 110, 40, 100, 22, p.name, G.save.difficulty === d), { act: "diff", val: d }));
    });
    wctx.fillStyle = "#fff";
    wctx.font = "9px Trebuchet MS";
    const preset = MH.PRESETS[G.save.difficulty];
    wctx.fillText(preset.ages + "  ·  stomp the enemy with the right answer", 20, 76);
    G._btns.push(Object.assign(btn(20, 88, 140, 18, "Mute: " + (G.save.muted ? "On" : "Off"), false), { act: "mute" }));
    G._btns.push(Object.assign(btn(170, 88, 140, 18, "Vol " + Math.round(G.save.volume * 100) + "%", false), { act: "vol" }));
    G._btns.push(Object.assign(btn(320, 88, 140, 18, "Relaxed pace: " + (G.save.relaxed ? "On" : "Off"), false), { act: "relax" }));
    ["Below","On","Above"].forEach((val,i)=>G._btns.push(Object.assign(btn(20+i*150,111,140,18,"Answers: "+val,G.save.answers===val),{act:"answers",val})));
    if (G.save.difficulty === "custom") {
      wctx.fillStyle = "#ffe082";
      wctx.fillText("Custom topics (tap to toggle)   number range:", 20, 146);
      ["easy", "medium", "hard"].forEach(function (b, i) {
        G._btns.push(Object.assign(btn(250 + i * 70, 134, 64, 16, b, G.save.customBase === b), { act: "cbase", val: b }));
      });
      MH.TOPICS.forEach(function (t, i) {
        const on = G.save.customTopics.indexOf(t.id) >= 0;
        const x = 20 + (i % 4) * 112, y = 156 + Math.floor(i / 4) * 20;
        G._btns.push(Object.assign(btn(x, y, 106, 16, t.name, on), { act: "topic", val: t.id }));
      });
    }
    G._back = btn(10, 246, 60, 18, "Back", false);
  }

  function drawStats() {
    MH.Draw.background(wctx, "space", G.t * 8, 0, G.t, MH.VIEW_W, MH.VIEW_H);
    wctx.fillStyle = "rgba(8,12,24,0.72)";
    wctx.fillRect(0, 0, MH.VIEW_W, MH.VIEW_H);
    wctx.fillStyle = "#ffe082";
    wctx.font = "bold 14px Trebuchet MS";
    wctx.fillText("PRACTICE STATS", 20, 22);
    wctx.fillStyle = "#fff";
    wctx.font = "9px Trebuchet MS";
    const tot = G.save.totals;
    const acc = tot.correct + tot.wrong ? Math.round(100 * tot.correct / (tot.correct + tot.wrong)) : 0;
    wctx.fillText("Overall " + acc + "%   correct " + tot.correct + "   misses " + tot.wrong + "   best " + tot.bestScore, 20, 38);
    MH.TOPICS.forEach(function (t, i) {
      const s = G.save.stats[t.id] || { correct: 0, wrong: 0, asked: 0 };
      const a = s.asked ? s.correct / s.asked : 0;
      const y = 50 + i * 14;
      wctx.fillStyle = "#cfd8dc";
      wctx.fillText(t.name, 20, y + 8);
      wctx.fillStyle = "#26324f";
      wctx.fillRect(130, y, 220, 10);
      wctx.fillStyle = a >= 0.8 ? "#66bb6a" : a >= 0.5 ? "#ffd54f" : "#ef5350";
      wctx.fillRect(130, y, 220 * a, 10);
      wctx.fillStyle = "#fff";
      wctx.fillText(s.asked ? Math.round(a * 100) + "%  (" + s.correct + "/" + s.asked + ")" : "—", 360, y + 8);
    });
    G._practice = btn(300, 246, 100, 18, "Practice", false);
    G._back = btn(10, 246, 60, 18, "Back", false);
  }

  function openShop(from){
    G.shop={from,tab:0,choice:null,focus:0};
    G.mode="heroes";
    G._btns=[];
  }

  function shopSelect(action){
    const shop=G.shop,save=G.save;
    const item=shop.choice;
    if(action==="back"){
      if(item)shop.choice=null;
      else {G.mode=shop.from;G._btns=[];}
    }else if(action==="tab"){
      shop.tab=1-shop.tab;shop.focus=0;shop.choice=null;
    }else if(action==="buy"){
      if(!item || item.cost>save.wallet)return;
      const bag=shop.tab?save.boosts:save.unlockedSkins;
      if(bag.includes(item.id))return;
      save.wallet-=item.cost;bag.push(item.id);
      if(!shop.tab){save.skin=item.id;save.activeDesign=null;}
      shop.choice=null;
      MH.writeSave(save);MH.Audio.sfx("vault");return;
    }else if(typeof action==="number"){
      const selected=(shop.tab?MH.BOOSTS:MH.SKINS)[action];
      if(!selected)return;
      shop.focus=action;
      if(!shop.tab && save.unlockedSkins.includes(selected.id)){
        save.skin=selected.id;save.activeDesign=null;MH.writeSave(save);
      }else if(!shop.tab||!save.boosts.includes(selected.id))shop.choice=selected;
    }
    MH.Audio.sfx("ui");
  }

  function drawHeroes(){
    const c=wctx,D=MH.Draw,shop=G.shop,save=G.save;
    const gold="#ffe479",mint="#78ffdb",ink="#101b40";
    c.save();
    D.background(c,"cave",0,0,G.t,480,272);
    c.fillStyle="#090c2fa8";c.fillRect(0,0,480,272);
    function label(str,x,y,size,col="white",limit=150,align="left"){
      c.font="bold "+size+"px Trebuchet MS";c.fillStyle=col;c.textAlign=align;
      c.fillText(str,x,y,limit);
    }
    function portrait(item,x,y,scale){
      c.save();c.translate(x,y);c.scale(scale,scale);c.textAlign="left";
      if(!shop.tab)D.player(c,{x:-6,y:-1,facing:1,vx:0,onGround:true},item,G.t);
      else D.item(c,{kind:item.id==="life"?"heart":"power",power:item.id,x:-8,y:-8},G.t);
      c.restore();
    }
    G._btns=[];
    function button(x,y,w,h,text,hot,act){G._btns.push({...btn(x,y,w,h,text,hot),act});}
    button(10,8,60,26,"‹ Back",false,"back");
    label("HERO SHOP",86,27,16,gold);
    D.panel(c,353,7,117,28,ink,gold);
    D.gold(c,369,21,0);label(save.wallet+" coins",382,25,12,gold,81);
    ["Heroes","Power-ups"].forEach((name,i)=>{
      const x=203+72*i;
      button(x,8,70,26,name,shop.tab===i,i===shop.tab?"noop":"tab");
    });
    const list=shop.tab?MH.BOOSTS:MH.SKINS;
    list.forEach((item,i)=>{
      const x=10+233*(i%2),y=42+52*Math.floor(i/2);
      const owned=(shop.tab?save.boosts:save.unlockedSkins).includes(item.id);
      const active=shop.tab?owned:item.id===save.skin&&!save.activeDesign;
      D.panel(c,x,y,226,48,active?"#124957":"#172650f5",shop.focus===i?gold:active?mint:"#5577b2");
      c.fillStyle="#0d163a";c.beginPath();c.arc(x+26,y+24,19,0,Math.PI*2);c.fill();
      portrait(item,x+27,y+24,shop.tab?1.55:1.07);
      label(item.name,x+51,y+19,13,active?mint:"white",93);
      label(item.perk,x+51,y+35,9.5,"#d0e5ff",167);
      const state=active?(shop.tab?"Ready":"Equipped"):owned?"Equip":item.cost+" coins";
      label(state,x+216,y+18,10,owned?mint:gold,69,"right");
      G._btns.push({x,y,w:226,h:48,act:i});
    });
    if(shop.tab){
      label("Adventure boosts",240,189,15,gold,320,"center");
      label("Shields and magnets wait for the next platform stage.",240,211,11,"white",390,"center");
    }else{
      label("★  Boss rewards",260,215,11,gold);
      label("Win heroes or buy them early.",260,232,10,"white",200);
    }
    label(shop.tab?"One of each boost per stage":"Tap a hero to equip or preview",240,264,10,"#d6ecff",320,"center");
    const item=shop.choice;
    if(item){
      G._btns=[];c.fillStyle="#070e2bc9";c.fillRect(0,0,480,272);
      D.panel(c,86,47,308,177,ink,gold);
      portrait(item,145,110,shop.tab?3:2.45);
      label(item.name,198,83,18,gold);
      label(item.perk,198,105,11,"white",184);
      label(shop.tab?(item.id==="life"?"Next Adventure stage":"Next platform stage"):item.unlock||"Shop exclusive",198,125,10,mint,185);
      const enough=save.wallet>=item.cost;
      label(enough?"Spend "+item.cost+" coins?  •  "+(save.wallet-item.cost)+" left":"Collect "+(item.cost-save.wallet)+" more coins",240,159,12,gold,280,"center");
      button(enough?112:185,177,110,30,"Back",false,"back");
      if(enough)button(235,177,132,30,shop.tab?"Buy boost":"Buy & equip",true,"buy");
    }
    c.restore();
  }

  function starGoals(finished){
    const target=Math.ceil(G.coinTotal/2);
    return [
      {name:levelDef().boss?"Beat the boss":"Finish the stage",value:finished?"Done":G.defeated+"/"+G.totalGroups+" groups",done:finished},
      {name:"Get "+target+" trail coins or open vault",value:G.bonuses?"Opened":G.collected+" found",done:!!G.bonuses||G.collected>=target},
      {name:"Collect two blue diamonds",value:G.mathStars+" found",done:G.mathStars>=2}
    ];
  }
  function goalRows(top,finished){
    const c=wctx;
    starGoals(finished).forEach(({name,value,done},i)=>{
      const y=top+i*18;
      MH.Draw.star(c,118,y-3,6.7,done);
      c.textAlign="left";c.font="bold 11px Trebuchet MS";
      c.fillStyle=done?"#fff1a9":"#f0f6ff";c.fillText(name,133,y,164);
      c.textAlign="right";c.fillStyle=done?"#85ffdc":"#c6ddff";
      c.fillText(value,369,y,67);
    });
    c.textAlign="center";
  }
  function drawPause() {
    const c=wctx;
    c.fillStyle="rgba(8,12,24,0.79)";
    c.fillRect(0,0,MH.VIEW_W,MH.VIEW_H);
    MH.Draw.panel(c,92,6,296,260,"#13234a","#ffdc63");
    c.fillStyle="#ffe082";c.font="bold 15px Trebuchet MS";c.textAlign="center";
    c.fillText(G.practice?"Practice paused":levelDef().name+"    •    Paused",240,26,267);
    c.font="bold 10px Trebuchet MS";c.fillStyle="#94ffdc";
    c.fillText(G.practice?"Practice at your own pace":"Star goals    •    5 coins per new star",240,42);
    if(!G.practice)goalRows(60,false);
    c.font="bold 10px Trebuchet MS";c.fillStyle="#b4d8ff";
    c.fillText("Time "+MH.formatTime(G.time)+"     Score "+G.score+"     Solved "+G.correct,240,113,265);
    c.fillStyle="white";
    c.fillText(G.practice?"Free retries":G.unsaved?"Unable to save on this device":G.restartConfirm?"Restart clears this stage’s checkpoint":"Saved at the last flag",240,254,260);
    const labels=["Resume",G.save.muted?"Sound off":"Sound on","World map","Main menu"];
    if(!G.practice)labels.push(G.restartConfirm?"Confirm restart":"Restart stage");
    const pos=[[111,121,258],[111,153,126],[243,153,126],[111,185,126],[243,185,126]];
    G._btns=labels.map((lb,i)=>btn(pos[i][0],pos[i][1],pos[i][2],27,lb,G.menu===i));
    c.textAlign="center";c.font="bold 10px Trebuchet MS";c.fillStyle="#94ffdc";
    c.fillText(G.save.relaxed?"Relaxed pace   •   No enemy chase":"Normal pace   •   Numbered enemies chase you",240,233,262);
  }

  function drawClear() {
    const c=G.clear;
    wctx.fillStyle="rgba(8,12,24,0.62)";
    wctx.fillRect(0,0,MH.VIEW_W,MH.VIEW_H);
    MH.Draw.panel(wctx,90,16,300,240,"rgba(16,24,44,0.97)","#ffe082");
    wctx.fillStyle="#ffe082";
    wctx.font="bold 17px Trebuchet MS";wctx.textAlign="center";
    wctx.fillText((levelDef().boss?"Boss defeated!":"Level clear!")+"    "+c.stars+" / 3 stars",240,43);
    goalRows(68,true);
    wctx.font="bold 11px Trebuchet MS";
    wctx.fillStyle="#9affdc";wctx.fillText(c.starBonus?"+"+c.starBonus+" coins for new stars":"Your best star rating is saved",240,128);
    wctx.fillStyle="#cbddff";wctx.font="bold 10px Trebuchet MS";
    wctx.fillText("Solved "+G.correct+"    Time "+MH.formatTime(c.time)+"    Score "+c.score,240,149,267);
    wctx.fillStyle="#ffe27e";wctx.font="bold 12px Trebuchet MS";
    wctx.fillText("Total +"+G.coins+" coins    •    Wallet "+G.save.wallet,240,182);
    G._btns=[btn(244,199,124,33,"Continue",true),btn(112,199,124,33,"Shop",false)];
  }

  function drawGameOver() {
    MH.Draw.background(wctx, "castle", 0, 0, G.t, MH.VIEW_W, MH.VIEW_H);
    wctx.fillStyle = "rgba(8,12,24,0.7)";
    wctx.fillRect(0, 0, MH.VIEW_W, MH.VIEW_H);
    wctx.fillStyle = "#ef9a9a";
    wctx.font = "bold 20px Trebuchet MS";
    wctx.textAlign = "center";
    wctx.fillText("GAME OVER", 240, 90);
    wctx.fillStyle = "#fff";
    wctx.font = "11px Trebuchet MS";
    wctx.fillText("Score " + G.score, 240, 116);
    wctx.textAlign = "left";
    G._btns = [btn(170, 150, 140, 22, "Retry", true), btn(170, 180, 140, 22, "World Map", false)];
  }

  function drawVictory() {
    MH.Draw.background(wctx, "space", G.t * 12, 0, G.t, MH.VIEW_W, MH.VIEW_H);
    wctx.fillStyle = "rgba(8,12,24,0.55)";
    wctx.fillRect(0, 0, MH.VIEW_W, MH.VIEW_H);
    wctx.fillStyle = "#ffe082";
    wctx.font = "bold 18px Trebuchet MS";
    wctx.textAlign = "center";
    wctx.fillText("YOU SAVED THE REALMS!", 240, 80);
    wctx.fillStyle = "#fff";
    wctx.font = "11px Trebuchet MS";
    wctx.fillText("Math Hero wins. Score " + G.score, 240, 108);
    wctx.fillText("Keep practicing — every problem makes you stronger.", 240, 126);
    wctx.textAlign = "left";
    G._btns = [btn(170, 160, 140, 22, "World Map", true)];
  }

  function beginFrame() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = "#0c1220";
    ctx.fillRect(0, 0, w, h);
    const v = viewScale();
    ctx.save();
    ctx.setTransform(dpr * v.s, 0, 0, dpr * v.s, Math.round(dpr * v.ox), Math.round(dpr * v.oy));
    ctx.beginPath();
    ctx.rect(0, 0, v.portrait?320:MH.VIEW_W, v.height||MH.VIEW_H);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
  }

  function endFrame() {
    if (G.mode === "play" && G.fade > 0) {
      wctx.fillStyle = "rgba(8,12,24," + G.fade + ")";
      const v=viewScale();
      wctx.fillRect(0, 0, v.portrait?320:MH.VIEW_W, v.height||MH.VIEW_H);
    }
    ctx.restore();
  }

  /* ---------- menu input ---------- */
  function menuMove(n) {
    if (input.consumePressed("ArrowDown") || input.consumePressed("s") || input.consumePressed("S")) { G.menu = (G.menu + 1) % n; MH.Audio.sfx("ui"); }
    if (input.consumePressed("ArrowUp") || input.consumePressed("w") || input.consumePressed("W")) { G.menu = (G.menu + n - 1) % n; MH.Audio.sfx("ui"); }
  }
  function clicked() { return input.pointer.clicked; }

  function updateMenus() {
    const m = pointerLogical();
    if (G.mode === "title") {
      if (input.confirmPressed() && !home.querySelector("dialog").open) home.querySelector("#start").click();
    } else if (G.mode === "map") {
      if (input.consumePressed("ArrowRight") || input.consumePressed("d")) G.mapSel.l = Math.min(adventure.routes[G.mapSel.w].length-1, G.mapSel.l + 1);
      if (input.consumePressed("ArrowLeft") || input.consumePressed("a")) G.mapSel.l = Math.max(0, G.mapSel.l - 1);
      const dy=Number(input.anyPressed(["ArrowDown","s"]))-Number(input.anyPressed(["ArrowUp","w"]));
      if(dy){
        const w=MH.clamp(G.mapSel.w+dy,0,adventure.routes.length-1);
        G.mapSel={w,l:adventure.firstOpen(save,w)};
      }
      const b=clicked()&&G._btns?.find(b=>hit(b,m));
      if(b){
        G.mapSel={w:b.wi,l:b.li??adventure.firstOpen(save,b.wi)};
        if(b.li==null)MH.Audio.sfx("ui");
        else startSelected();
        return;
      }
      if (clicked() && G._back && hit(G._back, m)) G.mode = "title";
      if (input.confirmPressed() || input.consumePressed(" ")) startSelected();
      if (input.consumePressed("Escape")) G.mode = "title";
    } else if (G.mode === "settings") {
      if (clicked() && G._btns) G._btns.forEach(function (b) { if (hit(b, m)) applySetting(b); });
      if (clicked() && G._back && hit(G._back, m)) { G.mode = G._settingsFrom || "title"; MH.writeSave(G.save); }
      if (input.consumePressed("Escape")) { G.mode = G._settingsFrom || "title"; MH.writeSave(G.save); }
    } else if (G.mode === "stats") {
      if (clicked() && G._back && hit(G._back, m)) G.mode = "title";
      if (clicked() && G._practice && hit(G._practice, m)) startPractice();
      if (input.consumePressed("Escape")) G.mode = "title";
    } else if (G.mode === "heroes") {
      const shop=G.shop;
      const picked=clicked() && G._btns.find(b=>hit(b,m));
      if(picked)shopSelect(picked.act);
      else if(input.consumePressed("Escape"))shopSelect("back");
      else if(input.confirmPressed())shopSelect(shop.choice?"buy":shop.focus);
      else if(!shop.choice){
        if(input.anyPressed(["Tab","t","T"]))shopSelect("tab");
        const dx=input.consumePressed("ArrowRight")?1:input.consumePressed("ArrowLeft")?-1:0;
        const dy=input.consumePressed("ArrowDown")?2:input.consumePressed("ArrowUp")?-2:0;
        shop.focus=MH.clamp(shop.focus+dx+dy,0,(shop.tab?MH.BOOSTS:MH.SKINS).length-1);
      }
    } else if (G.mode === "pause") {
      menuMove(G.practice?4:5);
      if (clicked() && G._btns) G._btns.forEach(function (b, i) { if (hit(b, m)) { G.menu = i; activatePause(); } });
      if (input.confirmPressed() || input.consumePressed(" ")) activatePause();
      if (input.pausePressed()) { G.mode = "play"; G.paused = false; input.showTouch(true); }
    } else if (G.mode === "clear") {
      if(clicked() && G._btns?.[1] && hit(G._btns[1],m)) openShop("clear");
      else if (input.confirmPressed() || input.consumePressed(" ") || (clicked() && G._btns?.[0] && hit(G._btns[0], m))) continueAfterClear();
    } else if (G.mode === "gameover") {
      if (clicked() && G._btns) {
        if (hit(G._btns[0], m)) loadLevel(G.worldIndex, G.levelIndex, false);
        if (hit(G._btns[1], m)) { G.mode = "map"; MH.Audio.playMusic("title"); }
      }
      if (input.confirmPressed() || input.consumePressed(" ")) loadLevel(G.worldIndex, G.levelIndex, false);
    } else if (G.mode === "victory") {
      if (input.confirmPressed() || input.consumePressed(" ") || (clicked() && G._btns && hit(G._btns[0], m))) { G.mode = "map"; MH.Audio.playMusic("title"); }
    }
  }

  function activateTitle() {
    MH.Audio.unlock(); MH.Audio.sfx("ui");
    if (G.menu === 0) { G.mapSel = nextStage(); startSelected(); }
    if (G.menu === 1) { G.mode = "map"; G.mapSel=nextStage(); }
    if (G.menu === 2) openShop("title");
    if (G.menu === 3) G.mode = "stats";
    if (G.menu === 4) { G.mode = "settings"; G._settingsFrom = "title"; }
  }
  function startSelected(keep=false) {
    const {w,l}=G.mapSel;
    if(!canStart(w,l))return;
    const stage=adventure.routes[w][l];
    if(!stage.kind){loadLevel(w,stage.index,keep);return;}
    G.mode="tower";G.paused=false;G.practice=false;G.worldIndex=w;
    G._btns=[];input.showTouch(false);home.hidden=true;
    tower.open(stage,keep?{hp:G.hearts,lives:G.lives,score:G.score}:null);
  }
  function activatePause() {
    MH.Audio.sfx("ui");
    if(G.menu===4&&!G.practice){
      if(!G.restartConfirm){G.restartConfirm=true;return}
      MH.Checkpoints.forget(G);MH.writeSave(save);
      loadLevel(G.worldIndex,G.levelIndex,false);return;
    }
    G.restartConfirm=false;
    if (G.menu === 0) { G.mode = "play"; G.paused = false; input.showTouch(true); }
    if (G.menu === 1) { G.save.muted = !G.save.muted; MH.Audio.setMuted(G.save.muted); MH.writeSave(G.save); }
    if (G.menu === 2) { G.mode = "map"; G.paused = false; input.showTouch(false); MH.Audio.playMusic("title"); }
    if (G.menu === 3) { G.mode = "title"; G.paused = false; input.showTouch(false); MH.Audio.playMusic("title"); }
  }
  function applySetting(b) {
    MH.Audio.sfx("ui");
    if(b.act==="answers")G.save.answers=b.val;
    if (b.act === "diff") G.save.difficulty = b.val;
    if (b.act === "mute") { G.save.muted = !G.save.muted; MH.Audio.setMuted(G.save.muted); }
    if (b.act === "vol") { G.save.volume = G.save.volume >= 0.99 ? 0.2 : Math.min(1, G.save.volume + 0.2); MH.Audio.setVolume(G.save.volume); }
    if (b.act === "relax") G.save.relaxed = !G.save.relaxed;
    if (b.act === "cbase") G.save.customBase = b.val;
    if (b.act === "topic") {
      const i = G.save.customTopics.indexOf(b.val);
      if (i >= 0) { if (G.save.customTopics.length > 1) G.save.customTopics.splice(i, 1); }
      else G.save.customTopics.push(b.val);
    }
    MH.writeSave(G.save);
  }
  function continueAfterClear() {
    advance(G.mapSel.w,G.mapSel.l);
  }
  function advance(w,l){
    if(l+1<adventure.routes[w].length){
      G.mapSel={w,l:l+1};
      if(canStart(w,l+1)){startSelected(true);return;}
    }else{
      if(w+1===adventure.routes.length){G.mode="victory";return;}
      G.mapSel={w:w+1,l:0};
    }
    G.mode="map";MH.Audio.playMusic("title");
  }

  /* ---------- frame ---------- */
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;

  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05;
    G.t += dt;
    if(G.mode==="tower"){
      tower.step(dt,input);
      input.endFrame();
      acc=0;
      requestAnimationFrame(frame);
      return;
    }
    if (G.toastT > 0 && G.mode==="play") G.toastT -= dt;
    acc += dt;
    const tick = acc >= STEP;
    while (acc >= STEP) {
      if (G.mode === "play") {
        if (G.practice && input.consumePressed("Escape")) { G.practice = false; G.mode = "stats"; input.showTouch(false); MH.Audio.playMusic("title"); }
        else if (input.pausePressed() || (clicked() && hit(viewScale().portrait?{x:272,y:0,w:48,h:48}:{x:442,y:0,w:38,h:38},pointerLogical()))) pauseGame();
        else{
          updatePlay(STEP);
          if(!G.practice&&G.mode==="play"&&(G.dirty||G.time>=G.nextSave)){
            MH.Checkpoints.capture(G);G.dirty=false;G.nextSave=G.time+4;
          }
        }
      } else {
        updateMenus();
      }
      input.pointer.clicked = false;
      acc -= STEP;
    }

    beginFrame();
    if (G.mode === "title") { if (home.hidden) showHome(); }
    else if (G.mode === "map"){
      const v=viewScale();
      if(v.portrait)MH.Phone.map(ctx,G,v.height,canStart,skin());
      else drawMap();
    }
    else if(viewScale().portrait&&["settings","stats","heroes"].includes(G.mode))MH.Phone.menu(ctx,G,viewScale().height);
    else if (G.mode === "settings") drawSettings();
    else if (G.mode === "stats") drawStats();
    else if (G.mode === "heroes") drawHeroes();
    else if (G.mode === "play" || G.mode === "pause" || G.mode === "clear") {
      const v=viewScale();
      if(G.level&&v.portrait){
        MH.Phone.play(ctx,G,v.height,questionState(),levelDef(),drawWorld,currentPack()?.advance?.aim);
      }else if(G.level){
        drawWorld();
        if(G.mode==="play")drawHud();
      }
      if (G.mode === "pause") drawPause();
      if (G.mode === "clear") drawClear();
    } else if (G.mode === "gameover") drawGameOver();
    else if (G.mode === "victory") drawVictory();
    endFrame();
    if (tick) input.endFrame();
    requestAnimationFrame(frame);
  }

  // boot
  MH.Audio.playMusic("title");
  requestAnimationFrame(frame);

  function framePackCamera() {
    const g = currentPack();
    const p = G.player;
    if (!p) return;
    let live = [];
    if (G.boss && G.boss.alive && G.boss.phase === "answers") {
      live = G.enemies.filter(function (e) { return e.minion && e.alive && !e.popping; });
    } else if (g) {
      live = livingMembers(g);
    }
    if (!live.length) return;
    let minX = 1e9, maxX = -1e9;
    live.forEach(function (m) {
      minX = Math.min(minX, m.x);
      maxX = Math.max(maxX, m.x + m.w);
    });
    if (p.x + p.w < minX - 120 || p.x > maxX + 80) return;
    const mid = (minX + maxX) / 2;
    const maxCam = Math.max(0, G.level.pxW - MH.VIEW_W);
    const tx = MH.clamp(mid - MH.VIEW_W / 2, 0, maxCam);
    if (p.x + p.w / 2 > tx + 36 && p.x + p.w / 2 < tx + MH.VIEW_W - 36) {
      G.cam.x = MH.lerp(G.cam.x, tx, 0.12);
    }
  }

  function auditStage() {
    const issues = [];
    let packChecks = 0;
    let reachChecks = 0;
    let blockChecks = 0;
    function solidAt(tx, ty) {
      return solidChar(tileAt(tx,ty));
    }
    function floorUnder(x) {
      return standSurface(Math.floor(x / 16));
    }
    function canStomp(e) {
      const floor = floorUnder(e.x + e.w / 2);
      if (floor == null) return false;
      const doubleRise = worldDef().lowgrav ? 220 : 150;
      const reach = floor - doubleRise;
      if (e.y < reach) return false;
      if (e.y + e.h > floor + 2) return false;
      for (let dx = -48; dx <= 48; dx += 16) {
        const stand = floorUnder(e.x + e.w / 2 + dx);
        if (stand == null || Math.abs(stand - floor) > 20) continue;
        let blocked = false;
        for (let up = 8; up <= 36; up += 8) {
          if (solidAt(Math.floor((e.x + 12) / 16), Math.floor((e.y - up) / 16))) blocked = true;
        }
        if (!blocked) return true;
      }
      return false;
    }
    function checkPack(label, members, problem) {
      packChecks++;
      const live = members.filter(function (m) { return m.alive && !m.popping; });
      if (live.length < 2) issues.push(label + " pack size " + live.length);
      if (problem && !live.some(function (m) { return String(m.answer) === String(problem.answer); })) {
        issues.push(label + " missing correct answer");
      }
      live.forEach(function (m) {
        reachChecks++;
        const floor = floorUnder(m.x + 12);
        if (floor == null) issues.push(label + " enemy over pit at " + Math.round(m.x));
        const headroom = !solidAt(Math.floor((m.x + 12) / 16), Math.floor((m.y - 6) / 16));
        if (!headroom) issues.push(label + " low ceiling over enemy at " + Math.round(m.x));
        if (floor != null && m.y + m.h < floor - 90) issues.push(label + " enemy too high at " + Math.round(m.x));
        if (!canStomp(m)) issues.push(label + " unreachable enemy at " + Math.round(m.x) + "," + Math.round(m.y));
        const leftOpen = floorUnder(m.x - 10) != null;
        const rightOpen = floorUnder(m.x + m.w + 10) != null;
        if (!leftOpen && !rightOpen) issues.push(label + " no landing space at " + Math.round(m.x));
      });
    }
    if (G.boss) {
      if (G.boss.phase !== "answers") {
        G.boss.attackT = 0;
        spawnBossMinions();
      }
      checkPack("boss", G.enemies.filter(function (e) { return e.minion; }), G.boss.problem);
    } else {
      G.groups.forEach(function (g, i) {
        if (!g.cleared) checkPack("pack" + i, g.members, g.problem);
      });
    }
    for (let y = 0; y < G.level.h; y++) {
      for (let x = 0; x < G.level.w; x++) {
        if (G.level.grid[y][x] !== "?") continue;
        blockChecks++;
        const floor = floorUnder(x * 16 + 8);
        const bottom = (y + 1) * 16;
        if (floor == null) issues.push("block over pit " + x + "," + y);
        else if (floor - bottom < 20) issues.push("block too low " + x + "," + y);
        else if (floor - bottom > 80) issues.push("block too high " + x + "," + y);
        if (tileAt(x, y + 1) !== "." && tileAt(x, y + 1) !== "C") issues.push("block blocked below " + x + "," + y);
        if (y >= 14) issues.push("block on ground " + x + "," + y);
      }
    }
    return { issues: issues, packChecks: packChecks, reachChecks: reachChecks, blockChecks: blockChecks };
  }

  // debug / automation hooks
  const debug = /(?:\?|&)debug=1(?:&|$)/.test(location.search);
  window.MathHero = {
    G: G,
    loadLevel: loadLevel,
    stompCorrect: function () {
      const g = nearestGroup();
      const pool = g && g.members ? livingMembers(g) : G.enemies.filter(function (e) { return e.alive && !e.boss && !e.popping && e.answer != null; });
      const hit = pool.filter(function (e) { return e.correct; })[0];
      if (hit) resolveStomp(hit);
    },
    stompWrong: function () {
      const g = nearestGroup();
      const pool = g && g.members ? livingMembers(g) : G.enemies.filter(function (e) { return e.alive && !e.boss && !e.popping && e.answer != null; });
      const hit = pool.find(e=>e.answer!=null&&!e.correct);
      if (hit) resolveStomp(hit);
    },
    finishLevel: finishLevel,
    validate: MH.Levels.validate,
    bannerProblems: function () {
      return bannerEntries().map(function (e) { return e.problem && (e.problem.banner || e.problem.prompt); });
    },
    enemyInView: enemyInView,
    currentPack: currentPack,
    packIsActive: packIsActive,
    audit: auditStage,
    step: function (frames) {
      for (let i = 0; i < frames; i++) if (G.mode === "play") updatePlay(1 / 60);
    },
    forceSwap: function () {
      const g = G.groups.filter(function (gr) { return gr.swap && !gr.cleared; })[0];
      if (!g) return false;
      g.swapT = 0;
      updateSwapGroup(g, 0);
      return !!g.swapState;
    },
    debug: debug
  };
  if (debug) {
    window.addEventListener("keydown", function (e) {
      if (e.key === "n" || e.key === "N") finishLevel();
      if (e.key === "k" || e.key === "K") G.enemies.forEach(function (en) { en.alive = false; });
      if (e.key === "h" || e.key === "H") G.hearts = 3;
    });
  }
})();
