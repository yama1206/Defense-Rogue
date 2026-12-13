// 強化カードのアイコン（自作のSVG）。武器は武器ごと、能力の強化は種類ごとに形を変える。
const UPGRADE_ICON_PATHS={
  ZONE:'M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0 -16 0 M12 8v8 M8 12h8',
  SUMMON:'M7 4h10l2 6-2 10H7L5 10z M10 10h4 M10 14h4',
  AR:'M1 10h17l3 1-3 1H1z M7 12v5 M15 12l-2 5',
  SR:'M2 12h20 M16 9.5v5 M14 10.5h4 M10 12h-3',
  SG:'M12 20L4 6 M12 20L7 5 M12 20L12 4 M12 20L17 5 M12 20L20 6',
  BLADE:'M5 19C8 9 13 5 20 4C17 9 12 15 5 19z',
  DAGGER:'M12 3l3 9-3 9-3-9z M12 10v2',
  MISSILE:'M12 3c3 3 4 7 3 12h-6c-1-5 0-9 3-12z M9 15l-3 3 M15 15l3 3 M12 15v5',
  dmg:'M12 3l2.5 6.5H21l-5.5 4 2 6.5L12 16l-5.5 4 2-6.5L3 9.5h6.5z',
  rate:'M13 2L4 14h7l-1 8 9-12h-7z',
  range:'M12 6a6 6 0 1 0 0.01 0z M12 3v3 M12 18v3 M3 12h3 M18 12h3',
  area:'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M12 12m-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0',
  time:'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M12 7v5l3 2',
  heal:'M12 5v14 M5 12h14',
  star:'M12 4l8 8-8 8-8-8z'
};
const UPGRADE_ICON_COLORS={weapon:'#ff9f5a',stat:'#7fd0ff',heal:'#8fe6a0'};
function upgradeIconKey(c){
  if(c.icon)return c.icon;
  if(c.heal)return 'heal';
  if(c.weapon)return c.weapon;
  if(/攻撃/.test(c.t))return 'dmg';
  if(/連射|速射|一斉/.test(c.t))return 'rate';
  if(/射程/.test(c.t))return 'range';
  return 'star';
}
// カードのアイコン（SVG文字列）と色
// 武器の専用アイコン（画像）。ここにない武器は下の線画アイコンを使う。
// 画像のアイコン（武器・強化カード）。ここにない種類は下の線画アイコンを使う。
const ICON_IMAGE_FILES={
  AR:'weapon-icons/ar',SR:'weapon-icons/sr',BLADE:'weapon-icons/blade',MAGIC:'weapon-icons/magic',MISSILE:'weapon-icons/magic',DAGGER:'weapon-icons/dagger',SG:'weapon-icons/sg',
  hp:'card-icons/hp',atk:'card-icons/atk',rate:'card-icons/rate',move:'card-icons/move',range:'card-icons/range'
};
function upgradeIconSvg(key){
  const file=ICON_IMAGE_FILES[key];
  if(file)return `<img class="wicon" src="assets/images/${file}.webp" alt="" draggable="false">`;
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${UPGRADE_ICON_PATHS[key]??UPGRADE_ICON_PATHS.star}"/></svg>`;
}
function upgradeIconColor(c){
  return c.heal?UPGRADE_ICON_COLORS.heal:c.weapon?UPGRADE_ICON_COLORS.weapon:UPGRADE_ICON_COLORS.stat;
}
// レベルは●と○で表示（最大Lv3）。0なら「NEW」
function upgradePips(lv,max=UPGRADE_MAX_LEVEL){
  return '●'.repeat(Math.min(lv,max))+'○'.repeat(Math.max(0,max-lv));
}

// 進化の材料になる強化カードには、対応する武器のアイコンを出す（進化：相性のよい武器と重ねると進化）
function evolveWeaponsOf(c){
  if(!c||c.evolve||c.char||c.weapon||!c.icon||typeof WEAPON_EVOLUTIONS==='undefined')return [];
  return WEAPON_EVOLUTIONS.filter(e=>e.partner===c.icon).map(e=>e.weapon);
}
function evolveBadgeOf(c){
  const ws=evolveWeaponsOf(c);
  if(!ws.length)return '';
  const names=ws.map(w=>(WEAPONS[w]??EXTRA_WEAPONS[w])?.name??w).join('・');
  return `<span class="cu-evo" title="${names}と重ねると進化">`+ws.map(w=>`<i class="cu-evo-ic">${upgradeIconSvg(w)}</i>`).join('')+'<em>進化の材料</em></span>';
}
