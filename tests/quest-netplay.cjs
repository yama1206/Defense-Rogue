// Host snapshot -> guest application using the actual serializer and validator.
const assert=require('node:assert/strict');
const {c,run,read}=require('./quest-residential.cjs');
const source=read('js/coop/netplay.js');
Object.assign(c,{
 SKILL_COOLDOWN:20,MONSTERS:[],stageBoss:()=>null,coopStage:id=>({id,waves:[100,100]}),
 validSkin:()=>true,charOf:name=>({name}),validPromotion:()=>false,validElement:()=>false,unitRarity:()=>'R',
 wavesFor:s=>Array(s.id==='1-1'?3:8).fill(0),phaseSecondsOf:()=>60,
 smoothUnits:()=>{},takeSounds:()=>{},updateHUD:()=>{},validLimit:n=>n,studentLevelOf:n=>n,
 $:()=>({classList:{contains:()=>false,remove:()=>{}}})
});
for(const name of ['Weapons','Chest','Picks','CardIdsBy','Upgrades','CardLevelsBy','StBy','CharLv'])c['sanitize'+name]=v=>v;
run(source.match(/const NET_WAVE_RULES=.*?;/)[0]);
run('Object.assign(N,{'+source.slice(source.indexOf('  snapshot(){'),source.indexOf('  pulse(now){'))+'});');
run(`
N.role='host';N.gameId='test';N.peers=new Map([[1,{link:{}}]]);N.challenge=false;N.send=(link,data)=>{N.sent=data;};
function sendFixture(id,mask,won=false){
 fresh(id);Object.assign(run,{online:true,phase:1,phaseT:30,need:0,kills:0,total:0,coins:0,missionT:30,rescueMask:mask,
 enemies:[],bullets:[],cover:[],enemyShots:[],zones:[],golems:[],pops:[],aim:[null,null,null,null],controlled:[0,-1,-1,-1],autoMove:[false,false,false,false],autoSkill:[false,false,false,false],
 weapons:{},stBy:{},charLv:{},upgrades:{},cards:{},level:1,xp:0,over:won,won,
 reward:won?{rating:campaignRating(run.stage,30,0,0,id==='1-4'?[0,1,2].filter(i=>mask&(1<<i)).length:0)}:null});
 Object.assign(run.allies[0],{c:{name:'test'},skin:'test',idx:0,skillCd:0,dead:false});
 N.mission=id;N.missionAward=null;N.tick=0;N.snapshot();return N.sent;
}
let snapshot=sendFixture('1-4',3);N.tick=0;N.applySnapshot(snapshot);
assert.equal(run.rescueMask,3);assert.equal(run.missionT,30);assert.equal(rescueCount(run),2);
snapshot=sendFixture('1-4',7,true);N.tick=0;run=null;N.applySnapshot(snapshot);
assert(run.won,'guest accepts rescue clear in first phase');assert.equal(run.reward.rating.stars,3);assert.equal(run.reward.rating.rescued,3);
snapshot=sendFixture('1-2',0,true);N.tick=0;run=null;N.applySnapshot(snapshot);assert(run.won,'guest accepts exploration clear in first phase');assert.equal(run.reward.rating.stars,3);
const saved=run;N.tick=0;N.applySnapshot({...snapshot,rescueMask:8});assert.equal(run,saved,'invalid rescue mask rejected');
N.applySnapshot({...snapshot,waveRules:6});assert.equal(run,saved,'incompatible version rejected');
snapshot=sendFixture('1-1',0,false);N.tick=0;run=null;N.applySnapshot(snapshot);assert(run&&!run.over,'ordinary mission snapshot still accepted');
console.log('Co-op rescue progress, early victories, reports and invalid snapshot checks passed.');
`);
