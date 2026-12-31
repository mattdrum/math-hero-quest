// Paint the entire exposed face once. Geometry and variations stay tied to
// the level coordinates while the camera pans or the player revisits a vault.
(function(D){
  const saved=new WeakMap();
  const stone=ch=>ch==="#"||ch==="T";
  function paint(x0,y0,w,h,left,right){
    const image=document.createElement("canvas"),s=2;
    image.width=w*s;image.height=h*s;
    const c=image.getContext("2d");
    c.scale(s,s);
    let seed=(x0+147)*1721+y0*617+h;
    function rand(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(n*seed/4294967296)}
    function shape(color,...pts){
      c.beginPath();c.moveTo(pts[0],pts[1]);
      for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
      c.closePath();c.fillStyle=color;c.fill();
    }
    function box(x,y,a,b,k){c.fillStyle=k;c.fillRect(x,y,a,b)}
    const roof=y0===0,ink="#0b0e29";
    box(0,0,w,h,ink);
    // Alternate diagonals and stagger the fault lines rather than lining up
    // the same cracks underneath each other on successive rows.
    const shades=["#2c2759","#222153","#282459","#242655","#34306b","#26224d"];
    let y=-6;
    while(y<h){
      const depth=14+rand(13),slope=rand(2)?1:-1;
      let x=-rand(34);
      while(x<w){
        const width=19+rand(31),a=x+width,b=y+depth;
        const u=x+4+rand(width-10),v=y+4+rand(depth-8),lip=4+rand(6);
        const sy=slope>0?y+lip:y+2,ey=slope>0?y+2:y+lip;
        shape(shades[rand(shades.length)],x,sy,u,y-3,a,ey,a-3,b-3,u,b+2,x+1,b-4);
        shape("#5c579c70",x,sy,u,y-3,a,ey,u+3,v-2,x+3,sy+3);
        shape("#131844ba",x,sy+2,u,v+1,u-3,b+3,x,b-3);
        shape("#10112f9a",u,v+1,a-1,ey+1,a-4,b-3,u-3,b+2);
        if(!rand(3))shape("#939cf04a",x,sy,u,y-3,u-4,y+1,x+2,sy+1);
        for(let k=0;k<3;k++){
          const j=x+rand(width),l=y+rand(depth);
          box(j,l,1+rand(3),1,rand(2)?"#838dce34":"#05082459");
        }
        x=a;
      }
      y+=depth-1;
    }
    const shade=c.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,roof?"#0d0b2afa":"#5753b83a");
    shade.addColorStop(.45,"#100e333d");shade.addColorStop(1,"#080820ac");
    box(0,0,w,h,shade);

    // Seams in the rock host small groups of uneven crystal prisms.
    function seam(x,y,size,purple){
      const palette=purple?["#412e83","#934dd1","#e696ff","#ffd6ff"]:["#1e3d89","#247ed2","#45cef7","#ccfcff"];
      const aura=c.createRadialGradient(x,y-size*.5,1,x,y-size*.5,size*1.45);
      aura.addColorStop(0,purple?"#bc56ef8c":"#15c2fa83");aura.addColorStop(1,"#30257400");
      box(x-2*size,y-2*size,4*size,3*size,aura);
      c.save();c.translate(x,y);c.scale(size/24,size/24);
      shape("#080d29",-29,8,-13,0,7,-3,26,-9,17,1,4,5,-20,10);
      function crystal(a,b,dx,n,r){
        c.save();c.translate(a,b);c.rotate(dx);
        shape(palette[0],-r,-n*.72,0,-n,r,-n*.74,r*.74,0,-r*.72,0);
        shape(palette[1],-r,-n*.72,-1,-n*.61,1,-1,-r*.72,0);
        shape(palette[2],-r,-n*.72,0,-n,r,-n*.74,-1,-n*.61);
        shape(palette[3],-r,-n*.72,0,-n,-1,-n*.61);
        shape(palette[2],-1,-n*.61,0,-n*.68,1,-3);
        shape(palette[1],r,-n*.74,r*.74,0,r-1,-n*.65);
        c.restore();
      }
      crystal(-7,3,-.69,15,3.6);crystal(5,-1,.62,19,4.6);
      crystal(-2,2,-.14,26,5.8);crystal(5,2,.94,12,3.4);
      shape("#242454",-25,7,-9,1,5,0,20,-4,9,3,-7,7);
      shape("#534b97",-25,7,-9,1,5,0,-7,4);
      for(let i=0;i<8;i++)box(rand(42)-21,-rand(17),1.4,1.4,palette[1+rand(2)]);
      c.restore();
    }
    if(!roof&&w>=48&&h>=64)seam(w*(.39+rand(20)/100),h*.56,Math.min(27,w*.31,h*.3),rand(2));
    if(!roof&&h>=32)for(let x=34+rand(63);x<w-16;x+=95+rand(82)){
      if(h<64||w>165)seam(x,h-6,8+rand(5),rand(2));
    }

    // Keep the collision edge unbroken. Small ledges catch more light than
    // the recessed stone, and ceiling rock never gets a walkable highlight.
    if(!roof){
      box(0,0,w,5,"#171633");
      for(let x=-4;x<w;){
        const a=x+11+rand(24),d=4+rand(5);
        shape("#131637",x,2,a+4,2,a-3,d+2,x+4,d+6);
        shape(rand(2)?"#494a98":"#44458a",x,1,a,1,a-5,d,x+2,d+2);
        shape("#7376cd",x,1,a,1,a-5,3,x+3,d-1);
        shape(rand(3)?"#86ccec":"#9aaff6",x,1,a-1,1,x+6,3,x+1,3);
        if(rand(3))box(x+2,1,rand(8)+3,1,"#d2faff");
        x=a;
      }
      box(0,0,w,1,"#121031");box(0,1,w,.6,"#c1eaff");
    }
    if(y0+h<272){
      box(0,h-2,w,2,ink);
      for(let x=0;x<w;x+=7+rand(18))shape(ink,x-4,h,x+3,h-5-rand(7),x+14,h);
    }
    for(const [x,dir,depth] of [[0,1,left],[w,-1,right]])if(depth>0){
      c.save();c.translate(x,0);c.scale(dir,1);
      box(0,0,1.5,depth,ink);
      for(let i=2;i<depth-3;i+=13){
        const end=Math.min(depth,i+12+rand(5));
        shape("#555fa2",1.5,i,3,i+1,4+rand(3),i+5,1.5,end);
        box(1.5,i,1,4,"#878ede");
      }
      c.restore();
    }
    return image;
  }
  function build(grid){
    const faces=[],width=grid[0].length;
    for(let y=0;y<grid.length;y++){
      function depth(x){
        if(stone(grid[y-1]?.[x]))return 0;
        let d=0;
        while(stone(grid[y+d]?.[x]))d++;
        return d;
      }
      for(let x=0;x<width;){
        const d=depth(x);
        if(!d){x++;continue}
        const start=x;
        while(x<width&&x-start<64&&depth(x)===d)x++;
        const edge=j=>{
          let n=0;while(n<d&&!stone(grid[y+n][j]))n++;
          return n*16;
        };
        faces.push({x:start*16,y:y*16,w:(x-start)*16,h:d*16,left:edge(start-1),right:edge(x)});
      }
    }
    return faces;
  }
  D.cavern=function(c,grid,cam){
    if(!saved.has(grid))saved.set(grid,build(grid));
    for(const f of saved.get(grid)){
      if(f.x+f.w<cam-8||f.x>cam+500)continue;
      f.img??=paint(f.x,f.y,f.w,f.h,f.left,f.right);
      c.drawImage(f.img,f.x,f.y,f.w,f.h);
    }
  };
})(MH.Draw);
