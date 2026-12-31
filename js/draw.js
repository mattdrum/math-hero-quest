window.MH = window.MH || {};

MH.Draw = {};

MH.Draw.themes = {
  grass: {
    skyTop: "#6eb8f2", skyBot: "#e7f6c8", hill: "#67b84f", hill2: "#3f8a3c",
    dirt: "#c48445", dirt2: "#8a5428", top: "#62d066", top2: "#c8f5a4",
    accent: "#ffe082", ink: "#1d3b22", fog: "rgba(255,255,255,0.04)"
  },
  cave: {
    skyTop: "#16102c", skyBot: "#2a2154", hill: "#3c2c68", hill2: "#1c1438",
    dirt: "#53447a", dirt2: "#2e2450", top: "#9b84e0", top2: "#ddd2ff",
    accent: "#80deea", ink: "#140e24", fog: "rgba(70,40,120,0.12)"
  },
  ice: {
    skyTop: "#9fd4f5", skyBot: "#f7fcff", hill: "#d5f0ff", hill2: "#8ec8ea",
    dirt: "#8ebfe0", dirt2: "#5e97c0", top: "#f4fbff", top2: "#ffffff",
    accent: "#4fc3f7", ink: "#1b3d55", fog: "rgba(255,255,255,0.10)"
  },
  castle: {
    skyTop: "#3a120f", skyBot: "#a24a28", hill: "#5c2a1e", hill2: "#2a100c",
    dirt: "#7a5344", dirt2: "#4a2e26", top: "#d09274", top2: "#f3cbb4",
    accent: "#ff7043", ink: "#2a100c", fog: "rgba(255,90,30,0.08)"
  },
  space: {
    skyTop: "#060914", skyBot: "#1a2458", hill: "#2a3874", hill2: "#10183a",
    dirt: "#465868", dirt2: "#2a3644", top: "#c5d0d8", top2: "#f2f6f8",
    accent: "#80d8ff", ink: "#0b1224", fog: "rgba(80,120,255,0.06)"
  }
};

MH.Draw._bg = {};

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function fillRR(ctx, x, y, w, h, r, c) {
  ctx.fillStyle = c;
  rr(ctx, x, y, w, h, r);
  ctx.fill();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return "rgb(" + r + "," + g + "," + b + ")";
}

function inkStroke(ctx, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width || 1.2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
}

MH.Draw.roundRect = rr;

MH.Draw.panel = function (ctx, x, y, w, h, fill, stroke) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.32)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  fillRR(ctx, x, y, w, h, 14, fill || "rgba(16,24,44,0.9)");
  ctx.shadowColor = "transparent";
  const gloss = ctx.createLinearGradient(x, y, x, y + h);
  gloss.addColorStop(0, "rgba(255,255,255,0.16)");
  gloss.addColorStop(0.45, "rgba(255,255,255,0)");
  ctx.fillStyle = gloss;
  rr(ctx, x + 2, y + 2, w - 4, Math.max(6, h * 0.42), 10);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke || "rgba(255,224,130,0.9)";
  rr(ctx, x + 1, y + 1, w - 2, h - 2, 13);
  ctx.stroke();
  ctx.restore();
};

MH.Draw.heart = function (ctx, x, y, s, on) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = on ? "#ff4f6d" : "#4d5c72";
  ctx.beginPath();
  ctx.moveTo(0, 3.2);
  ctx.bezierCurveTo(-6.2, -1.6, -5.2, -7.2, 0, -3.6);
  ctx.bezierCurveTo(5.2, -7.2, 6.2, -1.6, 0, 3.2);
  ctx.fill();
  if (on) {
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.beginPath();
    ctx.ellipse(-1.7, -2.3, 1.4, 0.85, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
};

MH.Draw.tile = function (ctx, theme, ch, x, y, t, edge) {
  const th = MH.Draw.themes[theme] || MH.Draw.themes.grass;
  const T = 16;
  edge = edge || {};
  if (["#","I","T","="].includes(ch)) {
    MH.Draw.terrain(ctx,theme,ch,x,y,t,edge);
  } else if (ch === "^") {
    ctx.fillStyle = theme === "ice" ? "#e3f2fd" : "#eceff1";
    ctx.beginPath();
    ctx.moveTo(x + 1, y + T);
    ctx.lineTo(x + 8, y + 1);
    ctx.lineTo(x + 15, y + T);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(40,50,70,0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 2);
    ctx.lineTo(x + 10, y + 8);
    ctx.lineTo(x + 7, y + 7);
    ctx.fill();
  } else if (ch === "~") {
    const bob = Math.sin(t * 4 + x * 0.2) * 1.4;
    const lava = theme === "castle";
    const g = ctx.createLinearGradient(x, y, x, y + T);
    g.addColorStop(0, lava ? "#ffe0b2" : "#b3e5fc");
    g.addColorStop(0.35, lava ? "#ff8a50" : "#4fc3f7");
    g.addColorStop(1, lava ? "#d84315" : "#1565c0");
    ctx.fillStyle = g;
    ctx.fillRect(x, y + 3 + bob, T, T);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(x, y + 4 + bob, T, 1.5);
  } else if (ch === "|" || ch === "D") {
    fillRR(ctx, x + 1, y, 14, T, 4, "#1b5e20");
    fillRR(ctx, x + 3, y + 1, 10, T - 1, 3, "#66bb6a");
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.fillRect(x + 5, y + 2, 2, T - 4);
    if (ch === "D") {
      ctx.fillStyle = "#0d3b12";
      ctx.beginPath();
      ctx.ellipse(x + 8, y + 8, 4.2, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#c8e6c9";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  } else if (ch === "?") {
    const q = ctx.createLinearGradient(x, y, x, y + T);
    q.addColorStop(0, "#ffe082");
    q.addColorStop(1, "#f9a825");
    ctx.fillStyle = q;
    rr(ctx, x + 1, y + 1, 14, 14, 4);
    ctx.fill();
    ctx.strokeStyle = "#fff8e1";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "#6d4c00";
    ctx.font = "bold 10px Trebuchet MS";
    ctx.fillText("?", x + 5, y + 12);
  } else if (ch === "Q") {
    fillRR(ctx, x + 1, y + 1, 14, 14, 3, "#8d6e63");
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.fillRect(x + 3, y + 3, 10, 2);
  } else if (ch === "n") {
    const lift=Math.round(Math.sin(t*7+x));
    fillRR(ctx,x,y+11,16,5,1,"#251735");
    fillRR(ctx,x+1,y+12,14,2,1,"#ff7140");
    for(let j=0;j<3;j++){
      const ys=y+5+j*2-lift;
      ctx.fillStyle="#281d49";ctx.fillRect(x+4,ys,8,3);
      ctx.fillStyle="#c5ebff";ctx.fillRect(x+4+j%2,ys,7,1.3);
    }
    fillRR(ctx,x,y+1-lift,16,6,2,"#471636");
    fillRR(ctx,x+1,y+2-lift,14,4,1,"#ff4137");
    ctx.fillStyle="#ffdf5e";ctx.fillRect(x+2,y+2-lift,12,1.6);
    ctx.strokeStyle="#fff";ctx.lineWidth=1.35;
    ctx.beginPath();ctx.moveTo(x+5,y-1-lift);ctx.lineTo(x+8,y-4-lift);ctx.lineTo(x+11,y-1-lift);ctx.stroke();
  } else if (ch === ">" || ch === "<") {
    MH.Draw.terrain(ctx,theme,"T",x,y,t,edge);
    ctx.save();
    ctx.translate(x+(ch===">"?0:16),y);
    if(ch==="<")ctx.scale(-1,1);
    ctx.beginPath();ctx.rect(0,0,16,8);ctx.clip();
    ctx.fillStyle="#111535";ctx.fillRect(0,0,16,8);
    ctx.fillStyle="#6078ac";ctx.fillRect(0,1,16,5.7);
    ctx.strokeStyle="#fff497";ctx.lineWidth=1.6;
    for(let i=-8+(t*26)%8;i<16;i+=8){
      ctx.beginPath();ctx.moveTo(i,1.7);ctx.lineTo(i+3,4);ctx.lineTo(i,6.3);ctx.stroke();
    }
    ctx.restore();
  }
};

MH.Draw.platform = function (ctx, theme, p) {
  if (p.gone) return;
  if(p.rail){
    const across=p.axis==="x",ink="#171939",lit=p.travel?"#7dffed":"#ffdf64";
    ctx.save();
    ctx.translate(p.ox+24,p.oy+7);
    if(!across)ctx.rotate(-Math.PI/2);
    const length=across?112:96;
    ctx.fillStyle=ink;ctx.fillRect(0,-3,length,6);
    ctx.fillStyle="#7c87b2";ctx.fillRect(0,-1,length,2);
    for(let j=0;j<=length;j+=16){
      ctx.fillStyle=ink;ctx.fillRect(j-3,-4,7,8);
      ctx.fillStyle=lit;ctx.fillRect(j-1,-1,3,3);
    }
    ctx.restore();ctx.save();ctx.translate(p.x,p.y);
    ctx.fillStyle=ink;ctx.fillRect(-1,-1,50,14);
    ctx.fillStyle="#49547b";ctx.fillRect(1,2,46,9);
    ctx.fillStyle=lit;ctx.fillRect(0,0,48,3);
    for(const x of [8,24,40]){
      ctx.save();ctx.translate(x,7);
      if(!across)ctx.rotate(-Math.PI/2);
      ctx.lineWidth=2.2;ctx.strokeStyle=lit;ctx.beginPath();
      ctx.moveTo(-2,-3);ctx.lineTo(2,0);ctx.lineTo(-2,3);ctx.stroke();
      ctx.restore();
    }
    ctx.restore();return;
  }
  const th = MH.Draw.themes[theme] || MH.Draw.themes.grass;
  const wobble = p.fall && p.fallT > 0 ? Math.sin(p.fallT * 40) * 1.2 : 0;
  ctx.save();
  ctx.translate(wobble+p.x,p.y);
  for(let dx=0;dx<p.w;dx+=16) MH.Draw.terrain(ctx,theme,"=",dx,0,0,{left:!dx,right:dx+16>=p.w});
  if (p.fall) {
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.fillRect(6, 4, 5, 1.5);
    ctx.fillRect(p.w - 12, 4, 5, 1.5);
  }
  ctx.restore();
};

MH.Draw.item = function (ctx, it, t) {
  const bob = Math.sin(t * 5 + it.x) * 1.6;
  const x = it.x, y = it.y + bob;
  if (it.kind === "coin") {
    MH.Draw.gold(ctx,x+8,y+8,t*4+it.x*.06);
  } else if (it.kind === "heart") {
    MH.Draw.heart(ctx, x + 8, y + 10, 1.15, true);
  } else if (it.kind === "star") {
    ctx.save();ctx.translate(x+8,y+8);
    ctx.shadowColor="#58f8ff";ctx.shadowBlur=8;
    ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(8,0);ctx.lineTo(0,10);ctx.lineTo(-8,0);ctx.closePath();
    ctx.strokeStyle="#152554";ctx.lineWidth=3;ctx.stroke();
    ctx.fillStyle="#60faff";ctx.fill();ctx.shadowBlur=0;
    ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(7,0);ctx.lineTo(0,9);ctx.lineTo(-2,0);ctx.closePath();
    ctx.fillStyle="#347dff";ctx.fill();
    ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(-2,0);ctx.lineTo(-7,0);ctx.closePath();
    ctx.fillStyle="white";ctx.fill();ctx.fillRect(2,-2,2,3);ctx.restore();
  } else if (it.kind === "check") {
    ctx.fillStyle = it.on ? "#ffd54f" : "#90a4ae";
    ctx.fillRect(x + 7, y, 2.6, 16);
    ctx.fillStyle = it.on ? "#66bb6a" : "#cfd8dc";
    ctx.beginPath();
    ctx.moveTo(x + 9.4, y + 1);
    ctx.lineTo(x + 17, y + 4.5);
    ctx.lineTo(x + 9.4, y + 8);
    ctx.fill();
  } else if (it.kind === "goal") {
    ctx.fillStyle = "#efebe9";
    rr(ctx, x + 6, y - 16, 3.2, 32, 1.4);
    ctx.fill();
    ctx.fillStyle = "#e53935";
    ctx.beginPath();
    ctx.moveTo(x + 9, y - 15);
    ctx.quadraticCurveTo(x + 20, y - 12, x + 23, y - 8);
    ctx.quadraticCurveTo(x + 16, y - 8, x + 9, y - 5);
    ctx.fill();
    ctx.fillStyle = "#ffe082";
    ctx.beginPath();
    ctx.arc(x + 7.6, y - 16, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (it.kind === "power") {
    const p = MH.POWERS[it.power] || MH.POWERS.shield;
    const g = ctx.createLinearGradient(x, y, x, y + 16);
    g.addColorStop(0, shade(p.color, 30));
    g.addColorStop(1, p.color);
    ctx.fillStyle = g;
    rr(ctx, x + 1, y + 1, 14, 14, 5);
    ctx.fill();
    ctx.fillStyle = "#1a2744";
    ctx.font = "bold 8px Trebuchet MS";
    ctx.fillText(p.letter, x + 4, y + 11);
  } else if (it.kind === "exit") {
    fillRR(ctx, x + 2, y + 2, 12, 14, 3, "#81c784");
  } else if (it.kind === "spring") {
    fillRR(ctx, x + 1, y + 8, 14, 8, 3, "#ef6c00");
    fillRR(ctx, x + 3, y + 3, 10, 6, 3, "#ffe0b2");
  }
};

MH.Draw.projectile = function (ctx, b) {
  const g = ctx.createRadialGradient(b.x + b.w / 2, b.y + b.h / 2, 1, b.x + b.w / 2, b.y + b.h / 2, Math.max(4, b.w));
  g.addColorStop(0, "#fff8e1");
  g.addColorStop(1, b.color || "#ff7043");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(b.x + b.w / 2, b.y + b.h / 2, Math.max(3.2, b.w / 2), 0, Math.PI * 2);
  ctx.fill();
};

MH.Draw.particle = function (ctx, p) {
  ctx.globalAlpha = MH.clamp(p.life / p.max, 0, 1);
  ctx.fillStyle = p.color;
  if (p.spark) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha *= 0.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.s * 1.9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.s, p.s * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

MH.Draw.lavaBand = function (ctx, y, w, h, t) {
  if (y >= h) return;
  const g = ctx.createLinearGradient(0, y, 0, h);
  g.addColorStop(0, "#ffe0b2");
  g.addColorStop(0.18, "#ff7043");
  g.addColorStop(1, "#bf360c");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, y + 4);
  for (let x = 0; x <= w; x += 12) ctx.lineTo(x, y + Math.sin(t * 4 + x * 0.08) * 2.6);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();
};

