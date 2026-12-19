// ---- 地面タイルマップ（描画専用。地面は当たり判定に使わない） ----
// 素材は256×256の正方形。ゲーム内の表示サイズ（GROUND_DRAW_PX）は素材の解像度と独立して決める。
// 素材ファイルが無い間は、自動で仮の模様を作って使う。正式素材は src に画像パスを入れると差し替わる。
const GROUND_SRC_PX=256;
const GROUND_DRAW_PX=40; // 1マス40px。学園（120px）の3分の1の道路幅にするため

// 地面・装飾の種類。variants は同じ地面の模様の数（繰り返し感を減らすため、場所ごとに模様を選ぶ）。
// src は variants と同じ数の画像パスの配列（任意）。decor は透明な背景の上に描く装飾。edge は隣が違う地面との境界にかぶせる縁。
const GROUND_TILES={
  asphalt:{tone:'#3a3f48',variants:4,src:['assets/ground/chapter-1/asphalt-0.webp','assets/ground/chapter-1/asphalt-1.webp','assets/ground/chapter-1/asphalt-2.webp','assets/ground/chapter-1/asphalt-3.webp']},
  concrete:{tone:'#8c9096',variants:4,cracks:true,src:['assets/ground/chapter-1/concrete-0.webp','assets/ground/chapter-1/concrete-1.webp','assets/ground/chapter-1/concrete-2.webp','assets/ground/chapter-1/concrete-3.webp']},
  grass:{tone:'#4e7a3a',variants:4,src:['assets/ground/chapter-1/grass-0.webp','assets/ground/chapter-1/grass-1.webp','assets/ground/chapter-1/grass-2.webp','assets/ground/chapter-1/grass-3.webp']},
  dirt:{tone:'#7a5c3c',variants:4,src:['assets/ground/chapter-1/dirt-0.webp','assets/ground/chapter-1/dirt-1.webp','assets/ground/chapter-1/dirt-2.webp','assets/ground/chapter-1/dirt-3.webp']},
  gravel:{tone:'#8f8a80',variants:4,src:['assets/ground/chapter-3/gravel-0.webp','assets/ground/chapter-3/gravel-1.webp','assets/ground/chapter-3/gravel-2.webp','assets/ground/chapter-3/gravel-3.webp']},
  farmRoad:{tone:'#9a8a6a',variants:4,src:['assets/ground/chapter-2/farm-road-0.webp','assets/ground/chapter-2/farm-road-1.webp','assets/ground/chapter-2/farm-road-2.webp','assets/ground/chapter-2/farm-road-3.webp']},
  plowed:{tone:'#5d4330',variants:4,src:['assets/ground/chapter-2/plowed-0.webp','assets/ground/chapter-2/plowed-1.webp','assets/ground/chapter-2/plowed-2.webp','assets/ground/chapter-2/plowed-3.webp']},
  farmGrass:{tone:'#5e8a3e',variants:4,src:['assets/ground/chapter-2/farm-grass-0.webp','assets/ground/chapter-2/farm-grass-1.webp','assets/ground/chapter-2/farm-grass-2.webp','assets/ground/chapter-2/farm-grass-3.webp']},
  farmGravel:{tone:'#8f8a80',variants:4,src:['assets/ground/chapter-2/farm-gravel-0.webp','assets/ground/chapter-2/farm-gravel-1.webp','assets/ground/chapter-2/farm-gravel-2.webp','assets/ground/chapter-2/farm-gravel-3.webp']},
  paddy:{tone:'#5f7f4a',variants:2,water:true},
  canal:{tone:'#3c6f8f',variants:2,water:true},
  dirtyConcrete:{tone:'#6e6a62',variants:4,src:['assets/ground/chapter-3/dirty-concrete-0.webp','assets/ground/chapter-3/dirty-concrete-1.webp','assets/ground/chapter-3/dirty-concrete-2.webp','assets/ground/chapter-3/dirty-concrete-3.webp']},
  industrialAsphalt:{tone:'#2e3136',variants:4,src:['assets/ground/chapter-3/industrial-asphalt-0.webp','assets/ground/chapter-3/industrial-asphalt-1.webp','assets/ground/chapter-3/industrial-asphalt-2.webp','assets/ground/chapter-3/industrial-asphalt-3.webp']},
  steelPlate:{tone:'#6c7680',variants:4,src:['assets/ground/chapter-3/steel-plate-0.webp','assets/ground/chapter-3/steel-plate-1.webp','assets/ground/chapter-3/steel-plate-2.webp','assets/ground/chapter-3/steel-plate-3.webp']},
  yellowZone:{tone:'#55504a',variants:1,stripes:'#e6c229',src:['assets/ground/chapter-3/yellow-zone-0.webp']},
  roadEdge:{variants:4,boundary:true,src:['assets/ground/boundary/road-edge-0.webp','assets/ground/boundary/road-edge-1.webp','assets/ground/boundary/road-edge-2.webp','assets/ground/boundary/road-edge-3.webp']},
  dirtGrassEdge:{variants:4,boundary:true,src:['assets/ground/boundary/dirt-grass-edge-0.webp','assets/ground/boundary/dirt-grass-edge-1.webp','assets/ground/boundary/dirt-grass-edge-2.webp','assets/ground/boundary/dirt-grass-edge-3.webp']},
  curbEdge:{variants:4,boundary:true,src:['assets/ground/boundary/curb-edge-0.webp','assets/ground/boundary/curb-edge-1.webp','assets/ground/boundary/curb-edge-2.webp','assets/ground/boundary/curb-edge-3.webp']},
  weeds:{decor:true,variants:3},
  cracks:{decor:true,variants:3},
  roadMark:{decor:true,variants:2},
  grassEdge:{decor:true,variants:2},
};

// 地面の配置。rules は上から順に当てはめ、どれにも当たらない場所は base。rect は地面の範囲に対する割合（0〜1）。
// decor は、on の地面の上に chance の確率で装飾を置く。
// 章ごとの配置は GROUND_LAYOUTS に書く。ステージ側で stage.ground を書けば、そのステージだけ別の配置にできる。
const GROUND_LAYOUTS={
  'chapter-1':{ // 住宅街
    residential:true,base:'grass',
    rules:[
      {tile:'asphalt',col:.5},
      {tile:'asphalt',row:.5},
      {tile:'concrete',rect:[0,0,1,.12]},
      {tile:'dirt',rect:[0,.8,.2,1]},
    ],
    // 境界：草地と道路・土の境目、道路と歩道（縁石）の境目。模様の上側が相手の地面の方を向く
    boundaries:[
      // 道路と草地の境界は、道路を細く見せるため一旦外す（roadEdge は残してある）
      {cell:'grass',next:'dirt',tile:'dirtGrassEdge'},
      {cell:'asphalt',next:'concrete',tile:'curbEdge'},
    ],
    decor:[{tile:'cracks',on:'asphalt',chance:.05}], // 草のデコレーション（weeds）は、おかしく見えるので一旦外す
  },
  'chapter-2':{ // 農村地帯
    base:'farmGrass',
    rules:[
      {tile:'farmRoad',row:.5},
      {tile:'plowed',rect:[0,0,.38,.4]},
      {tile:'paddy',rect:[.62,0,1,.4]},
      {tile:'canal',rect:[0,.62,1,.68]},
      {tile:'farmGravel',rect:[.38,.72,.62,1]},
    ],
    decor:[{tile:'weeds',on:'farmGrass',chance:.1}],
  },
  'chapter-3':{ // 工業地帯
    base:'dirtyConcrete',
    rules:[
      {tile:'industrialAsphalt',col:.5},
      {tile:'steelPlate',rect:[0,0,.25,.5]},
      {tile:'gravel',rect:[.75,.6,1,1]},
      {tile:'yellowZone',rect:[.25,.8,.75,1]},
    ],
    decor:[{tile:'cracks',on:'dirtyConcrete',chance:.08}],
  },
  default:{base:'asphalt',rules:[],decor:[]},
};

const groundAtlases=new Map();   // 配置ごとのアトラス（素材を1枚の画像にまとめたもの）
const groundImages=new Map();    // 画像パス → 読み込み済みの画像（同じ画像は1回だけ読む）
const groundPlaceholders=new Map(); // 仮素材（同じ模様は1回だけ作る）
let groundStamp=0;               // 画像が読み込まれたら増やし、キャッシュを作り直す
let groundCache=null;            // 地面の並べ方（世界全体の一覧）。世界の大きさが変わったときだけ作り直す

function hashStr(s){let h=2166136261;for(const ch of s){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function seededRnd(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
// 場所（タイル番号）から決まる乱数。同じ場所なら毎回同じ模様になる。
function groundHash(c,r,salt){let h=(Math.imul(c,374761393)+Math.imul(r,668265263)+Math.imul(salt,2246822519))>>>0;h=Math.imul(h^(h>>>13),1274126177)>>>0;return((h^(h>>>16))>>>0)/4294967296;}

function groundImage(src){
  let e=groundImages.get(src);
  if(!e){
    const img=new Image();e={img,ok:false};groundImages.set(src,e);
    img.onload=()=>{e.ok=true;groundStamp++;groundCache=null;};
    img.src=src;
  }
  return e.ok?e.img:null;
}

function drawDecorPlaceholder(g,id,rnd){
  const P=GROUND_SRC_PX;
  g.lineCap='round';
  if(id==='weeds'){
    g.strokeStyle='#6fa34a';g.lineWidth=3;
    for(let i=0;i<9;i++){const x=40+rnd()*176,y=210+rnd()*30;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+(rnd()-.5)*30,y-50,x+(rnd()-.5)*50,y-40-rnd()*50);g.stroke();}
  }else if(id==='cracks'){
    g.strokeStyle='rgba(20,20,20,.55)';g.lineWidth=2.5;
    for(let i=0;i<2;i++){let x=rnd()*P,y=rnd()*P;g.beginPath();g.moveTo(x,y);for(let k=0;k<5;k++){x+=(rnd()-.5)*50;y+=(rnd()-.3)*50;g.lineTo(x,y);}g.stroke();}
  }else if(id==='roadMark'){
    g.fillStyle='rgba(255,255,255,.85)';
    for(let x=20;x<P;x+=90)g.fillRect(x,P/2-6,50,12);
  }else if(id==='grassEdge'){
    g.fillStyle='rgba(60,110,40,.6)';
    for(let i=0;i<140;i++){const e=rnd()<.5;const x=rnd()*P,y=e?rnd()*36:P-rnd()*36;g.beginPath();g.arc(x,y,4+rnd()*6,0,Math.PI*2);g.fill();}
  }
}

// 仮素材（画像が無いときに使う模様）。実際の素材ができたら src で差し替える。
function groundPlaceholder(id,v){
  const key=id+':'+v;
  if(groundPlaceholders.has(key))return groundPlaceholders.get(key);
  const def=GROUND_TILES[id],P=GROUND_SRC_PX;
  const cv=document.createElement('canvas');cv.width=cv.height=P;
  const g=cv.getContext('2d'),rnd=seededRnd(hashStr(id)+v*7919);
  if(def.boundary){
    g.fillStyle='#a6a79c';g.fillRect(0,0,P,12);g.fillStyle='#454c49';g.fillRect(0,12,P,4);
  }else if(def.decor)drawDecorPlaceholder(g,id,rnd);
  else{
    g.fillStyle=def.tone;g.fillRect(0,0,P,P);
    g.fillStyle=`rgba(255,255,255,${v*.025})`;g.fillRect(0,0,P,P);
    for(let i=0;i<260;i++){g.fillStyle=rnd()<.5?'rgba(255,255,255,.05)':'rgba(0,0,0,.08)';g.fillRect(rnd()*P,rnd()*P,1+rnd()*3,1+rnd()*3);}
    g.strokeStyle='rgba(0,0,0,.18)';g.lineWidth=2;
    if(def.cracks)for(let i=0;i<3;i++){let x=rnd()*P,y=rnd()*P;g.beginPath();g.moveTo(x,y);for(let k=0;k<5;k++){x+=(rnd()-.5)*50;y+=(rnd()-.3)*50;g.lineTo(x,y);}g.stroke();}
    if(def.furrows)for(let y=20;y<P;y+=42){g.beginPath();g.moveTo(0,y+rnd()*4);g.lineTo(P,y+rnd()*4);g.stroke();}
    if(def.water){g.fillStyle='rgba(120,190,230,.25)';for(let i=0;i<4;i++)g.fillRect(0,rnd()*P,P,8+rnd()*10);}
    if(def.stripes){g.fillStyle=def.stripes;for(let x=-20;x<P;x+=56){g.beginPath();g.moveTo(x,P);g.lineTo(x+28,P);g.lineTo(x+56,0);g.lineTo(x+28,0);g.closePath();g.fill();}}
    if(def.rivets){g.fillStyle='rgba(20,25,30,.5)';for(let x=24;x<P;x+=64)for(let y=24;y<P;y+=64){g.beginPath();g.arc(x,y,3,0,Math.PI*2);g.fill();}}
  }
  groundPlaceholders.set(key,cv);
  return cv;
}

function groundTileSource(id,v){
  const def=GROUND_TILES[id];
  const src=def.src?.[v];
  if(src){const img=groundImage(src);if(img)return img;}
  return groundPlaceholder(id,v);
}

// 配置で使う地面と装飾を1枚のアトラスにまとめる（描画の切り替えを減らすため）。
function groundAtlasFor(layoutId,layout){
  const cached=groundAtlases.get(layoutId);
  if(cached&&cached.stamp===groundStamp)return cached;
  const ids=new Set([layout.base,...layout.rules.map(r=>r.tile),...layout.decor.map(d=>d.tile),...(layout.boundaries??[]).map(b=>b.tile)]);
  for(const id of [...ids])if(GROUND_TILES[id]?.edge)ids.add(GROUND_TILES[id].edge);
  const entries=[];
  for(const id of ids)for(let v=0;v<GROUND_TILES[id].variants;v++)entries.push([id,v]);
  const cols=Math.ceil(Math.sqrt(entries.length)),rows=Math.ceil(entries.length/cols);
  const canvas=document.createElement('canvas');
  canvas.width=cols*GROUND_SRC_PX;canvas.height=rows*GROUND_SRC_PX;
  const g=canvas.getContext('2d'),slots=new Map();
  entries.forEach(([id,v],i)=>{
    const x=(i%cols)*GROUND_SRC_PX,y=Math.floor(i/cols)*GROUND_SRC_PX;
    slots.set(id+':'+v,{x,y});
    g.drawImage(groundTileSource(id,v),x,y,GROUND_SRC_PX,GROUND_SRC_PX);
  });
  const atlas={canvas,slots,stamp:groundStamp};
  groundAtlases.set(layoutId,atlas);
  return atlas;
}

// 地面の種類を場所ごとに決める（描画だけで使う）。
function groundGrid(layout,cols,rows,gh){
  const grid=[];
  for(let r=0;r<rows;r++){
    const line=[];
    for(let c=0;c<cols;c++){
      if(layout.residential){line.push(groundCellId(layout,c,r,cols,rows,gh));continue;}
      const fx=(c*GROUND_DRAW_PX+GROUND_DRAW_PX/2)/WW(),fy=(r*GROUND_DRAW_PX+GROUND_DRAW_PX/2)/gh;
      let id=layout.base;
      for(const rule of layout.rules){
        // col / row は、マス1つ分の道路（列・行の割合）
        if(rule.col!==undefined){if(c===Math.floor(rule.col*cols)){id=rule.tile;break;}continue;}
        if(rule.row!==undefined){if(r===Math.floor(rule.row*rows)){id=rule.tile;break;}continue;}
        if(fx>=rule.rect[0]&&fx<rule.rect[2]&&fy>=rule.rect[1]&&fy<rule.rect[3]){id=rule.tile;break;}
      }
      line.push(id);
    }
    grid.push(line);
  }
  return grid;
}

// 1マスの地面の種類（groundGrid と同じ規則を、1マスずつ計算する）
function groundCellId(layout,c,r,cols,rows,gh,roam=false){
  const size=GROUND_DRAW_PX;
  if(layout.residential){
    const mod=n=>((n%12)+12)%12,dist=n=>Math.min(mod(n),12-mod(n));
    const d=Math.min(dist(c-Math.floor(cols/2)),dist(r-Math.floor(rows/2)));
    return d<=1?'asphalt':d===2?'concrete':'grass';
  }
  for(const rule of layout.rules){
    if(rule.col!==undefined){if(c===Math.floor(rule.col*cols))return rule.tile;continue;}
    if(rule.row!==undefined){if(r===Math.floor(rule.row*rows))return rule.tile;continue;}
    // 広い世界では、世界の割合で決める地域（rect）は使わない（道だけ残す）
    if(roam)continue;
    const fx=(c*size+size/2)/WW(),fy=(r*size+size/2)/gh;
    if(fx>=rule.rect[0]&&fx<rule.rect[2]&&fy>=rule.rect[1]&&fy<rule.rect[3])return rule.tile;
  }
  return layout.base;
}
// 広い世界の地面：見えているマスだけ、その場で計算して描く（世界全体の一覧は作らない）
function drawGroundRoam(layoutId,layout,top){
  const size=GROUND_DRAW_PX,gh=WH()-top;
  let cols=Math.ceil(WW()/size),rows=Math.ceil(gh/size);
  if(cols%2===0)cols++;
  if(rows%2===0)rows++;
  const x0=WW()/2-cols*size/2,y0=top+gh/2-rows*size/2;
  const c0=Math.max(0,Math.floor((camera.x-x0)/size)-1),c1=Math.min(cols-1,Math.ceil((camera.x+W-x0)/size)+1);
  const r0=Math.max(0,Math.floor((camera.y-y0)/size)-1),r1=Math.min(rows-1,Math.ceil((camera.y+H-y0)/size)+1);
  const atlas=groundAtlasFor(layoutId,layout),P=GROUND_SRC_PX,dirs=[[0,-1],[1,0],[0,1],[-1,0]];
  const cell=(c,r)=>(c<0||r<0||c>=cols||r>=rows)?undefined:groundCellId(layout,c,r,cols,rows,gh,true);
  const draw=(id,v,c,r,flip,rot,overlap)=>{
    const s=atlas.slots.get(id+':'+v);if(!s)return;
    const x=x0+c*size,y=y0+r*size,n=size+overlap;
    if(rot){ctx.save();ctx.translate(x+n/2,y+n/2);ctx.rotate(rot*Math.PI/2);ctx.drawImage(atlas.canvas,s.x,s.y,P,P,-n/2,-n/2,n,n);ctx.restore();}
    else if(flip){ctx.save();ctx.translate(x+n,y);ctx.scale(-1,1);ctx.drawImage(atlas.canvas,s.x,s.y,P,P,0,0,n,n);ctx.restore();}
    else ctx.drawImage(atlas.canvas,s.x,s.y,P,P,x,y,n,n);
  };
  for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){
    const id=cell(c,r),def=GROUND_TILES[id];
    if(!def)continue;
    draw(id,Math.floor(groundHash(c,r,1)*def.variants),c,r,groundHash(c,r,2)<.5,0,.5);
    layout.decor.forEach((d,i)=>{
      if(id!==d.on||groundHash(c,r,10+i)>=d.chance)return;
      draw(d.tile,Math.floor(groundHash(c,r,20+i)*GROUND_TILES[d.tile].variants),c,r,false,0,0);
    });
    const b=(layout.boundaries??[]).find(b=>b.cell===id&&dirs.some(([dx,dy])=>cell(c+dx,r+dy)===b.next));
    if(b){
      const hit=dirs.findIndex(([dx,dy])=>cell(c+dx,r+dy)===b.next);
      draw(b.tile,Math.floor(groundHash(c,r,40)*GROUND_TILES[b.tile].variants),c,r,false,hit,0);
      continue;
    }
    const edge=def.edge;
    if(!edge)continue;
    if(dirs.some(([dx,dy])=>{const k=cell(c+dx,r+dy);return k!==undefined&&k!==id;}))
      draw(edge,Math.floor(groundHash(c,r,30)*GROUND_TILES[edge].variants),c,r,false,0,0);
  }
}

// 地面の並べ方（世界全体の一覧）を一度だけ作る。描画は毎フレーム、見えている分だけ行う。
function buildGroundOps(layoutId,layout,top){
  const gh=WH()-top,size=GROUND_DRAW_PX;
  // 行・列の数は奇数にして、真ん中のマスが世界の中心に来るようにする（道路を中央に置くため）
  let cols=Math.ceil(WW()/size),rows=Math.ceil(gh/size);
  if(cols%2===0)cols++;
  if(rows%2===0)rows++;
  const x0=WW()/2-cols*size/2,y0=top+gh/2-rows*size/2;
  const grid=groundGrid(layout,cols,rows,gh);
  const ops=[];
  const add=(id,v,c,r,flip,rot,overlap)=>ops.push({id,v,x:x0+c*size,y:y0+r*size,size:size+overlap,flip,rot});
  // 1. 地面タイル（隣とのすき間が見えないように、わずかに重ねる）
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const id=grid[r][c],def=GROUND_TILES[id];
    add(id,Math.floor(groundHash(c,r,1)*def.variants),c,r,groundHash(c,r,2)<.5,0,.5);
  }
  // 2. 装飾（地面の上に、場所ごとに決まった確率で置く）
  layout.decor.forEach((d,i)=>{
    for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
      if(grid[r][c]!==d.on||groundHash(c,r,10+i)>=d.chance)continue;
      add(d.tile,Math.floor(groundHash(c,r,20+i)*GROUND_TILES[d.tile].variants),c,r,false,0,0);
    }
  });
  // 3. 境界（隣が違う地面との境目は、境界用の模様を相手の方向へ向けて置く）
  const dirs=[[0,-1],[1,0],[0,1],[-1,0]];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const id=grid[r][c];
    const b=(layout.boundaries??[]).find(b=>b.cell===id&&dirs.some(([dx,dy])=>grid[r+dy]?.[c+dx]===b.next));
    if(b){
      const hit=dirs.findIndex(([dx,dy])=>grid[r+dy]?.[c+dx]===b.next);
      add(b.tile,Math.floor(groundHash(c,r,40)*GROUND_TILES[b.tile].variants),c,r,false,hit,0);
      continue;
    }
    // 境界がない場所は、縁の模様（草の縁）をかぶせる
    const edge=GROUND_TILES[id].edge;
    if(!edge)continue;
    const near=[[c-1,r],[c+1,r],[c,r-1],[c,r+1]].some(([x,y])=>grid[y]?.[x]!==undefined&&grid[y][x]!==id);
    if(near)add(edge,Math.floor(groundHash(c,r,30)*GROUND_TILES[edge].variants),c,r,false,0,0);
  }
  return ops;
}

// 地面の配置の名前。ステージの stage.ground があればそれを優先し、なければ章の配置を使う。
function groundLayoutIdFor(stage){
  return stage?.ground??campaignChapter(stage)?.id??'default';
}

// 地面を描く。並べ方は一度だけ作り、今の画面に見えている分だけ描く（画面の外は省く）。
function drawGround(stage){
  // 地面は世界全体に広げる
  const top=zoneTop();
  if(WH()-top<=0)return;
  const layoutId=groundLayoutIdFor(stage);
  const layout=GROUND_LAYOUTS[layoutId]??GROUND_LAYOUTS.default;
  // 探索・救出は世界がとても広いので、全マスの一覧を作らず、見えている範囲だけ計算して描く
  if(roamMission()){drawGroundRoam(layoutId,layout,top);return;}
  const key=[layoutId,WW(),WH(),top,groundStamp].join('|');
  if(!groundCache||groundCache.key!==key)groundCache={key,ops:buildGroundOps(layoutId,layout,top),atlas:groundAtlasFor(layoutId,layout)};
  const {ops,atlas}=groundCache;
  const P=GROUND_SRC_PX;
  for(const o of ops){
    if(o.x+o.size<camera.x||o.x>camera.x+W||o.y+o.size<camera.y||o.y>camera.y+H)continue;
    const s=atlas.slots.get(o.id+':'+o.v);if(!s)continue;
    if(o.rot){ctx.save();ctx.translate(o.x+o.size/2,o.y+o.size/2);ctx.rotate(o.rot*Math.PI/2);ctx.drawImage(atlas.canvas,s.x,s.y,P,P,-o.size/2,-o.size/2,o.size,o.size);ctx.restore();}
    else if(o.flip){ctx.save();ctx.translate(o.x+o.size,o.y);ctx.scale(-1,1);ctx.drawImage(atlas.canvas,s.x,s.y,P,P,0,0,o.size,o.size);ctx.restore();}
    else ctx.drawImage(atlas.canvas,s.x,s.y,P,P,o.x,o.y,o.size,o.size);
  }
}

