// Focused runtime regression checks. Run: node tests/quest-residential.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const chapter=read('js/data/chapters.js');
const fn=(src,name)=>{const start=src.indexOf('function '+name+'(');assert(start>=0,name);return src.slice(start,src.indexOf('\n}',start)+2);};
const c=vm.createContext({assert,console,performance,W:390,H:760,COOP_SLOTS:4,MAX_PARTY:4,run:null,
  campaignIndex:s=>/^([1-3])-([1-5])$/.test(s??'')?0:-1,campaignChapter:s=>({id:'chapter-'+s.id[0]}),
  WEAPONS:new Proxy({},{get:()=>({rate:1,dmg:1})}),stOf:()=>({}),equipMul:()=>1,pop:()=>{},soundEvent:()=>{},gameOver:()=>{c.run.over=true;},
  creditStageWin:(s,r)=>({rating:r}),showResult:()=>{},N:{snapshot:()=>{}},nearest:(list,x,y)=>list.reduce((a,b)=>!a||Math.hypot(b.x-x,b.y-y)<Math.hypot(a.x-x,a.y-y)?b:a,null)});
const run=code=>vm.runInContext(code,c);
run(chapter.slice(chapter.indexOf('const MISSION_OBJECTIVES='),chapter.indexOf('const waveBurst=')));
run(fn(chapter,'campaignRating'));
run(fn(chapter,'finishMission'));
run(read('js/battle/battle.js'));
run(read('js/ground-tiles.js'));
run(read('js/residential.js'));
run(`
const stage=id=>({id,waves:[100,100],facilities:[]});
function fresh(id){run={stage:stage(id),allies:[{x:0,y:0,hp:20,maxHp:20,c:{passive:{}},owner:0}],breachCount:0,missionT:0,t:0,paused:false,over:false};return run;}
assert.equal(campaignRating(stage('1-2'),180,0,0).stars,3);
assert.equal(campaignRating(stage('1-2'),181,0,0).stars,2);
assert.equal(campaignRating(stage('1-2'),200,1,0).stars,1);
assert.equal(campaignRating(stage('1-4'),80,0,0,1).stars,2);
assert.equal(campaignRating(stage('1-4'),80,0,0,3).stars,3);
assert.equal(campaignRating(stage('1-4'),80,1,0,3).stars,2);
assert.equal(campaignRating(stage('1-1'),80,0,1).stars,2);
assert.equal(campaignRating(stage('1-4'),80,0,0,4),null);
for(const id of ['1-4','3-4']){
  fresh(id);let m=missionObjective(run.stage),a=run.allies[0];
  Object.assign(a,rescueExit(m));checkMission(run,0);assert(!run.over,'cannot evacuate empty');
  Object.assign(a,rescueTargets(m)[0]);checkMission(run,0);checkMission(run,0);assert.equal(rescueCount(run),1,'no double count');
  Object.assign(a,rescueExit(m));checkMission(run,0);assert(run.won);assert.equal(run.reward.rating.stars,2);
  fresh(id);m=missionObjective(run.stage);a=run.allies[0];
  for(const p of rescueTargets(m)){Object.assign(a,p);checkMission(run,0);}
  a.wasDown=true;Object.assign(a,rescueExit(m));checkMission(run,0);assert.equal(run.reward.rating.stars,2,'reviving does not erase a down');
}
fresh('1-2');Object.assign(run.allies[0],missionTarget(missionObjective(run.stage)));run.missionT=480;checkMission(run,0);assert(run.over&&!run.won,'timeout cannot be bypassed by arriving');
fresh('1-2');run.paused=true;checkMission(run,60);assert.equal(run.missionT,0);
fresh('1-2');const origin=BASE_CENTER();
const target=missionTarget(missionObjective(run.stage));
assert.equal(residentialObstacles(run.stage,target.x-45,target.y-45,target.x+45,target.y+45).length,0,'objective stays accessible');
const house=residentialObstacles(run.stage,origin.x+480,origin.y+480,origin.x+960,origin.y+960).find(o=>o.kind==='house');
assert(house);
let a={x:house.x-house.w/2-40,y:house.y};const start=a.x;
streetMove(a,house.x+house.w,house.y,12);assert(a.x<house.x-house.w/2,'dash cannot cross house');
assert(streetSegment(start,house.y,house.w+100,0).wall,'projectile blocked');
a={x:house.x,y:house.y};streetUnstick(a);assert(streetSegment(a.x,a.y,0,0,12).t===Infinity,'spawn moved out of house');
// Walk through many blocks toward an actual exploration destination, checking every segment.
for(const id of ['1-2','1-4']){
 fresh(id);a=run.allies[0];Object.assign(a,BASE_CENTER());let steps=0;
 const final=id==='1-4'?rescueExit(missionObjective(run.stage)):missionTarget(missionObjective(run.stage));
 while(!run.over&&steps<6000){
   const goal=missionGuide(run,a),p=streetWaypoint(a,goal.x,goal.y),d=Math.hypot(p.x-a.x,p.y-a.y)||1,k=Math.min(1,8/d);
   streetMove(a,a.x+(p.x-a.x)*k,a.y+(p.y-a.y)*k);
   assert.equal(streetSegment(a.x,a.y,0,0,11).t,Infinity,'route must stay outside obstacles');
   checkMission(run,0.04);steps++;
 }
 assert(run.won,id+' route stuck at '+JSON.stringify(a)+' after '+steps);
 if(id==='1-4')assert.equal(rescueCount(run),3);
 console.log(id+' navigation: '+steps+' steps, '+run.reward.rating.stars+' stars');
}
// Placement is stable, bounded, and unused in other chapters.
fresh('1-2');const center=BASE_CENTER();
assert.deepEqual(residentialObstacles(run.stage,center.x,center.y,center.x+1000,center.y+1000),residentialObstacles(run.stage,center.x,center.y,center.x+1000,center.y+1000));
assert.equal(residentialObstacles(stage('2-2'),0,0,1000,1000).length,0);
const layout=GROUND_LAYOUTS['chapter-1'];
assert.equal(groundCellId(layout,50,50,101,101,4040),'asphalt');
assert.equal(groundCellId(layout,52,52,101,101,4040),'concrete');
assert.equal(groundCellId(layout,54,54,101,101,4040),'grass');
console.log('Quest ratings, rescue flow, timeout, history, street collision and navigation passed.');
`);
module.exports={c,run,read,fn};
