MH.outfit=(id,d)=>{
  const base=MH.skinById(id);
  if(!d||d.base!==id)return base;
  return {...base,row:base.row??MH.SKINS.indexOf(base),hat:d.hat,
    dye:[null,[245,49,108],[63,165,255],[40,225,160],[170,88,255],[255,165,28]][d.color],
    companion:[base.companion,"#79ffff","#ffbc32"][d.pet],pet:d.pet};
};
// Home screen and untimed math rounds. Uses the same save and questions as play.
MH.home = function (save, navigate) {
  const root = document.getElementById("home");
  const sound=document.createElement("button");
  sound.id="sound";
  root.append(sound);
  root.refreshSound=()=>{
    const on=!save.muted && save.volume>0;
    sound.textContent=on?"♫ Sound on":"♫ Sound off";
    sound.setAttribute("aria-pressed",String(on));
  };
  sound.onclick=()=>{
    save.muted=!save.muted && save.volume>0;
    if(!save.volume)save.volume=.7;
    MH.Audio.unlock();
    MH.Audio.setVolume(save.volume);
    MH.Audio.setMuted(save.muted);
    MH.writeSave(save);
    root.refreshSound();
    if(!save.muted)MH.Audio.sfx("checkpoint");
  };
  root.refreshSound();
  const nav = root.querySelector("nav");
  const buttons = [...nav.querySelectorAll("button")];
  const dialog = root.querySelector("dialog");
  const content = document.getElementById("content");
  const c = document.getElementById("logo").getContext("2d");
  const letters = {
    M:["1100011","1110111","1111111","1101011","1100011","1100011","1100011"],
    A:["0111110","1100011","1100011","1111111","1100011","1100011","1100011"],
    T:["1111111","1111111","0011100","0011100","0011100","0011100","0011100"],
    H:["1100011","1100011","1100011","1111111","1100011","1100011","1100011"],
    E:["1111111","1100000","1100000","1111110","1100000","1100000","1111111"],
    R:["1111110","1100011","1100011","1111110","1111000","1101110","1100011"],
    O:["0111110","1100011","1100011","1100011","1100011","1100011","0111110"]
  };
  function word(label,y,scale,colors) {
    c.save();
    c.translate(400-15.5*scale,y);
    c.scale(scale,26);
    for(const [offset,pad,color] of [[1,.52,"#111837"],[0,.5,"#172046"],[.43,.13,colors[2]],[0,0,null]]) {
      [...label].forEach((ch,i)=>letters[ch].forEach((row,j)=>[...row].forEach((pixel,k)=>{
        if(pixel==="0") return;
        c.fillStyle=color || colors[j<4?0:1];
        c.fillRect(i*8+k-pad,j+offset-pad,1.01+2*pad,1.01+2*pad);
      })));
    }
    c.restore();
  }
  word("MATH",16,22,["#fff","#ddf6ff","#64a3ed"]);
  word("HERO",222,24,["#ffec59","#ffc11b","#ee7319"]);
  const icons=[
    '<path fill="#ffde75" d="M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3z"/><path stroke="#b57736" d="M9 3v15m6-12v15"/><path stroke="#dc4534" stroke-width="2" d="M4 10l4 4m0-4l-4 4"/>',
    '<path fill="#ffce57" d="M2 9h20v12H2z"/><path fill="#db5d36" d="M1 4h22v6H1zM5 13h6v8H5z"/><path fill="#fff1b0" d="M5 4h3v6H5zM13 4h3v6h-3zM14 13h5v5h-5z"/>',
    '<path fill="#a2ffcd" d="M2 3l9 3v16l-9-3zm20 0l-9 3v16l9-3z"/><path stroke="#218979" stroke-width="1.6" d="M4 8l5 2m-5 2l5 2m6-4l5-2m-5 6l5-2"/>',
    '<path fill="#6ae8ff" d="M2 12h5v9H2z"/><path fill="#75f19b" d="M10 7h5v14h-5z"/><path fill="#ffda52" d="M18 2h5v19h-5z"/>',
    '<path fill="#d5eeff" fill-rule="evenodd" d="M9 1h6v3l2 1 3-1 3 5-3 2v2l3 2-3 5-3-1-2 1v3H9v-3l-2-1-3 1-3-5 3-2v-2L1 9l3-5 3 1 2-1zm3 7a4 4 0 100 8 4 4 0 000-8"/>'
  ];
  icons.forEach((icon,i)=>buttons[i+1].insertAdjacentHTML("afterbegin",'<svg aria-hidden="true" viewBox="0 0 24 24">'+icon+'</svg>'));
  document.getElementById("close").onclick=()=>dialog.close();
  function screen(title,body) {
    content.innerHTML='<h2 tabindex="-1" id="heading">'+title+'</h2>'+body;
    if(!dialog.open) dialog.showModal();
    content.firstChild.focus();
    dialog.scrollTop=0;
  }
  function action(label,run) {
    const b=document.createElement("button");
    b.className="gold";
    b.textContent=label;
    b.onclick=run;
    content.append(b);
  }
  const wardrobe=document.createElement("button");
  wardrobe.id="wardrobe";
  root.append(wardrobe);
  save.designs=save.designs||{};
  root.refreshHero=()=>{
    wardrobe.textContent="★ Heroes · "+(save.designs[save.activeDesign]?.name||MH.skinById(save.skin).name);
    const {w,l}=MH.Adventure.next(save),lv=MH.Adventure.routes[w][l];
    root.querySelector("#start b").textContent=Object.keys(save.levels).length||save.runs?.[lv.key]?"Continue":"Play Adventure";
    root.querySelector("#destination").textContent=MH.Levels.WORLDS[w].name+"   ·   "+lv.name;
  };
  root.refreshHero();
  wardrobe.onclick=()=>{
    MH.Audio.unlock();
    screen("Choose your hero",'<div id="roster"></div><div id="studio"><canvas width="280" height="244"></canvas><div id="details"></div></div><div id="actions"></div>');
    const $=sel=>content.querySelector(sel),ctx=$("canvas").getContext("2d");
    const btn=(target,title,fn)=>{
      const b=document.createElement("button");b.textContent=title;
      b.onclick=()=>{MH.Audio.sfx("ui");fn()};$(target).append(b);return b;
    };
    let id=save.skin,slot=save.activeDesign,d=save.designs[slot],editing=false;
    function equip(){
      save.activeDesign=slot;save.skin=id;MH.writeSave(save);
      root.refreshHero();MH.Audio.sfx("checkpoint");dialog.close();
    }
    function render(){
      for(const el of ["#details","#actions","#roster"])$(el).replaceChildren();
      const base=MH.skinById(id);
      if(!editing){
        const pick=(v,k=null)=>{
          const a=save.designs[k];
          const b=btn("#roster",a?.name||MH.skinById(v).name,()=>{id=v;slot=k;d=a;render()});
          b.classList.toggle("gold",id===v&&(slot||null)===k);
        };
        save.unlockedSkins.forEach(v=>pick(v));
        Object.keys(save.designs).forEach(k=>pick(save.designs[k].base,k));
        const name=document.createElement("strong");name.textContent=d?.name||base.name;
        $("#details").append(name,base.perk);
        btn("#actions","Equip",equip).className="gold";
        if(d)btn("#actions","Edit",()=>{editing=true;d={...d};render()});
        if(Object.keys(save.designs).length<6)btn("#actions","+ Create",()=>{
          editing=true;slot=null;d={base:id,name:"Scout "+(Object.keys(save.designs).length+1),hat:1,color:3,pet:0};render();
        });
        btn("#actions","Shop",()=>{dialog.close();navigate(2)});
      }else{
        content.firstChild.textContent=slot?"Edit hero":"Create hero";
        $("#details").innerHTML='<input aria-label="Hero name" maxlength="12" placeholder="Hero name">';
        const field=$("input");field.value=d.name;
        function choice(label,key,options){
          const sel=document.createElement("select");sel.setAttribute("aria-label",label);
          options.forEach((v,i)=>sel.add(new Option(v,i)));sel.value=d[key];
          sel.onchange=()=>{d[key]=+sel.value;MH.Audio.sfx("coin")};$("#details").append(sel);
        }
        choice("Outfit","color",["Classic","Berry","Ocean","Mint","Iris","Honey"]);
        choice("Headwear","hat",["No hat","Crown","Cat ears","Halo"]);
        choice("Buddy","pet",["Default pal","Robot","Sun"]);
        btn("#actions","Save & equip",()=>{
          d.name=field.value.trim()||base.name;
          slot=slot||"hero"+(Object.keys(save.designs).length+1);
          save.designs[slot]=d;equip();
        }).className="gold";
        btn("#actions","Cancel",wardrobe.onclick);
      }
    }
    render();
    function preview(t){
      if(!dialog.open||!ctx.canvas.isConnected)return;
      ctx.setTransform(5,0,0,5,140,211);ctx.clearRect(-28,-43,56,50);
      MH.Draw.player(ctx,{x:-6,y:-16,onGround:true,vx:0,facing:1},MH.outfit(id,d),t/1000);
      requestAnimationFrame(preview);
    }
    requestAnimationFrame(preview);
  };
  function setup() {
    screen("Quick practice","<p>Five questions at your own pace. Try any you miss again at the end.</p><label>Topic<br><select></select></label><p>Difficulty · "+MH.PRESETS[save.difficulty].name+"</p>");
    const select=content.querySelector("select");
    select.add(new Option("Mixed topics",""));
    MH.TOPICS.forEach(t=>select.add(new Option(t.name,t.id)));
    action("Start practice",()=>{
      const topics=select.value?[select.value]:MH.activeTopics(save);
      const set=[];
      let pool=[];
      while(set.length<5) {
        if(!pool.length) pool=MH.shuffle(topics);
        const id=pool.pop();
        let q;
        for(let i=0;i<12;i++){
          q=MH.MathGen.generate([id],MH.baseDiff(save));
          if(!set.some(item=>item.prompt===q.prompt)) break;
        }
        set.push(q);
      }
      round(set,false);
    });
  }
  function round(set,retry) {
    const misses=[];
    let index=0;
    function question(){
      if(index===set.length){
        screen(misses.length?"Round complete":"Great work!",'<strong>'+(index-misses.length)+' / '+index+' correct</strong><p>'+(misses.length?'Take another look at the ones you missed.':'You solved every question!')+'</p>');
        action(misses.length?"Retry missed questions":"Play again",misses.length?()=>round(misses,true):setup);
        return;
      }
      const q=set[index++];
      screen((retry?"Retry":"Practice")+" · "+index+" of "+set.length,'<strong></strong><div class="answers"></div><p role="status"></p>');
      const question=content.querySelector("strong");
      question.style.whiteSpace="pre-line";
      question.textContent=MH.MathGen.lines(q).join("\n");
      const row=content.querySelector(".answers");
      MH.shuffle(q.choices).forEach(value=>{
        const b=document.createElement("button");
        b.textContent=value;
        row.append(b);
        b.onclick=()=>{
          const ok=value===q.answer;
          if(!ok) misses.push(q);
          MH.recordAnswer(save,q.topic,ok);
          MH.writeSave(save);
          MH.Audio.sfx(ok?"coin":"wrong");
          for(const choice of row.children){
            choice.disabled=true;
            if(choice.textContent===q.answer) choice.className="good";
          }
          if(!ok) b.className="miss";
          content.querySelector("p").textContent=ok?"Correct!":MH.hint(q)+"  Answer: "+q.answer;
          action(index===set.length?"See results":"Next question",question);
          content.lastChild.focus();
        };
      });
    }
    question();
  }
  buttons.forEach((b,i)=>b.onclick=()=>{
    MH.Audio.unlock();MH.Audio.sfx("ui");
    if(i===3) return setup();
    if(i===6) {
      const guide=[
        ["Adventure controls","Move with the arrows or A and D. Press Jump or Space twice to double jump. Dash through a shot with Dash, X or Shift for 25 points. Press down to drop through a platform. A gap costs a life. After using touch controls, press Start to switch to a controller."],
        ["Answer battles","Stomp the correct answer to clear the group. A miss costs one heart, resets your score multiplier and shuffles the choices. Read the hint and try again. A correct first stomp while the gold bar lasts earns two extra coins. Relaxed pace turns off that timer and the enemy advance."],
        ["Guard patrols","Crossed swords mark ordinary enemies. Stomp or dash through every guard to open the gate. Each one earns two coins. Only math answers affect your streak."],
        ["Bridges and carts","Dash or ram into guards with X. Jump over saws or crystals with Space. Watch the gold and blue trails. At a fork, pick the slower low rail with X or the faster high rail with Space for six extra coins. A hit costs a heart. Retry the obstacle to continue."],
        ["Sky Tower","In Ember Keep, walk to the lift with your answer. On scale floors, switch weights on or off, then return to the middle to pull the lift. Tap an arrow to walk one lift or hold to keep moving. Pull switch to ride. On a keyboard use ← and → to walk and E or ↓ to pull. The wrong lift drops you, costs a heart and changes the puzzle. Earn three stars for a perfect climb, two for one miss, or one for finishing."],
        ["Mine Run","In Crystal Caves, recover the Sunstone and escape to daylight. Collect crystals to power the drill and open the lock. Match the exact charge and watch for red crystals that drain power. Choose the stronger blast or faster rail at every fork. Walk to a lift and pull its switch to change depth. ↓ goes deeper and ↑ goes up. A wrong move costs a heart."],
        ["Combos and shields","Two first-try answers in a row start a combo. Earn ×2 points at three and ×3 at six. Every third solve, including retries, earns an 8-second shield or 100 points if shielded. A starting shield lasts 12 seconds. Shields block physical hits only."],
        ["World trails","Hold Jump to glide after a flower bounce. Use lifts in the caves. Brake on ice with ↓. Dash to cool fire vents. Chain all four star rings for six coins. Watch for the blue outline when aiming a stomp."],
        ["Switch bridges","Stand by a switch and press Use or ↓ to add its weight. Press again to remove it. Walking onto the bridge checks your sum. A wrong total drops the bridge, costs a heart and resets the puzzle."],
        ["Bonus machines","Stand on a pad and press Use or ↓ to continue a pattern or reach a target. Reuse pads as needed. Solve for coins and a checkpoint, or dodge for a smaller reward."],
        ["Bonus vaults","Look for gem pedestals near the middle of each stage. Reach the target or sort the gems. Enter with Use or ↓, then solve the vault puzzle. Collect ten coins for 300 points and a magnet. Return at BACK."],
        ["Stars and diamonds","Stars show your best finish on the map. Each new star earns 5 shop coins. Pause to see the goals. Finish for one star, pick up half the trail coins or open the vault entrance for another, and collect any two blue diamonds for the third. In Mine Run and Sky Tower, fewer math mistakes earn more stars."],
        ["Shop and bosses","Gold rings recharge your jump and dash. Shields and magnets activate on the next platform stage. Solve the boss question, then stomp or dash into the boss."]
      ];
      screen("How to play",'<div class="guide"><p><b>Wrong answer</b> &nbsp;−1 heart, even with a shield.<br><b>Bonus puzzles and practice</b> &nbsp;Free retries.</p>'+
        guide.map(([title,info],index)=>'<details name="guide" '+(!index?'open':'')+'><summary>'+title+'</summary><p>'+info+'</p></details>').join("")+'</div>');
      action("Replay tips in First Steps",()=>{save.learned=false;MH.writeSave(save);dialog.close()});
      action("Got it",()=>dialog.close());
      return;
    }
    navigate([0,1,2,null,3,4][i]);
  });
  window.addEventListener("keydown",e=>{
    if(root.hidden||dialog.open||[sound,wardrobe].includes(document.activeElement)) return;
    const i=buttons.indexOf(document.activeElement);
    if(["Enter"," "].includes(e.key)){
      e.preventDefault();
      if(!e.repeat) buttons[Math.max(0,i)].click();
    } else if(["ArrowDown","ArrowRight","s","ArrowLeft","ArrowUp","w"].includes(e.key)){
      const dir=["ArrowDown","ArrowRight","s"].includes(e.key)?1:-1;
      buttons[(Math.max(0,i)+dir+buttons.length)%buttons.length].focus();
    }
  });
  return root;
};

