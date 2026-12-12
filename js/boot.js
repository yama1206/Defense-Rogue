// 古いファイルを読まないための確認。起動のたびに、キャッシュを使わずに index.html を取り直し、
// 読み込み番号（js/version.js?v=）が今動いている版と違えば、新しい版で開き直す。
// 同じ版で何度も開き直さないよう、sessionStorage に記録する。
(async()=>{
  try{
    const current=window.APP_VERSION;
    const store=()=>{try{return sessionStorage;}catch(e){return null;}};
    if(!current)return;
    const html=await (await fetch('index.html',{cache:'no-store'})).text();
    const latest=(html.match(/js\/version\.js\?v=([0-9.]+)/)||[])[1];
    if(!latest||latest===current)return;
    if(store()?.getItem('defense-rogue-reloaded')===latest)return;
    store()?.setItem('defense-rogue-reloaded',latest);
    const url=new URL(location.href);
    url.searchParams.set('r',latest);
    location.replace(url.href);
  }catch(e){}
})();

// Stop double-tap zoom on phones: a quick second tap on a non-control area is swallowed.
(()=>{
  let lastEnd=0;
  document.addEventListener('touchend',e=>{
    const now=Date.now(),interactive=e.target?.closest?.('button,input,select,textarea,a,label');
    if(now-lastEnd<350&&!interactive)e.preventDefault();
    lastEnd=now;
  },{passive:false});
  document.addEventListener('gesturestart',e=>e.preventDefault());
  document.addEventListener('gesturechange',e=>e.preventDefault());
  // Two-finger pinch: cancel the browser's zoom, keep single-finger play.
  document.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault();},{passive:false});
})();

const $=id=>document.getElementById(id);
// This URL never reads or writes the normal save, even on expiry or refresh.
const GACHA_PREVIEW=/(?:^\?|&)gacha-preview=1(?:&|$)/.test(location.search||'');
const PREVIEW_DEADLINE=Date.parse('2026-12-13T00:00:00+09:00');
const previewEnded=()=>GACHA_PREVIEW&&Date.now()>=PREVIEW_DEADLINE;
const previewMemory=GACHA_PREVIEW?new Map():null;
const gameStorage={
  getItem(key){return previewMemory?(previewMemory.get(key)??null):localStorage.getItem(key);},
  setItem(key,value){if(previewMemory)previewMemory.set(key,String(value));else localStorage.setItem(key,value);},
  removeItem(key){if(previewMemory)previewMemory.delete(key);else localStorage.removeItem(key);}
};
const cvs=$('game'),ctx=cvs.getContext('2d'),hud=$('hud');
const SOLO_PORTRAIT_FIELD={width:390,height:760};
let W=0,H=0,viewScale=1,viewX=0,viewY=0,networkField=false;
function soloFieldSize(width,height){
  // Preserve native portrait-phone gameplay. Wide windows enlarge the view, not the arena.
  return width<=450&&height>=width?{width,height}:SOLO_PORTRAIT_FIELD;
}
function resize(){
  const d=Math.min(devicePixelRatio||1,2);
  const solo=soloFieldSize(innerWidth,innerHeight);
  W=networkField?480:solo.width;H=networkField?760:solo.height;
  viewScale=Math.min(innerWidth/W,innerHeight/H);
  viewX=Math.max(0,(innerWidth-W*viewScale)/2);viewY=Math.max(0,(innerHeight-H*viewScale)/2);
  cvs.style.clipPath=(viewX||viewY)?`inset(${viewY}px ${viewX}px)`:'none';
  const rootStyle=document.documentElement?.style;
  rootStyle?.setProperty('--field-x',viewX+'px');rootStyle?.setProperty('--field-y',viewY+'px');
  cvs.width=Math.round(innerWidth*d);cvs.height=Math.round(innerHeight*d);
  ctx.setTransform(d*viewScale,0,0,d*viewScale,viewX*d,viewY*d);
}
resize();
const TY=()=>WH()-112, WALL=()=>WH()-65, zoneTop=()=>Math.min(TY()-64,Math.max(WH()*.52,WH()-275)+40);
const SPACING=90;   // 味方の初期配置の間隔
const ENGAGE=170;   // 敵が味方の上で足止めされる距離
const MAX_PARTY=4, COOP_SLOTS=4, CPU_OWNER=-1, SKILL_COOLDOWN=20;
const PLAYER_COLORS=['#fff3b0','#86e4ff','#9bea8e','#f9a4df'];
function spacingFor(n){return Math.min(90,(W-60)/Math.max(1,n-1));}

