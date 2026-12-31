window.MH = window.MH || {};

MH.Audio = {
  ctx: null,
  master: null,
  musicGain: null,
  sfxGain: null,
  muted: false,
  volume: 0.7,
  track: null,
  timer: null,
  step: 0,
  nextTime: 0,
  unlocked: false
};

MH.Audio.unlock = function () {
  if (this.unlocked && this.ctx) {
    if (this.ctx.state !== "running") this.ctx.resume().catch(()=>{});
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { this.ctx = this.ctx || new AC(); } catch { return; }
  if (this.ctx.state !== "running") this.ctx.resume().catch(()=>{});
  if (!this.master) {
    this.master = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain.connect(this.master);
    this.sfxGain.connect(this.master);
    const limiter=this.ctx.createDynamicsCompressor();
    limiter.threshold.value=-14;
    limiter.knee.value=8;
    limiter.ratio.value=8;
    limiter.attack.value=.003;
    limiter.release.value=.14;
    this.master.connect(limiter);
    limiter.connect(this.ctx.destination);
    this.applyGain();
  }
  this.unlocked = true;
  if(this.track && !this.timer)this.playMusic(this.track);
};

MH.Audio.applyGain = function () {
  if (!this.master) return;
  const v = this.muted ? 0 : this.volume;
  this.master.gain.value = v*2.4;
  this.musicGain.gain.value = 0.36;
  this.sfxGain.gain.value = 0.8;
};

MH.Audio.setMuted = function (m) { this.muted = !!m; this.applyGain(); };
MH.Audio.setVolume = function (v) { this.volume = MH.clamp(v, 0, 1); this.applyGain(); };

MH.Audio.tone = function (freq, dur, type, gain, when, dest) {
  if (!this.ctx || this.muted) return;
  const t = when == null ? this.ctx.currentTime : when;
  const o = this.ctx.createOscillator();
  const g = this.ctx.createGain();
  o.type = type || "square";
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain || 0.12, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || this.sfxGain);
  o.start(t); o.stop(t + dur + 0.02);
};

MH.Audio.noise = function (dur, gain, when) {
  if (!this.ctx || this.muted) return;
  const t = when == null ? this.ctx.currentTime : when;
  const n = Math.floor(this.ctx.sampleRate * dur);
  const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = this.ctx.createBufferSource();
  const g = this.ctx.createGain();
  src.buffer = buf;
  g.gain.value = gain || 0.2;
  src.connect(g); g.connect(this.sfxGain);
  src.start(t);
};

MH.Audio.sweep=function(from,to,duration,type,level,start){
  const ctx=this.ctx,o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type;
  o.frequency.setValueAtTime(from,start);
  o.frequency.exponentialRampToValueAtTime(to,start+duration);
  g.gain.setValueAtTime(.0001,start);
  g.gain.linearRampToValueAtTime(level,start+.009);
  g.gain.exponentialRampToValueAtTime(.0001,start+duration);
  o.connect(g);g.connect(this.sfxGain);
  o.start(start);o.stop(start+duration+.01);
};

MH.Audio.sfx = function (name) {
  this.unlock();
  if (!this.ctx) return;
  const t = this.ctx.currentTime;
  if(this.muted)return;
  if(name==="latch"){
    this.noise(.09,.09,t);this.sweep(285,93,.13,"triangle",.27,t);
    this.noise(.06,.08,t+.19);
  }else if(name==="liftDown"){
    this.sweep(186,63,.93,"triangle",.17,t);this.noise(.23,.04,t);
    for(let i=0;i<6;i++)this.tone(310-i*32,.072,"triangle",.1,t+i*.115);
  }else if(name==="liftUp"){
    this.sweep(72,204,.85,"triangle",.19,t);this.noise(.32,.04,t);
    for(let i=0;i<6;i++)this.tone(160+i*36,.072,"triangle",.12,t+i*.115);
  }else if(name==="snapLift"){
    this.noise(.12,.18,t);this.sweep(790,72,.47,"triangle",.24,t);
    this.sweep(145,55,.22,"sine",.27,t+.43);
  }else if(name==="warn"){
    this.sweep(465,715,.19,"triangle",.21,t);
    this.sweep(465,840,.22,"triangle",.21,t+.19);
  }else if(name==="launch"){
    this.sweep(940,180,.25,"triangle",.23,t);this.noise(.08,.055,t);
  }else if(name==="parry"){
    this.sweep(460,1520,.22,"triangle",.22,t);
    this.tone(1680,.32,"sine",.1,t+.08);
  }else if(name==="break"){
    this.noise(.11,.08,t);
    [1450,1920,1180,810].forEach((hz,i)=>this.tone(hz,.28,"sine",.12,t+i*.035));
  }else if(name==="discover"||name==="reveal"){
    const open=name==="reveal";
    if(open)this.sweep(76,190,.62,"triangle",.2,t);
    [660,990,1320].forEach((hz,i)=>this.tone(hz,.48,"sine",.14,t+i*(open ? .15 : .08)));
  }else if(name==="dash"){
    this.noise(.13,.1);
    [320,520,820].forEach((hz,i)=>this.tone(hz,.085,"triangle",.2,t+i*.022));
  }
  else if(name.startsWith("gem")){
    const hz=[0,587,740,880][Number(name.slice(-1))];
    this.tone(hz,.38,"sine",.24,t);
    this.tone(hz*2,.21,"sine",.08,t+.025);
  }
  else if(name==="vault"){
    [392,587,784,988,1175].forEach((hz,i)=>this.tone(hz,.55,"triangle",.24,t+i*.07));
  }
  else if(name==="jump")this.sweep(325,775,.19,"triangle",.18,t);
  else if(name==="coin"){
    if(t-(this.coinT??-1)<.045)return;
    this.coinT=t;this.tone(975,.10,"sine",.16,t);this.tone(1463,.20,"sine",.13,t+.042);
  }
  else if(name==="correct"){[523,659,784].forEach((hz,i)=>this.tone(hz,.26,"triangle",.18,t+.065*i));}
  else if (name === "wrong") { this.tone(180, 0.18, "sawtooth", 0.12); this.tone(120, 0.22, "sawtooth", 0.1, t + 0.1); }
  else if(name==="hurt"){this.sweep(305,63,.35,"triangle",.32,t);this.noise(.09,.11,t);this.sweep(172,80,.17,"sine",.22,t+.06);}
  else if (name === "power") { this.tone(392, 0.08, "triangle", 0.12); this.tone(523, 0.08, "triangle", 0.12, t + 0.08); this.tone(784, 0.18, "triangle", 0.12, t + 0.16); }
  else if(name==="stomp"){this.sweep(235,62,.17,"sine",.31,t);this.noise(.05,.065,t);}
  else if(name==="shuffle"){
    this.sweep(520,172,.18,"triangle",.21,t);
    this.noise(.075,.06,t+.21);this.sweep(370,660,.12,"sine",.12,t+.27);
  }
  else if (name === "checkpoint") { this.tone(440, 0.1, "triangle", 0.1); this.tone(660, 0.16, "triangle", 0.1, t + 0.1); }
  else if (name === "goal") { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.14, "square", 0.11, t + i * 0.1)); }
  else if (name === "ui") { this.tone(660, 0.05, "square", 0.07); }
  else if (name === "boss") { this.tone(90, 0.25, "sawtooth", 0.14); this.noise(0.2, 0.18); }
  else if (name === "die") { this.tone(300, 0.12, "square", 0.1); this.tone(180, 0.2, "square", 0.1, t + 0.12); this.tone(90, 0.3, "square", 0.1, t + 0.28); }
  else if (name === "tick") { this.tone(980, 0.04, "square", 0.05); }
  else if (name === "shield") { this.tone(740, 0.1, "triangle", 0.1); this.tone(980, 0.14, "triangle", 0.1, t + 0.08); }
};

MH.Audio.TRACKS = {
  title: { bpm: 112, lead: [64, 67, 71, 72, 71, 67, 64, 62, 64, 67, 69, 71, 69, 67, 64, 60], bass: [40, 40, 47, 47, 45, 45, 43, 43], wave: "square" },
  grass: { bpm: 132, lead: [67, 71, 74, 71, 67, 64, 62, 64, 67, 71, 72, 74, 72, 71, 67, 62], bass: [43, 43, 38, 38, 40, 40, 41, 41], wave: "square" },
  cave: { bpm: 108, lead: [57, 60, 64, 60, 55, 59, 62, 59, 57, 60, 63, 67, 63, 60, 57, 55], bass: [33, 33, 36, 36, 31, 31, 35, 35], wave: "triangle" },
  ice: { bpm: 120, lead: [72, 76, 79, 76, 74, 77, 81, 77, 72, 76, 79, 83, 81, 79, 76, 74], bass: [48, 48, 43, 43, 45, 45, 41, 41], wave: "square" },
  castle: { bpm: 140, lead: [62, 65, 69, 65, 62, 58, 57, 58, 62, 65, 70, 69, 65, 62, 58, 57], bass: [38, 38, 34, 34, 36, 36, 33, 33], wave: "sawtooth" },
  space: { bpm: 100, lead: [69, 72, 76, 79, 76, 72, 71, 67, 69, 72, 74, 76, 74, 72, 69, 64], bass: [45, 45, 40, 40, 41, 41, 38, 38], wave: "triangle" },
  boss: { bpm: 152, lead: [57, 57, 60, 57, 63, 62, 60, 57, 56, 56, 59, 56, 62, 60, 59, 56], bass: [33, 33, 33, 36, 33, 33, 31, 31], wave: "sawtooth" },
  win: { bpm: 120, lead: [64, 67, 71, 76, 74, 71, 67, 72, 71, 67, 64, 67, 71, 76, 79, 76], bass: [40, 40, 43, 43, 45, 45, 47, 47], wave: "square" }
};

MH.Audio.midi = function (n) { return 440 * Math.pow(2, (n - 69) / 12); };

MH.Audio.playMusic = function (name) {
  if (this.track === name && this.timer) return;
  this.stopMusic();
  this.track = name;
  this.step = 0;
  if (!this.ctx) return;
  this.nextTime = this.ctx.currentTime + 0.05;
  const self = this;
  this.timer = setInterval(function () { self._schedule(); }, 40);
};

MH.Audio.stopMusic = function () {
  if (this.timer) { clearInterval(this.timer); this.timer = null; }
  this.track = null;
};

MH.Audio._schedule = function () {
  if (!this.ctx || !this.track || this.ctx.state!=="running" || document.hidden) return;
  if(this.nextTime<this.ctx.currentTime)this.nextTime=this.ctx.currentTime+.015;
  const tr = this.TRACKS[this.track];
  if (!tr) return;
  const stepDur = 60 / tr.bpm / 2;
  while (this.nextTime < this.ctx.currentTime + 0.18) {
    const i = this.step;
    const lead = tr.lead[i % tr.lead.length];
    const bass = tr.bass[i % tr.bass.length];
    if (!this.muted) {
      this.tone(this.midi(lead), stepDur * 0.9, tr.wave, 0.07, this.nextTime, this.musicGain);
      if (i % 2 === 0) this.tone(this.midi(bass), stepDur * 1.6, "triangle", 0.09, this.nextTime, this.musicGain);
      if (i % 4 === 0) this._hat(this.nextTime, 0.05);
      if (i % 4 === 2) this._hat(this.nextTime, 0.03);
    }
    this.nextTime += stepDur;
    this.step++;
  }
};

MH.Audio._hat = function (when, gain) {
  if (!this.ctx) return;
  const n = Math.floor(this.ctx.sampleRate * 0.04);
  const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = this.ctx.createBufferSource();
  const g = this.ctx.createGain();
  src.buffer = buf; g.gain.value = gain;
  src.connect(g); g.connect(this.musicGain);
  src.start(when);
};


for(const event of ["pointerdown","touchend","keydown","click"]){
  window.addEventListener(event,()=>{
    if(MH.Audio.ctx?.state!=="running")MH.Audio.unlock();
  },{capture:true,passive:true});
}
