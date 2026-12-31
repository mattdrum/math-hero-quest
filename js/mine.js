// Each switch locks. Exact-charge routes use distinct binary differences for unique paths.
MH.Mine=(()=>{
  const rooms=["Drill Tunnel","Descent","Cave-in","Sunstone","Ascent","Daylight"];
  const title=floor=>rooms[floor-1];
  function hint(q){
    return q.compare?(q.floor===3?"Take the stronger blast at each fork":"Take the faster rail at each fork"):
      q.floor===1?"Power the drill with exactly "+q.target+" crystals":"Leave exactly "+q.target+" crystals to open the lock";
  }
  function transfer(save,floor,previous){
    const down=floor===2,range=MH.baseDiff(save)<=3?6:MH.baseDiff(save)<=6?12:22;
    const shallow=MH.randi(1,range-2);
    const distances=Array.from({length:range},(_,i)=>i+2).filter(n=>n!==previous?.distance);
    const [distance,near,other]=MH.shuffle(distances).slice(0,3);
    const from=down?shallow:shallow+distance,target=down?shallow+distance:shallow;
    const way=down?"↓":"↑",answer=way+" "+distance;
    const choices=MH.shuffle([answer,way+" "+near,(down?"↑":"↓")+" "+other]);
    return {kind:"dock",expedition:true,topic:"sub",from,target,down,distance,answer,choices,prompt:"Depth   "+from+" m  →  "+target+" m"};
  }
  function room(save,floor,previous){
    if(floor===2||floor===5)return transfer(save,floor,previous);
    const n=floor<=3?2:3,d=MH.baseDiff(save);
    const q={kind:"rail",expedition:true,floor,taken:[]};
    if(floor===3||floor===6){
      // Every blasting charge or speed boost is its own irreversible comparison.
      const max=d<4?8:d<7?16:32;
      const pairs=[],solution=[];
      for(let i=0;i<n;i++){
        const a=MH.randi(4,max+2),b=a+MH.randi(1,4),flip=MH.randi(0,1);
        const x=MH.randi(1,a-1),y=MH.randi(1,max);
        const plus=x+" + "+(a-x),minus=(b+y)+" − "+y;
        const highPlus=(x+1)+" + "+(b-x-1),lowMinus=(a+y)+" − "+y;
        const pair=MH.pick([[plus,minus],[lowMinus,highPlus]]);
        pairs.push(flip?pair:pair.reverse());solution.push(flip);
      }
      return {...q,compare:true,solution,pairs,answer:"clear",topic:"compare"};
    }
    const unit=d<4?1:d<7?2:3;
    const steps=MH.shuffle([1,2,4].slice(0,n));
    const pairs=steps.map((v,i)=>{
      if(i===2)return MH.shuffle([-1,-1-v*unit]);
      const base=MH.randi(floor===4?3*unit:1,d<=3?4:3*d);
      return MH.shuffle([base,base+v*unit]);
    });
    const routes=Array.from({length:1<<n},(_,k)=>pairs.reduce((sum,p,i)=>sum+p[k>>i&1],0));
    const target=MH.pick(routes.filter(t=>t>0&&t!==previous?.target));
    return {...q,target,answer:String(target),pairs,topic:floor===4?"sub":"add"};
  }
  function geometry(L,q){
    const {w,h,mid,span,tall}=L,n=q.pairs.length;
    const start=tall?h-62:mid-span*.431,end=tall?100:mid+span*.431;
    const length=(end-start)/n;
    const size=tall?Math.min(94,w*.27):Math.min(88,Math.abs(length)*.83);
    const offset=tall?w*.22:Math.min(58,(h-98)*.256);
    function pos(i,side,u){
      const along=start+length*(i+u);
      const split=offset*(side?1:-1)*Math.pow(Math.max(0,Math.sin(u*Math.PI)),1.72);
      return tall?[mid+split,along]:[along,(h+52)/2+split];
    }
    return {pos,size};
  }
  function draw(c,s,L,hero){
    const {run,t,time,phase,result}=s,q=run.room, {pairs,taken}=q;
    const {mid,w,h,tall,span,right}=L,n=pairs.length,active=taken.length;
    const {pos,size}=geometry(L,q);
    const D=MH.Draw,ink="#0e112f",yellow="#ffdf6c",teal="#7dffe4",red="#ff9278",white="#fff8dc";
    const moving=phase==="switch"||phase==="commit",ride=phase==="ride",ok=result?.ok;
    const progress=moving?MH.clamp(t/.82,0,1):ride?1:0;
    const journey=ride&&ok?Math.min(1,t):0;
    const impact=ride&&!ok?Math.max(0,1-t*1.8):0;
    const last=active-1,total=q.compare?0:taken.reduce((a,idx,i)=>a+pairs[i][idx],0);
    const before=!q.compare&&active?total-pairs[last][taken[last]]:0;
    function rect(x,y,width,height,col,r=0){
      c.fillStyle=col;
      if(r){D.roundRect(c,x,y,width,height,r);c.fill()}else c.fillRect(x,y,width,height);
    }
    function disk(x,y,r,col){c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=col;c.fill()}
    function line(x,y,X,Y,col,width){
      c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=width;c.stroke();
    }
    function text(msg,x,y,z,col,max=300){
      c.font="900 "+z+"px Trebuchet MS, sans-serif";c.textAlign="center";c.textBaseline="middle";
      c.fillStyle=col;c.fillText(msg,x,y,max);
    }
    function gem(x,y,z,col){
      c.save();c.translate(x,y);c.scale(z,z);
      c.beginPath();c.moveTo(-6,-2);c.lineTo(-3,-7);c.lineTo(3,-7);c.lineTo(6,-2);
      c.lineTo(0,7);c.closePath();c.strokeStyle=ink;c.lineWidth=2;c.stroke();c.fillStyle=col;c.fill();
      line(-3,-3,0,-6,"white",1.6);line(0,4,4,-2,"#121f5844",2);c.restore();
    }
    function lamp(x,y){
      const grad=c.createRadialGradient(x,y,1,x,y,32);
      grad.addColorStop(0,"#ffb44de8");grad.addColorStop(1,"#ff804000");
      rect(x-33,y-33,66,66,grad);rect(x-5,y-7,10,16,ink,2);rect(x-3,y-5,6,11,"#ffa433");
      rect(x-1.3,y-3,2.6,8,"#fffbb3");
    }
    c.save();c.lineJoin="round";c.lineCap="round";
    const bw=Math.max(w,1.68*h);c.save();c.translate((w-bw)/2,0);
    D.background(c,"cave",time*6+run.floor*110,0,time,bw,h);c.restore();
    rect(0,0,w,h,"#0d093880");
    c.save();c.translate(impact*Math.cos(t*81)*5,impact*Math.sin(t*87)*5);
    for(const side of [0,1]){
      c.save();if(side){c.translate(w,0);c.scale(-1,1)}
      const x=Math.max(3,mid-span*.488);
      rect(0,0,x,h,"#100c2bae");
      rect(x-5,0,15,h,"#261731");rect(x-2,0,8,h,"#7b443c");rect(x+4,0,2,h,"#ae6443");
      for(let j=65;j<h;j+=112){
        line(x,j+24,x+30,j-6,ink,10);line(x,j+24,x+30,j-6,"#95543c",6);
        rect(x-6,j+18,17,7,ink,2);rect(x-5,j+19,14,2,"#af91a2");
        lamp(x+11,j+32);
      }
      for(let j=0;j<12;j++)gem(x+(j*27%33),h-24-(j%4)*6,1+(j%3)*.55,j%3?"#735ce8":"#41caff");
      c.restore();
    }
    // Sleepers and steel rails use the exact cart trajectory.
    for(let i=0;i<n;i++)for(let dir=0;dir<=1;dir++){
      const lit=taken[i]===dir;
      c.beginPath();
      for(let j=0;j<=46;j++)c.lineTo(...pos(i,dir,j/46));
      for(const [d,col] of [[15,"#0c0926"],[12,"#70433e"],[8,"#211c36"]]){
        c.lineWidth=d;c.strokeStyle=col;c.stroke();
      }
      for(let j=0;j<13;j++){
        const u=j/13, [x,y]=pos(i,dir,u),[X,Y]=pos(i,dir,u+.01),angle=Math.atan2(Y-y,X-x);
        c.save();c.translate(x,y);c.rotate(angle);rect(-2,-9,4,18,"#371d2c");rect(-1,-9,2,17,"#bc7852");c.restore();
      }
      for(const side of [-1,1]){
        c.beginPath();
        for(let j=0;j<=46;j++){
          const u=j/46,[x,y]=pos(i,dir,u),[X,Y]=pos(i,dir,u+.002),angle=Math.atan2(Y-y,X-x);
          c.lineTo(x-Math.sin(angle)*4.6*side,y+Math.cos(angle)*4.6*side);
        }
        c.strokeStyle=lit?teal:"#a9b0d1";c.lineWidth=2.25;c.stroke();
      }
    }
    const [ex,ey]=pos(n-1,0,1);
    // The track ends at a real obstacle. Its state changes when the cart arrives.
    const reveal=journey;
    c.save();c.translate(ex,ey-8);
    if(q.floor===6){
      const sun=c.createRadialGradient(0,-3,1,0,-3,45+journey*90);
      sun.addColorStop(0,"#fdfddf");sun.addColorStop(.46,"#ffdb6585");sun.addColorStop(1,"#ffdb6500");
      rect(-150,-155,300,310,sun);rect(-18,-18,36,32,"#664034",7);rect(-14,-15,28,29,"#fff5be",6);
      disk(0,-3,8,yellow);disk(0,-3,6,"#fffde2");
    }else if(q.floor===4&&!ride){
      const halo=c.createRadialGradient(0,-4,0,0,-4,40);
      halo.addColorStop(0,"#ffb43f");halo.addColorStop(1,"#ffb43f00");rect(-40,-44,80,80,halo);
      gem(0,-5+Math.sin(time*4)*2,2.3,yellow);
      for(const side of [-1,1]){
        rect(side*(13+12*reveal)-2,-20,5,34,"#9c778a",2);
        rect(side*(7+14*reveal)-1,-2,6,14,ink,2);
      }
    }else if(q.floor!==4){
      for(let j=0;j<8;j++){
        const x=(j%3-1)*(11+reveal*30),y=5-Math.floor(j/3)*9+reveal*(j%2?-29:30);
        disk(x,y,10,ink);disk(x,y,8,"#66689b");disk(x-2,y-3,4,"#8385b3");
      }
      if(q.floor===3){
        rect(-9,-10,18,16,ink,2);
        for(let i=-1;i<=1;i++)rect(i*5-2,-9,4,14,"#f85f48",1);
        rect(-7,-5,14,6,white);text("TNT",0,-2,6,ink);
      }else{
        c.rotate(time*.7+reveal*12);
        for(let i=0;i<8;i++){c.rotate(Math.PI/4);rect(-3,-13,6,9,yellow)}
        disk(0,0,10,yellow);disk(0,0,7,ink);gem(0,0,.83,teal);
      }
    }
    c.restore();
    for(let i=0;i<n;i++)for(let dir=0;dir<2;dir++){
      const [x,y]=pos(i,dir,.5),v=pairs[i][dir];
      const chosen=taken[i]===dir,hot=i===active&&phase==="idle";
      const past=i<active&&!(i===last&&moving&&progress<.5);
      c.save();
      if(past&&!chosen)c.globalAlpha=.2;
      const rim=past&&chosen?teal:hot?yellow:"#a39bca";
      const z=tall?22:19;
      if(hot){
        c.shadowColor="#ffce32";c.shadowBlur=11+4*Math.sin(time*5);
        rect(x-size/2-2,y-z+1,size+4,z*2,rim,6);c.shadowBlur=0;
      }
      rect(x-size/2-1,y-z,size+2,z*2+2,ink,6);
      rect(x-size/2,y-z,size,z*2,rim,6);rect(x-size/2+2,y-z+2,size-4,z*2-4,"#1d2249",5);
      if(past&&chosen)text(ride&&!ok&&q.compare&&i===last?"×":"✓",x,y+1,19,ride&&!ok&&i===last?red:teal);
      else if(q.compare){
        if(q.floor===3){
          rect(x-10,y-14,20,8,"#fa6550",2);
          rect(x-5,y-14,10,8,"#ffe19a");
          text("TNT",x,y-10,5.4,ink);
        }else{
          for(const dx of [-7,0,7]){
            line(x+dx-2,y-13,x+dx+1,y-10,teal,2);
            line(x+dx-2,y-7,x+dx+1,y-10,teal,2);
          }
        }
        text(v,x,y+5.5,tall?18:15,white,size-7);
      }
      else {
        gem(x-size*.3,y,.88,v<0?red:teal);
        text(v<0?"−"+(-v):"+"+v,x+size*.12,y+1,tall?18:15,v<0?red:"#fff6ce",size*.6);
        if(hot)rect(x-size*.27,y+z-3,size*.54,3,yellow,1);
      }
      c.restore();
    }
    const [x,y]=moving?pos(last,taken[last],progress):pos(active,0,0);
    if(ride&&q.floor===4&&!ok)gem(ex,ey-17,2.4,yellow);
    const z=tall?1.05:Math.min(1,span/460);
    const wreck=ride&&!ok?Math.min(1,t*2):0;
    c.save();c.translate(x+(tall?0:journey*64),y-(tall?journey*54:0)+wreck*wreck*53);
    c.scale(z,z);c.rotate(impact*.4);
    D.player(c,{x:-6,y:-37,vx:0,facing:1,onGround:true,hitT:impact*.34,hitDir:1},hero,time);
    for(let i=0;i<4;i++)gem(i*8-12,-19-i%2*3,.77,i%2?teal:"#ce85ff");
    if(q.floor===6||q.floor===4&&ride&&ok)gem(-12,-25,1.45,yellow);
    rect(-18,-19,36,15,ink,4);rect(-16,-17,32,11,"#aa5e43",3);
    rect(-20,-21,40,6,ink,2);rect(-18,-20,36,3,"#ffd589");
    for(const dx of [-11,11]){
      disk(dx,-4,6,ink);disk(dx,-4,4,"#a7a5d0");disk(dx,-4,2,ink);
      rect(dx-1,-5,2,2,"white");
    }
    c.restore();
    if(ride)for(let i=0;i<22;i++){
      const r=15+t*75;
      disk(x+Math.cos(i*4)*r,y-14+Math.sin(i*4)*r+t*t*25,Math.max(.01,3-3*t),ok?yellow:red);
    }
    c.restore();
    if(ride&&result.win){
      // The cart bursts out of the cave into the valley with the recovered stone.
      const u=MH.clamp((t-.12)/.74,0,1);
      c.save();c.globalAlpha=u;
      c.save();c.translate((w-bw)/2,0);
      D.background(c,"grass",time*40,0,time,bw,h);c.restore();
      const y=h*.68,x=mid-(1-u)**2*w*.57;
      rect(0,y,w,4,"#ffe0ab");rect(0,y+4,w,8,"#77453e");
      for(let j=-10-(time*83)%17;j<w;j+=17)rect(j,y+6,8,11,ink,2);
      c.save();c.translate(x,y);c.scale(2,2);
      D.player(c,{x:-6,y:-36,facing:1,vx:0,onGround:true,victory:true},hero,time);
      for(const dx of [-12,12]){disk(dx,-4,6,ink);disk(dx,-4,4,"#90a8d5");disk(dx,-4,2,ink)}
      rect(-20,-20,40,13,"#753e39",3);rect(-21,-21,42,4,yellow,2);
      gem(-13,-23,1.8,yellow);
      c.restore();
      for(let j=0;j<23;j++){
        const a=j*2.4,r=40+(j%6)*13+u*12;
        disk(x+Math.cos(a)*r,y-54+Math.sin(a)*r,1.7+Math.sin(time*5+j),j%2?yellow:white);
      }
      c.restore();
    }
    // Each cavern has its own goal, with the Sunstone carried on the return trip.
    rect(0,0,w,36,"#0d1737f5");rect(0,35,w,1.6,"#655c95");
    for(let i=0;i<3;i++)D.heart(c,mid-span/2+13+i*15,17,1.39,i<run.hp-(ride&&!ok?1:0));
    text("×"+run.lives,mid-span/2+58,18,11,white,21);
    const quest=run.floor===6?"Escape to daylight":run.floor===4?"Free the Sunstone":"Find the Sunstone";
    text(quest,mid-6,11,12,yellow,span-188);
    text(title(run.floor)+"   "+run.floor+"/6",mid-6,25,10.5,white,span-188);
    D.gold(c,right-79,17,time);text(run.coins+(ride&&ok?result.reward:0),right-57,18,12,"white",28);
    rect(right-31,3,31,29,"#364878",6);rect(right-22,10,4,15,white,1);rect(right-13,10,4,15,white,1);
    const load=moving&&progress<.5?before:total;
    if(ride&&result.win){
      rect(mid-101,50,202,32,ink,8);text("Sunstone recovered!",mid,67,16,yellow);
    }else if(q.compare){
      rect(mid-144,40,288,27,yellow,6);rect(mid-142.5,41.5,285,24,ink,5);
      text(hint(q),mid,54,13,white,267);
    }else{
      const col=load>q.target?red:teal;
      rect(mid-139,40,278,27,col,6);rect(mid-137.5,41.5,275,24,ink,5);
      gem(mid-124,54,1.04,col);
      text(q.floor===1?"DRILL":"LOCK",mid-94,54,11.5,yellow,43);
      rect(mid-65,49,118,10,"#43466f",4);
      if(load>0)rect(mid-65,49,118*Math.min(1,load/q.target),10,col,4);
      for(let i=1;i<Math.min(10,q.target);i++)rect(mid-65+118*i/Math.min(10,q.target),49,1,10,ink);
      text(load+" / "+q.target,mid+96,54,13.5,col,66);
    }
    const clear=({1:"Drill powered!",3:"Cave-in cleared!",4:"Sunstone found!",6:"Escaped with the Sunstone!"})[q.floor];
    const miss=q.compare?"Rail collapsed!":load>q.target?"Overloaded!":"Out of power!";
    const msg=ride?(ok?clear+"   +"+result.reward+" coins":miss+"   −1 heart"):moving?"Switch locked":q.compare?
      (q.floor===3?"Blast through the cave-in":"Get the Sunstone to daylight"):hint(q);
    rect(0,h-36,w,36,"#111631f7");rect(0,h-36,w,1.6,"#655c95");
    text(msg,mid,h-23,tall?13:11,ride&&!ok?red:yellow,span-14);
    let note=q.compare?"Take the larger value   •   A miss costs 1 heart":q.floor===4?"Red drains charge   •   A miss costs 1 heart":"Collect crystals   •   A miss costs 1 heart";
    if(ride)note=ok?(result.win?"Expedition complete":"Next   ·   "+title(run.floor+1)):
      result.explain;
    text(note,mid,h-9,10.5,"#e6f2ff",span-8);
    c.restore();
  }
  return {room,geometry,draw,title,hint};
})();
