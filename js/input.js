window.MH = window.MH || {};

MH.Input = function () {
  this.keys = {};
  this.pressed = {};
  this.touch = { left: false, right: false, down: false, jump: false };
  this.touchPressed = { jump: false, down: false };
  this.pointer = { x: 0, y: 0, down: false, clicked: false };
  this.gamepadIndex = null;
  this.padPrev = {};
  this.wantTouch = false;
  this._bind();
};

MH.Input.prototype._bind = function () {
  const self = this;
  window.addEventListener("keydown", function (e) {
    if (!document.getElementById("home").hidden) return;
    const k = e.key;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Spacebar"].indexOf(k) >= 0) e.preventDefault();
    if (!self.keys[k]) self.pressed[k] = true;
    self.keys[k] = true;
    MH.Audio.unlock();
  });
  window.addEventListener("keyup", function (e) {
    self.keys[e.key] = false;
  });
  window.addEventListener("blur", function () {
    self.padArmed=false;
    self.keys = {};
    self.endFrame();
    self.touch.left = self.touch.right = self.touch.down = self.touch.jump = false;
  });

  const canvas = document.getElementById("game");
  function pos(e) {
    const r = canvas.getBoundingClientRect();
    const src = e.touches ? e.touches[0] || e.changedTouches[0] : e;
    self.pointer.x = (src.clientX - r.left) * (canvas.width / r.width);
    self.pointer.y = (src.clientY - r.top) * (canvas.height / r.height);
  }
  canvas.addEventListener("pointerdown", function (e) {
    pos(e); self.pointer.down = true; self.pointer.clicked = true; MH.Audio.unlock();
  });
  canvas.addEventListener("pointermove", pos);
  canvas.addEventListener("pointerup", function (e) { pos(e); self.pointer.down = false; });
  canvas.addEventListener("pointercancel", function () { self.pointer.down = false; });

  const touchRoot = document.getElementById("touch");
  function setBtn(btn, on) {
    if (btn === "dash" && on) self.pressed.x=true;
    if (btn === "left") self.touch.left = on;
    if (btn === "right") self.touch.right = on;
    if (btn === "down") { if (on && !self.touch.down) self.touchPressed.down = true; self.touch.down = on; }
    if (btn === "jump") { if (on && !self.touch.jump) self.touchPressed.jump = true; self.touch.jump = on; }
  }
  touchRoot.querySelectorAll("[data-btn]").forEach(function (el) {
    const btn = el.getAttribute("data-btn");
    const start = function (e) { e.preventDefault(); el.classList.add("held"); setBtn(btn, true); MH.Audio.unlock(); self.wantTouch = true; };
    const end = function (e) { e.preventDefault(); el.classList.remove("held"); setBtn(btn, false); };
    el.addEventListener("pointerdown", start);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointerleave", end);
    el.addEventListener("pointercancel", end);
  });

  if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) self.wantTouch = true;
  window.addEventListener("touchstart", function () { self.wantTouch = true;self.padArmed=false; }, { passive: true });

  window.addEventListener("gamepadconnected", function (e) { self.gamepadIndex = e.gamepad.index; });
  window.addEventListener("gamepaddisconnected", function () { self.gamepadIndex = null; self.padArmed=false; });
};

MH.Input.prototype.down = function () {
  const k = this.keys;
  let left = !!(k.ArrowLeft || k.a || k.A || this.touch.left);
  let right = !!(k.ArrowRight || k.d || k.D || this.touch.right);
  let up = !!(k.ArrowUp || k.w || k.W);
  let down = !!(k.ArrowDown || k.s || k.S || this.touch.down);
  let jump = !!(k[" "] || k.Spacebar || k.ArrowUp || k.w || k.W || k.z || k.Z || k.k || k.K || this.touch.jump);
  const pad = this._pad();
  if (pad) {
    const ax = pad.axes[0] || 0;
    const ay = pad.axes[1] || 0;
    if (ax < -0.35 || pad.buttons[14] && pad.buttons[14].pressed) left = true;
    if (ax > 0.35 || pad.buttons[15] && pad.buttons[15].pressed) right = true;
    if (ay < -0.45 || pad.buttons[12] && pad.buttons[12].pressed) up = true;
    if (ay > 0.45 || pad.buttons[13] && pad.buttons[13].pressed) down = true;
    if ((pad.buttons[0] && pad.buttons[0].pressed) || (pad.buttons[1] && pad.buttons[1].pressed)) jump = true;
  }
  return { left: left, right: right, up: up, down: down, jump: jump };
};

MH.Input.prototype._pad = function () {
  if(this.noPad || !navigator.getGamepads)return null;
  let pads;
  try { pads=navigator.getGamepads(); }
  catch { this.noPad=true;return null; }
  const pad=pads[this.gamepadIndex]||Array.from(pads).find(Boolean);
  if(!pad||document.hidden)return null;
  // Touch play must not pick up another connected controller's movement or answers.
  if(this.wantTouch&&!this.padArmed){
    const start=!!pad.buttons[9]?.pressed;
    if(start&&this.padReleased){
      this.padArmed=true;
      this.padPrev={pause:true,confirm:!!pad.buttons[0]?.pressed};
    }
    this.padReleased=!start;
    return null;
  }
  return pad;
};

MH.Input.prototype.consumePressed = function (key) {
  if (this.pressed[key]) { this.pressed[key] = false; return true; }
  return false;
};

MH.Input.prototype.anyPressed = function (keys) {
  for (let i = 0; i < keys.length; i++) if (this.consumePressed(keys[i])) return true;
  return false;
};

MH.Input.prototype.jumpPressed = function () {
  const keys = [" ", "Spacebar", "ArrowUp", "w", "W", "z", "Z", "k", "K"];
  if (this.anyPressed(keys) || this.touchPressed.jump) {
    this.touchPressed.jump = false;
    return true;
  }
  const pad = this._pad();
  if (pad) {
    const now = !!((pad.buttons[0] && pad.buttons[0].pressed) || (pad.buttons[1] && pad.buttons[1].pressed));
    const was = !!this.padPrev.jump;
    this.padPrev.jump = now;
    if (now && !was) return true;
  }
  return false;
};

MH.Input.prototype.jumpHeld = function () {
  return this.down().jump;
};

MH.Input.prototype.confirmPressed = function () {
  if (this.anyPressed(["Enter"])) return true;
  const pad = this._pad();
  if (pad) {
    const now = !!(pad.buttons[0] && pad.buttons[0].pressed);
    const was = !!this.padPrev.confirm;
    this.padPrev.confirm = now;
    if (now && !was) return true;
  }
  return false;
};

MH.Input.prototype.pausePressed = function () {
  if (this.anyPressed(["Escape", "p", "P"])) return true;
  const pad = this._pad();
  if (pad) {
    const now = !!(pad.buttons[9] && pad.buttons[9].pressed);
    const was = !!this.padPrev.pause;
    this.padPrev.pause = now;
    if (now && !was) return true;
  }
  return false;
};

MH.Input.prototype.endFrame = function () {
  this.pressed = {};
  this.pointer.clicked = false;
  this.touchPressed.jump = false;
  this.touchPressed.down = false;
};

MH.Input.prototype.showTouch = function (on) {
  const el = document.getElementById("touch");
  if (!el) return;
  if (on && this.wantTouch) el.classList.add("show");
  else el.classList.remove("show");
};


MH.Input.prototype.special = function(){
  const pad=this._pad();
  const dash=!!pad?.buttons[2]?.pressed;
  const select=!!(pad?.buttons[13]?.pressed || pad?.axes[1]>.6);
  const actions={
    dash:this.anyPressed(["Shift","x","X"]) || (dash&&!this.padPrev.dash),
    select:this.anyPressed(["ArrowDown","s","S"]) || this.touchPressed.down || (select&&!this.padPrev.select)
  };
  this.touchPressed.down=false;
  this.padPrev.dash=dash;
  this.padPrev.select=select;
  return actions;
};

