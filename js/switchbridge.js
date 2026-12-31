// Choose on the bank. Crossing the marked line is the only answer check.
MH.SwitchBridge=(()=>{
  const posts=[56,136,216];
  function create(site,save,last){
    const cap=MH.baseDiff(save)<4?4:MH.baseDiff(save)<7?9:16;
    const n=MH.randi(1,cap),low=MH.randi(1,cap),mid=low+MH.randi(1,cap);
    const weights=MH.shuffle([low,mid,low+mid+MH.randi(1,cap)]);
    const targets=[3,5,6,7,1,2,4].map(mask=>n+sum(weights,mask))
      .filter(x=>x!==last?.goal&&(cap>4||x<=22));
    const goal=MH.pick(targets.slice(0,3));
    return {x:site.x,edge:site.edge,end:site.end,after:site.after,weights,n,goal,mask:0,
      topic:"missing",misses:last?.misses||0,solved:false};
  }
  const sum=(numbers,mask)=>numbers.reduce((total,n,i)=>total+((mask>>i)&1?n:0),0);
  const active=(b,p)=>p.onGround&&p.y>214?posts.findIndex(x=>Math.abs(p.x+6-b.x-x)<32):-1;
  function question(b){
    const terms=b.weights.filter((_,i)=>b.mask&(1<<i));
    return {label:"BRIDGE",problem:{lines:["Make "+b.goal+" to cross",[b.n,...terms].join(" + ")+(terms.length?" = ?":" + ?")]}};
  }
  function hint(b,p){
    const i=active(b,p);
    if(i>=0)return "Use or ↓ to turn "+b.weights[i]+" "+(b.mask&(1<<i)?"off":"on")+". Wrong total −1 ♥";
    return b.mask?"Walk onto the bridge to check. Miss −1 ♥":"Stand by a switch and press Use or ↓";
  }
  function step(G,select){
    const b=G.bridge,p=G.player,px=p.x+6;
    G.atBridge=!!(b&&!b.solved&&!G.secret&&!G.boss&&G.defeated===b.after&&px>=b.x-28);
    if(!G.atBridge||p.dead)return;
    if(!b.flag){b.flag=true;G.checkpoint={x:b.x+18,y:224};G.dirty=true;}
    const i=active(b,p);
    if(select&&i>=0){
      b.mask^=1<<i;G.dirty=true;MH.Audio.sfx("latch");
    }
    if(px<b.edge)return;
    if(!b.mask){
      p.x=b.edge-7;p.vx=p.dash=0;return;
    }
    const total=b.n+sum(b.weights,b.mask);
    if(total===b.goal){
      b.solved=true;G.atBridge=false;return true;
    }
    G.bridgeFall={age:0,msg:"You made "+total+". The bridge needed "+b.goal+"."};
    return false;
  }
  function draw(c,G){
    const b=G.bridge;
    if(!b||G.secret||G.boss||b.end<G.cam.x||b.x>G.cam.x+500)return;
    const ink="#121535",gold="#ffe377",mint="#74ffda",age=G.bridgeFall?.age||0;
    const rect=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h)};
    const line=(x,y,X,Y,k,s)=>{c.strokeStyle=k;c.lineWidth=s;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()};
    const label=(x,y,s,k)=>{c.fillStyle=k;c.textAlign="center";c.font="bold 13px Trebuchet MS";c.fillText(s,x,y,49)};
    c.save();
    for(const [i,t] of posts.entries()){
      const x=b.x+t,on=b.mask&(1<<i),k=on?mint:gold,lx=x+(on?10:-10);
      rect(x-24,155,48,33,ink);rect(x-22,157,44,29,k);rect(x-20,159,40,25,"#243157");
      label(x,176,"+"+b.weights[i],k);
      line(x,227,lx,201,ink,7);line(x,226,lx,201,k,3);
      rect(lx-6,195,12,12,ink);rect(lx-4,197,8,8,k);
      rect(x-16,225,32,15,ink);rect(x-14,227,28,11,on?"#176452":"#544066");
      label(x,237,on?"ON":"off",k);
      if(!b.solved&&active(b,G.player)===i)label(x,149,"▼","white");
    }
    const k=b.solved?mint:age?"#ff7054":gold;
    for(const x of [b.edge,b.end]){
      rect(x-5,190,10,56,ink);rect(x-3,192,6,47,"#aa593c");rect(x-7,190,14,6,k);
    }
    for(let j=0;j<11;j++){
      const f=Math.min(1.3,Math.max(0,(age-j*.025)*2));
      c.save();c.translate(b.edge+16*j+8,240+64*f*f);c.rotate(f*(j%2?1:-1));
      rect(-8,-29,16,3,ink);rect(-8,-28,16,1,k);rect(-2,-29,3,29,"#512f3b");
      rect(-8,-1,16,11,ink);rect(-7,0,14,7,"#ac593c");rect(-7,0,14,3,k);
      c.restore();
    }
    if(!b.solved){
      rect(b.edge-2,147,56,26,ink);label(b.edge+26,165,"TEST →",k);
    }
    c.restore();
  }
  return {create,step,draw,question,hint};
})();
