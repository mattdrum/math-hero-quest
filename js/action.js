// A cleared lift or rail can lead to a short stretch of real-time combat.
// Only the encounter and the index of the next threat belong in a save.
MH.Action=(()=>{
  const bridges={2:"GSG",4:"SGGS",6:"GSSG",8:"GSGGS"};
  const tunnels={1:"SGG",3:"SGSG",5:"GGSSG"};
  function make(mine,after){
    const kinds=(mine?tunnels:bridges)[after];
    return kinds?{mine,after,kinds,index:0,fork:mine&&after>=3}:null;
  }
  function begin(e,relaxed){
    return {ready:true,pickRail:e.fork&&!e.rail,scroll:0,speed:relaxed?.71:1,delay:0,move:"",age:0,clock:0,
      result:"",mine:e.mine,pace:Math.min(1,(e.after-1)/(e.mine?4:7))};
  }
  function approach(a,e){
    a.kind=e.kinds[e.index];
    a.dir=!e.mine&&e.after>=4&&(e.index+e.after/2)%3===0?-1:1;
    a.foe=e.mine?"flyer":e.index%2?"charger":"walker";
    const high=e.rail==="high",low=e.rail==="low";
    a.duration=1.98-a.pace*.46+(a.kind==="S"?.12:0)+(high?-.14:low?.24:0);
    a.window=.96-a.pace*.2+(high?-.06:low?.12:0);
    a.clock=a.duration;a.age=0;a.move="";a.result="";a.delay=0;
  }
  function press(a,move){
    if(a.delay)return;
    if(a.ready){
      if(a.pickRail){
        if(move==="jump"||move==="dash")a.choice=move==="jump"?"high":"low";
        return;
      }
      if(move!=="start")return;
      a.ready=false;
      MH.Audio.sfx("launch");return;
    }
    if(a.move||move==="start")return;
    a.move=move;a.age=0;
    MH.Audio.sfx(move==="jump"?"jump":"dash");
  }
  function cue(a){return a.kind==="S"?"Jump":a.mine?"Ram":"Dash"}
  function step(a,e,dt){
    if(a.ready)return;
    dt*=a.speed;
    if(a.result!=="hit")a.scroll+=dt*(a.mine?118:64);
    if(a.move){
      a.age+=dt;
      if(a.age>=1.08)a.move="";
    }
    if(a.delay){
      a.delay=Math.max(0,a.delay-dt);
      if(a.delay)return;
      if(e.index===e.kinds.length)return "finish";
      a.ready=a.result==="hit";
      const returnDir=a.result==="dodge"&&!a.mine?-a.dir:0;
      approach(a,e);
      if(returnDir)a.dir=returnDir;
      return "next";
    }
    const prev=a.clock;
    a.clock=Math.max(0,a.clock-dt);
    if(prev>a.window&&a.clock<=a.window)MH.Audio.sfx("warn");
    const guard=a.kind==="G",jump=a.move==="jump"&&a.age<=a.window;
    const dash=a.move==="dash"&&a.age<=a.window*.57;
    if(guard&&dash&&a.clock<=a.window*.44){
      a.result="break";
    }else if(a.clock>0)return;
    else if(jump)a.result=guard?"dodge":"clear";
    else a.result="hit";
    a.delay=a.result==="hit"?.95:.72;
    if(a.result==="clear"||a.result==="break")e.index++;
    MH.Audio.sfx(({break:"parry",clear:"coin",hit:"hurt",dodge:"shuffle"})[a.result]);
    return a.result;
  }
  function draw(c,s,L,skin){
    const D=MH.Draw,{w,h,span,mid,right,tall,deck}=L;
    const {time:t,run:r,theme,action:a}=s,e=r.encounter;
    const ink="#101733",white="#fffdeb",gold="#ffda60",blue="#7dfff0",red="#ff897d";
    const {mine,dir,age,window:win,clock,result,ready,delay,scroll}=a;
    const guard=a.kind==="G",accent=guard?gold:blue;
    const range=clock<=win&&!ready&&!result,hit=result==="hit";
    const success=result==="break"||result==="clear",u=result?1-delay/(hit?.95:.72):0;
    const high=e.rail==="high",fork=a.pickRail;
    const base=deck-3-(high?(tall?42:21):0),heroX=mid-(mine?span*.29:0);
    const scale=Math.min(tall?2.24:1.82,span/172);
    const travel=span*(mine?.68:.42),contact=scale*(mine?21:15);
    const dist=contact+(travel-contact)*clock/a.duration;
    const jump=a.move==="jump"?Math.min(1,(age+.064)/(win+.18)):0;
    const dash=a.move==="dash"?Math.sin(Math.PI*Math.min(1,age/.73)):0;
    const hx=heroX+dir*dash*travel*.19-(hit?dir*18*Math.sin(u*Math.PI):0);
    const hy=base-4*jump*(1-jump)*(tall?90:58);
    const tx=heroX+dir*(dist-((result==="clear"||result==="dodge")?u*travel*1.45:0));
    const txt=(v,x,y,n,col=white,max=span)=>{
      c.textAlign="center";c.textBaseline="middle";c.font="900 "+n+"px Trebuchet MS, sans-serif";
      c.fillStyle=col;c.fillText(v,x,y,max);
    };
    function box(x,y,b,d,color,radius=0){
      c.fillStyle=color;
      if(!radius)c.fillRect(x,y,b,d);
      else{D.roundRect(c,x,y,b,d,radius);c.fill()}
    }
    function dot(x,y,radius,color){
      c.fillStyle=color;c.beginPath();c.arc(x,y,radius,0,2*Math.PI);c.fill();
    }
    function line(x,y,X,Y,color,width){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
    }
    function panel(x,y,b,d,trim){
      box(x,y,b,d,trim,7);box(x+1.4,y+1.4,b-2.8,d-2.8,ink,6);
    }
    c.save();
    if(hit&&u<.18)c.translate(Math.sin(u*200)*3,Math.cos(u*170)*2);
    const bw=Math.max(w,h*1.68);
    c.save();c.translate((w-bw)/2,0);
    D.background(c,theme,mine?scroll:38*Math.sin(t*.15),0,t,bw,h);c.restore();
    if(!mine){
      // The towers and suspension cables frame the fighting deck.
      for(const side of [-1,1]){
        c.save();c.translate(mid,base);c.scale(side,1);
        const x=span*.54,y=tall?-222:-115;
        const flag=theme==="castle"?"#833469":"#b83553";
        c.beginPath();c.moveTo(0,-35);c.quadraticCurveTo(x*.76,-28,x,y);
        c.strokeStyle=ink;c.lineWidth=4;c.stroke();c.strokeStyle="#e1ab62";c.lineWidth=1.6;c.stroke();
        for(let j=1;j<10;j++){
          const k=j/10;
          const u=x*(2*.76*k*(1-k)+k*k);
          line(u,-35*(1-k)**2-56*k*(1-k)+y*k*k,u,0,"#222547aa",1.4);
        }
        box(x-17,y,34,-y,ink);box(x-14,y,26,-y,"#5e6385");
        for(let j=y+6;j<0;j+=13){
          box(x-14,j,26,2,"#373f68");box(x-14,j+2,5,10,"#a3a4b2");
        }
        box(x-23,y-4,46,13,ink,2);box(x-21,y-2,42,4,gold);
        for(let j=-1;j<=1;j++)box(x+14*j-5,y-13,10,11,ink);
        line(x,y-28,x-58,y-28,ink,4);
        for(let j=0;j<25;j++){
          const wave=3*Math.sin(t*3.3+j*.13);
          box(x-54+j,y-26,1.2,42-Math.abs(j-12)+wave,j<2||j>=23?gold:flag);
        }
        c.save();c.translate(x-42,y-10);c.rotate(Math.PI/4);box(-5,-5,10,10,gold);box(-2,-2,4,4,flag);c.restore();
        c.restore();
      }
    }
    // The mine's overhead supports, rails and sleepers travel at different speeds.
    const shift=mine?scroll:0;
    for(let x=-shift*.6%141-52;x<w+52;x+=141){
      if(mine){
        box(x,0,14,base,"#231936");box(x+2,0,3,base,"#653b4a");
        line(x+7,base-93,x+68,base-164,"#402437",12);
        line(x+7,base-94,x+68,base-165,"#764351",3);
        const y=base-(tall?179:108);
        line(x+23,0,x+23,y,ink,2);
        dot(x+23,y,18,"#ff98452c");box(x+17,y-9,12,18,ink,3);
        box(x+19,y-7,8,13,"#ff922f",2);box(x+20,y-6,5,9,"#fff6a9",1);
      }else{
        const y=base-41;
        box(x,y,12,48,"#293459");box(x-2,y,16,4,"#a28584");dot(x+6,y-4,5,gold);
        for(let j=0;j<14;j++)box(x+9+j*10,y+5+16*Math.sin(j*.224),9,3,"#343452",1);
      }
    }
    box(0,base,w,h-base,ink);
    c.save();c.translate(-shift%192,base);
    for(let x=0;x<w+192;x+=16){
      D.terrain(c,theme,"T",x,0,t,{top:true});
      D.terrain(c,theme,"#",x,16,t,{});
      if(mine){box(x,1,10,8,"#7b4343");box(x,2,10,2,"#da8957");}
    }
    c.restore();
    if(mine){box(0,base-1,w,4,"#302d55");box(0,base-1,w,2,"#c3c3f1");}
    const shade=c.createLinearGradient(0,base+5,0,h);
    shade.addColorStop(0,"#10173300");shade.addColorStop(.45,"#101733f0");shade.addColorStop(1,"#0b122d");
    box(0,base+5,w,h-base,shade);
    if(high){
      for(let x=-scroll%55;x<w;x+=55){
        line(x,base+6,x+25,deck,"#b16a49",5);line(x+25,deck,x+55,base+6,"#a46650",5);
        dot(x,base+7,3,gold);
      }
      box(0,deck,w,3,"#63668d");
    }
    if(fork){
      const rise=tall?68:39,x0=heroX+28,x1=mid+span*.19;
      for(let i=0;i<13;i++){
        const x=x0+(x1-x0)*i/12;
        line(x,base,x,base-i*rise/12,"#824e46",5);
      }
      for(const [color,n] of [[ink,9],[blue,4]]){
        line(x0,base,x1,base-rise,color,n);line(x1-1,base-rise,w,base-rise,color,n);
      }
      for(let j=0;j<3;j++)D.gold(c,x1+j*16,base-rise-12,t+j);
      txt("FAST",x1+18,base-rise-28,11,white);
      txt("SLOW",x1+18,base-10,11,gold);
    }
    // Strike / takeoff zone on the ground beneath the incoming threat.
    const tip=contact+(travel-contact)*win/a.duration;
    c.save();c.translate(heroX,base);c.scale(dir,1);
    box(0,-4,tip,5,range?accent:ink);
    box(0,-3,tip,2,accent);box(tip-2,-11,4,12,accent);
    for(let i=8;i<tip-8;i+=13){
      line(i,-7,i+4,-11,accent,2);line(i,-7,i+4,-3,accent,2);
    }
    c.restore();
    if(!fork&&(result!=="break"||u<.6)){
      c.save();c.translate(tx,base);
      if(result==="break"){
        c.translate(dir*u*93,-Math.sin(u*4)*54);c.rotate(u*dir*7);c.globalAlpha=1-u*1.66;
      }
      c.scale(scale,scale);
      if(guard){
        const lift=mine?8+3*Math.sin(t*7):0;
        D.enemy(c,{type:a.foe,x:-12,y:-24-lift,w:24,h:24,t,dir:-dir,onGround:true,charge:range&&a.foe==="charger"?1:0},t,theme,{x:-dir*100});
        if(!result){c.translate(0,-32-lift);c.scale(.73,.73);D.guardMark(c,0,0,t,false)}
      }else if(mine){
        for(const [x,y,k] of [[-8,-9,.76],[1,-13,1.17],[9,-7,.8]]){
          c.save();c.translate(x,y);c.rotate(x*.042);c.scale(k,k);
          c.beginPath();c.moveTo(-6,8);c.lineTo(-5,-7);c.lineTo(1,-14);
          c.lineTo(6,-5);c.lineTo(6,8);c.closePath();
          c.lineWidth=2;c.strokeStyle=ink;c.stroke();c.fillStyle="#0fbad7";c.fill();
          line(0,-10,-2,4,"#d1fffb",2.4);line(4,-5,4,6,"#4a61bc",2);c.restore();
        }
        box(-16,-5,32,5,"#4e427e",2);
      }else{
        c.translate(0,-13);c.rotate(-dir*t*4.3);
        c.beginPath();for(let i=0;i<24;i++){
          const angle=i*Math.PI/12,k=i%2?10:15;c.lineTo(k*Math.cos(angle),k*Math.sin(angle));
        }
        c.closePath();c.lineWidth=2;c.strokeStyle=ink;c.stroke();c.fillStyle="#d4edff";c.fill();
        dot(0,0,9,"#2a3864");dot(0,0,7,"#39d9f7");dot(0,0,4,ink);dot(0,0,2,white);
      }
      c.restore();
    }
    if(dash)for(let j=0;j<7;j++){
      const y=hy-6-j*5;line(hx-dir*10,y,hx-dir*(19+dash*(j%3+1)*17),y,j%2?gold:white,2);
    }
    c.save();c.translate(hx,hy);c.scale(scale,scale);
    if(mine)c.rotate(-jump*.16+(hit?Math.sin(u*Math.PI)*.33:0));
    if(mine&&e.after===5){
      // Keep the rescued Sunstone visible on the ride out.
      const y=-25+Math.sin(t*4);
      dot(-13,y,12,"#ffcd493d");
      c.save();c.translate(-13,y);c.rotate(Math.PI/4);
      box(-6,-6,12,12,ink,2);box(-5,-5,10,10,gold,1);
      box(-4,-4,7,3,white);box(2,-3,2,7,"#f5902f");c.restore();
    }
    D.player(c,{x:-6,y:mine?-35:-16,vx:mine||ready||hit?0:75,facing:dir,onGround:!jump,
      stride:scroll*1.38,hitT:hit?Math.max(0,.38-u):0,hitDir:-dir},skin,t);
    if(mine){
      box(-18,-17,36,14,ink,4);box(-16,-15,32,10,"#b2593f",3);
      box(-20,-19,40,6,ink,2);box(-18,-18,36,3,"#ffe297");
      box(-8,-11,16,3,e.after===5?gold:blue,1);
      for(const x of [-11,11]){
        dot(x,-4,5,ink);dot(x,-4,3.6,"#b1bdea");dot(x,-4,1.5,ink);
        dot(x+Math.cos(scroll/5)*2,-4+Math.sin(scroll/5)*2,.88,white);
      }
    }
    c.restore();
    if(success){
      for(let j=0;j<16;j++){
        const angle=j*.3927,m=10+u*(j%2?65:88);
        dot(hx+Math.cos(angle)*m,hy-24+Math.sin(angle)*m,3*(1-u),j%2?white:accent);
      }
    }
    c.restore();
    box(0,0,w,35,"#11132af7");
    for(let i=0;i<3;i++)D.heart(c,mid-span/2+13+i*15,17,1.39,i<r.hp);
    txt("×"+r.lives,mid-span/2+64,18,11,white,26);
    txt(high?"HIGH RAIL  +6":e.rail?"LOW RAIL":mine?"CART CHASE":"BRIDGE BATTLE",mid-7,18,13,gold,span-186);
    D.gold(c,right-79,17,t);txt(r.coins,right-57,18,12,white,29);
    box(right-31,3,31,29,"#364878",6);box(right-22,10,4,15,white,1);box(right-13,10,4,15,white,1);
    const top=tall?Math.max(50,base-201):43;
    const learn=e.after<=2||s.relaxed;
    const message=fork?"Pick a rail to start the cart":hit?(r.hp===3?"Life lost!":r.hp?"Hit!  −1 heart":"Game over"):success?(high&&e.index===e.kinds.length?"High rail!  +6 bonus":guard?"Guard down!  +2":"Cleared!  +1"):
      result==="dodge"?"Guard turned back!":ready?(mine?"Ram guards   •   Jump crystals":"Dash at guards   •   Jump saws"):
      range&&learn?cue(a)+" now!":guard?(dir<0?"← Guard":"Guard →"):mine?"Crystal pile":"Spinning saw";
    const color=hit?red:ready?gold:success?gold:accent;
    const width=ready?Math.min(span-10,288):198;
    panel(mid-width/2,top,width,29,color);txt(message,mid,top+15,ready?14:16,color,width-12);
    const y=top+40;
    for(let j=0;j<e.kinds.length;j++){
      const x=mid+(j-(e.kinds.length-1)/2)*24;
      box(x-10,y-5,20,10,ink,4);
      box(x-8,y-3,16,6,j<e.index?"#60edac":j===e.index?(e.kinds[j]==="G"?gold:blue):"#52608a",2);
    }
    if(ready||tall){
      const caption=fork?"High is faster • Finish for +6":ready?"Wait for the trail to light up.":mine?"Sunstone Mines":"Crossing to floor "+r.floor;
      const y=tall?(deck+L.controls[1])/2:deck+10;
      box(mid-92,y-8,184,16,"#101733eb",5);
      txt(caption,mid,y+.5,11,"#e6efff",174);
    }
  }
  return {make,begin,approach,press,step,draw,cue};
})();
