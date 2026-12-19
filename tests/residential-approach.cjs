const {run}=require('./quest-residential.cjs');
run(`fresh('1-2');const b=BASE_CENTER();let failures=[];
for(const rad of [9,18,38])for(let i=0;i<24;i++){
 const angle=i*Math.PI*2/24,u={x:b.x+Math.cos(angle)*1100,y:b.y+Math.sin(angle)*1100};streetUnstick(u,rad);let n=0;
 while(Math.hypot(u.x-b.x,u.y-b.y)>100&&n++<1800){const p=streetWaypoint(u,b.x,b.y,rad),d=Math.hypot(p.x-u.x,p.y-u.y)||1;streetMove(u,u.x+(p.x-u.x)/d*3,u.y+(p.y-u.y)/d*3,rad);}
 if(n>=1800)failures.push([rad,i]);
}
assert.equal(failures.length,0,JSON.stringify(failures));console.log('All 72 enemy approach routes passed.');`);
