// Optional crossings. A solve and a dodge share one completion latch.
MH.Machines=(()=>{
  const pads=[-244,-188,-132];
  const ink="#131739",gold="#ffe06b",mint="#7effdc",red="#ff7052";

  function make(spec,save,world,level){
    const h={...spec,age:0,done:false,lift:0,speed:1+.065*world,
      hintTime:0,last:-1,used:[],flash:0};
    const tier=MH.baseDiff(save),easy=tier<4,hard=tier>6;
    if(h.type==="swing"){
      const step=MH.randi(easy?1:3,easy?4:hard?11:7);
      const base=MH.randi(1,easy?5:16);
      const reverse=(world+level)%2===1;
      const alt=!easy&&(level+world)%3===2;
      const numbers=[base];
      for(let i=0;i<4;i++)numbers.push(numbers[i]+step+(alt&&i%2?2:0));
      if(reverse)numbers.reverse();
      h.goal=numbers.pop();
      h.readout=numbers.join(", ")+", ?";
      h.tip=alt?"Alternate steps of "+step+" and "+(step+2):reverse?"Count back by "+step:"Count up by "+step;
      const others=MH.shuffle([1,2,-1,step+2].map(n=>h.goal+n).filter(n=>n>=0));
      h.labels=MH.shuffle([h.goal,...others.slice(0,2)]).map(String);
    }else{
      // Construct a reachable target, with no one-button solution.
      h.limit=easy?2:3;
      h.value=h.start=MH.randi(easy?3:6,easy?7:15);
      const a=MH.randi(2,hard?8:4),b=MH.randi(1,Math.min(a,h.start-1));
      const times=!easy&&MH.activeTopics(save).includes("mul");
      const third=times?(hard?3:2):a+2;
      h.ops=MH.shuffle([{add:a},{add:-b},times?{mul:third}:{add:third}]);
      h.labels=h.ops.map(op=>op.mul?"×"+op.mul:op.add>0?"+"+op.add:"−"+(-op.add));
      let paths=[h.start],prior=new Set();
      for(let i=0;i<h.limit;i++){
        paths.forEach(n=>prior.add(n));
        paths=paths.flatMap(n=>h.ops.map(op=>apply(n,op))).filter(n=>n>=0&&n<=99);
      }
      h.goal=MH.pick([...new Set(paths)].filter(n=>!prior.has(n)));
    }
    return h;
  }
  function apply(n,op){return op.mul?n*op.mul:n+op.add}
  function prompt(h){
    if(h.type==="swing")return h.readout;
    const left=h.limit-h.used.length;
    return "Reach "+h.goal+" in "+left+(left===1?" press":" presses");
  }
  function question(h){
    if(h.type==="swing")return {lines:["What number comes next?",h.readout]};
    const lead=h.used.length?(h.equation||"You have "+h.value):"Start at "+h.start;
    return {lines:[lead,prompt(h)]};
  }
  function hint(h,x){
    if(x> -100)return h.type==="swing"?"Dodge the weight • Only the ball hurts":"Green means go • Dash through red";
    if(h.hintTime>0)return h.message;
    if(h.type==="swing")return "Stand on a pad and press Use or ↓";
    const i=pads.findIndex(dx=>Math.abs(dx-x)<27);
    if(i<0)return "Walk onto a pad and press Use or ↓";
    const op=h.ops[i];
    const effect=op.mul?"multiply by "+op.mul:op.add>0?"add "+op.add:"subtract "+(-op.add);
    return "Use or ↓ to "+effect+". You can reuse pads.";
  }
  function finish(h,result){h.done=true;h.result=result;return result}
  function padAt(x,p){return p.onGround&&p.y>=220?pads.findIndex(dx=>Math.abs(dx-x)<27):-1}
  function choose(h,i){
    h.last=i;h.flash=.4;
    if(h.type==="swing"){
      if(+h.labels[i]===h.goal)return finish(h,"clear");
      h.used[i]=true;h.message=h.tip+" • Try again";
    }else{
      const next=apply(h.value,h.ops[i]);
      if(next<0||next>99){
        h.message="Keep it between 0 and 99 • Try another pad";
      }else{
        h.equation=h.value+" "+h.labels[i][0]+" "+h.labels[i].slice(1)+" = "+next;
        h.value=next;h.used.push(i);
        if(next===h.goal)return finish(h,"clear");
        if(h.used.length<h.limit){
          h.message="Choose another pad or use this one again.";
          h.hintTime=1.25;return "coin";
        }
        h.message=h.equation+". Try again from "+h.start+".";
        h.value=h.start;h.used=[];
      }
    }
    h.hintTime=3.5;
    return "ui";
  }

  // Both animation and collision use the same clock and geometry.
  function swing(h){
    const angle=.92*Math.cos(Math.max(0,h.age-.72)*2.35*h.speed);
    const len=96*(1-h.lift);
    return {x:Math.sin(angle)*len,y:128+Math.cos(angle)*len};
  }
  function press(h,i){
    const t=(h.age*h.speed+i*1.58)%3.65;
    const k=Math.max(0,Math.min(1,(t-1.3)/.35,(2.83-t)/.49));
    return {x:i?40:-40,y:124+116*k*(1-h.lift),warn:t>=.55&&t<1.3,hot:k>0};
  }
  function step(h,x,p,dt,select,relaxed){
    if(h.done)return;
    h.flash=Math.max(0,h.flash-dt);
    h.hintTime=Math.max(0,h.hintTime-dt);
    const slot=padAt(x,p);
    if(select&&slot>=0)return choose(h,slot);
    if(x>99)return finish(h,"dodge");
    if(x< -250)return;
    const old=h.age;
    h.age+=dt*(relaxed ? .7 : 1);
    let hit=false;
    if(h.type==="swing"){
      const ball=swing(h);
      const dx=Math.max(0,Math.abs(x-ball.x)-5);
      const dy=Math.max(0,Math.abs(p.y+8-ball.y)-7);
      hit=dx*dx+dy*dy<15*15;
    }else{
      for(let i=0;i<2;i++){
        const head=press(h,i);
        if(head.hot&&Math.abs(x-head.x)<21&&p.y+4<head.y&&p.y+16>head.y-22)hit=true;
      }
    }
    if(hit&&p.dash>0)return finish(h,"dash");
    if(hit&&p.invuln<=0)return finish(h,"hit");
    if(old<.08&&h.age>=.08)return "warn";
  }
  function draw(c,h,p,t){
    c.save();
    c.translate(h.x,0);
    function rect(x,y,w,height,col,r=0){
      c.fillStyle=col;
      if(!r){c.fillRect(x,y,w,height);return}
      MH.Draw.roundRect(c,x,y,w,height,r);c.fill();
    }
    function disk(x,y,r,col){
      c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
    }
    function label(str,x,y,color,size,max=100){
      c.fillStyle=color;c.font="900 "+size+"px Trebuchet MS, sans-serif";
      c.textAlign="center";c.textBaseline="middle";c.fillText(str,x,y,max);
    }
    const slot=padAt(p.x+6-h.x,p);
    const cleared=h.result==="clear";
    const on=cleared?mint:h.done?"#7986ae":gold;
    const phase=Math.sin(t*4)*1.3;
    rect(-257,237,259,4,ink);rect(-257,238,259,1,on);
    for(let j=0;j<4;j++){
      const dx=-117+j*23;
      rect(dx,236,10,5,ink);rect(dx+1,237,8,2,cleared?mint:"#b78653");
    }
    // Sign and electrical switches are above the hero's head at ground level.
    rect(-258,99,140,31,ink,6);
    rect(-256,101,136,27,"#435486",5);
    rect(-254,103,132,23,"#122443",4);
    if(!h.done&&h.type==="press"){
      label("Now "+h.value,-219,115,mint,13,55);
      rect(-189,106,1,17,"#657daa");
      label("Goal "+h.goal,-157,115,gold,13,55);
    }else label(h.done?(cleared?"✓  UNLOCKED":"PASSED"):h.readout,-188,115,on,14,121);
    for(let i=0;i<3;i++){
      const x=pads[i],active=slot===i&&!h.done;
      const missed=h.type==="swing"&&h.used[i];
      const tint=cleared?mint:missed?"#bfc7e3":active?"white":on;
      rect(x-3,183,6,53,"#344264");
      rect(x-1,184,2,51,tint);
      rect(x-24,231,48,9,ink,3);rect(x-21,233,42,4,tint);
      const y=160+(active?phase-3:0)+(h.last===i?h.flash*8:0);
      rect(x-23,y-15,46,33,ink,6);rect(x-21,y-13,42,28,tint,5);
      rect(x-19,y-11,38,24,cleared?"#126053":active?"#404d95":"#202950",4);
      label(h.labels[i],x,y+2,tint,15,36);
      if(missed&&!cleared)label("×",x+17,y-9,red,17);
      if(active)label("▼",x,y+26,mint,12);
    }
    if(h.type==="press"){
      for(let i=0;i<h.limit;i++)disk(-188+(i-(h.limit-1)/2)*13,135,3.4,i<h.used.length?mint:ink);
    }
    if(h.type==="swing"){
      const v=swing(h);
      c.save();
      c.translate(0,128);c.rotate(-Math.atan2(v.x,v.y-128));
      const len=96*(1-h.lift);
      rect(-2,0,4,len,ink);
      for(let y=5;y<len-7;y+=10){
        rect(-4,y,8,11,ink,3);rect(-3,y+1,6,8,"#aecce3",2);rect(-1,y+2,2,6,ink);
      }
      c.translate(0,len);
      if(h.lift<1){
        c.scale(1-h.lift,1-h.lift);
        for(let i=0;i<8;i++){
          c.rotate(Math.PI/4);c.beginPath();c.moveTo(-4,11);c.lineTo(0,20);c.lineTo(4,11);
          c.lineWidth=2;c.strokeStyle=ink;c.stroke();c.fillStyle="#ffdf84";c.fill();
        }
        for(const [r,col] of [[15,ink],[13,"#664794"],[10,"#2c1b58"],[7,red],[4,"#fff192"]])disk(0,0,r,col);
      }
      c.restore();
      if(!h.done){
        for(let j=-4;j<=4;j++)disk(Math.sin(j*.23)*96,128+Math.cos(j*.23)*96,1.5,red);
      }
      rect(-20,95,40,33,ink,5);rect(-17,98,34,24,"#596492",4);
      disk(0,126,10,ink);disk(0,126,7,on);disk(0,126,3,ink);
      label(h.done?"✓":"!",0,108,on,14);
    }else{
      rect(-66,91,132,13,ink,4);
      for(let i=0;i<2;i++){
        const a=press(h,i),x=a.x,y=a.y;
        const tone=h.done?mint:a.warn?gold:a.hot?red:mint;
        rect(x-10,102,20,y-111,ink);rect(x-7,103,14,y-113,"#8ba8d0");
        rect(x-5,104,4,y-116,"#e2efff");
        rect(x-20,y-23,40,23,ink,4);rect(x-17,y-21,34,17,"#39446e",3);
        for(let j=-1;j<=1;j++)rect(x+j*11-4,y-10,8,7,tone,1);
        rect(x-19,237,38,5,ink);rect(x-17,238,34,2,tone);
        label(h.done?"✓":a.warn?"!":a.hot?"▼":"GO",x,y-15,tone,10);
        if(a.warn&&!h.done){
          c.globalAlpha=.18+.07*Math.cos(t*25);
          rect(x-15,y,30,237-y,gold);c.globalAlpha=1;
        }
      }
    }
    c.restore();
  }
  return {make,step,draw,prompt,hint,question};
})();
