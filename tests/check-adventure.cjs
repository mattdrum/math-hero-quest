global.window=global;
const assert=require('node:assert/strict');
for(const f of ['config','util','math','save','mine','tower'])require('../js/'+f+'.js');
let rails=0,lifts=0,weights=0,comp=0;
for(const difficulty of ['easy','medium','hard','custom']){
 const save={...MH.defaultSave(),difficulty};
 for(let k=0;k<500;k++){
   for(let i=1;i<=6;i++){
     const q=MH.Mine.room(save,i);
     if(q.kind==='dock'){
       assert.equal(q.choices.filter(c=>q.from+(c.startsWith('↑')?-1:1)*Number(c.slice(2))===q.target).length,1);
       assert.equal(q.down,i===2);
       assert.notEqual(MH.Mine.room(save,i,q).answer,q.answer);
       lifts++;
     }else if(q.compare){
       q.pairs.forEach(([a,b],idx)=>{
         const val=str=>{const [x,op,y]=str.split(' ');return op==='+'?+x + +y:x-y};
         assert.notEqual(val(a),val(b));
         assert.equal(q.solution[idx],Number(val(a)<val(b)));comp++;
       })
     }else{
       const totals=q.pairs.reduce((entries,pair)=>entries.flatMap(e=>pair.map(v=>e+v)),[0]);
       assert.equal(totals.length,new Set(totals).size);
       assert(totals.every(t=>t>0));
       assert.equal(totals.filter(t=>t===q.target).length,1);
       assert.notEqual(MH.Mine.room(save,i,q).target,q.target);rails++;
     }
   }
   for(let i=1;i<=10;i++){
     const q=MH.Tower.room(save,i);
     if(q.kind==="scale"){
       const totals=q.weights.reduce((a,w)=>a.flatMap(t=>[t,t+w]),[q.offset]);
       assert.equal(totals.filter(t=>t===q.total).length,1);
       assert.equal(q.total-q.offset,Number(q.answer));weights++;
       continue;
     }
     assert.equal(q.choices.length,3);assert.equal(new Set(q.choices).size,3);
     assert.equal(q.choices.filter(t=>t===q.answer).length,1);
     if(q.kind==="lift"){assert.equal(q.choices.filter(t=>MH.MathGen.check(q,t)).length,1);lifts++}
     else{const n=Number(q.answer);
       if(q.kind==="gear")assert.equal(q.product?q.turns*q.rate:q.start+q.rate*n,q.target);
       else assert.equal(q.a+q.b,q.c+n);weights++
     }
   }
 }
}
console.log({lifts,weights,rails,comp})


for(const topic of MH.TOPICS){
 for(let i=0;i<1000;i++){
   const q=MH.MathGen.forGroup([topic.id],(i%10)+1,3);
   assert.equal(q.topic,topic.id);
   const parts=MH.MathGen.lines(q);
   assert(parts.length===2&&parts.every(p=>typeof p==="string"&&p.length>0&&!/NaN|undefined/.test(p)),JSON.stringify(parts));
   assert.equal(q.groupChoices.filter(v=>MH.MathGen.check(q,v)).length,1,JSON.stringify(q));
   assert.ok(MH.hint(q),JSON.stringify(q));
 }
}
console.log('13000 questions and hints passed');
