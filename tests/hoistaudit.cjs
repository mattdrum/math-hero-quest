const assert=require("node:assert/strict");
global.window=global;
for(const f of ["config","util","save","levels","trails"])require("../js/"+f+".js");
let checked=0;
for(const difficulty of ['easy','medium','hard']){
  const save={...MH.defaultSave(),difficulty};
  for(const j of [0,2]){
    const level=MH.Levels.WORLDS[1].levels[j];
    for(let n=0;n<2000;n++){
      const [z]=MH.Trails.init(level,save);
      const values=Array.from({length:8},(_,mask)=>z.weights.reduce((sum,w,k)=>sum+((mask>>k)&1)*w,z.base));
      assert.equal(values.filter(v=>v===z.goal).length,1);
      assert.equal(z.weights.length,3);
      assert.equal(new Set(z.weights).size,3);
      assert(j?z.base>0:z.base===0);
      assert([3,5,6].includes(values.indexOf(z.goal)));
      checked++;
    }
    const [z]=level.zones;
    const m=level.map.slice(),edge=z.x/16+9;
    const replace=(row,i,c)=>row.slice(0,i)+c+row.slice(i+1);
    assert.deepEqual(MH.Levels.audit(level),[]);
    for(let i=0;i<=14;i++){
      const broken=m.slice();broken[i]=replace(m[i],edge,'.');
      assert(MH.Levels.audit({...level,map:broken}).some(s=>s.includes("mine gate seal")));
    }
  }
}
console.log(checked+" counterweight puzzles validated, gate openings detected in every row");
