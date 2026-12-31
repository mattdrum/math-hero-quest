global.window=global;
const assert=require('node:assert/strict');
for(const f of ['config','util','math','save','levels','adventure'])require('../js/'+f+'.js');
const A=MH.Adventure;
const s=MH.defaultSave();assert.equal(A.routes.flat().length,22);
assert.equal(new Set(A.routes.flat().map(v=>v.key)).size,22);
for(const [w,path] of A.routes.entries()){
 for(const [l,stage] of path.entries()){
  assert.deepEqual(A.next(s),{w,l},stage.name);
  assert(A.canStart(s,w,l),stage.name);
  if(l+1<path.length)assert(!A.canStart(s,w,l+1),stage.name);
  if(stage.kind){
    assert(!A.canStart(s,w,path.length-1));
    for(const misses of [3,1,0,2]){const run={score:2000,misses,time:84};A.finish(s,stage,run);assert.equal(run.stars,Math.max(1,3-misses));}
    assert.equal(s.levels[stage.key].stars,3)
  }else{s.levels[stage.key]={completed:true,stars:3}}
  if(stage.boss)s.worldsUnlocked=Math.min(5,w+2)
 }
 assert.equal(A.earned(s,w),path.length*3)
}
console.log("All",A.routes.flat().length,"stages, boss locks, star totals, completion routing passed");
const save=MH.defaultSave();save.worldsUnlocked=4;
for(let w=0;w<4;w++)for(const v of A.routes[w])if(!v.kind&&w!==3)save.levels[v.key]={completed:true};
assert.deepEqual(A.next(save),{w:3,l:0});assert(A.canStart(save,1,3));
console.log("Earlier platform unlocks and legacy continue passed")
