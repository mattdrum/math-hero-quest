// High-resolution sprite atlases rendered in the original 480 x 272 world coordinates.
(function(D){
  const world = {grass:0, cave:1, ice:2, castle:3, space:4};
  const ink = "#151332";
  function load(url) {
    const img = new Image();
    img.src = url;
    return img;
  }
  const sky = load("valley.webp"), realms = load("realms.webp");
  const sheets = {heroes:load("heroes.webp"),foes:load("foes.webp"),action:load("action.webp")};
  const mod = (v,n) => (v%n+n)%n;
  function box(c,x,y,w,h,color) {
    c.fillStyle=color;
    c.fillRect(x,y,w,h);
  }
  function spark(c,x,y,r,color) {
    if(r<=0) return;
    box(c,x-r,y-.5,r*2,1,color);
    box(c,x-.5,y-r,1,r*2,color);
    if(r>2) box(c,x-1,y-1,2,2,"white");
  }
  function oval(c,x,y,w,h,color) {
    c.beginPath();
    c.ellipse(x,y,w,h,0,0,Math.PI*2);
    c.fillStyle=color;
    c.fill();
  }
  D.background = function(c,theme,cx,cy,t,w,h){
    const k=world[theme]||0;
    const img=k?realms:sky;
    if(!img.naturalWidth){box(c,0,0,w,h,D.themes[theme].skyTop);return;}
    const src=k?[k%2?1:837,k<=2?1:472,834,468]:[0,0,img.width,img.height];
    // Pan more slowly than the level. Reflected repeats keep the horizon continuous.
    const travel=cx*.092, span=w+8, first=Math.floor(travel/span);
    c.save();
    for(let i=first;i<=first+1;i++){
      c.save();
      c.translate(i*span-travel+(i%2?span:0),-Math.min(5,cy*.04));
      if(i%2)c.scale(-1,1);
      c.drawImage(img,...src,0,0,span+.45,h+5);
      c.restore();
    }
    const mist=c.createLinearGradient(0,h*.57,0,h);
    mist.addColorStop(0,"#0b164000");
    mist.addColorStop(1,k?"#0b102880":"#147b7250");
    c.fillStyle=mist; c.fillRect(0,h*.57,w,h*.43);
    // Near and far drifts of pollen, crystal glints, snow, embers and stars.
    for(let i=0;i<(k===2?65:32);i++){
      const z=(i%5+2)/7, phase=i*2.37+t*(.5+z);
      const speed=[-6,-10,32,-30,0][k];
      const x=mod(i*97.31-cx*(.13+.34*z)+Math.sin(phase)*(k===4?0:7)+t*z*[11,1,-20,8,0][k],w+14)-7;
      const y=mod(i*43.09+t*z*speed,h);
      c.globalAlpha=.35+.28*Math.sin(phase)+z*.22;
      if(k===2) box(c,x,y,z*1.8,z*1.8,"#fff");
      else if(k===3) {
        box(c,x,y,1.3,z*4,"#ff7621"); box(c,x,y,1.3,1.5,"#fff58c");
      } else spark(c,x,y,z*(1.4+Math.sin(phase)*1.3),["#fff9ab","#71faff",0,0,"#ffeaff"][k]);
    }
    if(k===4){
      const s=mod(t,5);
      if(s<1)for(let j=0;j<22;j++){
        c.globalAlpha=(1-j/22)*Math.sin(s*Math.PI);
        box(c,425-210*s+j*2,38+102*s-j,2,1.2,"white");
      }
    }
    c.restore();
  };

  const ground=load("ground.webp");
  // Sample a continuous two-tile-deep surface, aligned to the level grid.
  D.terrain=function(c,theme,ch,x,y,t,edge){
    const k=world[theme], ledge=ch==="=";
    const a=x/16, seed=mod(a*37+y,17);
    const top=ledge||edge.top||ch==="T";
    const start=[15,253,503,753,1006][k], mid=[132,376,626,878,1129][k];
    const end=[248,499,749,1001,1252][k];
    const sy=top?start:mid, h=ledge?9:16;
    const dx=mod(a,12)*104;
    if(ground.naturalWidth){
      c.drawImage(ground,dx,sy,104,ledge?72:top?mid-start:end-mid,x,y,16.18,h+.15);
    }else box(c,x,y,16,h,D.themes[theme].dirt);
    if(top){
      box(c,x,y,16.1,1,"#181530c2");
      if(k===0&&!ledge){
        const u=x+4+seed%8;
        box(c,u,y-2,1,3,"#539333");box(c,u+1,y-3,1,2,"#9fe632");box(c,u-2,y-1,2,1,"#a8eb32");
        if(seed%4===0){
          const dx=Math.round(Math.sin(t*2+a));
          box(c,u,y-5,1,5,"#308933");spark(c,u+dx,y-5,2.6,seed?"#fff":"#ffacc3");
          box(c,u+dx-1,y-6,2,2,"#ffa909");
        }
      }
      if((k===1||k===4)&&seed%3===0)spark(c,x+6,y+2,2*Math.sin(t*3+a),"#fff");
    }
    if(edge.left)box(c,x,y,1,h,ink);
    if(edge.right)box(c,x+15,y,1,h,ink);
    if(ledge||edge.bottom)box(c,x,y+h-1,16,1,ink);
  };
  D.trap=function(c,h,t,theme){
    const roller=h.type==="roller",ready=h.ready||0;
    const active=ready>=1,hot=h.height>0;
    const cycle=h.cycle||0;
    const warning=!active||(!roller&&cycle>2.4);
    const color=warning?"#ffe57b":hot?"#ff643e":"#62ffb1";
    const accent=["#ff663e","#d291ff","#7deeff","#ffb334","#ff69db"][world[theme]];
    c.save();c.translate(h.x,h.y);
    const size=roller?39:17;
    box(c,-size,-3,2*size,6,"#221940");
    box(c,-size+1,-2,2*size-2,2,color);
    for(let j=-size+2;j<size-2;j+=6)box(c,j,1,3,2,"#8997be");
    if(roller){
      c.save();c.translate(h.dx,-13);c.rotate(h.dx/11);
      for(let j=0;j<8;j++){
        c.rotate(Math.PI/4);c.beginPath();c.moveTo(-4,-8);c.lineTo(0,-14);c.lineTo(4,-8);
        c.lineWidth=2;c.strokeStyle=ink;c.stroke();c.fillStyle="#fff0c4";c.fill();
      }
      oval(c,0,0,11,11,ink);oval(c,0,0,9,9,accent);oval(c,0,0,7,7,"#44234a");
      box(c,-5,-2,4,3,color);box(c,1,-2,4,3,color);
      c.restore();
    }else{
      box(c,-14,-6,28,5,ink);
      for(let j=-10;j<=10;j+=5)box(c,j-1,-5,3,3,color);
      if(hot)for(let i=-1;i<=1;i++){
        const height=h.height*(i ? .76 : 1);
        c.save();c.translate(i*7,-4);c.scale(1,height/40);
        for(const [r,col] of [[7,ink],[6,accent],[3,"#fff59d"]]){
          c.beginPath();c.moveTo(-r,0);c.quadraticCurveTo(-r,-21,Math.sin(t*13+i)*3,-15-r*3.2);
          c.quadraticCurveTo(r,-21,r,0);c.fillStyle=col;c.fill();
        }c.restore();
      }
    }
    if(warning){
      const y=roller?-39:-28;
      c.save();c.translate(0,y);c.rotate(Math.PI/4);
      box(c,-8,-8,16,16,ink);box(c,-6.5,-6.5,13,13,color);c.restore();
      box(c,-1.3,y-5,2.6,6,ink);box(c,-1.3,y+2,2.6,2.6,ink);
      box(c,-13,y+12,26,3,ink);box(c,-12,y+12,24*(active?(cycle-2.4)/.8:ready),2,color);
    }
    c.restore();
  };
  D.ring=function(c,it,t){
    c.save();
    if(it.bridge){
      const {x,y,width}=it.bridge;
      c.save();c.translate(x*16,y*16);
      if(!it.taken){
        c.setLineDash([5,4]);c.lineDashOffset=-t*16;
        for(const [color,widthPx] of [["#172653",3],["#87fff3",1.6]]){
          c.strokeStyle=color;c.lineWidth=widthPx;c.beginPath();c.moveTo(0,1);c.lineTo(width*16,1);c.stroke();
        }
      }else{
        for(let j=0;j<width;j++){
          const x=j*16;
          box(c,x,0,16,9,"#302454");box(c,x+.6,1,14.8,6,"#137794");
          box(c,x+.6,1,14.8,2,"#87fff3");box(c,x+6,4,4,3,"#ffcc54");
          if(j%2===0)spark(c,x+7,1,1.5+Math.sin(t*4+j),"white");
        }
      }
      c.restore();
    }
    if(!it.taken){
      c.translate(it.x+8,it.y+8+Math.sin(t*3)*1.3);
      const halo=c.createRadialGradient(0,0,3,0,0,23);
      halo.addColorStop(0,"#fff69470");halo.addColorStop(1,"#ffe04700");
      box(c,-23,-23,46,46,halo);
      c.save();c.scale(.92+.07*Math.cos(t*5),1);
      for(const [r,w,col] of [[13,5.6,"#662954"],[13,3.8,"#ff9821"],[12,2.1,"#fff67a"]]){
        c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.strokeStyle=col;c.lineWidth=w;c.stroke();
      }
      for(let j=0;j<4;j++){
        const a=j*Math.PI/2+t;
        spark(c,13*Math.cos(a),13*Math.sin(a),j%2?2.3:4.3,"#ffffdf");
      }
      c.restore();
      if(it.bridge)c.rotate(Math.PI/2);
      for(const dy of [1,2]){
        c.beginPath();c.moveTo(-5,dy);c.lineTo(0,dy-5);c.lineTo(5,dy);
        c.strokeStyle=dy===1?"#472455":"#fffdb1";c.lineWidth=dy===1?4:2;c.stroke();
      }
    }
    c.restore();
  };
  D.star=function(c,x,y,r,active){
    c.beginPath();
    for(let i=0;i<10;i++){
      const angle=(i*2-5)*Math.PI/10, size=i%2?r*.52:r;
      c.lineTo(x+Math.cos(angle)*size,y+Math.sin(angle)*size);
    }
    c.closePath();c.lineWidth=1.1;c.strokeStyle=active?"#903400":"#86a1d6";
    c.fillStyle=active?"#ffda28":"#334774";c.fill();c.stroke();
    if(active)box(c,x-r*.28,y-r*.32,r*.38,r*.32,"#ffffbf");
  };

  function sprite(c,name,i,w,h,shift=0) {
    const img=sheets[name];
    if(!img.naturalWidth)return;
    c.drawImage(img,...MH.frames[name][i],-w/2+shift,-h,w,h);
  }
  // Reuse the existing animation timing with alternate costume palettes.
  const costumes=new Map();
  function costumeFrame(skin,frame,rect){
    if(!sheets.heroes.naturalWidth)return null;
    const key=[skin.id,frame,skin.dye].join("/");
    if(costumes.has(key))return costumes.get(key);
    const tile=document.createElement("canvas");
    tile.width=rect[2];tile.height=rect[3];
    const g=tile.getContext("2d");
    g.drawImage(sheets.heroes,...rect,0,0,tile.width,tile.height);
    try{
      const pixels=g.getImageData(0,0,tile.width,tile.height),p=pixels.data;
      for(let i=0;i<p.length;i+=4){
        const r=p[i],v=p[i+1],b=p[i+2];
        if(skin.dye && Math.max(r,v,b)-Math.min(r,v,b)>26 && !(r>v && v>b && v>r*.48 && b>r*.25)){
          const tone=Math.max(r,v,b)/220;
          for(let k=0;k<3;k++)p[i+k]=skin.dye[k]*tone+Math.max(0,tone-1)*440;
        }else if(skin.id==="nova" && b>v+24 && b>r){
          p[i]=v*.5;p[i+1]=b*.91;p[i+2]=b;
        }else if(skin.id==="sol" && r>b+50 && v>b+45 && v>r*.58){
          p[i]=r;p[i+1]=v*.48;p[i+2]=v*.43;
        }
      }
      g.putImageData(pixels,0,0);
    }catch{}
    costumes.set(key,tile);
    return tile;
  }
  D.player=function(c,p,skin,t){
    const row=skin.row ?? MH.SKINS.indexOf(skin);
    const speed=Math.abs(p.vx);
    const running=p.onGround&&speed>18;
    const gait=Math.floor((p.stride||0)/7)%4;
    let frame=0;
    if(p.dead||p.hitT>.19||p.pound||p.jumpAnt>0||p.skid>0||p.land>0)frame=5;
    else if(!p.onGround||p.victory)frame=4;
    else if(running)frame=[1,2,3,2][gait];
    const x=p.x+6,y=p.y+16;
    const lift=frame===0?Math.sin(t*3.5)*.55:running&&frame===2?1.6:0;
    c.save();
    c.translate(x,y);
    if(p.onGround)oval(c,0,0,11,2.1,"#170d3988");
    if(p.hitT>0&&!p.dead){
      const u=1-p.hitT/.38,shock=Math.sin(Math.PI*u);
      const col=p.blocked?"#7bfaff":"#ff735c";
      c.save();c.translate(0,-14);c.globalAlpha=1-u*u;
      for(let i=0;i<9;i++){
        c.rotate(2*Math.PI/9);
        const r=15+u*18;
        c.fillStyle=i%2?col:"#fff6cf";
        if(p.blocked){c.beginPath();c.moveTo(r,-4);c.lineTo(r+5,0);c.lineTo(r,3);c.fill();}
        else c.fillRect(r,-1,2+(1-u)*9,2);
      }
      c.strokeStyle=col;c.lineWidth=2*(1-u);c.beginPath();c.arc(0,0,12+18*u,0,Math.PI*2);c.stroke();
      c.restore();
      c.translate(0,-12);c.rotate(p.hitDir*shock*(p.blocked ? .14 : .55));
      c.scale(1+shock*.16,1-shock*.19);c.translate(0,12);
    }else if(p.retry&&!p.dead){
      const tilt=Math.sin(Math.PI*Math.min(1,p.retry.t/.43));
      c.translate(0,-13);c.rotate(Math.sign(p.retry.to-p.retry.from)*tilt*.38);c.translate(0,13);
      spark(c,12*tilt,-31,2.6,"#ffcd69");
    }else if(p.invuln>0&&!p.dead)c.globalAlpha=.72+.20*Math.cos(t*22);
    if(p.pound)for(let j=0;j<5;j++)box(c,j*5-10,-27-j%3*5,1,7+j%3*3,"#fff9a6");
    if(p.shield){
      c.save();c.globalAlpha*=.12+.88*(p.shieldFade??1);
      oval(c,0,-14,19,19,"#64edff45");
      c.strokeStyle="#9effff";c.lineWidth=1.3;c.stroke();
      spark(c,17*Math.cos(t*4),-14+17*Math.sin(t*4),3,"white");c.restore();
    }
    c.translate(0,-lift);
    if(p.dead)c.rotate(Math.min(3.14,Math.abs(p.vy)*.012));
    c.scale(frame===4?-p.facing:p.facing,1);
    if(skin.companion){
      const bob=Math.sin(t*5)*2;
      c.save();c.translate(-15,-21+bob);
      const col=skin.companion;
      if(skin.pet===1||(!skin.pet&&skin.id==="nova")){
        oval(c,0,0,7,6,ink);oval(c,0,0,6,5,col);oval(c,0,0,5,3,"#222550");
        box(c,-3,-1,2,2,"white");box(c,1,-1,2,2,"white");spark(c,0,-7,2,col);
      }else{
        for(let j=0;j<8;j++){c.rotate(Math.PI/4);box(c,-1,4,2,3,col)}
        oval(c,0,0,5,5,ink);oval(c,0,0,4,4,"#ffe777");
        box(c,-2,-1,1,2,ink);box(c,1,-1,1,2,ink);
      }
      c.restore();
      spark(c,-13,-11-bob,2,col);
    }
    const h=[30,29,29,30,31,24][frame];
    const rect=MH.frames.heroes[row*6+frame];
    const w=h*rect[2]/rect[3];
    const outfit=(skin.companion||skin.dye) && costumeFrame(skin,frame,rect);
    if(outfit)c.drawImage(outfit,-w/2+(frame===4?-1:-3),-h,w,h);
    else sprite(c,"heroes",row*6+frame,w,h,frame===4?-1:-3);
    if(skin.hat){
      c.translate(frame===4?-1:-2,-h+3);
      if(skin.hat===1){
        box(c,-7,-3,14,5,ink);box(c,-6,-3,12,4,"#f59d24");
        for(let j=-5;j<=5;j+=5)box(c,j-1,-6,3,6,"#ffe65a");
        box(c,-1,-2,3,2,"#e63169");
      }else if(skin.hat===2){
        for(let d of [-1,1]){box(c,6*d-2,-6,5,8,ink);box(c,6*d-1,-4,3,5,"#ff8fae");}
      }else{
        oval(c,0,-5+Math.sin(t*4),9,2.4,"#fff580");
        oval(c,0,-5+Math.sin(t*4),6,1,ink);spark(c,7,-6,3,"white");
      }
    }
    c.restore();
  };

  D.enemy=function(c,e,t,theme,player){
    const k=world[theme],boss=e.boss;
    const col=boss?4:({walker:0,jumper:1,flyer:2,shooter:3,armored:3,charger:1})[e.type];
    const idx=k*5+col;
    const flying=col===2||e.bossId==="bat"||e.bossId==="wyrm";
    const phase=mod(e.t*(flying?4:1.85)+(e.id||0)*.37,1);
    const firing=(boss||e.type==="shooter")&&e.shoot<.32;
    const action=!e.dormant&&(firing||e.taunt>0||e.charge>0||e.swapHop||
      (flying?phase<.5:e.type==="jumper"?!e.onGround:phase<(boss ? .22 : .32)));
    const sheet=action?"action":"foes";
    const rect=MH.frames[sheet][idx];
    const width=boss?49:col===2?31:col===0?27:26;
    const height=Math.min(boss?38:25,width*rect[3]/rect[2]+(col===0?2:0));
    const bob=flying?0:Math.max(0,Math.cos((phase-.15)*Math.PI*2))*(action?2:0);
    c.save();
    c.translate(e.x+e.w/2,e.y+e.h);
    if(e.dormant)c.globalAlpha*=.56;
    if(boss && e.phase==="defeat"){
      const u=MH.clamp((e.defeatT-.12)/.69,0,1);
      c.translate(0,-height/2);
      c.rotate(e.launch*u*Math.PI*1.8);
      const size=1-.52*u*u;
      c.scale(size,size);
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3+u*3;
        spark(c,Math.cos(a)*27,Math.sin(a)*27,3,"#ffeb7e");
      }
      c.translate(0,height/2);
      if(e.defeatT<.12)c.globalAlpha=.6;
    }
    if(!flying&&e.onGround&&e.phase!=="defeat")oval(c,0,0,width*.46,2.2,"#10082a88");
    const dir=boss||e.type==="shooter"||flying?(player.x>e.x?1:-1):e.dir;
    if(firing||e.charge>0){
      c.globalAlpha*=.8;
      spark(c,dir*width*.45,-height*.53,4+2*Math.sin(t*25),"#ffd451");
    }
    if(e.hurtFlash>0&&Math.floor(t*18)%2)c.globalAlpha*=.46;
    c.translate(0,-bob);
    c.scale(-dir,1);
    if(e.popping)c.rotate(Math.max(0,.2-e.popT)*6);
    sprite(c,sheet,idx,width,height);
    c.restore();
  };
  D.guardMark=function(c,x,y,t,warn){
    c.save();
    c.translate(x,y+Math.sin(t*4)*1.1);
    c.fillStyle=warn?"#9e233f":"#202347";
    c.strokeStyle=warn?"#fff4c1":"#ffd461";
    c.lineWidth=1.5;
    D.roundRect(c,-10,-9,20,18,6);c.fill();c.stroke();
    if(warn){
      c.fillStyle="#fff5bd";c.fillRect(-1.7,-6,3.4,7);c.fillRect(-1.7,2.5,3.4,3);
    }else for(const sign of [-1,1]){
      c.save();c.rotate(sign*.78);
      c.fillStyle="#ffd25a";c.fillRect(-1,3,2,5);c.fillRect(-3.5,2.5,7,1.8);
      c.fillStyle="#f1ffff";c.beginPath();c.moveTo(0,-8);c.lineTo(1.3,-5);
      c.lineTo(1.3,2.5);c.lineTo(-1.3,2.5);c.lineTo(-1.3,-5);c.fill();c.restore();
    }
    c.restore();
  };
  D.answer=function(c,e,occupied,position,aimed=false){
    if(e.dormant||e.popping||e.answer==null)return;
    c.save();
    const flipping=e.flipT>0, old=e.flipT>.20, miss=old&&e.missedBadge;
    const label=String(old?e.oldAnswer:e.answer), on=position==="On", above=position==="Above";
    const compactView=window.innerHeight>=window.innerWidth*1.42;
    const size=compactView?(aimed?21:17):(aimed?15:on?10.5:12);
    c.font="900 "+size+"px Trebuchet MS, sans-serif";
    const w=Math.min(compactView?57:46,Math.max(20,Math.ceil(c.measureText(label).width)+8));
    const h=Math.ceil(size+4);
    const x=Math.round(e.x+e.w/2);
    const foot=Math.round(e.y+e.h);
    let y=above?foot-28-h:on?foot-9-h/2:foot+2;
    if(y+h>271)y=foot-h-2;
    const collides=()=>occupied.some(r=>Math.abs(r.x-x)<(w+r.w)/2+1&&y+h>r.y-2&&y<r.y+r.h+2);
    if(collides()){y=foot-28-h;while(collides())y-=h+3;}
    occupied.push({x,y,w,h});
    if(flipping){
      const scale=Math.min(1,Math.abs(e.flipT-.20)*6);
      c.translate(x,y+7.5);c.scale(scale,1);c.translate(-x,-y-7.5);
    }
    if(y>=foot || y<foot-24){
      const edge=y>=foot?y:y+h;
      c.beginPath();c.moveTo(x-4,edge);c.lineTo(x,y>=foot?foot-2:foot-24);c.lineTo(x+4,edge);c.fillStyle=ink;c.fill();
    }
    D.roundRect(c,x-w/2,y,w,h,4);
    c.fillStyle=miss?"#ff967b":aimed?"#8af4ff":flipping&&!old?"#ffdd72":"#fffde7";c.fill();
    c.strokeStyle=ink;c.lineWidth=aimed?2.4:1.4;c.stroke();
    c.textAlign="center";c.textBaseline="middle";c.fillStyle=ink;
    c.fillText(label,x,y+h/2+.5,w-4);
    if(miss)box(c,x-w/2+2,y+h/2,w-4,1.5,"#ae2445");
    c.restore();
  };
  D.gold=function(c,x,y,t){
    const spin=Math.abs(Math.cos(t));
    c.save();c.translate(x,y);c.scale(.34+.66*spin,1);
    for(const [r,dy,color] of [[7.3,0,"#692328"],[6.4,0,"#f28000"],[5.7,-.5,"#fff56c"],[4.5,0,"#cb5a04"],[3.8,.5,"#ffbd00"]]){
      oval(c,0,dy,r*.88,r,color);
    }
    box(c,-1,-2.8,2,5.6,"#fff288");c.restore();
    spark(c,x+4,y-4,Math.sin(t*2)*2.5,"#fff");
  };
})(MH.Draw);

