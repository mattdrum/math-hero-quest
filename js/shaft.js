// Sky Tower artwork and device hit regions use the same logical coordinates.
MH.Shaft=(()=>{
  const ink="#111632",gold="#ffdc62",white="#fff8df",brass="#bc6030",aqua="#75ffe0",red="#ff907b";
  const clamp=u=>MH.clamp(u,0,1),ease=u=>u*u*(3-2*u);
  const palettes={
    grass:["#176573","#40dbbb","#ffc652"],cave:["#583980","#b988ff","#70fcff"],
    ice:["#205087","#90eaff","#fff5bf"],castle:["#86273d","#ff9650","#ffe05c"],space:["#39398f","#897efe","#82ffee"]
  };
  function layout(w,h,scale){
    const tall=h>=405,mid=w/2,span=Math.min(w-12,550),right=mid+span/2;
    const carW=Math.min(109,span*.25);
    const deck=tall?Math.min(h*.685,h-138):h-74;
    const carH=MH.clamp(deck-(tall?174:102),tall?92:86,154);
    const lifts=[mid-span*.305,mid,mid+span*.305];
    const rowWidth=Math.min(span-18,tall?340:410);
    const height=tall?54:39;
    const controls=[mid-rowWidth/2,h-height-(tall?Math.min(50,h*.06):7),rowWidth,height];
    return {w,h,mid,scale,tall,span,right,carW,carH,deck,lifts,controls};
  }
  function instruction(q){
    if(q.kind==="scale")return "Switch weights on to make both sides equal.";
    if(q.kind==="dock")return "You are "+q.from+" m below ground.";
    return q.lines?.[0]||"Walk to your answer and pull the switch.";
  }
  function question(q){
    if(q.kind==="scale"){
      const on=q.weights.filter((_,i)=>q.mask&(1<<i));
      return q.offset+" + "+(on.join(" + ")||"?")+" = "+q.goal+(on.length?" ?":"");
    }
    if(q.kind==="dock")return "Which lift reaches "+q.target+" m below ground?";
    return q.lines?.[1]||q.prompt;
  }
  function draw(c,s,L,hero){
    const {w,h,mid,tall,span,right,deck,lifts,carW,carH}=L;
    const {run,phase,t,time,theme,result}=s, q=run.room;
    const [dark,light,accent]=palettes[theme];
    const ride=phase==="ride",idle=phase==="idle",ok=ride&&result.ok,fall=ride&&!result.ok;
    const mine=q.kind==="dock",balance=q.kind==="scale";
    const up=ok?ease(clamp((t-.16)/.94)):0;
    const drop=fall?clamp(t/.44)**2:0;
    const crash=fall&&t>.43?Math.max(0,1-(t-.43)*4):0;
    const settle=fall?ease(clamp((t-.95)/.36)):0;
    const margin=(w-span)/2;
    const travel=up*(q.down?-1:1);
    const D=MH.Draw;
    function rect(x,y,a,b,col,r=0){
      c.fillStyle=col;
      if(r){D.roundRect(c,x,y,a,b,r);c.fill()}
      else c.fillRect(x,y,a,b);
    }
    function disk(x,y,r,col){
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill();
    }
    function line(x,y,X,Y,col,weight){
      c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=weight;c.stroke();
    }
    function poly(coords,col){
      c.beginPath();
      for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
      c.closePath();c.fillStyle=col;c.fill();
    }
    function text(msg,x,y,size,col=white,max=400,outline=false){
      c.font="900 "+size+"px Trebuchet MS, sans-serif";c.textAlign="center";c.textBaseline="middle";
      if(outline){c.strokeStyle=ink;c.lineWidth=3;c.strokeText(msg,x,y,max)}
      c.fillStyle=col;c.fillText(msg,x,y,max);
    }
    function beam(x,y,width){
      rect(x-1,y-2,width+2,14,ink,3);
      rect(x,y,width,10,"#7e3a28",2);rect(x,y,width,3,"#ffeb8b");rect(x,y+3,width,3,"#e88c34");
      for(let i=x+5;i<x+width-1;i+=12)disk(i,y+6,1.3,"#794530");
    }
    function panel(x,y,a,b,trim=gold){
      rect(x,y+2,a,b,ink,8);rect(x,y,a,b,trim,8);rect(x+1.6,y+1.6,a-3.2,b-3.2,"#233661",6);
      rect(x+3,y+4,a-6,b-6,"#121d41",5);
    }
    function gearWheel(x,y,r,angle,col){
      c.save();c.translate(x,y);c.rotate(angle);
      const n=12;
      for(let i=0;i<n;i++){
        c.rotate(Math.PI*2/n);
        rect(-r*.15,-r,r*.3,r*.32,ink,1);
        rect(-r*.11,-r+.9,r*.22,r*.28,col,1);
      }
      disk(0,0,r*.86,ink);disk(0,0,r*.8,col);disk(0,0,r*.62,ink);
      for(let i=0;i<6;i++){c.rotate(Math.PI/3);rect(-r*.068,-r*.7,r*.136,r*.71,col)}
      disk(0,0,r*.33,brass);disk(0,0,r*.23,gold);disk(0,0,r*.12,ink);c.restore();
    }
    function cable(x,y){
      rect(x-2,-2,4,y+3,ink);rect(x-1,-2,1.8,y+3,"#be8857");
      for(let j=(travel*h)%8;j<y;j+=8)rect(x-1.5,j,3,2,"#fce599");
    }
    function spark(x,y,r,col){
      poly([x-r,y,x-r*.21,y-r*.21,x,y-r*1.55,x+r*.21,y-r*.21,x+r,y,x+r*.21,y+r*.21,x,y+r*1.55,x-r*.21,y+r*.21],col);
    }
    function scenery(key){
      const bw=Math.max(w,h*1.68);
      c.save();c.translate((w-bw)/2,0);
      D.background(c,key,run.floor*72,0,time,bw,h);
      c.restore();
    }
    c.save();c.lineJoin="round";c.lineCap="round";
    scenery(theme);
    const next=["grass","cave","ice","castle","space"][Math.min(4,Math.floor(run.floor/2))];
    if(!mine&&up&&next!==theme){c.save();c.globalAlpha=up;scenery(next);c.restore()}
    const shade=c.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,"#090f34a8");shade.addColorStop(.45,"#1115391c");shade.addColorStop(1,"#090e32bb");
    rect(0,0,w,h,shade);
    c.save();
    c.translate(Math.sin(time*96)*crash*4,Math.cos(time*116)*crash*3);
    // Cut stone walls, moving shaft bands, lamps and brass sheaves.
    const colW=Math.max(12,margin+Math.min(27,w*.051));
    for(const side of [-1,1]){
      c.save();
      if(side===1){c.translate(w,0);c.scale(-1,1)}
      rect(0,0,colW+2,h,ink);
      if(mine){
        rect(0,0,colW,h,"#723c2b");
        rect(colW-5,0,3,h,"#c88045");
        for(let j=(travel*h)%80-80;j<h;j+=80){
          line(colW-3,j+23,colW+21,j-1,ink,10);
          line(colW-3,j+23,colW+21,j-1,"#975439",6);
          rect(0,j+19,colW+3,11,ink);
          rect(0,j+20,colW+2,7,"#7b7c95");disk(colW-5,j+23,2,ink);
        }
      }else for(let j=(travel*h)%26-26;j<h;j+=26){
        rect(0,j,colW,25,"#354574");rect(0,j,colW,3,"#7682ab");
        rect(colW-5,j+3,4,21,"#52608f");rect(colW-3,j+4,1,20,"#909ac2");
        rect(colW-11,j+6,4,3,"#2c3862");
      }
      const rail=colW-1;
      for(let j=(travel*h)%128-112;j<h;j+=128)beam(rail-9,j,14);
      gearWheel(rail-10,h*.78,Math.min(38,w*.082),time*.15+up*4,"#96819b");
      const ly=h*.415;
      rect(rail-3,ly-19,13,4,ink);rect(rail+4,ly-16,2,11,ink);
      const aura=c.createRadialGradient(rail+5,ly,0,rail+5,ly,28);
      aura.addColorStop(0,"#ff9c40bf");aura.addColorStop(1,"#ff9c4000");
      rect(rail-23,ly-28,56,56,aura);
      rect(rail-1,ly-9,12,19,ink,4);rect(rail+1,ly-7,8,13,"#ff8b37",2);
      rect(rail+3,ly-5,4,9+Math.sin(time*8),"#fff697",1);
      rect(rail,ly-10,10,3,gold);rect(rail,ly+6,10,2,brass);
      c.restore();
    }
    for(let i=0;i<18;i++){
      const y=(i*77+travel*h*.82+time*7)%h;
      spark((i*89+time*1.8)%w,y,1.3+Math.sin(i+time*2)*.7,accent);
    }
    const active=s.goal===s.x?s.goal:-1;
    const lever=phase==="commit"?ease(clamp(t/.32)):ride?1:0;
    const flight=deck-Math.sin(travel*Math.PI)*Math.min(h*.09,32)+drop*(h-deck+45)*(1-settle);
    const f=carW/2;
    // The sections of catwalk between the cars stay behind during a ride.
    function platform(y){
      const posts=[0,...lifts.map(x=>x+f+2)],ends=[...lifts.map(x=>x-f-2),w];
      for(let i=0;i<4;i++){
        const x=posts[i],width=ends[i]-x;
        if(width<=0)continue;
        rect(x,y-15,width,17,"#182246bb");
        for(let j=x+4;j<x+width;j+=11)rect(j,y-16,2,15,brass);
        rect(x,y-17,width,2.5,gold);
        rect(x,y+1,width,19,ink);
        rect(x,y+11,width,6,"#454572");
        beam(x,y,width);
      }
    }
    platform(deck+travel*h);
    if(ok)platform(deck+(travel-Math.sign(travel))*h);
    if(balance){
      // The visible weights follow the switches, never the hidden solution.
      for(const side of [-1,1]){
        const x=mid+side*span*.1525,top=deck-carH+7+travel*h;
        const y=top+12+s.load*(carH-58);
        line(x,top,x,y+9,gold,2);
        gearWheel(x,top,8,side*s.load*6,brass);
        rect(x-7,y,14,20,ink,3);rect(x-5,y+2,10,16,brass,2);
        for(let j=0;j<3;j++)rect(x-5,y+3+j*5,10,2,aqua);
      }
    }
    for(let i=0;i<3;i++){
      const x=lifts[i],hot=i===s.pick,focus=i===active;
      const y=hot?flight:deck+travel*h,top=y-carH;
      const rim=hot&&ride?(ok?aqua:red):focus?aqua:gold;
      if(y>h+carH+30||y<-20)continue;
      const pedestal=balance&&i!==1,on=balance&&!!(q.mask&(1<<i));
      if(pedestal){
        // The two outer switches are fixed to the catwalk. Only the middle car rides.
        beam(x-f-4,y,carW+8);
        rect(x-6,top+carH*.32,12,carH*.68,ink,3);
        rect(x-3,top+carH*.32,6,carH*.68,brass,2);
        gearWheel(x,y-16,18,time*.14+(on?1:0),brass);
        rect(x-f+4,y-24,carW-8,24,ink,5);
        rect(x-f+8,y-21,carW-16,19,"#504969",4);
        for(let dx=-f+11;dx<f-9;dx+=10)disk(x+dx,y-6,2,on?aqua:gold);
      }else{
      for(const edge of [-1,1]){
        const xx=x+edge*f*.62;
        if(!(hot&&fall&&!settle))cable(xx,top);
        else cable(xx,Math.max(0,deck-carH-4+Math.sin(time*20)*4));
      }
      gearWheel(x,top-3,12,time*.28+travel*5+drop*4,rim);
      rect(x-f,top,carW,carH+6,ink,9);
      rect(x-f+2,top+2,carW-4,carH-1,dark,7);
      rect(x-f+6,top+7,carW-12,carH-11,focus?"#153c53":"#0b193eda",5);
      if(mine){
        for(let xx=x-f+15;xx<x+f-8;xx+=10)rect(xx,top+9,2.5,carH-10,"#acb4d348");
        line(x-f+9,y-5,x+f-9,top+10,"#a3afcc65",4);
        line(x+f-9,y-5,x-f+9,top+10,"#a3afcc65",4);
      }
      for(const edge of [-1,1]){
        const xx=x+edge*(f-5);
        rect(xx-3,top+4,6,carH-5,brass);rect(xx-2,top+4,3,carH-6,rim);
        rect(xx-4,top+9,8,3,light);disk(xx,y-5,3,accent);
      }
      beam(x-f-3,top-3,carW+6);
      beam(x-f-4,y,carW+8);
      if(mine){
        for(const yy of [top-3,y]){
          rect(x-f-2,yy,carW+4,9,"#e4a23d",2);
          for(let j=x-f+4;j<x+f-1;j+=12)poly([j,yy,j+6,yy,j+1,yy+9,j-5,yy+9],ink);
          rect(x-f-2,yy,carW+4,1.5,"#ffe5aa");
        }
      }
      }
      const cy=top+carH*.29;
      const size=Math.min(carH*.233,28);
      if(balance){
        const signW=carW-16,signH=Math.min(39,carH*.4);
        rect(x-signW/2,cy-signH/2,signW,signH,ink,6);
        rect(x-signW/2+2,cy-signH/2+2,signW-4,signH-4,on?aqua:"#434f7e",5);
        text("+"+q.weights[i]+" kg",x,cy-5,tall?16:14,on?ink:white,signW-7);
        text(on?"ON":"OFF",x,cy+9.5,10,on?ink:"#ccdcff");
      }else{
        rect(x-f+10,cy-size*.69,carW-20,size*1.38,focus?rim:"#fff2b2",4);
        const unit=mine||q.product?" m":q.kind==="gear"?(q.choices[i]==="1"?" turn":" turns"):"";
        text(q.choices[i]+unit,x,cy+1,unit?size*.76:size,ink,carW-24);
      }
      // A metal switch and a bright knob are mounted on the right of every car.
      const k=Math.min(carH/100,carW/82),sx=x+f*.46,sy=y-13*k;
      c.save();c.translate(sx,sy);c.scale(k,k);
      rect(-10,-13,20,25,ink,4);rect(-8,-11,16,21,"#727ca0",3);
      rect(-3,-10,6,19,ink,2);disk(0,0,5,ink);disk(0,0,3,gold);
      const shift=s.switched===i?ease(clamp((time-s.flipped)/.17)):1;
      const a=hot&&!idle?lever:balance?(on?shift:1-shift):0,tipX=-6-6*Math.sin(a*Math.PI),tipY=-18+23*a;
      line(0,0,tipX,tipY,ink,6);line(0,0,tipX,tipY,"#c3defd",3);
      disk(tipX,tipY,6.5,ink);disk(tipX,tipY,5,focus?gold:"#ef6045");disk(tipX-1.5,tipY-1.5,1.9,white);
      if(focus&&idle){
        const mark=tipY-12+Math.sin(time*5)*1.2;
        poly([tipX-5,mark-3,tipX+5,mark-3,tipX,mark+2],gold);
      }
      c.restore();
      if(focus&&pedestal){
        rect(x-f+1,y,carW-2,4,aqua);
        c.strokeStyle=gold;c.lineWidth=2;D.roundRect(c,x-f+6,cy-Math.min(39,carH*.4)/2-2,carW-12,Math.min(39,carH*.4)+4,7);c.stroke();
      }else if(focus){
        c.strokeStyle=rim;c.lineWidth=2;D.roundRect(c,x-f-4,top-6,carW+8,carH+20,8);c.stroke();
        rect(x-f+1,y,carW-2,3,rim);
      }
    }
    const moving=s.x!==s.goal;
    const heroX=mid+(s.x-1)*span*.305-f*.25;
    const heroY=idle?deck:flight;
    const size=Math.min(carH/70,carW/50);
    c.save();c.translate(heroX,heroY);c.scale(size,size);
    if(phase==="commit")c.rotate(Math.sin(t/.45*Math.PI)*.18);
    D.player(c,{x:-6,y:-16,facing:s.facing,onGround:true,vx:moving?108:0,
      stride:s.stride,hitT:fall?.28:0,hitDir:1},hero,time);
    if(mine&&run.floor===5){
      poly([-18,-18,-15,-23,-8,-23,-4,-18,-11,-9],ink);
      poly([-17,-18,-14,-22,-9,-22,-5,-18,-11,-11],gold);
      spark(-13,-20,3.5,white);
    }
    c.restore();
    if(ride){
      for(let i=0;i<25;i++){
        const life=clamp(t*1.22-i%4*.07),angle=i*2.4;
        const x=lifts[s.pick]+Math.cos(angle)*life*104;
        const y=deck+Math.sin(angle)*life*74-44*life;
        spark(x,y,4*(1-life),ok?gold:red);
      }
    }
    c.restore();
    const titleY=tall?Math.min(76,h*.126):41;
    const titleW=Math.min(span-19,tall?348:372);
    const titleH=tall?72:49;
    const band=mid-titleW/2;
    panel(band,titleY,titleW,titleH,ride?(ok?aqua:red):gold);
    const label=ok?(q.down?"Going down!":"Going up!")+"   +"+result.reward+" coins":fall?result.explain:question(q);
    const nextStep=ok?(mine?MH.Mine.title(run.floor+1):result.win?"Summit reached!":"Floor "+(run.floor+1)+" / 10"):
      result?.done?"−1 heart   •   No lives left":run.hp===1?"−1 heart   •   Life lost":"Trap sprung!   −1 heart";
    text(ride?nextStep:instruction(q),mid,titleY+titleH*.285,tall?14:12,ride?(ok?aqua:red):gold,titleW-24);
    const sentence=label.length>20;
    text(label,mid,titleY+titleH*.68,sentence?(tall?16:14):(tall?24:19.5),ride?(ok?aqua:red):white,titleW-((balance||q.kind==="gear"&&titleW>315)&&!ride?85:20));
    if(!ride&&q.kind==="gear"&&titleW>315){
      for(const side of [-1,1])gearWheel(mid+side*(titleW/2-25),titleY+titleH*.65,tall?15:11,time*side*.7,gold);
    }else if(!ride&&q.kind==="scale"){
      for(const side of [-1,1]){
        const x=mid+side*(titleW/2-23),y=titleY+titleH*.65;
        disk(x,y-7,5,gold);disk(x,y-7,2,ink);
        poly([x-6,y-5,x+6,y-5,x+10,y+7,x-10,y+7],gold);text("kg",x,y+1,8,ink);
      }
    }
    const bottom=L.controls[1]-7;
    const hint=ride?(ok?"Lift engaged":"One heart lost"):moving?"Walking…":balance?(!q.mask?"Switch on a weight first":active!==1?"Return to the middle to pull":"Pull lift to check   •   Miss −1 ♥"):tall?"Walk with the arrows. Pull to ride.":"Wrong lift   −1 ♥";
    if(tall){
      const yy=(deck+21+bottom)*.5;
      const pad=Math.min(53,bottom-deck-21);
      panel(mid-133,yy-pad/2,266,pad,"#687fb1");
      text(hint,mid,yy-(pad>38?8:0),12.5,white,250);
      if(pad>38)text(balance?"A wrong balance costs one heart":"A wrong lift costs one heart",mid,yy+11,11.5,gold,245);
    }
    rect(0,bottom,w,h-bottom,"#0e1836f5");rect(0,bottom,w,1.6,"#5671a9");
    if(!tall){
      rect(mid-97,deck+11,194,14,ink,5);
      text(hint,mid,deck+18,10.5,ride?(ok?aqua:red):white,189);
    }
    rect(0,0,w,36,"#0d1737f5");rect(0,35,w,1.5,"#5168a6");
    for(let i=0;i<3;i++)D.heart(c,margin+13+i*15,17,1.39,i<run.hp-(fall&&result.impact?1:0));
    text("×"+run.lives,margin+58,18,11,white,21);
    const cx=span>411?mid:mid-6,total=mine?6:10;
    text((span>411?(mine?"MINE RUN   /   ":"SKY TOWER    /    "):"")+(mine?MH.Mine.title(run.floor):"Floor "+run.floor+" of 10"),cx,12,12.5,gold,span-192);
    for(let i=0;i<total;i++)rect(cx-48+i*97/total,23,97/total-2,4,i<run.floor-1?aqua:i===run.floor-1?gold:"#4c618c",1.5);
    D.gold(c,right-79,17,time);text(run.coins+(ok?result.reward:0),right-57,18,12,white,24);
    rect(right-31,3,31,29,"#364878",6);
    rect(right-22,10,4,15,white,1);rect(right-13,10,4,15,white,1);
    c.restore();
  }
  return {layout,draw,instruction};
})();
