// A vertical layout around the complete 480-wide level, keeping all enemies in view.
MH.Phone=(()=>{
  const navy="#111b3a",gold="#ffdf65",mint="#8affdc",sky="#a6c4f5";
  function ui(c,h){
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,"#172958");g.addColorStop(.5,"#233873");g.addColorStop(1,"#0b132b");
    c.fillStyle=g;c.fillRect(0,0,320,h);
    c.textAlign="center";c.textBaseline="middle";
    return {
      box(x,y,w,height,fill,r=6){
        MH.Draw.roundRect(c,x,y,w,height,r);c.fillStyle=fill;c.fill();
      },
      label(msg,x,y,size,color="white",limit=300){
        c.font="900 "+size+"px Trebuchet MS,sans-serif";c.fillStyle=color;
        c.fillText(msg,x,y,limit);
      }
    };
  }
  function play(c,G,h,{ag,bonus,liftTip},level,world,aim){
    const {box,label}=ui(c,h),D=MH.Draw;
    const top=MH.clamp((h-288)*.54,129,242),base=top+272*2/3;
    const prompt=ag?.problem,boss=G.boss?.alive;
    const compact=top<156;
    const tint=bonus||G.practice?mint:gold;
    box(7,7,264,33,navy,10);
    for(let i=0;i<3;i++)D.heart(c,22+16*i,24,1.55,i<G.hearts);
    label("×"+G.lives,78,24,13);
    D.gold(c,111,23,G.t);label(G.coins,138,24,13,gold,33);
    label(boss?"Boss  "+G.boss.hp+" / "+G.boss.maxHp:G.practice?"Solved  "+G.correct:"Groups  "+G.defeated+" / "+G.totalGroups,211,24,12,"white",96);
    box(278,5,36,36,"#526bad",9);
    box(289,15,5,16,"white",1);box(299,15,5,16,"white",1);
    const y=compact?46:Math.round(49+(top-156)*.24),end=top-(compact?6:13);
    box(9,y,302,end-y,tint,12);box(11,y+2,298,end-y-4,navy,10);
    const tag=G.practice?"PRACTICE":bonus?"BONUS  •  Free retries":!ag?"ADVENTURE":ag.label?ag.label:
      (ag.boss?"BOSS":ag.elite?"ELITE":"STOMP")+"  •  Miss −1 ♥";
    label(tag,160,y+(compact?14:17),compact?10:12,tint,273);
    const [lead,heading]=prompt?MH.MathGen.lines(prompt):["",bonus?"Vault entrance":boss?"Dodge the shots":"Keep moving →"];
    const story=!!prompt?.story||["TRAIL","PADS","LIFT","OPEN"].includes(ag?.label);
    if(lead)label(lead,160,y+(compact?29:(end-y)*.37),compact?11.5:14,sky,276);
    label(heading,160,lead?y+(compact?45:(end-y)*.64):(y+end)/2+(compact?9:5),story?(compact?12:16):(compact?17:24),"white",277);
    const quick=ag?.group?.advance?.age<14&&!prompt.misses;
    const special=prompt?.reward==="time"?"Focus":prompt?.reward?"Magnet":"";
    const note=ag?.label==="PADS"?"Each press changes your number":ag?.label==="BRIDGE"?"Step onto the bridge to commit":
      special?"Reward • "+special:quick?"Solve quickly for 2 extra coins":ag?.problem?.misses?"Answers shuffled":ag?.label==="FIGHT"?"Defeat each guard for 2 coins":"";
    if(note&&!compact&&end-y>96)label(note,160,end-18,11,sky,273);
    c.save();c.translate(0,top);c.scale(2/3,2/3);
    c.beginPath();c.rect(0,0,480,272);c.clip();c.textAlign="left";c.textBaseline="alphabetic";world();c.restore();
    box(0,base,320,2,"#7295dc",0);
    const hint=liftTip?liftTip:G.bridgeFall?"Try the new switches":G.atBridge?MH.SwitchBridge.hint(G.bridge,G.player):G.machine?MH.Machines.hint(G.machine,G.player.x+6-G.machine.x):
      aim?"Jump or dash to dodge!":G.vault?.tip||(G.toastT>0?G.toast:"");
    const extra=h-base-91;
    const lineY=base+Math.min(34,extra*.34);
    if(hint)label(hint,160,lineY,13,aim?"#ffca68":mint,301);
    const powers=[G.shield?"Shield "+Math.ceil(G.shieldTime)+"s":"",G.double?"×2 points":"",G.slowT>0?"Focus":"",
      G.bonusMagnet>0?"Magnet "+Math.ceil(G.bonusMagnet)+"s":G.magnet?"Magnet":"",
      G.time<G.streakResetUntil?"Streak reset":G.streak>1?"Streak "+G.streak+(G.combo>1?"   ×"+G.combo:""):""].filter(Boolean);
    if(powers.length)label(powers.join("    •    "),160,lineY+Math.min(33,extra*.35),12,gold,296);
    if(!G.practice&&extra>105&&!hint&&!powers.length)label(level.name+"   •   Pause to see star goals",160,lineY,12,sky,296);
  }
  function map(c,G,h,canStart,hero){
    const {box,label}=ui(c,h),D=MH.Draw;
    const {w,l}=G.mapSel,worlds=MH.Levels.WORLDS,world=worlds[w];
    const locked=w>=G.save.worldsUnlocked;
    const A=MH.Adventure,path=A.routes[w],selected=path[l];
    const start=127,end=h-105;
    const route=path.map((lv,i)=>[i%2?227:89,start+(end-start)*i/(path.length-1)]);
    c.save();c.beginPath();c.rect(0,90,320,h-150);c.clip();
    const width=Math.max(480,h*1.3);c.translate((320-width)/2,90);D.background(c,world.theme,0,0,G.t,width,h-144);c.restore();
    box(0,90,320,h-150,"#08153155",0);
    G._btns=[];
    function button(x,y,width,height,name,tint){
      box(x,y,width,height,tint||"#344e8a",8);box(x+2,y+2,width-4,height-4,navy,6);
      label(name,x+width/2,y+height/2,11.5,tint||"white",width-7);
      return {x,y,w:width,h:height};
    }
    G._back=button(6,8,64,34,"‹ Back");
    label(world.name,174,26,16,gold,189);label("★ "+A.earned(G.save,w)+"/"+path.length*3,285,26,10,sky,53);
    worlds.forEach((v,i)=>{
      const b=button(6+i*62,49,58,34,(i+1)+(i>=G.save.worldsUnlocked?" · Lock":""),w===i?gold:undefined);
      G._btns.push({...b,wi:i});
    });
    c.lineCap="round";
    for(const [color,width] of [[navy,8],[gold,3]]){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(...route[0]);
      for(let i=1;i<path.length;i++){
        const [x,y]=route[i], [X,Y]=route[i-1];
        c.bezierCurveTo(X,(y+Y)*.5,x,(y+Y)*.5,x,y);
      }
      c.stroke();
    }
    path.forEach((lv,i)=>{
      const [x,y]=route[i],available=canStart(w,i);
      const stars=G.save.levels[lv.key]?.stars||0;
      const b=button(x-71,y-21,142,46,"",i===l?gold:available?mint:sky);
      label((i+1)+"   "+lv.name,x,y-6,11.5,i===l?gold:"white",131);
      if(!available)label("Locked",x,y+10,10,sky);
      else for(let j=0;j<3;j++)D.star(c,x-18+18*j,y+10,6,j<stars);
      if(lv.kind)A.landmark(c,x+(i%2?-94:94),y,lv.kind,G.t);
      else if(i===l&&!locked)D.player(c,{x:x+(i%2?-91:79),y:y-8,onGround:true,facing:i%2?1:-1},hero,G.t);
      G._btns.push({...b,wi:w,li:i,locked});
    });
    const open=canStart(w,l),resume=G.save.runs?.[selected.key]||selected.kind&&G.save[selected.kind]?.run;
    label(locked?"Beat "+worlds[w-1].boss.name+" to unlock":open?A.describe(G.save,selected):"Clear "+path[A.firstOpen(G.save,w)].name+" first",160,h-63,11,gold,302);
    if(open)G._btns.push({...button(27,h-48,266,40,(resume?"Resume ":"Play ")+selected.code+"   ·   "+selected.name,mint),wi:w,li:l});
    else label("Choose an open stage",160,h-28,12,sky);
  }
  function menu(c,G,h){
    const {box,label}=ui(c,h),D=MH.Draw,save=G.save;
    const settings=G.mode==="settings",stats=G.mode==="stats",shop=G.shop;
    G._btns=[];
    function button(x,y,w,b,name,act,val,active=false){
      box(x,y,w,b,active?gold:"#48639b",8);
      if(!active)box(x+1.5,y+1.5,w-3,b-3,navy,7);
      label(name,x+w/2,y+b/2,11.7,active?navy:"white",w-10);
      const area={x,y,w,h:b,act,val};
      if(act)G._btns.push(area);
      return area;
    }
    G._back=button(9,9,63,33,"‹ Back",G.mode==="heroes"?"back":null);
    label(settings?"Settings":stats?"Math stats":"Shop",160,26,18,gold,160);
    const balance=()=>{
      D.gold(c,256,26,G.t);
      label(save.wallet,285,26,13,gold,44);
    };
    balance();
    if(settings){
      const custom=save.difficulty==="custom";
      const gap=MH.clamp((h-452)/9,0,15);
      label("Difficulty   ·   "+MH.PRESETS[save.difficulty].ages,160,61,11,sky);
      Object.values(MH.PRESETS).forEach((p,i)=>button(10+i*76,74,72,31,p.name,"diff",p.id,save.difficulty===p.id));
      const y=114+gap;
      button(10,y,85,33,save.muted?"Sound off":"Sound on","mute");
      button(100,y,85,33,"Vol "+Math.round(save.volume*100)+"%","vol");
      button(190,y,120,33,save.relaxed?"Relaxed pace":"Normal pace","relax",null,save.relaxed);
      label("Answer position",160,y+48+gap,11,sky);
      ["Below","On","Above"].forEach((v,i)=>button(10+i*102,y+61+gap,96,30,v,"answers",v,v===save.answers));
      const z=y+101+gap*2;
      if(custom){
        label("Range",34,z+15,11,sky);
        ["easy","medium","hard"].forEach((v,i)=>button(62+i*84,z,80,29,MH.PRESETS[v].name,"cbase",v,v===save.customBase));
        const pitch=Math.min(46,(h-z-38)/7);
        MH.TOPICS.forEach(({name,id},i)=>button(10+i%2*153,z+34+Math.floor(i/2)*pitch,147,pitch-4,name,"topic",id,save.customTopics.includes(id)));
      }else{
        label("Adventure topics",160,z+14,13,gold);
        const list=MH.PRESETS[save.difficulty].topics.map(id=>MH.TOPICS.find(t=>t.id===id).name);
        for(let i=0;i<list.length;i+=2)label(list.slice(i,i+2).join("   ·   "),160,z+42+Math.floor(i/2)*21,12,"white",290);
        label("Choose Custom to pick your topics.",160,h-30,11,sky);
      }
      return;
    }
    if(stats){
      const {correct,wrong,bestScore}=save.totals;
      label(correct+" correct    ·    "+wrong+" missed    ·    Best "+bestScore,160,65,12,sky);
      const pitch=(h-169)/13;
      MH.TOPICS.forEach(({name,id},i)=>{
        const item=save.stats[id],ratio=item.asked?item.correct/item.asked:0;
        const y=80+i*pitch;
        box(9,y,302,pitch-3,navy);
        label(name,66,y+pitch/2-1,11.5,"white",103);
        box(128,y+pitch/2-5,110,8,"#314979",3);
        if(ratio)box(128,y+pitch/2-5,110*ratio,8,ratio>=.8?mint:gold,3);
        label(item.asked?item.correct+"/"+item.asked:"—",273,y+pitch/2-1,11,sky,55);
      });
      label("Best   ·   Tower "+(save.tower?.best||0)+"/10    Mine "+(save.mine?.best||0)+"/6",160,h-70,12,mint);
      G._practice=button(57,h-50,206,40,"Practice stomping",null,null,true);
      return;
    }
    const bag=shop.tab?save.boosts:save.unlockedSkins;
    function icon(item,x,y,k){
      c.save();c.translate(x,y);c.scale(k,k);
      if(shop.tab)D.item(c,{kind:item.id==="life"?"heart":"power",power:item.id,x:-8,y:-8},G.t);
      else D.player(c,{x:-6,y:-1,onGround:true,facing:1,vx:0},item,G.t);
      c.restore();
    }
    if(shop.choice){
      const item=shop.choice,enough=save.wallet>=item.cost;
      const y=h/2-157;
      box(16,y,288,327,navy,18);
      icon(item,160,y+72,shop.tab?4:3);
      label(item.name,160,y+149,20,gold);
      label(item.perk,160,y+176,13,"white",258);
      label(shop.tab?(item.id==="life"?"Next Adventure stage":"Next platform stage"):item.unlock||"Shop exclusive",160,y+199,11,sky,256);
      label(enough?"Spend "+item.cost+" coins?   ·   "+(save.wallet-item.cost)+" left":"Collect "+(item.cost-save.wallet)+" more coins",160,y+236,14,mint);
      button(45,y+262,230,43,enough?(shop.tab?"Buy boost":"Buy and equip"):"Back",enough?"buy":"back",null,true);
      return;
    }
    ["Heroes","Power-ups"].forEach((v,i)=>button(10+i*153,54,147,36,v,shop.tab===i?"noop":"tab",null,shop.tab===i));
    const pitch=Math.min((h-128)/7,79);
    (shop.tab?MH.BOOSTS:MH.SKINS).forEach((item,i)=>{
      const y=101+pitch*i,owned=bag.includes(item.id),active=shop.tab?owned:item.id===save.skin&&!save.activeDesign;
      const state=active?(shop.tab?"Ready":"Equipped"):owned?"Equip":item.cost+" coins";
      box(9,y,302,pitch-5,active?mint:shop.focus===i?gold:"#526ca3",10);
      box(10.5,y+1.5,299,pitch-8,active?"#16485c":navy,9);
      icon(item,40,y+pitch/2-3,shop.tab?1.65:Math.min(1.55,pitch/42));
      label(item.name,112,y+pitch/2-11,14,active?mint:"white",96);
      label(state,257,y+pitch/2-11,12,owned?mint:gold,91);
      label(item.perk,173,y+pitch/2+7,11,sky,237);
      G._btns.push({x:9,y,w:302,h:pitch-5,act:i});
    });
    label(shop.tab?"Shields and magnets wait for a platform stage.":"Tap a hero to equip or preview.",160,h-17,11,sky,299);
  }
  return {play,map,menu};
})();
