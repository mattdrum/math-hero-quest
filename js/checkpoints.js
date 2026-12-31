// A stage contains shared objects (a guard belongs both to a patrol and to
// the enemy list). Index those links so a resumed kill still opens its gate.
MH.Checkpoints=(()=>{
  const fields=("level groups pendingPacks enemies items plats patrol zones traps machines puzzle boss bridge "+
    "secret secretReturn vault vaultDone vaultCoins vaultTotal bonuses locks score coins coinTotal collected "+
    "checkpoint time lives hearts streak combo asked correct double fifty slowT magnet bonusMagnet "+
    "shieldTime shieldMax shield reserveShield mathStars defeated adaptive lesson ringTip lavaY lavaDelay recent").split(" ");
  function encode(G){
    const refs=new Map(),nodes=[];
    function put(v){
      if(!v||typeof v!=="object")return v;
      if(refs.has(v))return {ref:refs.get(v)};
      const id=nodes.length,a=Array.isArray(v)?[]:{};
      nodes.push(a);refs.set(v,id);
      for(const key of Object.keys(v)){
        if(key==="grid")a.tiles=v.grid.map(row=>row.join(""));
        else if(key==="aim")a.aim=null;
        else a[key]=put(v[key]);
      }
      return {ref:id};
    }
    put(Object.fromEntries(fields.map(k=>[k,G[k]])));
    return nodes;
  }
  function decode(src){
    const nodes=src.map(v=>Array.isArray(v)?[]:{});
    src.forEach((obj,i)=>{
      for(const [k,v] of Object.entries(obj)){
        if(k==="tiles")nodes[i].grid=v.map(row=>row.split(""));
        else if(!["__proto__","constructor","prototype"].includes(k))
          nodes[i][k]=v&&typeof v==="object"?nodes[v.ref]:v;
      }
    });
    return nodes[0];
  }
  const key=g=>MH.levelKey(MH.Levels.WORLDS[g.worldIndex].id,g.levelIndex);
  const range=g=>[MH.baseDiff(g.save),...MH.activeTopics(g.save)].join(",");
  function forget(g){
    if(g.practice)return;
    const k=key(g);
    if(g.save.runs)delete g.save.runs[k];
    if(g.save.lastStage===k)delete g.save.lastStage;
  }
  function capture(g){
    if(g.practice||!["play","pause"].includes(g.mode))return;
    if(!g.lives){forget(g);MH.writeSave(g.save);return}
    const k=key(g);
    g.save.runs??={};
    g.save.lastStage=k;
    g.save.runs[k]={version:2,edition:g.route.edition,count:g.totalGroups,math:range(g),cleared:g.defeated,hp:g.player.dead?g.maxHearts:g.hearts,
      inBoss:!!g.boss,data:encode(g)};
    g.unsaved=!MH.writeSave(g.save);
  }
  function read(g){
    const r=g.save.runs?.[key(g)];
    if(!r||r.version!==2||!Array.isArray(r.data))return null;
    try{
      const state=decode(r.data);
      if(!state.level?.grid||!state.checkpoint||!state.lives)return null;
      for(const k of fields)g[k]=state[k];
      g.hearts=r.hp;
      return {changed:range(g)!==r.math};
    }catch{return null;}
  }
  return {read,capture,forget};
})();
