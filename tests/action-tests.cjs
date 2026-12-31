const assert=require('node:assert/strict');
global.window=global;require('../js/levels.js');
MH.Audio={sfx(){}};
require('../js/action.js');
const A=MH.Action;let encounters=0,events=0,guards=0,tests=0;
for(const world of MH.Levels.WORLDS)for(const level of world.levels){
  assert.equal(level.patrols.length,level.sections.filter(t=>t==="patrol"||t==="guards").length);
  const entries=[...level.patrols,...level.machines,...level.zones];
  const slots=entries.map(e=>e.after).concat(level.vaultAfter);
  assert.equal(slots.length,new Set(slots).size);
  assert(slots.every(i=>i>=0&&i<level.count));
  guards+=level.patrols.reduce((n,p)=>n+p.types.length,0);
}
assert.deepEqual(MH.Levels.validate(),[]);
assert(guards>0);
for(const mine of [true,false])for(let floor=1;floor<=(mine?6:10);floor++){
 const def=A.make(mine,floor);if(!def)continue;
 encounters++;events+=def.kinds.length;
 for(const rail of def.fork?["high","low"]:[null])for(const relaxed of [false,true])for(const fps of [20,30,60,120]){
  const e={...def,rail},a=A.begin(e,relaxed);
  A.approach(a,e);
  function untilEvent(react=false){
    for(let j=0;j<fps*8;j++){
      if(react&&a.window-a.clock>=.32&&!a.move)A.press(a,a.kind==="G"?"dash":"jump");
      const result=A.step(a,e,1/fps);if(result)return result;
    }
    throw Error(JSON.stringify(a));
  }
  for(let j=0;j<fps*4;j++)A.step(a,e,1/fps);
  assert.equal(e.index,0);assert(a.ready);
  A.press(a,"start");assert.equal(untilEvent(),"hit");
  assert.equal(e.index,0);assert.equal(untilEvent(),"next");assert(a.ready);
  A.press(a,"start");
  for(let i=0;i<e.kinds.length;i++){
   if(a.kind==="G"){
    while(a.clock>.45)A.step(a,e,1/fps);
    A.press(a,"jump");assert.equal(untilEvent(),"dodge");assert.equal(untilEvent(),"next");
    assert.equal(e.index,i);
   }
   const first=untilEvent(true);
   assert.equal(first,e.kinds[i]==="G"?"break":"clear");
   assert.equal(e.index,i+1);tests++;
   assert.equal(untilEvent(),i===e.kinds.length-1?"finish":"next");
  }
 }
}
assert.equal(encounters,7);
console.log({encounters,events,guards,tests});
