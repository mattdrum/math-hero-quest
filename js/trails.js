// Moving scenery and interactions share the same coordinates as the terrain.
MH.Trails=(()=>{
  const names=["Bloom glade","Crystal hoist","Frost run","Fire forge","Orbit chain"];
  const tips=["Bounce • Hold Jump to glide","",
    "Run fast • Hold ▼ to brake","Dash to cool each vent","Jump and chain the rings"];
  const ink="#151739",gold="#ffdb58",mint="#67ffdc",pale="#fff8d4";
  const switches=[-138,-84,-30];
  function weights(z,save){
    const diff=MH.baseDiff(save),cap=diff<4?5:diff<7?9:16;
    z.base=z.travel>112?MH.randi(1,cap):0;
    const choices=MH.shuffle(Array.from({length:cap},(_,i)=>i+1));
    // Choose the target first. A third weight may never equal the chosen
    // sum, so there is exactly one solution and it needs real addition.
    const pairs=[];
    for(let i=0;i<cap;i++)for(let j=i+1;j<cap;j++){
      const sum=choices[i]+choices[j];
      if(z.base+sum!==z.goal)pairs.push([choices[i],choices[j]]);
    }
    const [a,b]=MH.pick(pairs);
    const spare=choices.find(v=>v!==a&&v!==b&&v!==a+b);
    z.weights=MH.shuffle([a,b,spare]);z.goal=z.base+a+b;
    z.mask=0;z.topic="add";z.age=0;
  }
  const terms=z=>[...(z.base?[z.base]:[]),...z.weights.filter((_,i)=>z.mask&(1<<i))];
  const active=(z,p)=>p.onGround&&p.y>215?switches.findIndex(dx=>Math.abs(p.x+6-z.x-dx)<=26):-1;
  function init(level,save){
    return level.zones.map(spec=>{
      const z={...spec,t:0,lift:0,vent:[false,false],flares:[0,0],warn:[false,false],chain:0};
      if(z.type==="hoist")weights(z,save);
      return z;
    });
  }
  function resume(G,fresh){
    if(G.boss||G.worldIndex!==1)return;
    const level=G.secret?G.secretReturn.level:G.level;
    for(const z of G.zones){
      if(z.type!=="hoist")continue;
      if(z.weights){
        if(z.riding)G.zone=z;
        continue;
      }
      // Migrate just the unvisited section of older checkpoints. Keep a
      // completed crossing and all rewards already picked up on either side.
      const spec=G.route.zones.find(v=>v.type==="hoist"&&v.x-128===z.x);
      if(!spec||G.defeated>z.after||G.checkpoint.x>=z.end){z.open=true;continue;}
      const start=z.x;
      Object.assign(z,spec,{lift:0});weights(z,G.save);
      const a=start/16,b=z.end/16;
      level.grid.forEach((row,i)=>row.splice(a,b-a,...fresh.grid[i].slice(a,b)));
      const inside=it=>it.x>=start&&it.x<z.end;
      const items=level.items,old=items.filter(inside);
      for(let i=items.length-1;i>=0;i--)if(inside(items[i]))items.splice(i,1);
      for(const it of fresh.items.filter(inside)){
        const k=old.findIndex(v=>v.kind===it.kind&&v.taken);
        if(k>=0){it.taken=true;old.splice(k,1)}
        items.push(it);
      }
      G.coinTotal=G.collected+items.filter(v=>v.kind==="coin"&&!v.taken).length;
    }
  }
  const deckY=z=>z.y-z.lift;
  // The optional express cars wait at the near bank. Carry a rider through
  // the coin line immediately, with Jump, Dash and reverse still available.
  function car(c,p,dt){
    const horizontal=c.axis==="x",length=horizontal?112:96;
    const aboard=!p.dead&&p.onGround&&p.x+6>=c.x&&p.x+6<c.x+c.w&&
      Math.abs(p.y+p.h-c.y)<1;
    if(aboard){
      c.returnIn=.3;
      if(c.travel===length)return;
      if(!c.travel)MH.Audio.sfx(horizontal?"dash":"liftUp");
      c.travel=Math.min(length,c.travel+dt*(horizontal?255:194));
      if(p.vx>=0&&!p.dash){
        const center=c.x+(horizontal?13:24)-6;
        p.x=MH.approach(p.x,center,dt*86);
        p.vx=0;
      }
    }else if(c.returnIn>0){c.returnIn-=dt;return}
    else c.travel=Math.max(0,c.travel-205*dt);
    const x=c.ox+(horizontal?c.travel:0),y=c.oy-(horizontal?0:c.travel);
    if(aboard){p.x+=x-c.x;p.y+=y-c.y}
    c.x=x;c.y=y;
  }
  function aboard(z,p){
    const x=p.x+6-z.x;
    return p.onGround&&x>=48&&x<=138&&Math.abs(p.y+p.h-deckY(z))<2;
  }
  function ride(G,z,p,dt,action,fx){
    if(z.open)return;
    if(!z.flag){
      z.flag=true;G.dirty=true;
      G.checkpoint={x:z.x-160,y:224};
    }
    z.feedback=Math.max(0,(z.feedback||0)-dt);
    if(!z.riding&&action.select){
      const i=active(z,p);
      if(i>=0){
        z.mask^=1<<i;G.dirty=true;z.feedback=0;
        fx.burst(z.x+switches[i],z.y-35,z.mask&(1<<i)?mint:gold,6,35);
        MH.Audio.sfx("latch");
      }else if(aboard(z,p)&&z.mask){
        z.riding=true;z.age=0;z.feedback=0;
        z.total=terms(z).reduce((a,b)=>a+b,0);
        p.x=Math.max(z.x+48,p.x);
        p.vx=p.vy=p.drop=p.dash=p.buffer=p.jumpAnt=p.wallDir=0;
        p.pound=false;G.toastT=0;
        G.checkpoint={x:p.x,y:p.y};G.dirty=true;
        MH.Audio.sfx("liftUp");fx.burst(p.x+6,z.y,mint,10,58);
      }
    }
    if(!z.riding)return;
    const before=z.age,ok=z.total===z.goal;
    z.age+=dt;
    // Both loads rise together until the clutch slips. Damage and streak
    // changes happen once, at impact, even if a trip was saved mid-fall.
    if(ok)z.lift=Math.min(z.travel,z.age*128);
    else if(z.age<.5)z.lift=z.age*128;
    else if(z.age<.7)z.lift=64+Math.sin((z.age-.5)*91)*1.5;
    else z.lift=Math.max(0,64-64*Math.pow((z.age-.7)/.3,2));
    if(!ok&&before<.5&&z.age>=.5){
      MH.Audio.sfx("snapLift");fx.burst(z.x+135,z.y-83,gold,10,68);
    }
    p.y=deckY(z)-p.h;p.vy=0;p.onGround=true;p.airJumps=1;
    if(ok?z.lift<z.travel:z.age<1)return;
    z.riding=false;p.drop=0;
    fx.answer(ok,z);
    if(!ok){
      const selected=terms(z);
      z.last=selected.length===1?"You chose "+z.total:selected.join(" + ")+" = "+z.total;
      z.needed=z.goal;
      weights(z,G.save);z.feedback=2.3;
      G.checkpoint={x:z.x-160,y:224};
      fx.crash();return;
    }
    const b=z.x/16,grid=G.level.grid,top=15-z.travel/16;
    for(let i=2;i<15;i++){
      if(grid[i][b+9]==="K")grid[i].fill(".",b+9,b+11);
      if(i>=top)grid[i].fill("K",b+3,b+9);
    }
    grid[top].fill("T",b+9,b+11);
    grid[11].fill("=",b,b+3);
    z.open=true;G.checkpoint={x:z.x+95,y:p.y};G.dirty=true;
    fx.burst(z.x+160,deckY(z)-8,mint,16,65);MH.Audio.sfx("latch");
    fx.award(p.x+6,p.y-14,5);
  }
  function liftHint(z,p){
    if(z.feedback>0)return "← New weights • Try again";
    const i=active(z,p);
    if(i>=0)return "Use or ↓ to "+((z.mask&(1<<i))?"remove ":"add ")+z.weights[i]+" • Ride to test";
    if(!z.mask)return p.x>z.x?"← Pick weights at the switches":"Use the switches to add weights";
    if(aboard(z,p))return "Ride or ↓ to start • Wrong weight −1 ♥";
    return "Set the weights, then ride the gold lift";
  }
  function nearby(G){
    if(G.practice||G.secret||G.boss||G.machine||G.patrol)return null;
    const px=G.player.x+6;
    return G.zones.find(z=>z.after===G.defeated&&px>z.x-(z.type==='hoist'?202:72)&&px<(z.open?z.x+209:z.end-8));
  }
  function step(G,dt,ctl,action,fx){
    const z=nearby(G),p=G.player,w=G.worldIndex;
    G.zone=z;G.brake=false;
    if(!z||p.dead||p.retry)return;
    const x=p.x+6-z.x,foot=p.y+16,prev=z.t;
    z.t+=dt*(G.save.relaxed?.72:1);
    if(z.type==="gust"){
      if(x>56&&x<181&&fx.held&&!p.pound&&!p.onGround&&p.y>86){
        p.vy=Math.max(-164,p.vy-1590*dt);p.launch=.14;
      }
      z.glide=fx.held&&x>120&&p.vy>0&&!p.pound;
      if(z.glide)p.vy=Math.min(65,p.vy);
      return;
    }
    if(w===0){
      z.bloom=Math.max(0,(z.bloom||0)-dt);
      const bud=flowers(z).find(f=>Math.abs(f-x)<16);
      if(bud&&!z.bloom&&foot>=z.y-5&&foot<=z.y+4&&p.vy>=0){
        z.bloom=.48;p.vy=-501;p.launch=.44;p.airJumps=1;p.onGround=false;p.pound=false;
        fx.burst(p.x+6,z.y-6,gold,14,74);MH.Audio.sfx("jump");
      }
      z.glide=fx.held&&!p.pound&&p.vy>15&&!p.onGround&&x>32;
      if(z.glide)p.vy=Math.min(p.vy,62);
    }else if(w===1){
      ride(G,z,p,dt,action,fx);
    }else if(w===2){
      G.brake=ctl.down&&p.onGround;
      if(G.brake){p.vx=MH.approach(p.vx,0,dt*2450);p.drop=0;}
      else if(x>=30&&x<129&&p.onGround&&ctl.right){
        p.vx=Math.max(p.vx,204);
        if(x>=109){p.vy=-352;p.airJumps=1;p.launch=.3;p.onGround=false;MH.Audio.sfx("jump")}
      }
      if(x>242&&x<366&&p.onGround&&!ctl.right&&!ctl.left)p.vx=MH.approach(p.vx,0,dt*2180);
      if(z.type==="slalom"&&!z.bonus&&G.brake&&x>241&&x<343&&Math.abs(p.vx)<8){
        z.bonus=true;fx.award(p.x+6,p.y-12,5);fx.burst(p.x+6,p.y,mint,18,70);
      }
      if((G.brake||Math.abs(p.vx)>165)&&Math.floor(z.t*13)!==Math.floor(prev*13))fx.burst(p.x+4,foot-4,"#cfffff",4,32);
    }else if(w===3){
      vents(z).forEach((v,i)=>{
        if(z.vent[i])return;
        const u=(z.t+i*1.37+z.alt*.56)%3.48;
        const warn=u>1.28&&u<=2.07;
        if(warn&&!z.warn[i]&&Math.abs(x-v)<125)MH.Audio.sfx("warn");
        z.warn[i]=warn;
        z.flares[i]=u<=2.07?0:Math.min(1,(u-2.07)*6,(3.48-u)*6)*(i?64:49);
        if(Math.abs(x-v)>18||foot<z.y-Math.max(6,z.flares[i]))return;
        if(p.dash>0){
          z.vent[i]=true;fx.award(z.x+v,z.y-28,2);fx.burst(z.x+v,z.y-10,mint,18,64);
        }else if(z.flares[i]>8)fx.hurt(1,x<v?-1:1);
      });
    }
  }
  function ring(G,it,fx){
    const z=G.zone,p=G.player;
    if(!z||G.worldIndex!==4||it.x<z.x||it.x>=z.end)return;
    z.chain++;
    p.pound=false;p.launch=.25;p.airJumps=1;
    p.vy=-Math.min(229,Math.max(118,(p.y-44)*2.45));
    p.vx=p.facing*180;
    if(z.chain===4)fx.award(it.x,it.y-19,6);
    else fx.floater(it.x,it.y-22,"Orbit "+z.chain+"/4",mint,10);
  }
  const flowers=z=>[z.alt?88:68,246];
  const vents=z=>[z.alt?115:135,z.alt?217:239];
  function draw(c,G){
    if(G.secret||G.boss||G.practice)return;
    const w=G.worldIndex,t=G.t;
    const rect=(x,y,b,h,k)=>{c.fillStyle=k;c.fillRect(x,y,b,h)};
    const oval=(x,y,a,b,k)=>{c.fillStyle=k;c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fill()};
    function line(x,y,X,Y,k,b){
      c.lineWidth=b;c.strokeStyle=k;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
    }
    function lamp(x,y,k){
      oval(x,y,10,10,k+"31");oval(x,y,5,5,ink);oval(x,y,3.5,3.5,k);oval(x-1,y-1,1.5,1.5,"white");
    }
    for(const z of G.zones){
      if(z.end<G.cam.x-30||z.x>G.cam.x+(z.type==='hoist'?660:506))continue;
      c.save();c.translate(z.x,z.y);
      if(z.type==="gust"){
        for(let i=0;i<24;i++){
          const u=(i/24+t*.78)%1,x=55+(i*31)%123+Math.sin(9*u+i)*11;
          c.globalAlpha=Math.sin(u*Math.PI);
          line(x,-u*155,x+5,-u*155-7,mint,2);
          oval(x+6,-u*155-9,4,2,i%3?pale:gold);
        }
        c.globalAlpha=1;
      }else if(w===0){
        for(const x of flowers(z)){
          for(let i=0;i<7;i++){
            const u=(i/7+t*.56)%1,xx=x+Math.sin(i*31+t*3)*15;
            c.globalAlpha=1-u;oval(xx,-18-114*u,2,1.4,i%2?gold:"#fffce7");
          }
          c.globalAlpha=1;
          oval(x,-2,23,3,"#0e4122");oval(x-13,-6,10,5,"#5ae346");oval(x+13,-6,10,5,"#30b049");
          c.save();c.translate(x,-5);c.scale(1,z.bloom>.28?.54:1);
          for(let i=-2;i<=2;i++){
            oval(i*7,Math.abs(i)*-2,7,7,ink);
            oval(i*7,Math.abs(i)*-2,5.8,5.6,i%2?"#ff5381":"#fffada");
          }
          oval(0,-7,9,6,"#ce4c17");oval(0,-9,9,5,gold);oval(-2,-10,4,1.6,pale);c.restore();
        }
        if(G.zone===z&&z.glide){
          const x=G.player.x-z.x+6,y=G.player.y-z.y;
          for(let i=0;i<8;i++)oval(x-6-i*4,y+5+Math.sin(t*10+i)*3,2,1,i%2?mint:pale);
        }
      }else if(w===1){
        if(!z.weights){c.restore();continue}
        const slip=z.riding&&z.total!==z.goal&&z.age>=.5;
        const y=deckY(z)-z.y,light=z.open?mint:z.riding&&!slip?gold:"#ff6968";
        const at=active(z,G.player);
        line(switches[0],-4,54,-4,ink,5);line(switches[0],-4,54,-4,"#c68b51",2);
        for(const [i,x] of switches.entries()){
          const on=z.mask&(1<<i),k=on?mint:gold,lever=x+(on?9:-9);
          const current=at===i&&!z.open;
          c.save();c.translate(x,0);c.textAlign="center";c.textBaseline="middle";
          rect(-22,-73,44,41,ink);rect(-20,-71,40,37,current?pale:k);
          rect(-18,-69,36,33,on?"#145256":"#272044");
          c.font="bold 16px Trebuchet MS, sans-serif";c.fillStyle=pale;
          c.fillText("+"+z.weights[i],0,-57,34);
          c.font="bold 9px Trebuchet MS, sans-serif";c.fillStyle=k;
          c.fillText(on?"ON":"OFF",0,-42);
          if(current){
            const yy=-81+Math.sin(t*6)*2;
            for(const [stroke,size] of [[ink,6],[pale,3]]){
              line(-6,yy-5,0,yy,stroke,size);line(0,yy,6,yy-5,stroke,size);
            }
          }
          rect(-13,-8,26,8,ink);rect(-11,-6,22,4,on?mint:"#be8047");
          line(0,-7,lever-x,-24,ink,7);line(0,-7,lever-x,-24,"#ffe7b4",3);
          lamp(lever-x,-24,k);c.restore();
        }
        if(y<-8){
          rect(48,y,96,-y,"#191739e0");
          for(let i=0;i<3;i++){
            const a=y*i/3,b=y*(i+1)/3;
            for(const [u,v] of [[52,140],[140,52]]){
              line(u,a,v,b,ink,8);line(u,a,v,b,"#6f709e",5);
              line(u,a-1,v,b-1,"#b2b7e5",1);
            }
            oval(96,(a+b)/2,4,4,ink);oval(96,(a+b)/2,2,2,gold);
          }
        }
        // A continuous cable connects the moving deck and the counterweight.
        for(const x of [51,139]){
          rect(x-5,-178,10,178,ink);rect(x-3,-177,6,177,"#554575");
          rect(x-2,-176,2,176,"#9288bf");
          for(let j=-163;j<-8;j+=31)rect(x-4,j,8,3,"#bba2df");
        }
        rect(37,-184,144,14,ink);rect(40,-181,138,7,"#8e5151");
        rect(40,-181,138,2,"#edaa64");
        rect(54,-178,110,3,gold);
        for(const x of [55,134,160]){
          const end=x===160?(-208+z.lift*(208-z.travel)/z.travel):y;
          line(x,-175,x,end,ink,5);line(x,-175,x,end,"#ac876c",3);
          for(let n=end-6;n>-174;n-=8)rect(x-2,n,4,3,"#ffe7a2");
          oval(x,-177,9,9,ink);oval(x,-177,7,7,"#bd6943");
          c.save();c.translate(x,-177);c.rotate(y/7);
          rect(-6,-1,12,2,gold);rect(-1,-6,2,12,gold);oval(0,0,3,3,ink);c.restore();
        }
        const gateTop=-208,h=208-z.travel;
        c.save();c.beginPath();c.rect(144,gateTop,32,h);c.clip();
        c.translate(144,gateTop+z.lift*h/z.travel);
        rect(0,0,32,h,ink);rect(2,0,28,h,"#4c426c");
        for(let j=5;j<h-6;j+=12){
          rect(3,j,26,10,"#756b92");rect(3,j,26,2,"#aba5bc");
          rect(5,j+4,2,2,ink);rect(25,j+4,2,2,ink);
        }
        for(const j of [0,h-7]){
          rect(0,j,32,7,ink);
          for(let k=4;k<31;k+=9)line(k,j+6,k+4,j+1,gold,4);
        }
        const cy=h*.5;
        oval(16,cy,13,13,ink);oval(16,cy,10,10,"#88445a");
        rect(11,cy-8,10,9,light);rect(13,cy-6,6,6,ink);rect(9,cy-2,14,9,light);
        rect(15,cy+1,2,4,ink);
        c.restore();
        if(z.open){
          for(const x of [149,161]){
            line(x,y-28,x+6,y-22,mint,3);line(x+6,y-22,x,y-16,mint,3);
          }
        }
        rect(46,y,99,11,ink);rect(48,y,95,4,gold);rect(48,y,95,1,pale);
        for(let i=49;i<142;i+=13)rect(i,y+5,10,3,"#be713f");
        for(const x of [51,140])lamp(x,y+5,z.open?mint:gold);
        rect(67,y-21,19,21,ink);rect(69,y-19,15,17,"#465578");
        const lever=z.riding||z.open?83:70;
        line(76,y-6,lever,y-23,pale,3);lamp(lever,y-23,light);
        if(!z.open&&!z.riding){
          const ty=y-40+Math.sin(t*5)*2,s=-1;
          oval(101,ty,11,11,ink);line(101,ty-6*s,101,ty+6*s,gold,3);
          for(const i of [-1,1])line(101+i*6,ty,101,ty+6*s,gold,3);
        }
      }else if(w===2){
        for(let i=0;i<3;i++){
          const x=41+i*30+8*(t*2%1);
          line(x,-13,x+7,-8,mint,3);line(x,-3,x+7,-8,mint,3);
        }
        for(let j=0;j<26;j++)oval(244+j*4,-2,5,2+Math.sin(j*2)*1.4,"#f8ffff");
        for(const x of [241,343]){
          line(x,-2,x,-37,ink,3);
          line(x,-3,x,-36,"#fafbff",1.4);
          c.fillStyle="#ed425d";c.beginPath();c.moveTo(x,-37);c.lineTo(x+20,-32+Math.sin(t*6));c.lineTo(x,-22);c.fill();
        }
        for(let i=0;i<15;i++){
          const x=385-(i*23+t*86)%391,y=-14-((i*37+t*13)%104);
          line(x,y,x+9,y-1,"#afffffaa",1);
        }
      }else if(w===3){
        vents(z).forEach((x,i)=>{
          const height=z.flares[i],warn=z.warn[i],k=z.vent[i]?mint:warn||height?"#ff6952":gold;
          rect(x-19,-4,38,9,ink);rect(x-18,-3,36,2,k);
          for(let j=-2;j<=2;j++)rect(x-2+j*7,-1,4,5,k);
          if(warn){oval(x,-21,10,10,ink);rect(x-2,-28,4,8,k);rect(x-2,-18,4,3,pale);}
          if(height>0)for(let j=-2;j<=2;j++){
            const h=height*(.83+.13*Math.sin(t*20+j)-Math.abs(j)*.14);
            oval(x+j*5,-h*.5,6,h*.64,"#ff491d");oval(x+j*5,-h*.36,4,h*.52,gold);oval(x+j*5,-h*.18,3,h*.38,pale);
          }
        });
      }else{
        c.strokeStyle="#99fffccc";c.lineWidth=2;c.setLineDash([3,6]);c.lineDashOffset=-t*23;
        c.beginPath();c.moveTo(6,-6);c.quadraticCurveTo(120,-148,184,-136);
        c.quadraticCurveTo(284,-145,372,-34);c.stroke();c.setLineDash([]);
        for(let i=0;i<6;i++){
          const a=i*1.3+t*.56;
          oval(193+156*Math.cos(a),-64+39*Math.sin(a),2.2,2.2,i%2?"#effaff":"#d3a5ff");
        }
      }
      c.restore();
    }
  }
  function info(G){
    const z=G.zone,w=G.worldIndex;
    if(!z||G.secret||G.boss||G.practice)return null;
    let tip=tips[w];
    if(z.type==="gust")return {label:"GLIDE",problem:{lines:["Windy Path","Hold Jump in the updraft"]}};
    if(z.type==="slalom")return {label:"SKATE",problem:{lines:["Brake between the flags",z.bonus?"Perfect stop! +5 coins":"Hold Brake for 5 coins"]}};
    if(z.type==="hoist"){
      if(z.open)return {label:"OPEN",problem:{lines:["Balanced! +5 coins","Walk right →"]}};
      if(z.feedback>0)return {label:"−1 ♥",problem:{lines:["Needed "+z.needed+" • Lift dropped",z.last]}};
      if(z.riding&&z.total!==z.goal&&z.age>=.5)return {label:"LIFT",problem:{lines:["The cable slipped!",z.total+" instead of "+z.goal]}};
      const eq=terms(z);
      return {label:"LIFT",problem:{lines:["Counterweight • Make "+z.goal,
        z.mask?(eq.length===1?"Selected "+eq[0]:eq.join(" + ")+" = ?"):z.base?"Start with "+z.base:"Choose weights"]}};
    }
    if(w===2&&G.brake)tip="Braking • Jump for coins";
    if(w===4&&z.chain)tip=z.chain===4?"Full orbit! +6 coins":"Chain "+z.chain+" / 4 rings for +6 coins";
    return {label:"TRAIL",problem:{lines:[names[w],tip]}};
  }
  function descend(c,G,skin){
    const p=G.player,u=1-G.vaultRide/.96,x=p.x+6;
    const y=p.y+16-56*Math.sin(u*Math.PI)+64*u*u;
    const box=(x,y,w,h,k)=>{c.fillStyle=k;c.fillRect(x,y,w,h)};
    c.save();c.globalAlpha=Math.min(1,u*6);
    box(G.cam.x-8,-16,496,320,"#0f1331");
    for(const sign of [-1,1]){
      box(x+sign*49-5,0,10,290,"#774558");box(x+sign*48,0,2,290,gold);
      for(let j=0;j<10;j++){
        const yy=j*42-((u*u*425)%42);
        box(x+sign*49-7,yy,14,11,"#384a7c");box(x+sign*49-4,yy+1,8,4,mint);
        box(x+sign*28,yy,2,42,"#a08b85");
      }
    }
    c.globalAlpha=1;
    box(x-35,y,70,10,"#7c5137");box(x-35,y,70,3,gold);
    box(x-34,y-38,68,4,gold);
    for(const k of [-29,27])box(x+k,y-35,3,35,"#b97643");
    MH.Draw.player(c,{...p,y:y-16,vx:0,vy:0},skin,G.t);
    c.restore();
  }
  return {init,step,draw,info,ring,nearby,descend,resume,car,aboard,liftHint};
})();
