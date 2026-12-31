const assert=require('node:assert/strict');global.window=global;
for(const f of ["config","util","math","save","levels","machines","switchbridge","adventure"])require("../js/"+f+".js");
const L=MH.Levels,s=MH.defaultSave(),maps=new Set(),D=new Set();
let total=0,plans=0,bridges=0,duplicates=0;
for(let w=0;w<5;w++)for(let l=0;l<4;l++){
 const info=L.WORLDS[w].levels[l];assert(!D.has(info.sections.join()));D.add(info.sections.join());
 const seen=[];
 for(let n=0;n<64;n++){
  const v=L.course(w,l,(seen.at(-1)??-1)+1,seen);
  seen.push(v.edition);
  assert.deepEqual(L.audit(v),[]);total++;
  const terrain=v.map.join('').replace(/[EFJASRPCHY*]/g,'.');
  if(maps.has(terrain))duplicates++;
  maps.add(terrain);
  assert(4<=v.count&&v.count<=6);
  assert.equal(v.clearings.length,v.count);
  assert.equal(v.map.join('').match(/\*/g).length,v.count+Number(!!v.switchBridge));
  if(!n) {plans+=v.count;bridges+=+!!v.switchBridge;}
 }
}
console.log({total,plans,bridges,duplicates,terrain:maps.size});
assert.equal(duplicates,0);
const span={x:0,after:1,edge:288,end:464};
for(const diff of ["easy","medium","hard"]){
 s.difficulty=diff;
 let old;
 for(let n=0;n<1000;n++){
 const b=MH.SwitchBridge.create(span,s,old);
 assert.notEqual(b.goal,old?.goal);
 const sums=Array.from({length:8},(_,i)=>b.n+b.weights.reduce((sum,v,j)=>sum+v*((i>>j)&1),0));
 assert.equal(sums.filter(x=>x===b.goal).length,1);
 old=b;
 }
}
const key="test",before=s.wallet;
for(const rate of [2,1,2,3,3]){MH.Adventure.starBonus(s,key,rate);s.levels[key]={stars:Math.max(rate,s.levels[key]?.stars||0)}}
assert.equal(s.wallet,before+15);
console.log('3000 solvable unique bridge targets, one-time star rewards, generation passed');
console.log(MH.feedback({topic:'div',prompt:'64 ÷ 8 = ?',answer:'8'},'7'));
console.log(MH.Machines.question({type:'press',start:5,value:5,limit:2,used:[],goal:7}));
