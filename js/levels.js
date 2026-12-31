window.MH = window.MH || {};

MH.Levels = {};

MH.Levels.blank = function (w, h) {
  const rows = [];
  for (let y = 0; y < h; y++) {
    const r = [];
    for (let x = 0; x < w; x++) r.push(".");
    rows.push(r);
  }
  return rows;
};

MH.Levels.api = function (g) {
  const h = g.length, w = g[0].length;
  function inb(x, y) { return x >= 0 && y >= 0 && x < w && y < h; }
  return {
    w: w, h: h,
    put: function (x, y, ch) { if (inb(x, y)) g[y][x] = ch; },
    fill: function (x, y, ww, hh, ch) {
      for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) if (inb(x + i, y + j)) g[y + j][x + i] = ch;
    },
    ground: function (x, ww, top) {
      top = top == null ? 15 : top;
      for (let i = 0; i < ww; i++) {
        if (!inb(x + i, top)) continue;
        g[top][x + i] = "#";
        if (top + 1 < h) g[top + 1][x + i] = "#";
      }
    },
    gap: function (x, ww) {
      for (let i = 0; i < ww; i++) {
        if (!inb(x + i, 15)) continue;
        g[15][x + i] = ".";
        if (h > 16) g[16][x + i] = ".";
      }
    },
    plat: function (x, y, ww) { for (let i = 0; i < ww; i++) if (inb(x + i, y)) g[y][x + i] = "="; },
    coins: function (x, y, n, dx) {
      dx = dx == null ? 2 : dx;
      for (let i = 0; i < n; i++) if (inb(x + i * dx, y)) g[y][x + i * dx] = "C";
    },
    pipe: function (x, top) {
      top = top == null ? 13 : top;
      for (let y = top; y < 15; y++) { g[y][x] = "|"; g[y][x + 1] = "|"; }
      g[top][x] = "D"; g[top][x + 1] = "D";
    },
    spikes: function (x, n, y) { y = y == null ? 14 : y; for (let i = 0; i < n; i++) if (inb(x + i, y)) g[y][x + i] = "^"; },
    lava: function (x, n, y) {
      y = y == null ? 15 : y;
      for (let i = 0; i < n; i++) {
        if (inb(x + i, y)) g[y][x + i] = "~";
        if (inb(x + i, y + 1)) g[y + 1][x + i] = "~";
      }
    }
  };
};

MH.Levels.build = function (w, h, fn) {
  const g = MH.Levels.blank(w, h || 17);
  fn(MH.Levels.api(g), g);
  return g.map(function (r) { return r.join(""); });
};

MH.Levels.secretRoom = function (themeLoot, route) {
  return MH.Levels.build(30, 17, function (a) {
    a.ground(0, 30, 15);
    a.fill(0, 0, 1, 17, "#");
    a.fill(29, 0, 1, 17, "#");
    a.put(2, 14, "P");
    // Ten coins per route. All shelves allow jumping up through them.
    const paths = [
      [[5,12,3],[10,9,5],[17,12,2]],
      [[5,9,3],[10,12,3],[15,8,4]],
      [[5,12,2],[8,9,2],[11,6,3],[16,10,3]]
    ];
    for(const [x,y,count] of paths[route]){
      a.plat(x-1,y+1,count+2);
      a.coins(x,y,count,1);
    }
    a.put(20,14,themeLoot);

  });
};

function bossArena(flying,index) {
  return MH.Levels.build(40, 17, function (a) {
    a.ground(0, 40);
    a.fill(0, 0, 1, 17, "#");
    a.fill(39, 0, 1, 17, "#");
    if (flying) a.fill(0, 0, 40, 2, "#");
    a.put(3, 14, "P");
    a.put(4, 14, "*");
    const perches=[
      [[6,11,4],[25,11,4]],
      [[4,10,4],[17,9,4],[28,12,4]],
      [[5,12,5],[15,9,3],[24,12,5]],
      [[7,10,4],[20,11,5],[31,8,3]],
      [[4,9,4],[13,7,4],[23,10,4],[32,7,4]]
    ];
    perches[index].forEach(p=>a.plat(...p));
    a.put(18, flying ? 10 : 14, "B");
    // Three diamonds are already on the approach to this arena.
    a.coins(12, 13, 2, 10);
  });
}

MH.Levels.WORLDS = [
  {
    id: "meadow", name: "Sunny Meadow", theme: "grass", music: "grass",
    boss: { id: "sprout", name: "King Sprout", hp: 4, color: "#43a047" },
    levels: [
      { name: "First Steps", par: 70 },
      { name: "Hilltop Hop", par: 85 },
      { name: "Windy Path", par: 95 },
      { name: "King Sprout", par: 120, arena: bossArena(false,0), boss: true }
    ]
  },
  {
    id: "caves", name: "Crystal Caves", theme: "cave", music: "cave",
    boss: { id: "bat", name: "Crystal Bat", hp: 5, color: "#5e35b1" },
    levels: [
      { name: "Glow Tunnel", par: 80 },
      { name: "Bat Hollow", par: 90 },
      { name: "Deep Shaft", par: 100 },
      { name: "Crystal Bat", par: 130, arena: bossArena(true,1), boss: true }
    ]
  },
  {
    id: "frost", name: "Frostpeak", theme: "ice", music: "ice", ice: true,
    boss: { id: "yeti", name: "Frost Yeti", hp: 5, color: "#eceff1" },
    levels: [
      { name: "Snow Trail", par: 85 },
      { name: "Ice Bridge", par: 95 },
      { name: "Frozen Ridge", par: 105 },
      { name: "Frost Yeti", par: 140, arena: bossArena(false,2), boss: true }
    ]
  },
  {
    id: "ember", name: "Ember Keep", theme: "castle", music: "castle",
    boss: { id: "knight", name: "Magma Knight", hp: 6, color: "#bf360c" },
    levels: [
      { name: "Gatehouse", par: 90 },
      { name: "Lava Hall", par: 100, lavaRise: 2, lavaDelay: 36 },
      { name: "Throne Approach", par: 110, lavaRise: 2, lavaDelay: 34 },
      { name: "Magma Knight", par: 150, arena: bossArena(false,3), boss: true }
    ]
  },
  {
    id: "star", name: "Starlane", theme: "space", music: "space", lowgrav: true,
    boss: { id: "wyrm", name: "Void Wyrm", hp: 6, color: "#7c4dff" },
    levels: [
      { name: "Launch Pad", par: 90 },
      { name: "Asteroid Hop", par: 100 },
      { name: "Nebula Run", par: 115 },
      { name: "Void Wyrm", par: 160, arena: bossArena(true,4), boss: true }
    ]
  }
];

// A section is a traversal followed by a flat clearing. Each stage has its
// own sequence. Only the geometry within designated sections can vary.
const courses=[
  [
    ["Learn to land, then ride a flower", "start patrol bloom vault"],
    ["Take the high path over the hills", "terrace spring vault bridge canopy"],
    ["Glide over the pond", "orchard gust patrol vault bloom ferry"],
    ["Climb the branches to King Sprout", "spring vault guards crown"]
  ],[
    ["Set the counterweight to raise the lift", "hoist arch vault ferry"],
    ["Follow the upper tunnel past the bats", "tunnel guards crumble vault shaft"],
    ["Balance the loaded lift to reach the upper tunnel", "spire shelf hoist vault patrol chasm"],
    ["Reach the bat roost", "shaft patrol vault arch"]
  ],[
    ["Launch off the ice and brake on snow", "ramp meadow vault terrace"],
    ["Balance the bridge above the ice", "ferry bridge vault crumble patrol"],
    ["Skate between the red flags", "glacier guards vault slalom lift"],
    ["Leap from the ridge to the Yeti", "ridge vault ramp guards"]
  ],[
    ["Cool the vents with a dash", "forge patrol vault overpass"],
    ["Dash past the piston press", "kiln pads lava vault spire"],
    ["Cross the molten moat", "arch forge bridge guards vault furnace"],
    ["Time your run through the keep", "saw vault battlement guards"]
  ],[
    ["Link four rings in low gravity", "orbit ferry vault canopy"],
    ["Land on drifting rocks", "debris patrol vault drift stars"],
    ["Take the upper orbit", "stars lift orbit vault guards comets"],
    ["Follow the stars to the Void Wyrm", "drift vault rings patrol"]
  ]
];
const enemies=[
  ["EEE","EJE","JEE","EEJ"],["FEJ","JEF","ESE","FJE"],["REJ","JFE","EJR","FES"],
  ["SJE","RFE","ESR","JFS"],["FJF","SFR","RFJ","JSF"]
];
const heights=[
  [[0,1,0,0],[1,0,2,0,3],[0,2,0,1,2,1],[0,2,2,0]],
  [[0,0,2,1],[0,1,0,1,2],[3,2,0,0,1,0],[0,0,2,1]],
  [[0,0,1,2],[1,0,0,2,1],[2,0,0,0,2],[0,1,0,1]],
  [[0,0,1,0],[1,0,0,2,1],[0,2,1,0,1,3],[0,0,3,1]],
  [[0,0,1,3],[2,0,1,0,2],[2,1,0,2,0,1],[0,2,3,1]]
];
const lengths={start:0,vault:23,patrol:16,guards:21,pads:30,bridge:36,
  bloom:22,hoist:23,ramp:24,forge:22,orbit:26,slalom:27,gust:23};
const special=["bloom","hoist","ramp","forge","orbit","slalom","gust"];
// Matched alternatives keep each course's main lesson and puzzle location.
// A replay can lead over a ravine instead of through a rock arch, for example.
const alternatives={
  canopy:"orchard",orchard:"terrace",meadow:"ridge",arch:"chasm",
  ferry:"lift",shaft:"chasm",shelf:"crumble",terrace:"spire",drift:"comets",
  crown:"canopy",overpass:"battlement",spire:"ferry",ridge:"glacier",stars:"rings"
};
MH.Levels.generate=function(w,l,edition=0){
  const [goal,plan]=courses[w][l],sections=plan.split(" "),count=sections.length;
  if(edition)sections.forEach((type,i)=>{
    const second=alternatives[type];
    if(second&&!sections.includes(second)&&(edition+i)%3!==0)sections[i]=second;
  });
  const base=MH.Levels.WORLDS[w].levels[l];
  const lv={name:base.name,par:base.par,boss:!!base.boss,arena:base.arena,lavaRise:base.lavaRise,lavaDelay:base.lavaDelay,
    edition,sections,goal,count,patrols:[],machines:[],zones:[],traps:[],bridges:[],lowZones:[],clearings:[],
    vaultAfter:sections.indexOf("vault")};
  let cursor=5;
  const parts=sections.map((type,i)=>{
    // Successive plays rotate through tested high and low approaches.
    // Vary width and elevation independently while keeping the lesson intact.
    const variation=edition*173+Math.floor(edition/256)*97;
    const v=(w+l+i+Math.floor(variation/Math.pow(4,i)))%4;
    let span=lengths[type]??(16+v);
    const original=heights[w][l][i];
    const rise=edition&&original&&v===3?original%3+1:original;
    const approach=type==="start"?11:9+((variation>>>(2*i))&3);
    const from=cursor,x=cursor+span+approach;
    cursor=x+16;
    return {type,from,x,rise,span,v};
  });
  const width=cursor+9;
  const rewards=sections.map((s,i)=>i).filter(i=>!["start","vault","pads","bridge","guards","patrol"].includes(sections[i]));
  for(const i of sections.keys())if(!rewards.includes(i)&&sections[i]!=="vault"&&sections[i]!=="start")rewards.push(i);
  for(const i of sections.keys())if(!rewards.includes(i))rewards.push(i);
  const bonus=new Set(rewards.slice(0,3));
  lv.map=MH.Levels.build(width,17,(a,g)=>{
    a.ground(0,width);
    if(w===1)a.fill(0,0,width,2,"#");
    a.put(3,14,"P");
    parts.forEach(({type,from:b,x,rise,span,v},i)=>{
      const alt=v%2,d=Math.floor(v/2),floor=15-rise;
      let prize;
      const place=(j,y,ch)=>a.put(b+j,y,ch);
      const step=(j,h,n)=>a.fill(b+j,15-h,n,h,"#");
      const ledge=(j,y,n)=>{a.plat(b+j,y,n);a.coins(b+j,y-1,Math.ceil(n/2),2)};
      const gap=(j,n)=>{a.gap(b+j,n);if(w===3)a.lava(b+j,n)};
      const coil=(j,y)=>place(j,y,"O");
      const diamond=(j,y)=>{prize=[b+j,y]};
      const trap=(j,y,kind)=>lv.traps.push({type:kind,x:(b+j)*16+8,y:y*16,after:i});
      // Never put a threat in the launch or landing area of a puzzle.
      if(type==="start"){
        ledge(0,11,3);ledge(5-alt,8-d,3);a.coins(6,13,3);diamond(6-alt,7-d);
      }else if(type==="vault"){
        lv.shrine=b*16;
        a.coins(b,13,3,1);a.coins(b+19,13,3,1);
      }else if(type==="guards"||type==="patrol"){
        const pair=type==="guards";
        const kinds=pair?[w===1?"jumper":"charger",w===2?"walker":"jumper"]:
          [!w&&!l?"walker":["walker","jumper","charger"][(l+w)%3]];
        lv.patrols.push({after:i,types:kinds,left:(b+3)*16,gateX:(b+span-1)*16,floor:240});
        ledge(4+v,9-d,4);diamond(5+v,8-d);
        a.coins(b+span-6,13,2);
      }else if(type==="bridge"){
        lv.switchBridge={after:i,x:b*16,edge:(b+18)*16,end:(b+29)*16};
        a.coins(b+21,12,4);a.put(b+33,14,"*");
      }else if(type==="pads"){
        lv.machines.push({after:i,x:(b+21)*16,type:edition%2?"swing":"press"});
      }else if(special.includes(type)){
        const z={type,x:b*16,end:(b+span)*16,y:240,after:i,alt};
        lv.zones.push(z);
        if(type==="bloom"){
          ledge(6,10,4);ledge(12,7+d,5);ledge(18,11,3);
          coil(10,8);diamond(14,6+d);
          if(l===2)gap(10,4);
        }else if(type==="gust"){
          ledge(1,12,4);ledge(8,7,4);ledge(15,9+d,4);
          coil(6,8);coil(13,7);gap(8,4);diamond(10,6);
        }else if(type==="hoist"){
          // The deck and gate travel in opposite directions. The far side
          // is solid rock above or below the doorway, all the way to the bank.
          z.x+=128;z.end+=32;z.travel=l===2?128:112;
          const height=z.travel/16;
          step(17,height,5);step(22,4,3);
          a.fill(b+17,2,2,13-height,"K");
          a.coins(b+19,14-height,2);diamond(20,14-height);
          a.coins(b+22,10,2);
        }else if(type==="ramp"||type==="slalom"){
          a.fill(b+2,15,6,1,">");ledge(8,11,4);ledge(12,9-d,5);
          coil(11,9-d);a.coins(b+3,14,3);diamond(14,8-d);
          if(l===3)gap(9,4);
          a.coins(b+15,14,3);
        }else if(type==="forge"){
          ledge(3,12,4);ledge(10,9-d,4);ledge(16,11,4);
          a.coins(b+6,14,2);coil(15,9);diamond(12,8-d);
        }else{
          ledge(4,12,3);ledge(10,9,3);ledge(18,10,4);
          for(const [j,k] of [[5,5],[11,8],[17,7],[21,4]])coil(j,15-k);
          a.coins(b+12,7,3);diamond(14,7);
          if(l===2){gap(8,4);place(10,12,"L");}
          lv.lowZones.push({x:z.x+24,w:z.end-z.x-72});
        }
      }else{
        // A low route remains available below each optional upper reward.
        switch(type){
          case "terrace":case "shelf":case "ridge":
            step(1,1,3);step(4,2+d,4);step(8,4,4);step(12,2,3);
            ledge(1,10,3);ledge(6+alt,7,4);diamond(7+alt,6);
            if(type==="ridge")trap(10,11,"vent");else coil(12,9);break;
          case "spring":case "crown":
            step(1,1,3);place(2,13,"n");ledge(4,10,3);
            ledge(8,6+d,5);coil(6,7+d);diamond(10,5+d);
            if(type==="crown"){step(9,3,3);step(12,2,3);}else gap(8,3+alt);
            break;
          case "orchard":case "meadow":case "canopy":
            ledge(5,9+alt,4);ledge(10,6+d,4);ledge(14,10,2);
            place(2,11,"?");diamond(12,5+d);
            if(type==="canopy")gap(9,4);else step(8,1,3);
            break;
          case "arch":case "tunnel":case "overpass":
            a.fill(b+4,9,7+alt,2,"#");ledge(0,11,3);
            ledge(5+alt,6,4);ledge(12,11,3);a.coins(b+5,14,3);
            diamond(7+alt,5);if(type==="tunnel")trap(8,15,"roller");else coil(11,7);
            break;
          case "shaft":case "lift":case "furnace":
            // A single jump onto the car reaches a high gallery in one ride.
            step(1,2,3);place(6,12,"V");ledge(9,6,5);
            for(const y of [6,8,10])place(7,y,"C");
            diamond(11+alt,5);
            if(type==="furnace")gap(6,4);else ledge(12,12,3);
            coil(14,9+d);
            break;
          case "chasm":case "rings":case "lava":
            // The ring joins both banks. The lower route has a small island
            // between two jumps, with room to stop and launch again.
            ledge(0,11,4);coil(3,9);gap(4,3+alt);gap(11,3);
            lv.bridges.push({ring:b+3,x:b+4,y:11,width:9});
            ledge(13,11,3);diamond(9,10);coil(14,7);
            a.coins(b+5,10,2);place(11,10,"C");
            break;
          case "crumble":case "debris":case "glacier":
            gap(3,3);gap(10,3+alt);place(3,12,"L");place(10,11,"L");
            ledge(6,9-d,4);diamond(8,8-d);coil(12,8);break;
          case "kiln":case "saw":case "battlement":
            if(type==="saw")trap(9,15,"roller");
            else {step(5,2,7);trap(8,13,"vent");}
            ledge(1,11,4);ledge(7+alt,7+d,4);ledge(13,11,3);diamond(9+alt,6+d);break;
          case "ferry":case "drift":case "comets":{
            const deck=10+alt;
            ledge(0,deck,4);place(4,deck,"M");ledge(14,deck,2);
            a.coins(b+5,deck-1,5);diamond(8,deck-1);gap(6,4);
            if(type==="comets"){coil(4,6);coil(12,6);}break;
          }
          case "spire":case "stars":
            step(1,2,2);step(5,4,3);step(10,3,3);step(13,1,2);
            ledge(2,9,2);ledge(7+alt,6,3);diamond(8+alt,5);coil(13,8+d);break;
          default:throw Error("Unknown course section "+type);
        }
      }
      if(bonus.has(i)){
        if(prize)a.put(...prize,"Y");
        else {a.plat(x-9,10,3);a.put(x-8,9,"Y");}
      }
      // A level runway on both sides means that the chase cannot strand
      // an answer on a different floor, even on the descending routes.
      if(rise)a.fill(x-7,floor,21,rise,"#");
      a.put(x-5,floor-1,"*");
      if(i===count-1||i===2&&count>4)a.put(x-3,floor-1,"H");
      const kinds=!w&&!l&&!i?"EEE":enemies[w][(l+i+v+Math.floor(i/2))%4];
      [...kinds].forEach((kind,k)=>a.put(x+4*k,floor-1,kind));
      lv.clearings.push({x,floor});
    });
    a.coins(cursor,13,3);a.put(width-4,14,"G");
  });
  return lv;
};
// Check the lower path without help from moving platforms, boosts or bonus
// shortcuts. On level ground a full jump covers 7.8 tiles and rises 5.25.
// Leave three tiles for takeoff/landing error and stop the run at each puzzle.
MH.Levels.audit=function(lv){
  const m=lv.map,flat=m.join(""),issues=[],width=m[0].length;
  const check=(ok,msg)=>{if(!ok)issues.push(lv.name+" "+msg)};
  check(m.every(row=>row.length===width),"uneven map");
  check((flat.match(/Y/g)||[]).length===3,"diamond count");
  check((flat.match(/[EJFRAS]/g)||[]).length===lv.count*3,"enemy count");
  check(flat.includes("P")&&flat.includes("G"),"entrance or goal");
  check(!lv.boss||lv.arena.join("").includes("B"),"boss");
  check(lv.shrine>0&&lv.vaultAfter>0,"missing vault");
  const floors=Array.from({length:width},(_,x)=>{
    if(!"#><".includes(m[15][x]))return null;
    let y=15;
    while(y>1&&"#n".includes(m[y-1][x]))y--;
    return y;
  });
  const hoists=new Set();
  for(const z of lv.zones.filter(z=>z.type==="hoist")){
    const b=z.x/16,gate=b+9,exit=15-z.travel/16;
    hoists.add(gate);
    check(floors.slice(b-10,gate).every(f=>f===15),"level switch bank");
    check(m.slice(2,15).every(r=>r.slice(b+3,gate)==="......"),"hoist shaft");
    check(m.slice(0,15).every((r,y)=>r.slice(gate,gate+2)===
      (y>=2&&y<exit?"KK":"##")),"mine gate seal");
    check(floors.slice(gate,gate+5).every(f=>f===exit)&&
      m.slice(exit-3,exit).every(r=>!/[#?^]/.test(r.slice(gate,gate+5))),"hoist landing");
  }
  for(let x=0;x<width;x++){
    const y=floors[x];
    if(y==null){
      let to=x;
      while(to<width&&floors[to]==null)to++;
      check(to-x<=4&&to<width&&floors[x-1]===floors[to],"jump span "+x);
      check(floors[x-1]===floors[x-2]&&floors[to]===floors[to+1],"jump banks "+x);
      check(m.slice(8,15).every(r=>!/[#?^]/.test(r.slice(x-2,to+2))),"jump clearance "+x);
      x=to-1;continue;
    }
    check(!/[#?^]/.test(m[y-1][x]+m[y-2][x]),"walk clearance "+x);
    if(x&&floors[x-1]!=null&&!hoists.has(x))check(Math.abs(y-floors[x-1])<=4,"step height "+x);
    if(m[y-1][x]==="*")check(floors.slice(x-2,x+3).every(n=>n===y),"unsafe flag "+x);
    if(m.some(row=>row[x]==="?"))check(y===15&&floors[x-1]===15&&floors[x+1]===15,"unsafe block "+x);
  }
  for(const {x,floor} of lv.clearings){
    check(floors.slice(x-6,x+13).every(y=>y===floor),"enemy runway "+x);
    check(!m.slice(floor-6,floor-1).some(r=>/[#=?^MLV]/.test(r.slice(x-4,x+12))),"stomp clearance "+x);
  }
  for(let y=0;y<m.length;y++)for(let x=0;x<width;x++){
    if(m[y][x]==="V"){
      check(m[y-6][x+3]==="="&&m.slice(y-8,y+1).every(r=>!/[#K=?]/.test(r.slice(x,x+3))),"vertical rail "+x);
    }else if(m[y][x]==="M"){
      check(m[y][x-1]==="="&&m[y][x+10]==="="&&m.slice(y-2,y+1).every(r=>!/[#K=?]/.test(r.slice(x,x+10))),"express rail "+x);
    }
  }
  for(const {x,y,width:n,ring} of lv.bridges)
    check(m[y-2][ring]==="O"&&m[y][x-1]==="="&&m[y].slice(x,x+n)===".".repeat(n),"ring bridge "+x);
  for(const t of lv.traps){
    const x=Math.floor(t.x/16);
    check(floors.slice(x-1,x+2).every(y=>y===t.y/16),"trap slope "+x);
  }
  for(const p of lv.patrols){
    const a=p.left/16,b=p.gateX/16;
    check(b-a>=6*p.types.length&&m[15].slice(a,b)==="#".repeat(b-a)&&
      m.slice(12,15).every(r=>!(/[^.C]/.test(r.slice(a,b)))),"unsafe patrol");
  }
  for(const h of lv.machines){
    const start=h.x/16-21;
    check(m[15].slice(start,start+30)==="#".repeat(30)&&
      m.slice(5,15).every(row=>!(/[^.]/.test(row.slice(start,start+30)))),"obstructed machine");
  }
  return issues;
};
// Compare the actual terrain. Moving a reward or changing a monster does
// not qualify a replay as a fresh layout. Keep only the compact course IDs.
MH.Levels.terrain=lv=>lv.map.join("").replace(/[EFJASRPCHY*]/g,".");
MH.Levels.course=function(w,l,edition,played=[]){
  const prior=new Set(played.map(n=>MH.Levels.terrain(MH.Levels.generate(w,l,n))));
  for(let i=0;i<256;i++){
    const route=MH.Levels.generate(w,l,edition+i);
    if(!prior.has(MH.Levels.terrain(route))&&!MH.Levels.audit(route).length)return route;
  }
  throw Error("No valid route for stage "+w+"-"+l);
};
MH.Levels.WORLDS.forEach((world,w)=>world.levels.forEach((lv,l)=>{
  Object.assign(lv,MH.Levels.generate(w,l,0));
}));
MH.Levels.validate=()=>MH.Levels.WORLDS.flatMap(w=>w.levels.flatMap(MH.Levels.audit));
