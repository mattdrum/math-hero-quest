// Route positions and platform map indices are deliberately independent.
// Existing saves keep the same keys for every previously played stage.
MH.Adventure=(()=>{
  const worlds=MH.Levels.WORLDS;
  const entries={
    caves:{slot:3,kind:"mine",name:"Mine Run",goal:"Recover the Sunstone",count:6},
    ember:{slot:2,kind:"tower",name:"Sky Tower",goal:"Power the lifts to reach the throne",count:10}
  };
  const goals=["Find the hidden vault","Solve the vault puzzle","Order the gems and ride the lifts","Break the shield and strike the boss"];
  const routes=worlds.map((world,w)=>{
    const path=world.levels.map((stage,index)=>({
      index,name:stage.name,boss:stage.boss,goal:stage.goal||goals[index],key:MH.levelKey(world.id,index)
    }));
    const extra=entries[world.id];
    if(extra)path.splice(extra.slot,0,{...extra,key:MH.levelKey(world.id,extra.kind)});
    return path.map((v,slot)=>({...v,w,slot,code:(w+1)+" – "+(slot+1)}));
  });
  const done=(save,stage)=>!!save.levels[stage.key]?.completed;
  const earned=(save,w)=>routes[w].reduce((n,lv)=>n+(save.levels[lv.key]?.stars||0),0);
  function canStart(save,w,l){
    const route=routes[w];
    return !!route?.[l]&&w<save.worldsUnlocked&&
      (route.slice(0,l).every(stage=>done(save,stage)) ||
      // Previously cleared platform stages stay replayable after an update.
      (!route[l].kind&&done(save,route[l])));
  }
  function firstOpen(save,w){
    const l=routes[w].findIndex(lv=>!done(save,lv));
    return l<0?0:l;
  }
  function next(save){
    const active=routes.flat().find(lv=>lv.key===save.lastStage);
    if(active&&(save.runs?.[active.key]||save[active.kind]?.run)&&canStart(save,active.w,active.slot))
      return {w:active.w,l:active.slot};
    for(let w=Math.min(save.worldsUnlocked,worlds.length)-1;w>=0;w--){
      const l=firstOpen(save,w);
      if(!done(save,routes[w][l]))return {w,l};
    }
    return {w:0,l:0};
  }
  function describe(save,lv){
    const flag=save.runs?.[lv.key];
    if(flag)return (flag.inBoss?"Boss arena":flag.cleared+" of "+flag.count+" groups")+"   •   "+flag.hp+" ♥";
    const run=lv.kind&&save[lv.kind]?.run;
    if(run?.encounter)return (lv.kind==="mine"?"Cart chase":"Bridge battle")+"   •   "+run.hp+" ♥";
    return run?(lv.kind==="mine"?MH.Mine.title(run.floor):"Floor "+run.floor+" of 10")+"   •   "+run.hp+" ♥":lv.goal;
  }
  function restore(save){
    // Old standalone wins earned a clear, but didn't record mistakes per run.
    for(const stage of routes.flat()){
      if(stage.kind&&save[stage.kind]?.wins&&!done(save,stage))
        save.levels[stage.key]={completed:true,stars:1,bestScore:0};
    }
  }
  function starBonus(save,key,stars){
    const n=5*Math.max(0,stars-(save.levels[key]?.stars||0));
    save.wallet+=n;save.totals.coins+=n;
    return n;
  }
  function finish(save,stage,result){
    const best=save.levels[stage.key]||{};
    result.stars=Math.max(1,3-result.misses);
    result.starBonus=starBonus(save,stage.key,result.stars);
    result.coins=(result.coins||0)+result.starBonus;
    save.levels[stage.key]={...best,completed:true,stars:Math.max(best.stars||0,result.stars),
      bestScore:Math.max(best.bestScore||0,result.score),bestTime:Math.min(best.bestTime||Infinity,result.time)};
    save.totals.bestScore=Math.max(save.totals.bestScore,result.score);
  }
  function landmark(c,x,y,kind,t){
    c.save();c.translate(x,y);
    const ink="#121933",gold="#ffdc61",aqua="#7bfff3";
    function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
    function dot(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
    if(kind==="mine"){
      for(let i=-1;i<=1;i++){
        c.save();c.translate(i*9,i?0:-4);c.rotate(.78);
        box(-6,-6,12,12,ink);box(-4.6,-4.6,9.2,9.2,i?"#5fe5ff":gold);
        box(-3,-3,3,3,"white");c.restore();
      }
      box(-17,0,34,12,ink);box(-15,2,30,8,"#ce6535");box(-17,1,34,3,gold);
      for(const dx of [-10,10]){dot(dx,12,4,ink);dot(dx,12,2,"#dbe6ff")}
    }else{
      box(-12,-10,24,26,ink);box(-10,-8,20,22,"#a08ce3");
      box(-15,-9,30,6,ink);box(-14,-8,28,4,gold);
      for(let dx=-15;dx<15;dx+=12){box(dx,-15,6,8,ink);box(dx+1,-14,4,6,"#e5dbff")}
      box(-5,1,10,14,ink);box(-3,2,6,10,"#514c9b");box(-3,6+Math.sin(t*3)*3,6,3,aqua);
    }
    c.restore();
  }
  return {routes,canStart,earned,firstOpen,next,describe,restore,finish,starBonus,landmark};
})();
