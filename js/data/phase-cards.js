// ---- フェーズ強化カード（R=ラン全体）----
// Rarity scales the same effect (Hades), while specialized picks change the build
// (Brotato). Bonuses are tuned for nine picks and add to the starting stat.
const CARDS=[
  {rar:'R',t:'攻撃力 +12%',d:'自分の味方の通常攻撃を強化',f:(R,s)=>{stOf(R,s).dmgMul+=.12;}},
  {rar:'R',t:'連射速度 +10%',d:'自分の味方の攻撃間隔が短くなる',f:(R,s)=>{stOf(R,s).rateMul+=.10;}},
  {rar:'R',t:'射程 +28',d:'自分の味方の射程が広がる',f:(R,s)=>{stOf(R,s).rangeAdd+=28;}},
  {rar:'R',t:'全体ヒール +10',d:'生存中の味方を回復し、最大HPも増える',heal:true,f:(R,s)=>cardHeal(R,s,10)},
  {rar:'SSR',t:'貫通弾',d:'弾が敵を貫き、近接攻撃は範囲が広がる',available:(R,s)=>!stOf(R,s).pierce,f:(R,s)=>{stOf(R,s).pierce=true;}},
  {rar:'SSR',t:'爆発弾',d:'弾が着弾すると周囲にもダメージ。重ねると爆風が広がる',available:(R,s)=>stOf(R,s).splash<3,f:(R,s)=>{stOf(R,s).splash++;}},
  {retired:true,t:'旧版のカード',d:'現在は選択肢に出ません',f:()=>{}},
  {rar:'R',t:'マガジン +20%',d:'次のリロード以降、弾数が増える',f:(R,s)=>{stOf(R,s).magMul+=.20;}},
  {rar:'R',t:'リロード時間 −12%',d:'自分の味方のリロードが早くなる（短縮は最大65%）',available:(R,s)=>stOf(R,s).reloadMul>.35001,f:(R,s)=>cardReload(R,s,.12)},
  {rar:'SR',t:'攻撃力 +24%',d:'自分の味方の通常攻撃を大きく強化',f:(R,s)=>{stOf(R,s).dmgMul+=.24;}},
  {rar:'SR',t:'連射速度 +20%',d:'自分の味方の攻撃間隔が大きく短くなる',f:(R,s)=>{stOf(R,s).rateMul+=.20;}},
  {rar:'SR',t:'射程 +56',d:'自分の味方の射程が大きく広がる',f:(R,s)=>{stOf(R,s).rangeAdd+=56;}},
  {rar:'SR',t:'全体ヒール +20',d:'生存中の味方を大きく回復し、最大HPも増える',heal:true,f:(R,s)=>cardHeal(R,s,20)},
  {rar:'SSR',t:'一斉攻勢',d:'攻撃力 +32%／連射速度 +18%',f:(R,s)=>{stOf(R,s).dmgMul+=.32;stOf(R,s).rateMul+=.18;}},
  {rar:'SSR',t:'予備弾倉',d:'マガジン +45%／リロード時間 −32%（短縮は最大65%）',f:(R,s)=>{stOf(R,s).magMul+=.45;cardReload(R,s,.32);}},
  {rar:'SSR',t:'全体ヒール +35',d:'生存中の味方を大きく回復し、最大HP +35',heal:true,f:(R,s)=>cardHeal(R,s,35)},
  {rar:'R',t:'速射 +12%',d:'自分の味方の攻撃間隔が短くなる。重ねるほど伸びる',f:(R,s)=>{stOf(R,s).rateMul+=.12;}},
  {rar:'SR',t:'集中射撃 +18%',d:'攻撃力が上がり、味方全員の射程も広がる',f:(R,s)=>{stOf(R,s).dmgMul+=.18;stOf(R,s).rangeAdd+=20;}},
  {rar:'SR',t:'大規模ヒール +25',d:'生存中の味方を大きく回復し、最大HPも増える',heal:true,f:(R,s)=>cardHeal(R,s,25)},
  {rar:'SR',weapon:'DAGGER',t:'武器：ダガー',d:'近くの敵へ扇状に3本投げる。重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'DAGGER')},
  {rar:'SR',weapon:'ORB',t:'武器：オーブ',d:'味方の周りへ8方向に撃つ。重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'ORB')},
  {rar:'SSR',weapon:'MISSILE',t:'武器：ミサイル',d:'一番近い敵を追尾する。重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'MISSILE')},
  {rar:'SR',weapon:'HG',t:'武器：'+WEAPONS.HG.name,d:'自分の味方がハンドガンで近くの敵を撃つ。重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'HG')},
  {rar:'R',weapon:'SMG',t:'武器：'+WEAPONS.SMG.name,d:'自分の味方がサブマシンガンで近くの敵を連射する。重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'SMG')},
  {rar:'SR',weapon:'AR',t:'武器：'+WEAPONS.AR.name,d:'自分の味方がアサルトライフルで近くの敵を撃つ。重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'AR')},
  {rar:'SSR',weapon:'SR',t:'武器：'+WEAPONS.SR.name,d:'自分の味方がスナイパーライフルで遠くの敵を狙う。重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'SR')},
  {rar:'R',weapon:'BLADE',t:'武器：'+WEAPONS.BLADE.name,d:'自分の味方が近くの敵へ大きく範囲斬りをする。重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'BLADE')}
];
// 強化の効果は、取ったプレイヤーごとに持つ。
function stOf(R,slot){return (R.stBy[slot]??={dmgMul:1,rateMul:1,rangeAdd:0,pierce:false,splash:0,magMul:1,reloadMul:1});}
// その場しのぎの回復。カードは取れず、取った人の味方だけ最大HPの50%回復。
function healOwnAllies(R,s){
  for(const a of R.allies)if(a.owner===s&&a.hp>0&&!a.dead)a.hp=Math.min(a.maxHp,a.hp+a.maxHp*.5);
}
function cardHeal(R,s,n){
  for(const a of R.allies)if(a.owner===s&&a.hp>0&&!a.dead){a.maxHp+=n;a.hp=Math.min(a.maxHp,a.hp+n);}
}
function cardReload(R,s,n){const S=stOf(R,s);S.reloadMul=Math.max(.35,S.reloadMul-n);}
function upgradeRarity(roll,phase){
  const band=phase>=7?2:phase>=4?1:0;
  const ssr=[.02,.04,.06][band],high=[.18,.25,.32][band];
  return roll<ssr?'SSR':roll<high?'SR':'R';
}
function drawUpgradeCards(R,slot=0,random=rnd){
  const pool=CARDS.map((c,i)=>[c,i]).filter(([c,i])=>!c.retired&&!c.heal&&(!c.available||c.available(R,slot))&&(!c.weapon||weaponAvailableFor(R,c.weapon,slot))&&(R.cardLevelsBy?.[slot]?.[i]??0)<UPGRADE_MAX_LEVEL);
  const picks=[];
  // 武器の枠がまだ空いている間は、武器カードを優先して出す。
  const weaponsOpen=Object.keys(R.weaponLevels?.[slot]??{}).length<weaponCap(R);
  while(picks.length<3&&pool.length){
    const rarity=upgradeRarity(random(),R.phase);
    const weaponCards=pool.filter(([c])=>c.weapon);
    const tier=pool.filter(([c])=>c.rar===rarity);
    let choices=tier.length?tier:pool;
    if(weaponsOpen&&weaponCards.length&&random()<WEAPON_FIRST_CHANCE)choices=weaponCards;
    const pick=choices[Math.floor(random()*choices.length)];
    picks.push(pick[1]);pool.splice(pool.indexOf(pick),1);
  }
  return picks;
}

