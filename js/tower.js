// Save each committed choice before the machine moves, including the last one.
MH.Tower=(()=>{
  const count=10,themes=["grass","cave","ice","castle","space"];
  function room(save,floor,previous){
    const rank=Math.floor((floor-1)/3),base=MH.baseDiff(save);
    const tier=base<=3?0:base<=6?1:2;
    const list=MH.activeTopics(save);
    let q;
    for(let i=0;i<24;i++){
      if(floor%3===1){
        const preferred=["add","pattern","missing","compare"][rank];
        const topics=list.includes(preferred)&&rank<3?[preferred]:list;
        const p=MH.MathGen.forGroup(topics,Math.min(10,base+(rank>1?1:0)),3);
        q={kind:"lift",prompt:p.prompt,calculation:p.calculation,choices:p.groupChoices,topic:p.topic,answer:p.answer,lines:MH.MathGen.lines(p)};
      }else if(floor%3===2){
        const max=[5,9,14][tier]+rank;
        const weights=MH.shuffle(Array.from({length:max},(_,k)=>k+1)).slice(0,3);
        const [a,b,c]=weights.slice().sort((x,y)=>x-y);
        // Distinct positive weights and no pair equal to the third give a unique solution.
        if(a+b===c)weights[weights.indexOf(c)]=c+1;
        const picks=MH.shuffle(weights).slice(0,MH.pick([1,2,2,3]));
        const answer=picks.reduce((x,y)=>x+y,0);
        const offset=MH.randi(1,max);
        const total=offset+answer;
        const factor=rank===2&&list.includes("mul")?MH.randi(2,3+tier):1;
        const left=rank?MH.randi(2,total-1):0;
        const goal=factor>1?factor+" × "+total:left?left+" + "+(total-left):String(total);
        q={kind:"scale",topic:factor>1?"mul":"missing",weights,mask:0,offset:offset*factor,
          goal,answer:String(factor*total-offset*factor),factor,total:total*factor};
        if(factor>1){
          // Keep the switches useful by scaling their loads with the gear ratio.
          q.weights=weights.map(v=>v*factor);
        }
      }else{
        const rate=MH.randi(2,3+2*tier+rank);
        const start=rank===2?MH.randi(1,3+tier*2+rank):0;
        const turns=MH.randi(2,4+2*tier+rank);
        const product=floor===3&&list.includes("mul");
        q={kind:"gear",rate,start,turns,target:start+turns*rate,product,
          answer:String(product?turns*rate:turns),topic:product?"mul":"div"};
      }
      prepareRoom(q,floor);
      if(!previous||q.answer!==previous.answer&&q.prompt!==previous.prompt)break;
    }
    return q;
  }
  function prepareRoom(q,floor){
    // Upgrade an existing puzzle in place without changing its answer or progress.
    if(q.kind==="lift"){
      q.lines??=MH.MathGen.lines(q);
      return;
    }
    if(q.kind==="scale"){
      if(!q.weights){
        const n=+q.answer;
        q.weights=MH.shuffle(n>2?[1,n-1,n+1]:[n,n+1,n+2]);
        q.mask=0;q.offset=q.c;q.total=q.a+q.b;q.goal=q.b?q.a+" + "+q.b:String(q.a);
        delete q.choices;
      }
      q.prompt=q.offset+" + ? = "+q.goal;
      return;
    }
    q.turns??=(q.target-q.start)/q.rate;
    const rise=q.target-q.start;
    q.lines=[floor===9?"The lift starts at "+q.start+" m and rises "+q.rate+" m per turn.":
      "One turn of the crank raises the lift "+q.rate+" m.",
      q.product?"How far does it rise in "+q.turns+" turns?":floor===9?"How many turns to reach "+q.target+" m?":"How many turns to raise it "+rise+" m?"];
    q.prompt=q.lines.join(" ");
    if(!q.choices){
      const n=Number(q.answer);
      const pool=[-3,-2,-1,1,2,3].map(x=>n+x).filter(x=>x>0);
      q.choices=MH.shuffle([n,...MH.shuffle(pool).slice(0,2)]).map(String);
    }
  }
  function stageResult(r,ok){
    const losesLife=!ok&&r.hp===1;
    return {floor:r.floor+Number(ok),hp:losesLife&&r.lives>1?3:r.hp-Number(!ok),
      lives:r.lives-Number(losesLife),coins:r.coins,misses:r.misses+Number(!ok),
      score:r.score+(ok?100:0),time:r.time,hits:r.hits??0};
  }
  function create(save,skin,leave){
    const root=document.getElementById("tower"),get=id=>root.querySelector("#"+id);
    const canvas=root.querySelector("canvas"),ctx=canvas.getContext("2d");
    const buttons=[...root.querySelectorAll(".device")],pauseBtn=get("tower-pause");
    const status=get("tower-status"),menu=get("climb-menu"),go=get("tower-go"),mute=get("tower-mute"),exit=get("tower-exit");
    const controls=get("lift-controls"),left=get("walk-left"),right=get("walk-right"),pull=get("pull-switch");
    const audio=MH.Audio;
    const flip=get("flip-weight");
    const fight=get("action-controls"),start=get("start-run"),rush=get("rush"),leap=get("leap");
    let stage,record,mine=false,s,layout,oldSize="",held=0;
    const onRails=()=>s.run.room?.kind==="rail";
    const idle=()=>s&&!s.paused&&s.phase==="idle";
    for(const [btn,name] of [[start,"start"],[rush,"dash"],[leap,"jump"]]){
      btn.onclick=()=>{
        if(s?.phase==="action"&&!s.paused)MH.Action.press(s.action,name);
      };
    }
    buttons.forEach((btn,i)=>btn.onclick=()=>chooseRail(i));
    pauseBtn.onclick=()=>pause();
    for(const [button,dir] of [[left,-1],[right,1]]){
      button.onpointerdown=e=>{
        if(e.button!==0||!e.isPrimary||!idle())return;
        button.setPointerCapture(e.pointerId);
        held=dir;
        walk(dir);
      };
      button.onlostpointercapture=button.onpointercancel=button.onpointerup=()=>{if(held===dir)held=0};
      button.onclick=e=>{if(e.detail===0)walk(dir)};
    }
    window.addEventListener("blur",()=>{held=0});
    pull.onclick=()=>activate();
    function saveRun(){MH.writeSave(save)}
    flip.onclick=toggle;
    function open(level,carry){
      stage=level;mine=stage.kind==="mine";
      record=save[stage.kind]??={best:0,wins:0,run:null};
      root.hidden=false;
      root.setAttribute("aria-label",stage.name);
      pauseBtn.setAttribute("aria-label","Pause "+stage.name);
      const run=record.run||{floor:1,hp:3,coins:0,...carry,room:(mine?MH.Mine.room:room)(save,1)};
      run.score??=0;run.time??=0;run.lives??=3;run.misses??=3-run.hp;
      if(save.boosts.includes("life")){
        run.lives++;save.boosts=save.boosts.filter(b=>b!=="life");
      }
      if(mine&&!run.room.expedition)run.room=MH.Mine.room(save,run.floor);
      if(!mine)prepareRoom(run.room,run.floor);
      s={time:0,phase:"idle",t:0,run,paused:false,relaxed:save.relaxed};
      save.lastStage=stage.key;
      record.run=run;saveRun();
      menu.hidden=true;
      oldSize="";
      prepare();
      resize();
    }
    function prepare(){
      held=0;
      s.phase="idle";s.t=0;s.pick=-1;s.result=null;
      const r=s.run,q=r.room;
      if(r.encounter&&r.encounter.index>=r.encounter.kinds.length)delete r.encounter;
      s.theme=mine?"cave":themes[Math.floor(((r.encounter?.after??r.floor)-1)/2)];
      audio.playMusic(s.theme);
      fight.hidden=!r.encounter;
      if(r.encounter){
        controls.hidden=true;
        buttons.forEach(b=>b.hidden=b.disabled=true);
        s.phase="action";
        s.action=MH.Action.begin(r.encounter,save.relaxed);
        MH.Action.approach(s.action,r.encounter);
        start.textContent=mine?"Start cart":"Start battle";
        rush.textContent=mine?"Ram":"Dash";
        actionControls();
        if(layout)position();
        return;
      }
      buttons.forEach((b,i)=>{
        b.hidden=b.disabled=!onRails();
        if(onRails())b.setAttribute("aria-label","Rail "+(i+1)+", "+q.pairs[q.taken.length][i]);
      });
      controls.hidden=onRails();
      const balance=q.kind==="scale";
      s.load=balance?loadFraction(q):0;
      flip.hidden=!balance;
      controls.classList.toggle("balance",balance);
      pull.lastChild.textContent=balance?"Pull lift":"Pull switch";
      left.setAttribute("aria-label","Walk left");
      right.setAttribute("aria-label","Walk right");
      if(onRails()){
        const charge=q.compare?"":" Current charge "+q.taken.reduce((v,dir,j)=>v+q.pairs[j][dir],0)+".";
        status.textContent=MH.Mine.title(r.floor)+". "+MH.Mine.hint(q)+"."+charge+" "+q.pairs[q.taken.length].join(" or ")+". "+r.hp+" hearts.";
      }else{
        s.x=s.goal=r.stop??1;
        s.facing=1;s.stride=0;s.repeat=0;s.lastDir=0;
        updateSwitch();
      }
      if(layout)position();
    }
    function actionControls(){
      const a=s.action;
      start.hidden=!a.ready||!!a.pickRail;
      rush.hidden=leap.hidden=a.ready&&!a.pickRail;
      if(s.railButtons!==!!a.pickRail){
        s.railButtons=!!a.pickRail;
        rush.textContent=a.pickRail?"Low rail":mine?"Ram":"Dash";
        leap.textContent=a.pickRail?"High +6":"Jump";
      }
      const locked=!!(a.delay||a.move);
      if(rush.disabled!==locked)rush.disabled=leap.disabled=locked;
      const hint=a.pickRail?"Low rail is slower. Finish the faster high rail for six extra coins.":a.ready?(mine?"Ram guards and jump over crystals.":"Dash at guards and jump over saws."):
        a.result==="hit"?"One heart lost.":a.result==="dodge"?"Guard returning.":a.result?"Cleared.":
        MH.Action.cue(a)+(a.clock<=a.window?" now!":" soon.");
      if(status.textContent!==hint)status.textContent=hint;
    }
    function actionStep(dt,input){
      const a=s.action,r=s.run;
      const jump=input.jumpPressed(),dash=input.special().dash;
      if(a.ready){
        if(a.pickRail){
          if(jump||dash)MH.Action.press(a,jump?"jump":"dash");
          if(a.choice){
            const e=r.encounter;
            e.rail=a.choice;
            a.pickRail=false;
            MH.Action.approach(a,e);saveRun();MH.Action.press(a,"start");
          }
        }else if(jump||dash||input.confirmPressed())MH.Action.press(a,"start");
      }else if(jump||dash)MH.Action.press(a,jump?"jump":"dash");
      if(!a.ready)r.time+=dt;
      const event=MH.Action.step(a,r.encounter,dt);
      if(event==="finish"){
        delete r.encounter;
        saveRun();prepare();audio.sfx("checkpoint");return;
      }
      if(event==="hit"){
        r.hits=(r.hits??0)+1;
        if(--r.hp===0&&--r.lives>0)r.hp=3;
        if(!r.hp){record.run=null;delete save.lastStage;}
        saveRun();
      }else if(event==="next"&&!r.hp){
        s.result={win:false,done:true};s.phase="ended";fight.hidden=true;
        audio.sfx("die");present(true);return;
      }else if(event==="break"||event==="clear"){
        const e=r.encounter,bonus=e.rail==="high"&&e.index===e.kinds.length?6:0;
        const reward=(event==="break"?2:1)+bonus;
        r.coins+=reward;r.score+=25*reward;
        save.wallet+=reward;save.totals.coins+=reward;
        saveRun();
      }
      actionControls();
    }
    function updateSwitch(){
      const r=s.run,q=r.room,walking=s.goal!==s.x;
      left.disabled=right.disabled=s.phase!=="idle";
      pull.disabled=left.disabled||walking;
      left.setAttribute("aria-disabled",String(s.goal===0));
      right.setAttribute("aria-disabled",String(s.goal===2));
      if(q.kind==="scale"){
        flip.disabled=pull.disabled;
        const on=q.mask&(1<<s.goal);
        flip.textContent=on?"Switch off":"Switch on";
        flip.setAttribute("aria-pressed",String(!!on));
        flip.setAttribute("aria-label",flip.textContent+" "+q.weights[s.goal]+" kg");
        pull.disabled=flip.disabled||s.goal!==1||!q.mask;
        pull.setAttribute("aria-label","Pull the middle lift to check the equation");
        if(!walking)status.textContent="Balance "+q.prompt+". Weights "+q.weights.join(", ")+". "+
          "At "+q.weights[s.goal]+" kg. "+(on?"On":"Off")+". Pull at the middle to commit.";
        return;
      }
      if(pull.disabled)return;
      const label=q.choices[s.x];
      pull.setAttribute("aria-label","Pull switch for "+label);
      status.textContent=(mine?MH.Mine.title(r.floor):"Floor "+r.floor)+". "+r.hp+" hearts. "+
        MH.Shaft.instruction(q)+". "+q.prompt+". Lifts from left to right, "+q.choices.join(", ")+". At "+label+". Pull switch to ride.";
    }
    // Walk one bay per tap. Only the switch in reach can be pulled. No answer
    // is evaluated until the separate pull action, even while passing a lift.
    function walk(dir){
      if(!idle()||onRails())return;
      s.lastDir=dir;s.repeat=.56;
      const goal=MH.clamp(s.goal+dir,0,2);
      if(goal===s.goal)return;
      s.goal=goal;s.facing=dir;
      updateSwitch();
    }
    function move(dt,input){
      const keys=input.down();
      const press=input.anyPressed(["ArrowLeft","a","A"])?-1:input.anyPressed(["ArrowRight","d","D"])?1:0;
      const dir=press||held||(Number(keys.right)-Number(keys.left));
      s.repeat-=dt;
      if(dir&&(press||dir!==s.lastDir||s.repeat<=0))walk(dir);
      s.lastDir=dir;
      const moving=s.x!==s.goal;
      const confirm=input.confirmPressed(),action=input.special();
      if(action.dash||input.anyPressed(["t","T"]))toggle();
      else if(action.select||input.anyPressed(["e","E"])||
        (!root.contains(document.activeElement)&&(confirm||input.anyPressed([" ","Spacebar"]))))activate();
      if(moving){
        const delta=s.goal-s.x,step=Math.min(Math.abs(delta),dt*2.62);
        s.x=step>=Math.abs(delta)?s.goal:s.x+Math.sign(delta)*step;
        s.stride+=step*56;
        if(s.x===s.goal){
          s.facing=1;s.run.stop=s.goal;saveRun();
          updateSwitch();
        }
      }
    }
    function loadFraction(q){
      return q.weights.reduce((a,n,i)=>a+(q.mask&(1<<i)?n:0),0)/q.weights.reduce((a,n)=>a+n,0);
    }
    function toggle(){
      if(!idle()||s.run.room.kind!=="scale"||s.x!==s.goal||held)return;
      s.run.room.mask^=1<<s.goal;
      s.switched=s.goal;s.flipped=s.time;
      audio.sfx("latch");saveRun();updateSwitch();
    }
    function activate(){
      if(!idle()||onRails()||s.x!==s.goal||held)return;
      const q=s.run.room;
      if(q.kind==="scale"){
        if(s.goal!==1||!q.mask)return;
        const load=q.weights.reduce((sum,n,i)=>sum+(q.mask&(1<<i)?n:0),0);
        decide(String(load),1);
      }else decide(q.choices[s.goal],s.goal);
    }
    function chooseRail(i){
      if(!idle()||!onRails())return;
      const q=s.run.room,index=q.taken.length;
      q.taken.push(i);
      if(q.compare&&q.solution[index]!==i){
        decide("crash",i);
      }else if(q.taken.length===q.pairs.length){
        const charge=q.compare?q.answer:String(q.taken.reduce((a,dir,j)=>a+q.pairs[j][dir],0));
        decide(charge,i);
      }else{
        s.phase="switch";s.t=0;audio.sfx("latch");
        buttons.forEach(b=>b.disabled=true);
        saveRun();
      }
    }
    function decide(answer,i){
      const r=s.run,q=r.room;
      const ok=answer===q.answer;
      s.pick=i;s.phase="commit";s.t=0;
      buttons.forEach(b=>b.disabled=true);
      if(!onRails())updateSwitch();
      audio.sfx("latch");
      const next=stageResult(r,ok);
      const win=next.floor>(mine?6:count),done=win||!next.hp;
      const reward=ok?((mine?5:4)+(win?10:0)):0;
      next.coins+=reward;
      if(!done){
        if(!mine)next.stop=i;
        next.room=(mine?MH.Mine.room:room)(save,next.floor,ok?null:q);
        if(ok)next.encounter=MH.Action.make(mine,r.floor);
      }
      s.result={ok,win,done,next,reward,answer,explain:ok?"":MH.feedback(q,answer)};
      if(done)delete save.lastStage;
      record.best=Math.max(record.best,next.floor-1);
      if(win){
        record.wins++;
        MH.Adventure.finish(save,stage,next);
      }
      record.run=done?null:next;
      MH.recordAnswer(save,q.topic,ok);
      save.wallet+=reward;save.totals.coins+=reward;
      saveRun();
    }
    function present(ending){
      menu.hidden=false;get("instruments").inert=true;
      const r=s.run,won=s.result?.win;
      const next=MH.Adventure.routes[stage.w][stage.slot+1];
      menu.querySelector("h2").textContent=ending?(won?"Level clear!":"Game over"):stage.name+"   "+stage.code;
      const fighting=s.phase==="action";
      const help=fighting?(mine?"Ram the guards. Jump over crystals.":"Dash into guards. Jump over saws.")+" Use the buttons or X and Space.":
        onRails()?MH.Mine.hint(r.room):r.room?.kind==="scale"?
        "Use X or Switch on to add a weight. Return to the middle and pull to check both sides.":
        "Walk with ← and →. Pull with E or ↓.";
      const progress=fighting?(mine?"Cart chase":"Bridge battle"):mine?MH.Mine.title(r.floor):"Floor "+r.floor+" of 10";
      menu.querySelector("p").textContent=ending?
        (won?"★".repeat(r.stars)+"☆".repeat(3-r.stars)+"   "+stage.name+"\n":"")+
        "Score "+r.score+"   ·   +"+r.coins+" coins\n"+r.misses+(r.misses===1?" math miss":" math misses")+
        "   ·   "+(r.hits||0)+(r.hits===1?" hit":" hits")+(won?"\n"+(r.starBonus?"Includes "+r.starBonus+" coins for new stars":"Best star rating saved"):""):
        progress+"    ·    "+r.lives+(r.lives===1?" life":" lives")+"    ·    "+r.coins+" coins\n"+help+
        (fighting?"\nA hit costs a heart. Only math mistakes affect your stars.":"\nOne miss costs a heart. A perfect stage earns three stars.");
      go.textContent=ending?(won?"Continue to "+next.name:"Retry stage"):"Resume";
      mute.hidden=ending;mute.textContent=save.muted?"Sound off":"Sound on";
      exit.textContent=ending?"World map":"Save and return to map";
      go.focus({preventScroll:true});
    }
    function pause(){
      if(!s||s.paused||s.phase==="ended")return;
      held=0;s.paused=true;present(false);
    }
    go.onclick=()=>{
      menu.hidden=true;get("instruments").inert=false;
      if(s.phase==="ended"&&s.result.win){
        root.hidden=true;
        const run=s.run;s=null;leave(run);
      }else if(s.phase==="ended")open(stage);
      else s.paused=false;
    };
    mute.onclick=()=>{
      save.muted=!save.muted;
      if(!save.volume)save.volume=.7;
      audio.setVolume(save.volume);audio.setMuted(save.muted);saveRun();
      mute.textContent=save.muted?"Sound off":"Sound on";audio.sfx("ui");
    };
    exit.onclick=()=>{
      root.hidden=true;menu.hidden=true;get("instruments").inert=false;s=null;leave();
    };
    function resize(){
      const w=root.clientWidth,h=root.clientHeight,ratio=Math.min(devicePixelRatio||1,2);
      if(oldSize===w+","+h+","+ratio)return;
      oldSize=w+","+h+","+ratio;
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      const scale=Math.min(w/320,h/272);
      layout=MH.Shaft.layout(w/scale,h/scale,scale);
      ctx.setTransform(scale*ratio,0,0,scale*ratio,0,0);
      position();
    }
    function position(){
      const L=layout;
      function place(el,x,y,w,h){
        const k=L.scale;
        Object.assign(el.style,{left:x*k+"px",top:y*k+"px",width:w*k+"px",height:h*k+"px"});
      }
      place(pauseBtn,L.right-36,0,40,40);
      if(s.phase==="action"){
        place(fight,...L.controls);
        fight.style.fontSize=L.scale*L.controls[3]*.38+"px";
        return;
      }
      if(onRails()){
        const q=s.run.room;
        if(!q)return;
        const {pos,size}=MH.Mine.geometry(L,q);
        buttons.slice(0,2).forEach((b,i)=>{
          const [x,y]=pos(q.taken.length,i,.5);
          place(b,x-size/2-8,y-25,size+16,50);
        });
        return;
      }
      place(controls,...L.controls);
      controls.style.fontSize=L.scale*Math.min(L.controls[2]/19.6,L.controls[3]*.37)+"px";
    }
    function step(dt,input){
      if(!s)return;
      resize();
      if(input.pausePressed()){
        if(s.phase==="ended"){exit.click();return;}
        if(s.paused)go.click();else pause();
      }
      if(s.paused || s.phase==="ended")return;
      s.time+=dt;s.t+=dt;save.totals.playSeconds+=dt;
      if(s.run.room?.kind==="scale"&&s.phase!=="action")s.load=MH.approach(s.load,loadFraction(s.run.room),dt*2.15);
      if(s.phase==="idle")s.run.time+=dt;
      if(s.phase==="action"){
        actionStep(dt,input);
        if(s.phase==="ended")return;
      }else if(s.phase==="idle"){
        if(onRails()){
          if(input.anyPressed(layout.tall?["ArrowLeft","a","A"]:["ArrowUp","w","W"]))chooseRail(0);
          if(input.anyPressed(layout.tall?["ArrowRight","d","D"]:["ArrowDown","s","S"]))chooseRail(1);
        }else move(dt,input);
      }else if(onRails()&&(s.phase==="switch"||s.phase==="commit")&&s.t>.82){
        if(s.phase==="switch"){prepare();audio.sfx("coin");}
        else {
          s.phase="ride";s.t=0;
          audio.sfx(s.result.ok?"correct":"hurt");
          if(s.result.ok&&s.run.floor===3)audio.sfx("break");
          if(s.result.ok&&s.run.floor===4)audio.sfx("discover");
          status.textContent=s.result.ok?"Tunnel clear.":"Crash. One heart lost. "+s.result.explain;
        }
      }else if(!onRails()&&s.phase==="commit"&&s.t>.45){
        s.phase="ride";s.t=0;
        const r=s.result;
        audio.sfx(r.ok?(s.run.room.down?"liftDown":"liftUp"):"snapLift");
        status.textContent=r.ok?(s.run.room.down?"Correct. Going down.":"Correct. Going up."):"Wrong answer. One heart lost. "+r.explain;
      }else if(s.phase==="ride"){
        const r=s.result;
        if(!onRails()&&!r.ok&&s.t>=.43&&!r.impact){
          r.impact=true;audio.sfx("hurt");
        }
        if(s.t>=(r.win&&mine?2.35:r.ok?1.16:3.45)){
          s.run=r.next;
          if(r.done){
            s.phase="ended";audio.sfx(r.win?"vault":"die");present(true);return;
          }
          prepare();
          audio.sfx(r.ok?"checkpoint":"ui");
        }
      }
      (s.phase==="action"?MH.Action:onRails()?MH.Mine:MH.Shaft).draw(ctx,s,layout,skin());
    }
    return {step,open,pause};
  }
  return {create,room};
})();
