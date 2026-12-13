// ---- フェーズ強化カード（R=ラン全体）----
// 強化カードにレア度はない。どのカードも同じ確率で候補に出る（武器カードは枠があるときに優先）。
const CARDS=[
  {icon:'atk',t:'攻撃アップ',d:'攻撃力が15%上がる',f:(R,s)=>{stOf(R,s).dmgMul+=.15;}},
  {icon:'rate',t:'攻撃間隔短縮',d:'攻撃間隔が15%短くなる',f:(R,s)=>{stOf(R,s).rateMul+=.15;}},
  {icon:'range',t:'攻撃距離アップ',d:'攻撃距離（射程）が30広がる',f:(R,s)=>{stOf(R,s).rangeAdd+=30;}},
  {t:'全体ヒール +10',d:'生存中の味方を回復し、最大HPも増える',heal:true,f:(R,s)=>cardHeal(R,s,10)},
  {retired:true,t:'旧版のカード',d:'現在は選択肢に出ません',f:()=>{}},
  {retired:true,t:'旧版のカード',d:'現在は選択肢に出ません',f:()=>{}},
  {retired:true,t:'旧版のカード',d:'現在は選択肢に出ません',f:()=>{}},
  {retired:true,t:'旧版のカード',d:'現在は選択肢に出ません',f:()=>{}},
  {t:'全体ヒール +20',d:'生存中の味方を大きく回復し、最大HPも増える',heal:true,f:(R,s)=>cardHeal(R,s,20)},
  {retired:true,t:'旧版のカード',d:'現在は選択肢に出ません',f:()=>{}},
  {t:'全体ヒール +35',d:'生存中の味方を大きく回復し、最大HP +35',heal:true,f:(R,s)=>cardHeal(R,s,35)},
  {retired:true,t:'旧版のカード',d:'現在は選択肢に出ません',f:()=>{}},
  {retired:true,t:'旧版のカード',d:'現在は選択肢に出ません',f:()=>{}},
  {t:'大規模ヒール +25',d:'生存中の味方を大きく回復し、最大HPも増える',heal:true,f:(R,s)=>cardHeal(R,s,25)},
  {weapon:'DAGGER',t:'武器：ダガー',d:'近くの敵へ扇状に3本投げる。重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'DAGGER')},
  {weapon:'SG',t:'武器：ショットガン',d:'狭い扇状に5発の弾を撃つ。重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'SG')},
  {weapon:'MISSILE',t:'武器：爆発魔法',d:'狙った場所に魔法の弾を撃ち込む。着弾点の周りに爆発ダメージを与える。撃つ間隔は長めだが、重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'MISSILE')},
  {weapon:'SUMMON',t:'武器：'+WEAPONS.SUMMON.name,d:'敵の近くにゴーレムを呼び出し、しばらく戦わせる。重ねると出るゴーレムが1体ずつ増える（体力は自分の50%、攻撃力は100%）',f:(R,s)=>addWeapon(R,s,'SUMMON')},
  {weapon:'ZONE',t:'武器：'+WEAPONS.ZONE.name,d:'敵の集まる場所に陣を張り、陣の中の敵へ一定時間ダメージを与え続ける。重ねると出る陣が1つずつ増える',f:(R,s)=>addWeapon(R,s,'ZONE')},
  {weapon:'AR',t:'武器：'+WEAPONS.AR.name,d:'アサルトライフルで近くの敵を撃つ。重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'AR')},
  {weapon:'SR',t:'武器：'+WEAPONS.SR.name,d:'スナイパーライフルで遠くの敵を狙う。重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'SR')},
  {weapon:'BLADE',t:'武器：'+WEAPONS.BLADE.name,d:'近くの敵へ大きく範囲斬りをする。重ねると威力が上がる',f:(R,s)=>addWeapon(R,s,'BLADE')}
];
// 追加の強化（末尾に足す。既存のカードの番号をずらさないため）
CARDS.push(
  {icon:'hp',t:'HPアップ',d:'最大HPが15%上がり、その分回復する',f:(R,s)=>{for(const a of R.allies)if(a.owner===s&&a.hp>0&&!a.dead){const add=Math.round(a.maxHp*.15);a.maxHp+=add;a.hp+=add;}}},
  {icon:'move',t:'移動速度アップ',d:'移動が15%速くなる',f:(R,s)=>{const st=stOf(R,s);st.moveMul=(st.moveMul??1)+.15;}}
);
// 攻撃範囲：範囲魔法の陣・爆発魔法の爆発・ブレードの斬撃の、ダメージが届く半径が広がる
CARDS.push({icon:'area',t:'攻撃範囲アップ',d:'範囲魔法の陣・爆発・斬撃など、ダメージを与える範囲が15%広がる',f:(R,s)=>{const st=stOf(R,s);st.areaMul=(st.areaMul??1)+.15;}});
// 効果時間：範囲魔法の陣とゴーレムが残る時間が25%延びる
CARDS.push({icon:'time',t:'効果時間延長',d:'範囲魔法の陣とゴーレムが残る時間が25%長くなる',f:(R,s)=>{const st=stOf(R,s);st.durMul=(st.durMul??1)+.25;}});
// 強化の効果は、取ったプレイヤーごとに持つ。
function stOf(R,slot){return (R.stBy[slot]??={dmgMul:1,rateMul:1,rangeAdd:0,pierce:false,splash:0,areaMul:1,durMul:1});}
// その場しのぎの回復。カードは取れず、取った人の味方だけ最大HPの50%回復。
function healOwnAllies(R,s){
  for(const a of R.allies)if(a.owner===s&&a.hp>0&&!a.dead)a.hp=Math.min(a.maxHp,a.hp+a.maxHp*.5);
}
function cardHeal(R,s,n){
  for(const a of R.allies)if(a.owner===s&&a.hp>0&&!a.dead){a.maxHp+=n;a.hp=Math.min(a.maxHp,a.hp+n);}
}
// キャラ固有カード。レベルアップの選択肢に出て、取ると、そのキャラの固有能力が上がる。
const CHAR_PICK=-2;
function charOwnerOf(R,slot){return R?.allies?.find(a=>a.owner===slot)?.c??null;}
function charCardOf(R,slot){
  const c=charOwnerOf(R,slot);if(!c)return null;
  const p=c.passive,lv=charLvOf(R,slot),pct=Math.round((p.mul-1)*100);
  return {char:true,t:'固有：'+p.name,d:`${STAT_LABEL[p.stat]} +${pct}%（Lv.${lv} → ${lv+1}）`};
}
function applyChar(R,slot){R.charLv??={};R.charLv[slot]=charLvOf(R,slot)+1;}
// 強化カードの表示データ。固有カード（CHAR_PICK）はキャラから作る。
function cardOf(R,slot,id){return id===CHAR_PICK?charCardOf(R,slot):isEvolvePick(id)?evolutionCardOf(EVOLVE_PICK_BASE-id):CARDS[id];}
// 武器カードの攻撃力（1発あたり・キャラの強化は含まない）。Lvごとの増え方は追加武器の計算と同じ。Lv0は「なし」。
function weaponPowerAt(weaponId,lv){
  const w=EXTRA_WEAPONS[weaponId];
  if(!w||lv<=0)return 0;
  return Math.round(w.dmg*(1+.35*(lv-1)));
}
function drawUpgradeCards(R,slot=0,random=rnd){
  const pool=CARDS.map((c,i)=>[c,i]).filter(([c,i])=>!c.retired&&!c.heal&&(!c.available||c.available(R,slot))&&(!c.weapon||weaponAvailableFor(R,c.weapon,slot))&&(R.cardLevelsBy?.[slot]?.[i]??0)<UPGRADE_MAX_LEVEL);
  if(charLvOf(R,slot)<UPGRADE_MAX_LEVEL&&charOwnerOf(R,slot))pool.push([charCardOf(R,slot),CHAR_PICK]);
  // 進化：相性のよい武器と強化がどちらもLv最大のとき、進化の選択肢を出す
  WEAPON_EVOLUTIONS.forEach((_,k)=>{if(canEvolve(R,slot,k))pool.push([evolutionCardOf(k),EVOLVE_PICK_BASE-k]);});
  const picks=[];
  // 進化の選択肢は、出せるときは必ず1枠に入れる（武器が最高レベルになった後の強化で確実に出す）
  const evo=pool.find(([,id])=>isEvolvePick(id));
  if(evo){picks.push(evo[1]);pool.splice(pool.indexOf(evo),1);}
  // 武器の枠がまだ空いている間は、新しい武器のカードを優先して出す（最初から持つ武器は強化扱い）。
  const weaponsOpen=newWeaponCount(R,slot)<weaponCap(R);
  const baseIds=baseWeaponIdsOf(R,slot);
  while(picks.length<3&&pool.length){
    const weaponCards=pool.filter(([c])=>c.weapon&&!baseIds.includes(c.weapon));
    let choices=pool;
    if(weaponsOpen&&weaponCards.length&&random()<WEAPON_FIRST_CHANCE)choices=weaponCards;
    const pick=choices[Math.floor(random()*choices.length)];
    picks.push(pick[1]);pool.splice(pool.indexOf(pick),1);
  }
  return picks;
}

