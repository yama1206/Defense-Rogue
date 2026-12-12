// ---- 第1章：迎撃士科の現場実習 ----
// Wave budgets are exact: the final boss (if any) is separate from the regular count.
const WAVE_OFFSETS=[0,2,4,7,10,13,16,20,24,28];
const wavePlan=(start,step=1)=>WAVE_OFFSETS.slice(0,RUN_PHASES).map(n=>start+Math.round(n*step));
// 時間制：1分ごとにフェーズが進み、1回は3フェーズ（約3分）。
const PHASE_SECONDS=60,CAMPAIGN_PHASE_SECONDS=60,RUN_PHASES=3,CAMPAIGN_PHASES=3,ENEMY_DENSITY=3,UPGRADE_MAX_LEVEL=3,WEAPON_FIRST_CHANCE=0.6,HEAL_PICK=-1;
const FREE_WAVES=wavePlan(12);
const FREE_FIELD={pace:1.35,hp:1,fast:.25,tank:.15};
const waveTotal=waves=>waves.reduce((sum,n)=>sum+n,0);
const wavesFor=stage=>Array(phaseCountOf(stage)).fill(0);
// キャンペーンの章は3フェーズ、イベント・訓練・挑戦・自由出撃は従来どおり
const phaseCountOf=stage=>stage&&!stage.event&&!stage.training?CAMPAIGN_PHASES:RUN_PHASES;
// 1フェーズは全モード共通で1分（キャンペーンは3フェーズ、ほかも3フェーズ）
const phaseSecondsOf=stage=>phaseCountOf(stage)===CAMPAIGN_PHASES?CAMPAIGN_PHASE_SECONDS:PHASE_SECONDS;
const waveBurst=phase=>phase>=9?4:phase>=7?3:phase>=4?2:1;
function waveInterval(stage,phase,players=1){
  return Math.max(.52,(stage.pace*.74+.20-(phase-1)*.029)/(1+.12*(players-1)));
}
const CAMPAIGN=[
  {id:'bridge',title:'夕方の橋番',place:'渡り橋',waves:[8,11],pace:1.40,hp:1.0,fast:.18,tank:.08,color:['#34243b','#42252a'],intro:'先生「魔物を倒すことが課題じゃない。最後の便を通すことだ」\n日が暮れる前に、街へ戻る馬車を向こう岸まで通す。',radio:['しずく「先頭の馬車が渡りました。あと一台です！」'],clear:'しずく「最後の馬車も渡り切りました。……ちゃんと守れましたね」',first:[35],repeat:[8]},
  {id:'station',title:'連絡所の灯り',place:'旧街道の連絡所',waves:[10,13],pace:1.26,hp:1.13,fast:.35,tank:.09,color:['#152b3b','#193c3b'],intro:'橋を渡った護送隊から連絡が途絶えた。連絡所に明かりを戻し、暗がりで立ち往生した人たちの目印にする。',radio:['ひなた「灯り、点いた！ あとは合図を見つけてもらうだけ！」'],clear:'カナデ「向こうからも灯りが三つ。無事だって、そういう合図です」',first:[45],repeat:[10]},
  {"id":"waymarker","title":"灯りの道しるべ","place":"街道の曲がり角","waves":[9,12],"pace":1.3,"hp":1.13,"fast":0.28,"tank":0.12,"color":["#222c41","#413447"],"intro":"馬車が暗い街道を迷わず進めるよう、曲がり角の案内灯を守る。","first":[45],"repeat":[10],"clear":"車輪の音が近づいてきた。馬車は道を外れていません。"},
  {"id":"approach","title":"学園へ続く坂","place":"学園前の坂道","waves":[10,14],"pace":1.23,"hp":1.21,"fast":0.25,"tank":0.2,"color":["#252a44","#382a40"],"intro":"校門へ続く坂の合流点を守り、最後の馬車を学園まで送り届ける。","first":[50],"repeat":[11],"clear":"馬車の灯りが校門の前に着きました。あと少しです。"},
  {id:'gate',title:'帰校の鐘',place:'学園の正門',waves:[12,14,16],pace:1.20,hp:1.27,fast:.23,tank:.21,color:['#202343','#35263f'],intro:'護送隊が学園に着くまであと少し。実習班は正門の外に残り、全員が中に入るまで道を守る。',radio:['ルナ「右の坂から来ます。門までの道、まだ空けておいて」','しずく「最後の人が入ります。まだ閉めないで、私たちも戻ります」'],clear:'先生「全員帰校。今日の実習は合格だ」\n鐘が鳴る。四人はようやく、いつもの放課後に戻った。',first:[60],repeat:[12]},
  {"id":"canal","title":"雨の運河","place":"運河の待合所","waves":[10,13],"pace":1.24,"hp":1.45,"fast":0.31,"tank":0.12,"color":["#133d49","#172b49"],"intro":"運河沿いの待合所を守り、雨に濡れた住民を屋根の下へ誘導する。","first":[55],"repeat":[12],"clear":"住民を全員、待合所へ誘導した。"},
  {"id":"quay","title":"増水した岸辺","place":"運河の荷揚げ場","waves":[10,14],"pace":1.22,"hp":1.5,"fast":0.29,"tank":0.18,"color":["#183c46","#263d51"],"intro":"運河沿いの足場を確保し、水門番を作業場まで通す。","first":[60],"repeat":[13],"clear":"水門番さん、無事に渡れました！ 鍵も濡れてません。"},
  {"id":"sluice","title":"水門の綱","place":"水門の堤","waves":[11,14,15],"pace":1.19,"hp":1.56,"fast":0.24,"tank":0.27,"color":["#153447","#283951"],"intro":"水門番が古い巻き上げ機を動かす間、堤の作業場を守る。","first":[65],"repeat":[14],"clear":"水門が開き、運河の流れが落ち着いた。"},
  {"id":"towpath","title":"船を待つ小道","place":"運河沿いの小道","waves":[11,15],"pace":1.18,"hp":1.62,"fast":0.33,"tank":0.17,"color":["#234352","#2d374e"],"intro":"水が引いた運河沿いの小道を守り、船頭と住民を渡し場へ案内する。","first":[70],"repeat":[15],"clear":"船頭さんが船を出せるそうです。あとは対岸の返事を待つだけ。"},
  {"id":"ferry","title":"対岸への合図","place":"運河の渡し場","waves":[12,15,17],"pace":1.17,"hp":1.68,"fast":0.27,"tank":0.23,"color":["#1b3b57","#253350"],"intro":"渡し場を守り、最後の便が対岸に着くまで住民を見届ける。","first":[75],"repeat":[16],"clear":"すべての渡し船が対岸に着いた。"},
  {"id":"hillpath","title":"風鳴りの坂","place":"丘の分かれ道","waves":[11,14],"pace":1.16,"hp":1.9,"fast":0.41,"tank":0.12,"color":["#384052","#3d2d48"],"intro":"麓の分かれ道を守り、丘へ向かう修理班を通す。","first":[70],"repeat":[15],"clear":"修理班が丘へ登る道を確保した。"},
  {"id":"windfence","title":"風よけ柵の畑","place":"丘の畑道","waves":[11,15],"pace":1.14,"hp":1.98,"fast":0.35,"tank":0.18,"color":["#3a4150","#43414d"],"intro":"風よけ柵に沿う畑の道を守り、修理班を中腹への分かれ道まで通す。","first":[75],"repeat":[16],"clear":"修理班はここで先行します。予備の灯具は風車守さんの小屋にあるそうです。"},
  {"id":"keeper","title":"風車守の小屋","place":"丘の中腹","waves":[12,15,17],"pace":1.13,"hp":2.06,"fast":0.35,"tank":0.2,"color":["#322d51","#4a3a48"],"intro":"丘の中腹で風車守を見つけ、予備の灯具を風車へ運ぶ。","first":[80],"repeat":[17],"clear":"予備の灯具を手に入れた。"},
  {"id":"ridge","title":"灯具を運ぶ尾根","place":"丘の尾根道","waves":[12,16],"pace":1.11,"hp":2.14,"fast":0.41,"tank":0.15,"color":["#37334f","#513d4a"],"intro":"風の強い尾根道を守り、予備の灯具を風車の修理班に届ける。","first":[86],"repeat":[18],"clear":"灯具を修理班に渡しました。取り付けを始めるそうです。"},
  {"id":"windmill","title":"丘にともる灯","place":"丘の風車","waves":[13,16,18],"pace":1.11,"hp":2.22,"fast":0.37,"tank":0.2,"color":["#302740","#503448"],"intro":"修理班が新しい灯具を取り付ける間、丘の風車を守る。","first":[95],"repeat":[20],"clear":"風車に灯りが戻り、帰り道が照らされた。"}
// 敵の攻撃力は章が進むごとに上がる（第1章1.0・第2章1.2・第3章1.4）。各章は5ステージずつ。
].map((stage,i)=>({...stage,dmg:i<5?1:i<10?1.2:1.4,waves:wavePlan(Math.round(stage.waves[0]*1.5)).slice(0,CAMPAIGN_PHASES)}));
const CAMPAIGN_CHAPTERS=[
  {id:'chapter-1',name:'第1章',title:'初めての現場実習',caption:'今日の授業は、教室の外で始まります。',alt:'夕暮れの実習地と学園の生徒たち',lastStage:'gate',enemyElementRate:0,boss:'rockTortoise'},
  {id:'chapter-2',name:'第2章',title:'水門の向こう',caption:'雨の運河。向こう岸では、帰りを待つ人がいる。',alt:'雨の運河町と水門、濡れた石畳に映る灯り',lastStage:'ferry',enemyElementRate:.08,boss:'canalCatfish',field:'rain',skins:{fast:'streamLizard',tank:'shellGuard'}},
  {id:'chapter-3',name:'第3章',title:'風車の灯り',caption:'日が落ちる前に、丘の道しるべを取り戻す。',alt:'夕暮れの空と丘の上の風車',lastStage:'windmill',enemyElementRate:.10,boss:'stormOwl',field:'wind',skins:{fast:'gliderMoth'}}
];
const CHAPTER_COVERS={"chapter-2":"assets/images/chapter-covers/chapter-2.webp","chapter-3":"assets/images/chapter-covers/chapter-3.webp"};
const DEFAULT_ENEMY_ELEMENT_RATE=.10;
const CAMPAIGN_BOSSES={
  rockTortoise:{name:'城甲亀',art:'rockTortoise',hp:250,radius:29,speed:65,damage:6,interval:2.8},
  canalCatfish:{name:'天泳鱏',art:'canalCatfish',hp:280,radius:30,speed:60,damage:5,interval:3,element:'water',pattern:'lanes',warning:'水しぶきの予兆'},
  stormOwl:{name:'骨翼鳥',art:'stormOwl',hp:310,radius:30,speed:72,damage:5,interval:2.6,element:'wood',pattern:'feathers',warning:'羽根弾の予兆'}
};
const CHAPTER_CLEAR_COINS=1000,CHAPTER_CLEAR_XP=1000,CHAPTER_CLEAR_TICKETS=10,EVENT_CHAPTER_CLEAR_LIMITED_TICKETS=5;
const numJP=n=>n.toLocaleString('ja-JP');
const campaignStage=id=>CAMPAIGN.find(s=>s.id===id)||null;
const TRAINING_DRILL={id:'basic-drill',training:true,title:'基礎迎撃演習',place:'訓練施設',waves:wavePlan(9,.82),pace:1.18,hp:1.03,fast:.25,tank:.16,color:['#202e45','#26254a']};
// レベル突破クエスト：属性ごとのボスを倒すと、その属性の突破素材が手に入る（訓練施設で演習として出撃）
const BREAK_BOSSES={
  fire:{name:'火晶の番人',art:'ember-beacon',hp:520,radius:34,speed:60,damage:18,interval:2.8,element:'fire',pattern:'crossfire',warning:'十字火の予兆'},
  water:{name:'水晶の番人',art:'canalCatfish',hp:560,radius:30,speed:60,damage:16,interval:3,element:'water',pattern:'lanes',warning:'水しぶきの予兆'},
  wood:{name:'木晶の番人',art:'stormOwl',hp:600,radius:30,speed:72,damage:16,interval:2.6,element:'wood',pattern:'feathers',warning:'羽根弾の予兆'}
};
const BREAK_LABELS={fire:'火',water:'水',wood:'木'};
const BREAK_QUESTS=Object.fromEntries(Object.keys(BREAK_BOSSES).map(el=>[el,{id:'break-'+el,training:true,breakthrough:true,element:el,title:BREAK_LABELS[el]+'属性の突破演習',place:'訓練施設',waves:wavePlan(9,.9),pace:1.2,hp:1.2,fast:.25,tank:.12,color:['#202e45','#26254a'],breakBoss:BREAK_BOSSES[el]}]));
const EVENT_NAME='灯りの帰り道';
const EVENT_GROWTH={cost:2,win:12,loss:4};
const EVENT_GUIDE='橘つばさ';
const EVENT_CHAPTERS=[
  {name:'第1章',title:'先頭の灯り',level:10,scene:'approach',enemy:'ember-shell',enemyName:'砂甲穿山獣',field:null,
   hp:1.55,pace:1.32,fast:.21,tank:.15,bonus:250,
   boss:{name:'獄尾蠍',art:'bell-shell',hp:410,radius:31,speed:59,damage:17,interval:3.2,element:null,pattern:'charge',warning:'直線衝撃の予兆'}},
  {name:'第2章',title:'灯りを預ける',level:20,scene:'lookout',enemy:'paper-kite',enemyName:'雷針蜂',field:'wind',
   hp:1.97,pace:1.23,fast:.36,tank:.14,bonus:350,
   boss:{name:'焔襟竜',art:'folded-wyvern',hp:650,radius:34,speed:74,damage:22,interval:2.9,element:'wood',pattern:'paper',warning:'折り羽の予兆'}},
  {name:'第3章',title:'最後のひとりまで',level:30,scene:'approach',enemy:'ember-lantern',enemyName:'焔魂',field:'wind',
   hp:2.44,pace:1.13,fast:.27,tank:.24,bonus:500,
   boss:{name:'一眼巨人',art:'ember-beacon',hp:900,radius:36,speed:58,damage:23,interval:2.5,element:'fire',pattern:'crossfire',warning:'十字火の予兆'}}
];
const EVENT_LEADS=[
  // Each row is one sortie: title, location, two waves, premise and dialogue.
  ['出発前の人数確認','学園の夕暮れ回廊',[8,10],'帰りの列が動き出すまで、回廊の入口を守る。',
    '橘さん、引率表には八人です。……でも靴音は九人分聞こえました。',
    '一人、傘を貸しに戻った子がいます。名前を呼ぶまで、ここから誰も出しません。',
    'そろいました。じゃあ出発――の前に、背の低い子を前へ。私の灯りが見えるほうがいいでしょう？'],
  ['歩幅をそろえて','石畳の坂道',[9,11],'速い敵を迎撃し、帰りの列を石畳の坂まで通す。',
    '橘さん、後ろの子が追いつこうとして、転びそうです。',
    'ごめん、私の歩幅になってた。走らなくていいよ。今度は私がそっちに合わせる。',
    '遅いって言われると思ってました、って……誰が言うもんですか。帰る時間はみんなのものです。'],
  ['転がる予備灯','西側の階段',[9,12],'重い敵が多い階段を守り、落ちた予備灯を拾う。',
    '予備灯の箱、階段の途中です。私が拾いに行きます！',
    '一緒に下りましょう。私が前を照らすから、しずくは足元だけ見て。',
    '箱の持ち手が外れてたんですね。……直すまで、底を持ちます。私、こういう箱はよく落とすので。'],
  ['合図は二度','渡り廊下の合流点',[10,12],'隣の班が合流するまで、渡り廊下の退路を確保する。',
    '向こうの班、こちらに気づいていません。声が風に流されます。',
    'ランタンを二度上げます。返事も二度。点滅が一度なら、まだ動かないで。',
    '返ってきましたね。声が届かないなら、届くものを決めておく。それだけです。'],
  ['鐘の下で','鐘楼前広場',[10,13],'重い殻の獄尾蠍を止め、退避の列を通す。',
    '鐘が勝手に鳴ってると思ったら……あの魔物の背中です！',
    '頭を下げたら正面が危ない。脇へ逃げる通路は、先に開けておきましょう。',
    '全員通過。……やっと息ができた。先生、平気な顔をするのにも、けっこう体力がいるんですね。'],
  ['風は上から','見張り台の下',[10,13],'風に乗る小型の敵を迎撃し、夜道の監視を引き継ぐ。',
    '下の通路ばかり見ていました。紙みたいな魔物が上から来ます。',
    'じゃあ、しずくは上を見て。私が下を押さえる。二人で同じ方を見てても仕方ないから。',
    '上の合図、助かりました。私が先頭でも、私が全部いちばんに気づくわけじゃないんですね。'],
  ['消えた火','風抜けの角',[10,14],'突風の中で火を点け直す間、合流地点を守る。',
    'ランタンが消えました。私、火打ち具を持ってます。',
    '私がやる、と言いかけた。……任せていい？ 火をかばうのは私がやるから。',
    'あったかい。……誰かに灯してもらうと、同じ火でも少し違って見えます。'],
  ['三つ目の窓','北側の回廊',[11,14],'迷った子が待つ窓の下へ、増援を通す。',
    '窓の明かりが三つに増えました。迷った子は右から三つ目だそうです。',
    'あの窓なら、外から回ったほうが早い。私はここを守る。迎えに行く道は、しずくが決めて。',
    '無事に見つけたんですね。私が行くより早かった。次も、最初から頼みます。'],
  ['後ろを任せる','夜の見張り路',[11,15],'先頭と最後尾が離れた区間で、速い敵の横入りを防ぐ。',
    '橘さん、後ろの見張りは私に。声が届く距離を保ちます。',
    'お願い。私が振り返りすぎたら、前を見てって声をかけて。……たぶんすぐ言うことになるけど。',
    '「前です」って、三回言われましたね。三回目は私も笑っちゃいました。'],
  ['折り翼の影','見張り台の屋上',[12,15],'焔襟竜が放つ広い羽根弾をかわし、見張り台を死守する。',
    '翼を開いたら広い範囲に来ます。私が予兆を知らせますね。',
    '「左」と言われたら全員で左。私も従います。今夜の見張り役は、しずくだから。',
    'よく見えてました。私は前を守っただけ。……それでちゃんと足りたの、うれしいな。'],
  ['二列を一列に','正門前の下り坂',[11,15],'二つの班が合流する坂で、隊列が整うまで持ちこたえる。',
    '先に着いた班が、最後尾の子を待ってくれています。',
    '私たちも急がせない。合流するなら先頭が止まればいいんです。最後尾に走らせなくても。',
    '列が一つになったね。旗を振る係も、待ってくれた子にお願いしよう。'],
  ['忘れもの一つ','旧灯具倉庫',[12,15],'避難用の灯具を持ち出すまで、倉庫前を守る。',
    'もう人はいません。棚に、お守りが一つだけ。',
    '明日取りに来られるよう、棚を覚えておこう。今は灯具だけ。帰ったら、誰のか私が聞きます。',
    '何でも今日取り戻せるとは限らない。でも、戻ってこられる道なら今夜のうちに守れます。'],
  ['門の内と外','学園正門の石段',[12,16],'門の外に残った班が戻るまで、石段の防衛線を保つ。',
    '私が門を守ります。橘さんは班を迎えに。',
    '私が迎えに行く間、この灯りはあなたに。持ってると目立ちますけど、私もあなたを見つけやすい。',
    '灯りが見えたとき、もう大丈夫だと思いました。……ああ、みんなもそう思ってたんだ。'],
  ['最後尾の灯り','学園の外回廊',[13,16],'最後尾まで屋根の下に入る間、回廊を守り切る。',
    '橘さん、今日は私が先頭を歩いてもいいですか。',
    'もちろん。じゃあ、私は最後尾。前の子が見えなくならないよう、時々ゆっくりになってね。',
    '後ろからだと、みんなの顔がよく見えますね。……あの子、帰り道でもう明日の話をしてます。'],
  ['灯りの帰り道','夕暮れ回廊・大階段',[13,17],'一眼巨人を退け、最後の班を学園へ迎え入れる。',
    '胸の炉が光りました。次は広い攻撃が来ます。みんな、私の声を待って！',
    '私が退路を押さえます。しずく、進む道を選んで。帰るまで、私はここにいるから。',
    '全員おかえり。……先生、これ、私にも言ってもらっていいですか？ 今日は私も、みんなに帰してもらったので。']
];
const EVENT_RADIO=[
  '回廊の内側へ。列にはまだ出発の合図を出しません。',
  '列を追い越さないで。いちばん遅い子に合わせます。',
  '手すりの側を空けて。箱は私たちで拾います。',
  '二度、明かりが返りました。合流する班をこちらへ。',
  '甲虫が止まったら足元を見て。光った帯から横へ！',
  '風上から影です。階段の上にも目を向けて。',
  '火は戻りました。角を曲がったところから順に進んで。',
  '窓の下の道は確保しました。迎えの班、どうぞ！',
  '後ろの合図、聞こえてます。先頭はこのまま進みます。',
  '翼が開きます。羽根の広がる方向を見て！',
  '先頭が止まります。後ろの班は、いつもの歩幅で。',
  '灯具を出したら扉はそのまま。すぐ閉めなくても大丈夫。',
  '門の明かりが見えました。迎えの列はここから一列で。',
  '最後尾、異常なし。前の列を屋根の下へ。',
  '炉が光ったら床を見て。明るくなった場所から離れて！'
];
const EVENT_STAGES=EVENT_LEADS.map(([title,place,waves,brief,opening,answer,ending],index)=>{
  const chapterIndex=Math.floor(index/5),chapter=EVENT_CHAPTERS[chapterIndex],last=index%5===4;
  const palette=[['#35263c','#392a26'],['#1a2643','#282039'],['#392434','#452727']][chapterIndex];
  return {id:'escort-'+(index+1),event:true,title,place,waves:wavePlan(Math.round(waves[0]*1.42)+chapterIndex*2,1+chapterIndex*.08),brief,chapterIndex,index,enemyArt:chapter.enemy,color:palette,
    hp:chapter.hp+(index%5)*.035,pace:chapter.pace-(index%5)*.04,fast:chapter.fast,tank:chapter.tank,
    field:chapter.field,boss:last?chapter.boss:null,reward:last?chapter.bonus:[60,75,90][chapterIndex],
    story:{intro:{cast:['shizuku','tsubasa'],lines:[['narrator',brief],['shizuku',opening],['tsubasa',answer]]},
      radio:[['tsubasa',EVENT_RADIO[index]]],outro:{cast:['shizuku','tsubasa'],lines:[['tsubasa',ending]]}}};
});
let eventCleared=0,eventSelected=0;
function eventBackdrop(stage){return 'assets/event/'+EVENT_CHAPTERS[stage.chapterIndex].scene+'.webp';}
// 期間限定クエストの終了日時：限定ガチャ「紅の護衛」と同じ（日本時間 12/25 0:00）。menu.js の LIMITED_BANNERS と合わせる
const EVENT_UNTIL=Date.parse('2026-12-25T00:00:00+09:00');
const eventEnded=(now=Date.now())=>now>=EVENT_UNTIL;
function renderEventSortie(){
  const {amount,nextIn}=staminaStatus();
  $('eventStamina').textContent=`${staminaLabel()}`+(nextIn?` · 次の回復まで約${Math.ceil(nextIn/60000)}分`:'');
  const short=amount<EVENT_GROWTH.cost;
  const ended=eventEnded();
  $('eventSortie').disabled=short||!netParty(party).length||ended;
  $('eventHost').disabled=$('eventSortie').disabled;
  $('eventSortie').textContent=ended?'開催期間は終了しました':short?'スタミナ不足':`出撃する · スタミナ ${EVENT_GROWTH.cost}`;
}
function renderEvent(){
  const stage=EVENT_STAGES[eventSelected],chapter=EVENT_CHAPTERS[stage.chapterIndex];
  $('eventHero').style.setProperty('--event-backdrop',`url("${eventBackdrop(stage)}")`);
  $('eventChapterTitle').textContent=chapter.title;
  $('eventProgress').textContent=`${Math.min(eventCleared,EVENT_STAGES.length)} / ${EVENT_STAGES.length} 作戦クリア`;
  $('eventChapters').replaceChildren(...EVENT_CHAPTERS.map((item,i)=>{
    const button=document.createElement('button'),name=document.createElement('strong'),label=document.createElement('small');
    button.type='button';button.className='chip';button.disabled=i*5>eventCleared;
    name.textContent=item.name;label.textContent=`推奨 Lv.${item.level}以上`;
    button.setAttribute('aria-pressed',String(i===stage.chapterIndex));button.append(name,label);
    button.onclick=()=>{eventSelected=Math.min(eventCleared,i*5+4);renderEvent();$('eventChapters').children[i]?.focus();};
    return button;
  }));
  $('eventMissions').replaceChildren(...EVENT_STAGES.slice(stage.chapterIndex*5,stage.chapterIndex*5+5).map(item=>{
    const button=document.createElement('button'),status=document.createElement('small');
    button.type='button';button.className='chip';button.disabled=item.index>eventCleared;
    button.textContent=`${item.chapterIndex+1}-${item.index%5+1}　${item.title}`;
    status.textContent=button.disabled?'未解放':item.index<eventCleared?'クリア済み':item.boss?'ボス戦':'出撃可';
    button.append(status);button.setAttribute('aria-pressed',String(item===stage));
    button.onclick=()=>{eventSelected=item.index;renderEvent();openEventBrief();};
    return button;
  }));
  $('eventMissionTitle').textContent=stage.title;
  $('eventEnemyArt').src=EVENT_ENEMY_ART[stage.boss?.art??stage.enemyArt];
  $('eventEnemyName').textContent=stage.boss?'ボス · '+stage.boss.name:'主な敵 · '+chapter.enemyName;
  $('eventMissionBrief').textContent=stage.brief;
  $('eventMissionInfo').textContent=`${stage.place}｜全${RUN_PHASES}フェーズ（各${PHASE_SECONDS/60}分）｜通常敵 ${waveTotal(stage.waves)}体`+
    `\n推奨キャラLv.${chapter.level}以上｜クリア時 ${EVENT_GROWTH.win} XP / 人`+
    `\n初クリア報酬 ${stage.reward}コイン`+(stage.index%5===4?`＋限定チケット${EVENT_CHAPTER_CLEAR_LIMITED_TICKETS}枚（章の最終面）`:'')+(stage.index<eventCleared?'（受取済み）':'');
  $('eventReplayOutro').hidden=stage.index>=eventCleared;
  renderEventSortie();
}
function showEvent(resume=false){
  if(run||N.mode)return;
  if(!resume)eventSelected=Math.min(eventCleared,EVENT_STAGES.length-1);
  $('menuOv').classList.remove('show');$('eventOv').classList.add('show');$('eventOv').scrollTop=0;
  renderEvent();$('eventTitle').focus?.({preventScroll:true});
}
function startEvent(stage){
  const team=netParty(party);
  if(run||N.mode||eventEnded()||stage.index>eventCleared||!team.length||!spendSortieStamina(stage))return;
  reseed('event-'+stage.id);
  run=makeRun([{slot:0,team,levels:limitLevels,trained:studentLevels,promo:promotedStarter}],false,stage);
  $('eventOv').classList.remove('show');$('campRetreat').textContent='撤退してイベントへ';$('campRetreat').hidden=false;
  fightUI(true);updateHUD();hud.style.display='block';AUDIO.arm();
}
function creditEvent(stage){
  if(stage.index!==eventCleared)return {event:true,coins:0};
  eventCleared++;coins+=stage.reward;
  const tickets=stage.index%5===4?EVENT_CHAPTER_CLEAR_LIMITED_TICKETS:0;
  limitedTickets+=tickets;save();
  return {event:true,coins:stage.reward,tickets};
}
function afterEvent(){
  if(run?.won&&run.stage.index<eventCleared)eventSelected=Math.min(run.stage.index+1,EVENT_STAGES.length-1);
  run=null;fightUI(false);$('cardOv').classList.remove('show');$('overOv').classList.remove('show');
  $('campRetreat').hidden=true;hud.style.display='none';showEvent(true);
}

const eventProgress=n=>Number.isSafeInteger(n)?Math.max(0,Math.min(EVENT_STAGES.length,n)):0;
const eventStage=id=>EVENT_STAGES.find(stage=>stage.id===id);
const coopStage=id=>id===TRAINING_DRILL.id?TRAINING_DRILL:campaignStage(id)??eventStage(id);
const coopStageIndex=stage=>stage.event?stage.index:campaignIndex(stage.id);
function creditStageWin(stage,rating=null){
  return stage?.breakthrough?creditBreak(stage,rating):stage?.event?creditEvent(stage):stage?.training?creditDrill(rating):creditMission(stage,rating);
}
// ---- 突破クエストの星（キャラ×属性ごとに保存。演習の星とは別）----
let breakStars=Object.create(null);
function creditBreak(stage,rating){
  const slot=run?.online?mySlot():0;
  const names=[...new Set((run?.allies??[]).filter(a=>a.owner===slot&&a.c?.name).map(a=>a.c.name))];
  let bestStars=0;
  for(const name of names){
    const prior=breakStars[name]?.[stage.element];
    if(rating&&(!prior||rating.stars>prior.stars||rating.stars===prior.stars&&rating.seconds<prior.seconds)){
      breakStars[name]={...breakStars[name],[stage.element]:{stars:rating.stars,seconds:rating.seconds,down:rating.down,breaches:rating.breaches}};
    }
    bestStars=Math.max(bestStars,breakStars[name]?.[stage.element]?.stars??0);
  }
  save();
  return {training:true,rating,bestStars,perfectCoins:0};
}
function readBreakStars(raw){
  const out=Object.create(null);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
  for(const [name,byEl] of Object.entries(raw)){
    if(!charOf(name)||!byEl||typeof byEl!=='object')continue;
    for(const el of Object.keys(BREAK_QUESTS)){
      const r=byEl[el];
      const v=drillRating(r?.seconds,r?.down,r?.breaches);
      if(v&&Number.isSafeInteger(r.stars)&&r.stars>=1&&r.stars<=3)(out[name]??={})[el]={stars:r.stars,seconds:r.seconds,down:r.down,breaches:r.breaches};
    }
  }
  return out;
}
// ---- 訓練施設の星（キャラごとに保存）----
// 星3の条件はキャンペーンと同じ：クリア（★1）・戦闘不能0人（★＋1）・防衛線の突破0体（★＋1）。
let drillStars=Object.create(null);
function drillRating(seconds,down,breaches){
  if(!Number.isSafeInteger(seconds)||seconds<0||seconds>86400||!Number.isSafeInteger(down)||down<0||down>COOP_SLOTS*MAX_PARTY||
    !Number.isSafeInteger(breaches)||breaches<0)return null;
  const checks=[true,down===0,breaches===0];
  return {stars:checks.filter(Boolean).length,seconds,down,breaches,target:0,checks};
}
// 訓練の勝利で、出撃したキャラの星を更新する（良くなったときだけ保存）。
function creditDrill(rating){
  const slot=run?.online?mySlot():0;
  const names=[...new Set((run?.allies??[]).filter(a=>a.owner===slot&&a.c?.name).map(a=>a.c.name))];
  let bestStars=0;
  for(const name of names){
    const prior=drillStars[name];
    if(rating&&(!prior||rating.stars>prior.stars||rating.stars===prior.stars&&rating.seconds<prior.seconds))
      drillStars[name]={stars:rating.stars,seconds:rating.seconds,down:rating.down,breaches:rating.breaches};
    bestStars=Math.max(bestStars,drillStars[name]?.stars??0);
  }
  save();
  return {training:true,rating,bestStars,perfectCoins:0};
}
function readDrillStars(raw){
  const out=Object.create(null);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
  for(const [name,r] of Object.entries(raw)){
    if(!charOf(name))continue;
    const v=drillRating(r?.seconds,r?.down,r?.breaches);
    if(v&&Number.isSafeInteger(r.stars)&&r.stars>=1&&r.stars<=3)out[name]={stars:r.stars,seconds:r.seconds,down:r.down,breaches:r.breaches};
  }
  return out;
}
// 星3のキャラは、戦闘を省いて強化（経験値）だけ受け取れる。スタミナは通常どおり使う。
// 星3のキャラは、戦闘を省いて経験値の書を選んだ回数ぶん受け取れる（1回ごとにスタミナを使う）
function skipDrill(name,count=1){
  if(run||N.mode||drillStars[name]?.stars!==3)return null;
  let done=0;
  for(let i=0;i<count;i++){
    if(!spendSortieStamina(TRAINING_DRILL))break;
    done++;
  }
  if(!done)return null;
  expBooks=Math.min(9999,expBooks+done);
  save();
  return {books:done};
}
// 突破クエストで星3を取ったキャラは、戦闘を省いて勝利時と同じ報酬（結晶・経験値）を受け取れる。スタミナは通常どおり使う。
function skipBreak(name,element){
  const stage=BREAK_QUESTS[element];
  if(run||N.mode||!stage||!name||breakStars[name]?.[element]?.stars!==3)return null;
  if(!spendSortieStamina(stage))return null;
  breakMaterials[element]=Math.min(9999,(breakMaterials[element]||0)+BREAK_QUEST_REWARD);
  const result=addStudentXP(name,DRILL_GROWTH.win);
  save();
  return {result,element};
}
function showFacility(){
  if(run||N.mode)return;
  $('menuOv').classList.remove('show');$('netOv').classList.remove('show');$('facilityOv').classList.add('show');
  $('facilityOv').scrollTop=0;
  claimGearQuest();
  renderStudentTraining();$('facilityTitle').focus?.();
}
function afterFacility(){
  run=null;fightUI(false);$('campRetreat').hidden=true;$('cardOv').classList.remove('show');$('overOv').classList.remove('show');hud.style.display='none';
  showFacility();
}
function startFacility(){
  const team=netParty(party);
  if(run||N.mode||!team.length||!spendSortieStamina(TRAINING_DRILL))return;
  reseed('training-basic-drill');
  run=makeRun([{slot:0,team,levels:limitLevels,trained:studentLevels,promo:promotedStarter}],false,TRAINING_DRILL);
  $('facilityOv').classList.remove('show');$('campRetreat').textContent='撤退して育成クエストへ';$('campRetreat').hidden=false;
  fightUI(true);updateHUD();hud.style.display='block';AUDIO.arm();
}
// 突破クエストを1人で出撃する（演習と同じ流れ）
function startBreakQuest(element){
  const stage=BREAK_QUESTS[element];
  const team=netParty(party);
  if(run||N.mode||!stage||!team.length||!spendSortieStamina(stage))return;
  reseed('break-'+element);
  run=makeRun([{slot:0,team,levels:limitLevels,trained:studentLevels,promo:promotedStarter}],false,stage);
  $('facilityOv').classList.remove('show');$('campRetreat').textContent='撤退して育成クエストへ';$('campRetreat').hidden=false;
  fightUI(true);updateHUD();hud.style.display='block';AUDIO.arm();
}
const campaignIndex=id=>CAMPAIGN.findIndex(s=>s.id===id);
function campaignChapter(stage){
  const index=campaignIndex(stage?.id);
  return index<0?undefined:CAMPAIGN_CHAPTERS.find(c=>campaignIndex(c.lastStage)>=index);
}
const chapterStart=i=>i===0?0:campaignIndex(CAMPAIGN_CHAPTERS[i-1].lastStage)+1;
function missionNumber(stage){
  const i=CAMPAIGN_CHAPTERS.indexOf(campaignChapter(stage));
  return (i+1)+'-'+(campaignIndex(stage.id)-chapterStart(i)+1);
}
function stageBoss(stage){
  if(stage?.event)return stage.boss;
  if(stage?.breakBoss)return stage.breakBoss;
  const chapter=campaignChapter(stage);
  return chapter?.lastStage===stage?.id&&chapter?.boss?CAMPAIGN_BOSSES[chapter.boss]:null;
}
function rollEnemyElement(stage,roll=rnd()){
  const rate=campaignChapter(stage)?.enemyElementRate??DEFAULT_ENEMY_ELEMENT_RATE;
  return roll<rate?ELEMENT_KEYS[Math.floor(roll/rate*ELEMENT_KEYS.length)]:null;
}
function campaignProgress(v){return Number.isSafeInteger(v)?Math.max(0,Math.min(CAMPAIGN.length,v)):0;}
function campaignAmount(v){return Number.isSafeInteger(v)&&v>0?Math.min(999999,v):0;}
const CAMPAIGN_SAVE_LAYOUT=2;
const LEGACY_CHAPTER_ONE_INSERTS=['waymarker','approach'];
function readCampaignSave(raw){
  const isCurrent=raw?.layout===CAMPAIGN_SAVE_LAYOUT;
  const prior=isCurrent?campaignProgress(raw?.cleared):Math.min(3,campaignProgress(raw?.cleared));
  const cleared=!isCurrent&&prior===3?campaignIndex('gate')+1:prior;
  const pending=LEGACY_CHAPTER_ONE_INSERTS.filter(id=>campaignIndex(id)>=0&&campaignIndex(id)<cleared&&
    (isCurrent?Array.isArray(raw?.pending)&&raw.pending.includes(id):prior===3));
  return {layout:CAMPAIGN_SAVE_LAYOUT,cleared,pending,academyPoints:campaignAmount(raw?.academyPoints)};
}
let campaignSave=readCampaignSave(),teacherXP=0;
const missionCleared=(stage,index)=>index<campaignSave.cleared&&!campaignSave.pending.includes(stage.id);
let selectedMission=CAMPAIGN[0].id;
let teacherName='先生';
function sanitizeTeacherName(v){
  const t=typeof v==='string'?Array.from(v.trim()).slice(0,8).join(''):'';
  return t||'先生';
}
const claimedChapters=new Set(),claimedAchievements=new Set();
const clearedMissionCount=()=>campaignSave.cleared-campaignSave.pending.length;
const ACHIEVEMENT_GROUPS=[
  {id:'mission',title:'作戦実績',unit:'クリア数',mark:'✦',value:clearedMissionCount,entries:[
    [1,'初めての実習',300],[5,'頼れる実習班',200],[10,'学園の精鋭',300],[15,'街を守る迎撃士',500]
  ]},
  {id:'roster',title:'キャラ獲得',unit:'所持キャラ数',mark:'◆',value:()=>owned.length,entries:[
    [5,'仲間が集まる教室',150],[10,'広がる迎撃班',250],[12,'にぎわう学園',350],[15,'大所帯の迎撃士科',500]
  ]},
  {id:'teacher',title:'先生レベル',unit:'先生Lv.',mark:'✧',value:()=>teacherProgress().level,entries:[
    [3,'新任の手応え',150],[5,'頼れる先生',250],[10,'実習を導く先生',350],[15,'学園の指導役',500]
  ]},
  {id:'student',title:'キャラレベル',unit:'最高キャラLv.',mark:'⬟',value:()=>owned.reduce((best,id)=>Math.max(best,studentLevelOf(studentLevels[id])),0),entries:[
    [5,'実戦で得た手応え',150],[10,'育った迎撃士',250],[20,'歴戦の迎撃士',350],[30,'学園随一の迎撃士',500]
  ]}
];
const ACHIEVEMENTS=ACHIEVEMENT_GROUPS.flatMap(group=>group.entries.map(([count,title,coins])=>({
  id:group.id+'-'+count,group,count,title,coins
})));
function claimAchievement(id){
  const entry=ACHIEVEMENTS.find(a=>a.id===id);
  if(!entry||claimedAchievements.has(id)||entry.group.value()<entry.count)return 0;
  claimedAchievements.add(id);coins+=entry.coins;save();return entry.coins;
}
function renderAchievements(){
  const values=new Map(ACHIEVEMENT_GROUPS.map(group=>[group,group.value()]));
  const reached=a=>values.get(a.group)>=a.count;
  const ready=ACHIEVEMENTS.filter(a=>reached(a)&&!claimedAchievements.has(a.id)).length;
  $('achievementsHint').textContent=ready?`未受取の報酬 ${ready}件`:'実績を確認する';
  // 受け取れる報酬があるときは、学園からの手紙と同じように数の印を付けて、ボタンを光らせる
  $('achievementsBtn').dataset.reward=String(ready>0);
  $('achievementBadge').hidden=!ready;
  $('achievementBadge').textContent=ready>99?'99+':String(ready);
  if(!$('achievementsOv').classList.contains('show'))return;
  const achieved=ACHIEVEMENTS.filter(reached).length;
  $('achievementTotal').textContent=`実績達成 ${achieved} / ${ACHIEVEMENTS.length}`;
  $('achievementUnclaimed').textContent=ready?`受け取れる報酬 ${ready}件`:`報酬受取済み ${claimedAchievements.size}件`;
  $('achievementClaimAll').disabled=!ready;
  $('achievementProgress').max=ACHIEVEMENTS.length;$('achievementProgress').value=achieved;
  const list=$('achievementsList');list.replaceChildren();
  for(const group of ACHIEVEMENT_GROUPS){
    const panel=document.createElement('section'),heading=document.createElement('h3');
    const current=document.createElement('span'),entries=ACHIEVEMENTS.filter(a=>a.group===group);
    panel.className='achievement-group';panel.dataset.group=group.id;
    heading.textContent=group.title;
    current.textContent=`${group.unit} ${values.get(group)}`;
    heading.append(current);panel.append(heading);
    for(const a of entries){
      const row=document.createElement('div'),body=document.createElement('div');
      const title=document.createElement('strong'),details=document.createElement('small'),btn=document.createElement('button');
      const received=claimedAchievements.has(a.id),clearedGoal=reached(a);
      const medal=document.createElement('span'),progress=document.createElement('progress');
      medal.className='achievement-medal';medal.setAttribute('aria-hidden','true');medal.textContent=group.mark;
      progress.max=a.count;progress.value=Math.min(values.get(group),a.count);progress.setAttribute('aria-label',a.title+'の進捗');
      row.className='achievement-row';row.dataset.status=received?'claimed':clearedGoal?'ready':'locked';
      title.textContent=a.title;
      details.textContent=`${group.unit} ${progress.value} / ${a.count} ｜ ${numJP(a.coins)}コイン`;
      btn.className='chip';btn.type='button';btn.disabled=received||!clearedGoal;
      btn.textContent=received?'受取済み':btn.disabled?'未達成':'受け取る';
      btn.onclick=()=>{
        const amount=claimAchievement(a.id);
        if(!amount)return;
        $('coinTxt').textContent=numJP(coins);renderAchievements();
        $('achievementNotice').textContent=`${a.title}：${numJP(amount)}コインを受け取りました。`;
        $('achievementsTitle').focus?.({preventScroll:true});
      };
      body.append(title,details,progress);row.append(medal,body,btn);panel.appendChild(row);
    }
    list.appendChild(panel);
  }
}
// 受け取れる実績を、まとめて受け取る（1件ずつの処理と同じ条件・同じコイン）
$('achievementClaimAll').onclick=()=>{
  let count=0,total=0;
  for(const a of ACHIEVEMENTS){
    if(claimedAchievements.has(a.id)||a.group.value()<a.count)continue;
    claimedAchievements.add(a.id);coins+=a.coins;total+=a.coins;count++;
  }
  if(!count)return;
  save();
  $('coinTxt').textContent=numJP(coins);renderAchievements();
  $('achievementNotice').textContent=`${count}件の報酬を受け取りました（合計 ${numJP(total)}コイン）。`;
  $('achievementsTitle').focus?.({preventScroll:true});
  AUDIO.fx('coin');
};
const CAMPAIGN_CLEAR_COINS=100,TEACHER_CLEAR_XP=100;
const TEACHER_LEVEL_XP=1000;
function teacherProgress(total=teacherXP){
  const xp=campaignAmount(total);
  return {level:1+Math.floor(xp/TEACHER_LEVEL_XP),xp:xp%TEACHER_LEVEL_XP,need:TEACHER_LEVEL_XP};
}
function shareUrl(){
  return /^https?:/.test(location.protocol)?location.href.split('#')[0].split('?')[0]:'';
}
$('shareUrlInput').value=shareUrl()||'公開URLで開くと、ここに表示されます';
$('shareCopy').onclick=async()=>{
  const u=shareUrl(),input=$('shareUrlInput');
  if(!u){$('shareStatus').textContent='このファイルの開き方では共有できません。公開したURLで開いてください。';return;}
  try{await navigator.clipboard.writeText(u);$('shareStatus').textContent='コピーしました';}
  catch{input.select();document.execCommand?.('copy');$('shareStatus').textContent='選択しました。コピーしてください';}
};
$('settingsTitleBtn').onclick=()=>{
  if(run)return;
  document.querySelectorAll('.ov').forEach(el=>el.classList.remove('show'));
  $('titleOv').classList.add('show');
};
function openTeacherName(){
  $('teacherNameInput').value=teacherName;
  $('nameOv').classList.add('show');
  $('teacherNameInput').focus?.({preventScroll:true});
}
$('teacherIdCard').onclick=openTeacherName;
$('teacherIdCard').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openTeacherName();}};
$('teacherNameCancel').onclick=()=>$('nameOv').classList.remove('show');
$('teacherNameSave').onclick=()=>{
  teacherName=sanitizeTeacherName($('teacherNameInput').value);
  $('nameOv').classList.remove('show');
  renderTeacher();save();
};
function renderTeacher(){
  const p=teacherProgress(),level=`先生 Lv.${p.level}`;
  $('teacherName').textContent=teacherName;
  $('teacherLevel').textContent=level;
  $('teacherProgress').max=p.need;$('teacherProgress').value=p.xp;
  $('teacherXPText').textContent=`次のレベルまで ${p.need-p.xp} XP`;
  $('campaignTeacher').textContent=`${level}｜次のレベルまで ${p.need-p.xp} XP`;
}
function creditCompletedChapters(){
  const bonuses=[];
  for(const chapter of CAMPAIGN_CHAPTERS){
    const finalIndex=campaignIndex(chapter.lastStage);
    if(finalIndex<0||campaignSave.cleared<=finalIndex||claimedChapters.has(chapter.id))continue;
    const xp=Math.min(CHAPTER_CLEAR_XP,999999-teacherXP);
    teacherXP+=xp;coins+=CHAPTER_CLEAR_COINS;normalTickets+=CHAPTER_CLEAR_TICKETS;claimedChapters.add(chapter.id);
    bonuses.push({name:chapter.name,coins:CHAPTER_CLEAR_COINS,xp,tickets:CHAPTER_CLEAR_TICKETS});
  }
  return bonuses;
}
function unlockBladeStudent(){
  if(campaignSave.cleared<1||owned.includes(BLADE_STUDENT))return false;
  owned.push(BLADE_STUDENT);return true;
}
const PERFECT_CLEAR_COINS=100;
let campaignRatings=Object.create(null);
const starsText=n=>'★'.repeat(n)+'☆'.repeat(3-n);
function ratingTimeLabel(seconds){return Math.floor(seconds/60)+'分'+String(seconds%60).padStart(2,'0')+'秒';}
function ratingTimeLimit(stage){
  const spawnTime=stage.waves.reduce((sum,n,i)=>sum+Math.max(0,Math.ceil(n/waveBurst(i+1))-1)*waveInterval(stage,i+1),0);
  return Math.ceil((spawnTime+stage.waves.length*16+(stageBoss(stage)?45:0))/5)*5;
}
function campaignRating(stage,seconds,down,breaches){
  if(campaignIndex(stage?.id)<0||!Number.isSafeInteger(seconds)||seconds<0||seconds>86400||
    !Number.isSafeInteger(down)||down<0||down>COOP_SLOTS*MAX_PARTY||
    !Number.isSafeInteger(breaches)||breaches<0||breaches>stage.waves.reduce((sum,n)=>sum+n,0))return null;
  // ★1はステージクリア、戦闘不能0人で★＋1、防衛線の突破0体で★＋1
  const checks=[true,down===0,breaches===0];
  return {stars:checks.filter(Boolean).length,seconds,down,breaches,target:0,checks};
}
function readCampaignRatings(raw){
  const out=Object.create(null);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
  for(const stage of CAMPAIGN){
    const r=raw[stage.id],idx=campaignIndex(stage.id);
    const valid=missionCleared(stage,idx)&&campaignRating(stage,r?.seconds,r?.down,r?.breaches);
    // A past 3-star award stays claimed if the target is retuned.
    if(valid&&Number.isSafeInteger(r.stars)&&r.stars>=1&&r.stars<=3)
      out[stage.id]={stars:r.stars,seconds:r.seconds,down:r.down,breaches:r.breaches};
  }
  return out;
}
function renderCampaignReport(stage,loot){
  const panel=$('campaignReport'),r=loot?.rating;
  panel.hidden=!r;
  if(!r)return;
  $('reportStage').textContent=(stage.training?'':missionNumber(stage)+' ')+stage.title;
  $('reportStars').textContent=starsText(r.stars);
  $('reportStars').setAttribute('aria-label','星'+r.stars+'つ（3つ満点）');
  const checks=$('reportChecks');checks.replaceChildren();
  const items=[['ステージクリア','達成'],['戦闘不能',r.down+'人 / 目標0人'],['防衛線の突破',r.breaches+'体 / 目標0体']];
  for(const [i,[label,score]] of items.entries()){
    const row=document.createElement('li'),info=document.createElement('span'),state=document.createElement('strong');
    info.textContent=label+'：'+score;state.textContent=r.checks[i]?'達成':'未達成';state.className=r.checks[i]?'report-pass':'report-fail';
    row.append(info,state);checks.appendChild(row);
  }
  $('reportBest').textContent='最高評価：'+starsText(loot.bestStars);
  $('reportPerfect').textContent=stage.training?'':loot.perfectCoins?'初の★3達成！ 追加コイン ＋'+numJP(loot.perfectCoins):loot.bestStars===3?'★3の追加報酬は受取済み':'初めて★3を取ると追加コイン ＋'+numJP(PERFECT_CLEAR_COINS);
}
function creditMission(stage,rating=null){
  const index=campaignIndex(stage?.id);
  if(index<0||index>campaignSave.cleared)return null;
  const first=!missionCleared(stage,index);
  const [points]=first?stage.first:stage.repeat;
  campaignSave.academyPoints=campaignAmount(campaignSave.academyPoints+points);
  if(index===campaignSave.cleared)campaignSave.cleared=index+1;
  else if(first)campaignSave.pending=campaignSave.pending.filter(id=>id!==stage.id);
  const previousLevel=teacherProgress().level;
  const earnedXP=Math.min(TEACHER_CLEAR_XP,999999-teacherXP);
  teacherXP+=earnedXP;
  const earnedCoins=first?CAMPAIGN_CLEAR_COINS:0;
  // 経験値の書は初回クリアの報酬（繰り返しクリアでは増えない）
  const expBook=first?1:0;
  expBooks=Math.min(9999,expBooks+expBook);
  const prior=campaignRatings[stage.id];
  const perfectCoins=rating?.stars===3&&prior?.stars!==3?PERFECT_CLEAR_COINS:0;
  if(rating&&(!prior||rating.stars>prior.stars||rating.stars===prior.stars&&rating.seconds<prior.seconds)){
    const {stars,seconds,down,breaches}=rating;campaignRatings[stage.id]={stars,seconds,down,breaches};
  }
  const bestStars=campaignRatings[stage.id]?.stars??0;
  coins+=earnedCoins+perfectCoins;
  const newBlade=unlockBladeStudent();
  const chapterBonuses=creditCompletedChapters();
  save();
  return {points,first,coins:earnedCoins,teacherXP:earnedXP,chapterBonuses,newBlade,rating,bestStars,perfectCoins,previousLevel,teacherLevel:teacherProgress().level,expBook};
}
const CHALLENGE_LEVEL=10, CHALLENGE_PHASES=Array(RUN_PHASES).fill(0);
const CHALLENGE_PRIZES=[
  {phase:2,coins:500},{phase:3,coins:500}
];
const CHALLENGE_FIELD={pace:1.48,hp:.92,fast:.24,tank:.13,color:['#241a40','#152f42']};
let challengeSave={month:null,best:0};
function japanChallengeMonth(now=Date.now()){
  const d=new Date(now+9*60*60*1000);
  return d.getUTCFullYear()*12+d.getUTCMonth();
}
function rewardMonth(){return Math.max(challengeSave.month??0,japanChallengeMonth());}
function readChallengeSave(v){
  return Number.isSafeInteger(v?.month)&&v.month>=24000&&v.month<=120000
    ?{month:v.month,best:Number.isSafeInteger(v.best)?Math.max(0,Math.min(CHALLENGE_PHASES.length,v.best)):0}
    :{month:null,best:0};
}
function monthText(month){return `${Math.floor(month/12)}年${month%12+1}月`;}
function renderChallenge(){
  const month=rewardMonth(),teacher=teacherProgress(),unlocked=teacher.level>=CHALLENGE_LEVEL;
  const best=challengeSave.month===month?challengeSave.best:0;
  $('challengeCurrentMonth').textContent=`${monthText(month)}の演習`;
  $('challengeReset').textContent=`次回更新 ${monthText(month+1)}1日 00:00（日本時間）`;
  const xpLeft=Math.max(0,(CHALLENGE_LEVEL-1)*TEACHER_LEVEL_XP-teacherXP);
  $('challengeStatus').textContent=unlocked?`今月の到達記録：${best} / ${CHALLENGE_PHASES.length} フェーズクリア`:
    `先生Lv.${CHALLENGE_LEVEL}で解放｜現在 Lv.${teacher.level}・あと ${numJP(xpLeft)} XP`;
  $('challengeStart').disabled=$('challengeHost').disabled=$('challengeJoin').disabled=!unlocked;
  $('challengeStart').textContent=unlocked?'1人で出撃':'先生Lv.10で解放';
  $('challengePhases').replaceChildren(...CHALLENGE_PHASES.map((_,i)=>{
    const node=document.createElement('li'),phase=i+1;
    node.textContent=phase;node.dataset.state=phase<=best?'cleared':phase===best+1?'next':'pending';
    if(CHALLENGE_PRIZES.some(prize=>prize.phase===phase))node.classList.add('milestone');
    node.setAttribute('aria-label',`フェーズ ${phase} ${phase<=best?'クリア済み':'未クリア'}`);
    return node;
  }));
  const table=$('challengeRewards');table.replaceChildren();
  for(const prize of CHALLENGE_PRIZES){
    const row=document.createElement('li'),title=document.createElement('strong'),amount=document.createElement('span'),status=document.createElement('small');
    title.textContent=`フェーズ ${prize.phase} クリア`;
    amount.textContent=`${numJP(prize.coins)}コイン`;
    status.textContent=best>=prize.phase?'受取済み':'未達成';
    status.className=best>=prize.phase?'claimed':'';row.dataset.claimed=String(best>=prize.phase);
    row.append(title,amount,status);table.appendChild(row);
  }
}
function showChallenge(){
  if(run||N.mode)return;
  $('menuOv').classList.remove('show');$('challengeOv').classList.add('show');
  renderChallenge();$('challengeTitle').focus?.();
}
function startChallenge(){
  if(run||N.mode||teacherProgress().level<CHALLENGE_LEVEL)return;
  const team=netParty(party);
  if(!team.length)return;
  run=makeChallengeRun([{slot:0,team,levels:limitLevels,trained:studentLevels,promo:promotedStarter}],false,rewardMonth());
  $('challengeOv').classList.remove('show');$('campRetreat').textContent='チャレンジから撤退';$('campRetreat').hidden=false;
  fightUI(true);updateHUD();hud.style.display='block';AUDIO.arm();
}
function newChallenge(month){return {month,cleared:0,awards:[],expired:false};}
function makeChallengeRun(groups,online,month){
  reseed('challenge-'+month);
  const r=makeRun(groups,online);
  r.challenge=newChallenge(month);r.need=CHALLENGE_PHASES[0];
  return r;
}
function afterChallenge(){
  run=null;fightUI(false);
  $('cardOv').classList.remove('show');$('overOv').classList.remove('show');
  $('campRetreat').hidden=true;hud.style.display='none';
  showChallenge();
}
function challengeExpired(){
  if(!run?.challenge||run.over||N.role==='guest'||rewardMonth()===run.challenge.month)return false;
  run.challenge.expired=true;run.paused=false;$('cardOv').classList.remove('show');gameOver();
  return true;
}
// ソロ・ホスト・ゲストとも、自分のセーブに対して同じ受取処理を使う。
function claimChallenge(R){
  const q=R.challenge;
  if(q.expired||q.month!==rewardMonth()||teacherProgress().level<CHALLENGE_LEVEL)return;
  const before=challengeSave.month===q.month?challengeSave.best:0;
  if(q.cleared<=before)return;
  for(const prize of CHALLENGE_PRIZES){
    if(prize.phase<=before||prize.phase>q.cleared)continue;
    coins+=prize.coins;R.coins+=prize.coins;
    q.awards.push(prize.phase);
  }
  challengeSave={month:q.month,best:q.cleared};
  save();
}
function challengePhaseClear(R){
  if(R!==run||!R.challenge||R.over||R.paused||R.phaseT<PHASE_SECONDS||challengeExpired())return;
  const q=R.challenge;
  q.cleared=R.phase;
  claimChallenge(R);
  if(R.phase===CHALLENGE_PHASES.length){R.won=true;gameOver();}
  else{phaseChest(R);advancePhase(R);}
}

function showCampaign(){
  $('menuOv').classList.remove('show');
  const screen=$('campaignOv');
  screen.classList.add('show');
  screen.scrollTop=0;
  renderCampaign();
  $('chapterTitle').focus?.({preventScroll:true});
}
function renderCampaignStamina(){
  const {amount,nextIn}=staminaStatus();
  $('campaignStock').textContent=`${staminaLabel()}`+
    (nextIn?`（次の回復まで約${Math.ceil(nextIn/60000)}分）`:'');
  const short=amount<CAMPAIGN_GROWTH.cost;
  $('missionSolo').disabled=$('missionHost').disabled=short;
  $('missionSolo').textContent=short?'スタミナ不足':`ソロで出撃 · スタミナ ${CAMPAIGN_GROWTH.cost}`;
}
function renderCampaign(){
  renderTeacher();
  renderCampaignStamina();
  const current=campaignIndex(selectedMission);
  if(current<0||current>campaignSave.cleared)selectedMission=CAMPAIGN[Math.min(campaignSave.cleared,CAMPAIGN.length-1)].id;
  const stage=campaignStage(selectedMission);
  const chapter=campaignChapter(stage);
  const chapterIndex=CAMPAIGN_CHAPTERS.indexOf(chapter);
  const tabs=$('chapterTabs');
  tabs.replaceChildren(...CAMPAIGN_CHAPTERS.map((c,i)=>{
    const b=document.createElement('button'),label=document.createElement('b'),status=document.createElement('small');
    b.type='button';b.disabled=chapterStart(i)>campaignSave.cleared;
    label.textContent=c.name;
    status.textContent=b.disabled?'前章クリアで解放':c.title;
    b.append(label,status);b.setAttribute('aria-pressed',String(c===chapter));
    b.onclick=()=>{
      if(c===chapter||b.disabled)return;
      selectedMission=CAMPAIGN[Math.min(campaignSave.cleared,campaignIndex(c.lastStage))].id;
      renderCampaign();
      $('chapterTabs').children[i]?.focus?.({preventScroll:true});
    };
    return b;
  }));
  const art=$('chapterOneArt'),src=chapterIndex===0?art.dataset.src:CHAPTER_COVERS[chapter.id];
  if(src&&art.getAttribute('src')!==src)art.setAttribute('src',src);
  art.hidden=!src;art.alt=chapter.alt;
  $('chapterCover').dataset.chapter=chapter.id;
  $('chapterNumber').textContent='CHAPTER '+String(chapterIndex+1).padStart(2,'0');
  $('chapterName').textContent=chapter.name;
  $('chapterSubtitle').textContent=chapter.title;
  $('chapterCaption').textContent=chapter.caption;
  $('chapterBonusInfo').textContent=chapter?`${chapter.name} 初クリア報酬：${numJP(CHAPTER_CLEAR_COINS)}コイン＋先生経験値${numJP(CHAPTER_CLEAR_XP)}＋恒常チケット${CHAPTER_CLEAR_TICKETS}枚`+
    (claimedChapters.has(chapter.id)?'（受取済み）':''):'';
  const list=$('campaignList');list.replaceChildren();
  for(let i=chapterStart(chapterIndex);i<=campaignIndex(chapter.lastStage);i++){
    const s=CAMPAIGN[i],b=document.createElement('button');b.type='button';b.className='chip campaignStage'+(s===stage?' sel':'');
    b.textContent=missionNumber(s)+' '+s.title+'　'+(missionCleared(s,i)?'クリア済':i>campaignSave.cleared?'未解放':'出撃可');
    const rating=campaignRatings[s.id];
    if(rating){const tag=document.createElement('small');tag.className='mission-stars';tag.textContent=starsText(rating.stars);
      tag.setAttribute('aria-label','最高評価 星'+rating.stars+'つ');b.appendChild(tag);}
    b.disabled=i>campaignSave.cleared;b.setAttribute('aria-pressed',String(s===stage));
    b.onclick=()=>{selectedMission=s.id;renderCampaign();openQuest();list.children[i-chapterStart(chapterIndex)]?.focus?.({preventScroll:true});};
    list.appendChild(b);
  }
  const best=campaignRatings[stage.id];
  $('missionRatingInfo').textContent='星：ステージクリアで★1、戦闘不能0人で★＋1、防衛線の突破0体で★＋1\n'+
    '最高評価：'+(best?starsText(best.stars):'未評価')+' ｜ 初めて★3で追加'+PERFECT_CLEAR_COINS+'コイン';
  $('missionTitle').textContent=stage.title;
  $('missionBrief').textContent=stage.intro;
  const [p]=stage.first,[rp]=stage.repeat;
  const joinReward=stage.id===CAMPAIGN[0].id&&!owned.includes(BLADE_STUDENT)?`\n初回加入：${BLADE_STUDENT}（近接）`:``;
  $('missionReward').textContent=`${stage.place}｜全${phaseCountOf(stage)}フェーズ（各${phaseSecondsOf(stage)/60}分）｜通常敵 ${waveTotal(stage.waves)}体\n出撃スタミナ ${CAMPAIGN_GROWTH.cost}｜参加キャラ経験値 ＋${CAMPAIGN_GROWTH.win}（敗北 ＋${CAMPAIGN_GROWTH.loss}）\nクリア：先生経験値 ＋${TEACHER_CLEAR_XP}｜学園ポイント ${p}（初回）／${rp}（再戦）\n初回クリア：${CAMPAIGN_CLEAR_COINS}コイン${joinReward}`;
}
// Campaign dialogue is entirely local presentation, never a networking prerequisite.
const STORY_ACTORS={
  tsubasa:['橘つばさ','#ffc88d'],shizuku:['水瀬しずく','#a3e7e9'],hinata:['朝日ひなた','#ffcb8b'],
  kanade:['黒瀬カナデ','#c1d2fa'],luna:['白銀ルナ','#d9caff'],
  teacher:['先生（あなた）','#ffe1a3'], narrator:['状況','#aec4dc']
};
const STORY_ART={"shizuku":"assets/images/story-art/shizuku.webp","hinata":"assets/images/story-art/hinata.webp","kanade":"assets/images/story-art/kanade.webp","luna":"assets/images/story-art/luna.webp"};
const STORY_SEASONS={"shizuku":{"listen":"assets/images/story-seasons/shizuku-listen.webp","speak":"assets/images/story-seasons/shizuku-speak.webp","concern":"assets/images/story-seasons/shizuku-concern.webp","relief":"assets/images/story-seasons/shizuku-relief.webp"},"hinata":{"listen":"assets/images/story-seasons/hinata-listen.webp","speak":"assets/images/story-seasons/hinata-speak.webp","concern":"assets/images/story-seasons/hinata-concern.webp","relief":"assets/images/story-seasons/hinata-relief.webp"},"kanade":{"listen":"assets/images/story-seasons/kanade-listen.webp","speak":"assets/images/story-seasons/kanade-speak.webp","concern":"assets/images/story-seasons/kanade-concern.webp","relief":"assets/images/story-seasons/kanade-relief.webp"}};
// The expression art keeps its original facing; the base portrait now faces right.
const STORY_BASE_FACING={shizuku:-1,hinata:1,kanade:-1,luna:1,tsubasa:-1};
function storyPortraitSrc(actor,kind='listen'){
  if(actor==='tsubasa')return 'assets/ssr/tsubasa.webp';
  return STORY_SEASONS[actor]?.[kind==='reaction'?'speak':kind]??STORY_SEASONS[actor]?.listen??STORY_ART[actor];
}
function setStoryPortrait(portrait,actor,kind){
  const src=storyPortraitSrc(actor,kind);
  portrait.hidden=!src;
  if(!src)return;
  portrait.dataset.expression=kind;
  if(portrait.src!==src)portrait.src=src;
}
const STORY_SCENES={
  bridge:{
    intro:{cast:['shizuku','hinata'],lines:[
      ['teacher','魔物を倒すことが課題じゃない。最後の馬車を、向こう岸まで通すことだ。'],
      ['hinata','先生、つまり今日は橋番ですね！ ……あれ、もう馬車が見えてます！','reaction'],
      ['shizuku','御者さん、不安そうでした。私たちがいるって伝わるように、橋の手前で迎えましょう。','concern']
    ]},radio:[['shizuku','しずくから各員へ。先頭の馬車が渡りました。あと一台です！']],
    outro:{cast:['shizuku','hinata'],lines:[
      ['shizuku','最後の馬車も渡り切りました。……ちゃんと守れましたね。','relief'],
      ['hinata','あっ、向こう岸で手を振ってる！ しずく、こっちも振ろうよ。','reaction'],
      ['teacher','二人とも、よくやった。次は街道の連絡所だ。護送隊の帰り道はまだ続く。']
    ]}
  },
  station:{
    intro:{cast:['hinata','kanade'],lines:[
      ['kanade','先生、橋を渡った護送隊から連絡が途絶えました。暗くなって、道を見失ったみたいです。','concern'],
      ['hinata','じゃあ、連絡所の灯りをつけよう。見えるところまで、みんなを迎えに行こ！','reaction'],
      ['teacher','ひなたは灯りを。カナデは街道をお願い。私も一緒に護送隊を探す。']
    ]},radio:[['hinata','灯り、点いた！ あとは合図を見つけてもらうだけ！','reaction']],
    outro:{cast:['hinata','kanade'],lines:[
      ['hinata','遠くで何か光ったよ。ひとつ、ふたつ……三つ？','concern'],
      ['kanade','三つは「無事」の合図。ちゃんと届いたんだね、ひなたの灯り。','relief'],
      ['hinata','そっか。……じゃあ、あとは一緒に帰るだけだね！','relief']
    ]}
  },
  gate:{
    intro:{cast:['luna','shizuku'],lines:[
      ['luna','先生、護送隊が正門に向かってます。右の坂は死角です。私が見ておきます。','concern'],
      ['shizuku','私は門のそばにいます。急がなくていいって、みなさんに伝えますね。'],
      ['luna','最後の一人を迎えたら、私たちも一緒に帰ろう。']
    ]},radio:[
      ['luna','右の坂から来ます。門までの道、まだ空けておいて。','concern'],
      ['shizuku','最後の人が入ります。まだ閉めないで、私たちも戻ります。']
    ],
    outro:{cast:['luna','shizuku'],lines:[
      ['teacher','全員帰校。今日の現場実習は、合格だ。'],
      ['luna','……鐘が鳴った。いつもの放課後の音だね。','relief'],
      ['shizuku','はい。でも今日は、いつもより少し、ほっとする音ですね。','relief']
    ]}
  },
  canal:{"intro":{"cast":["shizuku","hinata"],"lines":[["shizuku","濡れた子から中へ。毛布、まだありますか？","concern"],["hinata","あります！ 先生、入口で灯りを振りますね。雨の中でも見えるように。","reaction"]]},"radio":[["shizuku","最後の一人が中に入りました。ここまで敵を近づけなければ大丈夫です。","concern"]],"outro":{"cast":["shizuku","hinata"],"lines":[["hinata","みんな入れました。でも、対岸に家族が待ってるって。"],["shizuku","先生、水門まで行きましょう。水位が下がれば渡し船を出せます。","relief"]]}},
  sluice:{"intro":{"cast":["kanade","luna"],"lines":[["kanade","先生、綱が水を吸って重くなっています。持ち場を分けて、巻き上げる時間を稼ぎましょう。","concern"],["luna","水面の筋が、流れに逆らって動いてる。……来ます。","concern"]]},"radio":[["kanade","水門が半分まで上がりました。あと少し、この堤を持たせます。"],["luna","作業場の横に回り込もうとしてる。そっちは私が見ます。","concern"]],"outro":{"cast":["kanade","luna"],"lines":[["luna","水の音が変わった。流れ、落ち着いてきたね。","relief"],["kanade","渡し場へ。船を出す前に、対岸へ合図を送ります。"]]}},
  ferry:{"intro":{"cast":["hinata","luna"],"lines":[["hinata","橋のときは鐘でしたよね。今日は灯りを三回……先生、これで合ってます？"],["luna","うん。向こうが三回返したら、出発できる。"]]},"radio":[["hinata","対岸から返事がきました！ 一便目が出ます。","reaction"],["luna","船は流れの真ん中。今は戻れません。岸は私たちが守ります。","concern"]],"outro":{"cast":["hinata","luna"],"lines":[["hinata","一、二、三！ 見えました、対岸から三回！","reaction"],["luna","最後の船も着きました。先生、実習日誌には『全員無事』で。","relief"],["teacher","よくやった。町の人から、次は丘の道しるべを見てほしいと頼まれた。"]]}},
  hillpath:{"intro":{"cast":["luna","hinata"],"lines":[["luna","丘の灯りが消えると、下から見る坂道はどれも同じに見えるそうです。"],["hinata","じゃあ途中に目印を置きましょう。先生、まずは修理班を通します！","reaction"]]},"radio":[["hinata","目印のリボン、飛ばされそう！ 次は結び目を二重にします！","reaction"]],"outro":{"cast":["luna","hinata"],"lines":[["luna","修理班は最初の坂を抜けました。リボンも残ってます。","relief"],["hinata","よかった。帰る人にも見つけてもらえますように。","relief"]]}},
  keeper:{"intro":{"cast":["shizuku","kanade"],"lines":[["shizuku","風車守さん、立たなくて大丈夫です。予備の灯具の場所だけ、教えてください。"],["kanade","先生、灯具は私が運びます。風にあおられるので、先に道を押さえてください。","concern"]]},"radio":[["shizuku","風車守さんは小屋で休めています。灯具を持って、石垣沿いの尾根道へ。"],["kanade","急ぐとガラスが割れます。すみません、あと少しだけ時間をください。","concern"]],"outro":{"cast":["shizuku","kanade"],"lines":[["kanade","ひびもありません。灯具は無事です。","relief"],["shizuku","『風車の灯りが見えれば、今夜もみんな帰ってこられる』って。風車守さんから伝言です。","relief"]]}},
  windmill:{"intro":{"cast":["kanade","luna"],"lines":[["kanade","先生、灯るまで、誰も持ち場を離れないように伝えてください。","concern"],["luna","風が強いけど、下の道はまだ見えます。日が落ちる前に、ここを守り切りましょう。"],["teacher","坂を上がってきた時のリボン、まだ見えるか？ あそこまで灯りを届けよう。"]]},"radio":[["luna","風車の羽根は固定できたそうです。取り付けは任せましょう。"],["kanade","取り付けが終わりそうです。まだ点けないで。羽根のそばが安全になるまで、もう少し。","concern"]],"outro":{"cast":["kanade","luna"],"lines":[["luna","……点いた。坂を下る人が、灯りを見上げています。","relief"],["kanade","先生、向こうの家にも灯りがつきました。私たちの灯りへの、返事でしょうか。","relief"],["teacher","きっとそうだ。帰ろう。今度は、あの灯りを目印に。"]]}},
  waymarker:{"intro":{"cast":["hinata","luna"],"lines":[["hinata","先生、曲がり角が真っ暗です。馬車から見えるところに灯りを置きますね。"],["luna","急な坂の手前にも一つ。御者さんが早めに速度を落とせるから。"]]},"radio":[["hinata","一つ目の灯り、馬車から見えました！ 次の曲がり角も照らします。","reaction"]],"outro":{"cast":["hinata","luna"],"lines":[["luna","車輪の音が近づいてきた。馬車は道を外れていません。","relief"],["hinata","じゃあ私たちは先回りして、校門までの坂を見てきます！"]]}},
  approach:{"intro":{"cast":["kanade","shizuku"],"lines":[["kanade","二つの道がここで合流します。馬車が曲がれるように、真ん中は空けておきましょう。"],["shizuku","歩いてきた方にも馬車に乗ってもらいました。先生、これで全員そろっています。"]]},"radio":[["kanade","馬車が坂を上り始めました。道の真ん中は空けたままで。"]],"outro":{"cast":["kanade","shizuku"],"lines":[["shizuku","馬車の灯りが校門の前に着きました。あと少しです。","relief"],["kanade","門をくぐるまでは実習です。先生、最後の持ち場へ。"]]}},
  quay:{"intro":{"cast":["kanade","hinata"],"lines":[["kanade","低い石段はもう水の下です。先生、荷揚げ場を回って水門へ向かいましょう。","concern"],["hinata","水門番さん、こっちです！ 手すりのある道を通れます。"]]},"radio":[["kanade","荷揚げ場の出口を確保しました。水門番さん、今のうちに渡ってください。"]],"outro":{"cast":["kanade","hinata"],"lines":[["hinata","水門番さん、無事に渡れました！ 鍵も濡れてません。","relief"],["kanade","これで作業場に入れます。次は巻き上げを手伝いましょう。"]]}},
  towpath:{"intro":{"cast":["shizuku","luna"],"lines":[["shizuku","待合所のみなさん、船頭さんの後ろへ。急がなくていいですよ。"],["luna","ぬかるみを避けると道幅が狭いです。先生、列が通り切るまで見ておきます。"]]},"radio":[["shizuku","こちら、列の最後尾です。足元を確かめながら進んでいます。もう少し待ってください。"]],"outro":{"cast":["shizuku","luna"],"lines":[["luna","船頭さんが船を出せるそうです。あとは対岸の返事を待つだけ。","relief"],["shizuku","先生、合図に使う灯りを船まで持っていきます。"]]}},
  windfence:{"intro":{"cast":["hinata","kanade"],"lines":[["hinata","わっ、柵の内側に入るだけで、風が全然違いますね。","reaction"],["kanade","工具箱を持った人から通してください。先生、柵が途切れるところは私が見ます。"]]},"radio":[["hinata","修理班の半分が畑を抜けました。工具箱のふた、風で開かないように押さえて！"]],"outro":{"cast":["hinata","kanade"],"lines":[["kanade","修理班はここで先行します。予備の灯具は風車守さんの小屋にあるそうです。"],["hinata","小屋なら、さっき目印を教えてもらいました。青い屋根です！","relief"]]}},
  ridge:{"intro":{"cast":["kanade","luna"],"lines":[["kanade","灯具は布で包みました。でも、落としたらもう予備はありません。","concern"],["luna","先生、低い石垣沿いなら風が弱まります。私が先に曲がり角を見ます。"]]},"radio":[["kanade","風車の足元が見えました。箱はまだ無事です。あの石垣まで進みます。"]],"outro":{"cast":["kanade","luna"],"lines":[["kanade","灯具を修理班に渡しました。取り付けを始めるそうです。","relief"],["luna","空の色が変わってきた。先生、暗くなる前に丘を守り切りましょう。"]]}}
};
let storyUI=null;
const storyLayers=['menuOv','campaignOv','questOv','eventOv','netOv','cardOv','overOv'];
function openStory(stage,part,done=null,returnTo=null){
  const scene=(stage?.story??STORY_SCENES[stage?.id])?.[part];
  if(!scene)return;
  closeStory(false,false);
  storyUI={stage,part,scene,index:0,done,returnTo};
  $('storyFrame').dataset.place=stage.id;
  const chapter=stage.event?EVENT_CHAPTERS[stage.chapterIndex]:campaignChapter(stage);
  const frame=$('storyFrame');frame.dataset.event=String(!!stage.event);
  if(stage.event)frame.style.setProperty('--event-backdrop',`url("${eventBackdrop(stage)}")`);
  $('storyContext').textContent=(stage.event?EVENT_NAME+'　':'')+chapter.name+'　'+chapter.title+'　｜　'+(part==='intro'?'出撃前':'作戦終了');
  $('storyMission').textContent=stage.place+'　'+stage.title;
  $('storySkip').textContent=part==='intro'&&!done?'閉じる':'スキップ';
  for(const layer of storyLayers)$(layer).inert=true;
  renderStory();
  $('storyOv').classList.add('show');
  $('storyBox').focus?.();
}
function renderStory(){
  const {index,scene,part,done,returnTo}=storyUI, [id,line,mood='listen']=scene.lines[index], [name,color]=STORY_ACTORS[id];
  $('storyName').textContent=name;
  $('storyText').textContent=line;
  $('storyBox').style.setProperty?.('--speakerAccent',color);
  ['storyLeft','storyRight'].forEach((key,i)=>{
    const portrait=$(key),actor=scene.cast[i],speaking=actor===id;
    const expression=speaking?mood:'listen';
    const baseDirection=actor==='kanade'&&storyPortraitSrc(actor,expression)===STORY_ART.kanade?1:STORY_BASE_FACING[actor];
    portrait.dataset.flip=String((baseDirection??(i===0?1:-1))!==(i===0?1:-1));
    setStoryPortrait(portrait,actor,expression);
    portrait.classList[speaking?'add':'remove']('speaking');
  });
  const last=index===scene.lines.length-1;
  const action=last?(part==='outro'&&returnTo===$('overStoryBtn')?'リザルトへ戻る':done?'出撃する':'閉じる'):'次へ';
  $('storyBox').setAttribute('aria-label',name+'。'+line+'。'+action);
  $('storyAdvance').textContent=`${index+1} / ${scene.lines.length}　${action} ›`;
}
function closeStory(finish=true,restore=true){
  if(!storyUI)return;
  const state=storyUI;storyUI=null;
  $('storyOv').classList.remove('show');
  for(const layer of storyLayers)$(layer).inert=false;
  if(finish&&state.done)state.done();
  else if(restore)state.returnTo?.focus?.();
}
function advanceStory(){
  if(!storyUI)return;
  if(storyUI.index+1>=storyUI.scene.lines.length)closeStory();
  else{storyUI.index++;renderStory();}
}
function showCampaignRadio(){
  const entry=(run.stage?.story??STORY_SCENES[run.stage?.id])?.radio[run.phase-1],box=$('radioLine');
  box.replaceChildren();box.hidden=!entry;
  if(!entry)return;
  const [actor,line,mood='listen']=entry,[name]=STORY_ACTORS[actor],src=storyPortraitSrc(actor,mood);
  if(src){const img=document.createElement('img');img.src=src;img.alt='';box.appendChild(img);}
  const caption=document.createElement('span'),speaker=document.createElement('b'),speech=document.createElement('span');
  speaker.textContent=name+'｜無線';speech.textContent=line;caption.append(speaker,speech);box.appendChild(caption);
}
$('storyBox').onclick=advanceStory;
$('overStoryBtn').onclick=()=>{if(run?.won&&run.stage)openStory(run.stage,'outro',null,$('overStoryBtn'));};
$('clearBanner').onclick=()=>{if(typeof revealResult==='function')revealResult();};
$('storySkip').onclick=()=>closeStory();
$('netStoryIntro').onclick=()=>{
  if((N.mode==='lobby'||N.mode==='waiting')&&!run)openStory(coopStage(N.mission),'intro',null,$('netStoryIntro'));
};
addEventListener('keydown',e=>{
  if(!storyUI)return;
  if(e.key==='Escape'){e.preventDefault();closeStory(false);return;}
  if(e.key==='Tab'){e.preventDefault();(document.activeElement===$('storyBox')?$('storySkip'):$('storyBox')).focus?.();}
});

function afterCampaign(runResult){
  const stage=runResult?.stage,i=campaignIndex(stage?.id);
  if(i>=0)selectedMission=runResult.won&&i+1<CAMPAIGN.length&&i+1<=campaignSave.cleared?CAMPAIGN[i+1].id:stage.id;
  run=null;fightUI(false);
  $('campRetreat').hidden=true;$('overOv').classList.remove('show');hud.style.display='none';
  showCampaign();
}
function finishMission(){
  if(!run?.stage||run.over)return;
  run.won=true;run.over=true;
  const seconds=Math.max(0,Math.ceil(run.t-1e-8)),down=run.allies.filter(a=>a.dead||a.hp<=0).length;
  const r=run.stage?.training?drillRating(seconds,down,run.breachCount):campaignRating(run.stage,seconds,down,run.breachCount);
  run.reward=creditStageWin(run.stage,r);
  if(run.online&&!run.stage.training){
    const key=run.stage.event?'eventProgress':'progress',i=coopStageIndex(run.stage);
    for(const p of N.peers.values())if(p[key]===i)p[key]++;
  }
  soundEvent(run,'coin');showResult();
  if(run.online)N.snapshot();
}
function renderRoomStage(n){
  const s=coopStage(n.mission),isHost=n.role==='host'&&n.mode==='waiting',selectable=s&&!s.training;
  const pick=$('netMissionSelect'),label=$('netMissionLabel');
  $('netStoryIntro').hidden=!selectable||!(n.mode==='lobby'||n.mode==='waiting');
  pick.replaceChildren();pick.hidden=!selectable||!isHost;
  label.textContent=n.challenge?`月替わりチャレンジ｜全${RUN_PHASES}フェーズ（各${PHASE_SECONDS/60}分）・先生Lv.10以上`:n.mission===TRAINING_DRILL.id?`訓練：基礎迎撃演習｜全${RUN_PHASES}フェーズ（各${PHASE_SECONDS/60}分）`:s?(s.event?'期間限定クエスト：':'メインクエスト：')+s.title+(n.mode==='lobby'?'｜'+s.place:'')+(s.event?'｜スタミナ '+sortieCost(s)+'/人':'')+'｜全5フェーズ（各2分）':n.mode?'協力戦｜全5フェーズ（各2分）':'';
  if(!selectable||!isHost)return;
  const common=n.available(s);
  for(const [i,m] of (s.event?EVENT_STAGES:CAMPAIGN).entries()){
    const number=s.event?(m.chapterIndex+1)+'-'+(m.index%5+1):missionNumber(m);
    const o=document.createElement('option');o.value=m.id;o.textContent=number+' '+m.title+(i>common?'（未解放の参加者あり）':'');
    o.disabled=i>common;pick.appendChild(o);
  }
  pick.value=s.id;
  if(coopStageIndex(s)>common)label.textContent+='｜全員が解放済みの作戦を選んでください。';
  else if(s.event&&[...n.peers.values()].some(p=>staminaStatus(Date.now(),p.stamina).amount<sortieCost(s)))label.textContent+='｜スタミナ不足の参加者がいます。';
}

// 旧ガチャ版のIDは、初期版または同じ武器種の新SSRへ移す。
const LEGACY_VARIANTS=new Map([['水瀬しずく','レイン'],['朝日ひなた','ミナ'],['黒瀬カナデ','若葉みどり'],['白銀ルナ','灰原いろは']]);
function migrateRoster(s){
  const oldOwned=Array.isArray(s.owned)?[...new Set(s.owned.filter(n=>typeof n==='string'))]:[...STARTER];
  const oldParty=Array.isArray(s.party)?s.party:['レイン'];
  const mapped=id=>LEGACY_VARIANTS.get(id)??id;
  const nextOwned=[...new Set(oldOwned.map(mapped).filter(id=>!!charOf(id)))];
  if(!nextOwned.length)nextOwned.push(...STARTER);
  const nextParty=[...new Set(oldParty.map(mapped).filter(id=>nextOwned.includes(id)))].slice(0,MAX_PARTY);
  const ranks=loadLimitMap(s.limitLevels,nextOwned),pieces=loadLimitMap(s.limitPieces,nextOwned,LIMIT_PIECE_MAX);
  const changes=oldOwned.filter(id=>LEGACY_VARIANTS.has(id));
  const oldRanks=loadLimitMap(s.limitLevels,changes),oldPieces=loadLimitMap(s.limitPieces,changes,LIMIT_PIECE_MAX);
  for(const id of changes){
    const target=mapped(id);
    const invested=(ranks[target]||0)+(oldRanks[id]||0);
    const duplicate=oldOwned.includes(target)?1:0;
    ranks[target]=Math.min(LIMIT_MAX,invested);
    pieces[target]=Math.min(LIMIT_PIECE_MAX,(pieces[target]||0)+(oldPieces[id]||0)+duplicate+Math.max(0,invested-LIMIT_MAX));
  }
  return {owned:nextOwned,party:nextParty,ranks,pieces,migrated:changes.length>0};
}
const GACHA_COST=100,GACHA_SSR_PERCENT=5,GACHA_SR_PERCENT=10,GACHA_SR_CAP=10,GACHA_SSR_CAP=70;
function readGachaPity(raw){
  const result=Object.create(null);
  if(!raw||typeof raw!=='object')return result;
  function readCounts(counts,limited){
    const count=(n,max)=>Number.isSafeInteger(n)?Math.max(0,Math.min(max-1,n)):0;
    const ssrMisses=count(counts.ssrMisses,GACHA_SSR_CAP);
    return {srMisses:Math.min(ssrMisses,count(counts.srMisses,GACHA_SR_CAP)),ssrMisses,
      featuredNext:limited&&counts.featuredNext===true};
  }
  const valid=counts=>!!counts&&typeof counts==='object'&&!Array.isArray(counts);
  if(valid(raw.permanent))result.permanent=readCounts(raw.permanent,false);
  if(valid(raw.limited))result.limited=readCounts(raw.limited,true);
  else{
    // 旧版で開催済みだった限定は「紅の護衛」だけ。その回数を共通枠へ移す。
    const legacy=raw['limited:scarlet-escort'];
    if(valid(legacy))result.limited=readCounts(legacy,true);
  }
  return result;
}
// 学園からの手紙を追加する場合はここへ。id は配布・既読の記録に使うので公開後は変更・再利用しない。
const SCHOOL_MAIL=[
  {id:'apology-bug-2000',date:'2026-12-11',subject:'不具合のお詫び',
    body:'先生へ\n\n協力プレイやガチャなどで、ご迷惑をおかけしました。お詫びとして、2,000コインをお届けします。今後ともよろしくお願いします。\n\n迎撃学園 事務局',
    gift:{kind:'coins',amount:2000}},
  {id:'launch-celebration-3000',date:'2026-12-11',subject:'リリース記念プレゼント',
    body:'先生へ\n\n迎撃学園へようこそ！ リリースを記念して、3,000コインをお届けします。新しい仲間を迎えるときにお役立てください。\n\n迎撃学園 事務局',
    gift:{kind:'coins',amount:3000}},
  {id:'launch-celebration-tickets',date:'2026-12-11',subject:'リリース記念チケット',
    body:'先生へ\n\n迎撃学園のリリースを記念して、限定チケットを10枚お届けします。限定ガチャでお使いください。\n\n迎撃学園 事務局',
    gift:{kind:'limitedTickets',amount:10}},
  {id:'mailbox-open-v074',date:'2026-12-11',subject:'学園の郵便受けを開設しました',
    body:'先生へ\n\n学園からのご連絡や配布のお届け先として、郵便受けを用意しました。新しい手紙が届くと、学園メニューの封筒に件数が表示されます。\n\n迎撃学園 事務局'}
];
// gift は {kind:'points' または 'coins',amount:整数}、もしくは
// {kind:'pieces',student:'CHARS の name',amount:整数}。お知らせだけなら gift は省略。
let schoolMailRead=new Set(),schoolMailClaimed=new Set(),openMailId=null;
function readMailIds(ids){
  return new Set(Array.isArray(ids)?ids.filter(id=>typeof id==='string'&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)):[]);
}
function mailGift(m){
  const g=m.gift;
  return g&&Number.isSafeInteger(g.amount)&&g.amount>0&&g.amount<=999999&&
    (g.kind==='points'||g.kind==='coins'||g.kind==='limitedTickets'||(g.kind==='pieces'&&!!charOf(g.student)))?g:null;
}
function mailGiftName(g){
  return g.kind==='coins'?'コイン':g.kind==='points'?'学園ポイント':g.kind==='limitedTickets'?'限定チケット':displayName(charOf(g.student))+'の専用ピース';
}
const activeSchoolMail=()=>SCHOOL_MAIL.slice().sort((a,b)=>b.date.localeCompare(a.date));
function mailAttention(m){
  return !schoolMailRead.has(m.id)||!!mailGift(m)&&!schoolMailClaimed.has(m.id);
}
function renderMailBadge(){
  const count=activeSchoolMail().filter(mailAttention).length;
  $('mailBadge').hidden=!count;
  $('mailBadge').textContent=count>99?'99+':String(count);
  $('mailHomeHint').textContent=count?`未読・未受取 ${count}件`:'お知らせ・配布アイテム';
}
function renderSchoolMail(){
  const mails=activeSchoolMail(),m=mails.find(m=>m.id===openMailId);
  $('mailIntro').hidden=$('mailList').hidden=!!m;
  $('mailLetter').hidden=!m;
  if(m){
    const gift=mailGift(m),claimed=schoolMailClaimed.has(m.id),btn=$('mailClaim');
    $('mailSubject').textContent=m.subject;
    $('mailMeta').textContent=`迎撃学園 事務局 ／ ${m.date.replaceAll('-','.')}`;
    $('mailBody').textContent=m.body;
    $('mailGift').hidden=!gift;
    $('mailGift').textContent=gift?`添付：${mailGiftName(gift)} ×${numJP(gift.amount)}`:'';
    btn.hidden=!gift;
    btn.disabled=claimed||!gift||(gift.kind==='pieces'&&!owned.includes(gift.student));
    btn.textContent=claimed?'受け取り済み':btn.disabled&&gift?'対象キャラの入手後に受け取れます':'受け取る';
  }else{
    const rows=mails.map(m=>{
      const row=document.createElement('button'),title=document.createElement('strong'),state=document.createElement('span');
      row.type='button';row.className='chip mail-row';row.dataset.attention=String(mailAttention(m));
      title.textContent=m.subject;state.className='mail-state';
      const label=!schoolMailRead.has(m.id)?'未読':'既読';
      const gift=mailGift(m)?(schoolMailClaimed.has(m.id)?' ／ 受け取り済み':' ／ アイテム付き'):'';
      state.textContent=label+gift+' · '+m.date.replaceAll('-','.');
      row.append(title,state);
      row.onclick=()=>{
        openMailId=m.id;
        if(!schoolMailRead.has(m.id)){schoolMailRead.add(m.id);save();}
        $('mailStatus').textContent='';renderMailBadge();renderSchoolMail();$('mailSubject').focus?.();
      };
      return row;
    });
    if(!rows.length){const empty=document.createElement('p');empty.textContent='まだ手紙は届いていません。';rows.push(empty);}
    $('mailList').replaceChildren(...rows);
  }
}
function claimSchoolMail(){
  if(run||N.mode||!$('mailOv').classList.contains('show'))return;
  const m=activeSchoolMail().find(m=>m.id===openMailId),g=m&&mailGift(m);
  if(!g||schoolMailClaimed.has(m.id)||g.kind==='pieces'&&!owned.includes(g.student))return;
  const target=g.kind==='points'?campaignSave:g.kind==='pieces'?limitPieces:null;
  const key=g.kind==='pieces'?g.student:'academyPoints';
  const ticket=g.kind==='limitedTickets';
  const previous=target?(target[key]??0):ticket?limitedTickets:coins;
  const max=g.kind==='coins'?Number.MAX_SAFE_INTEGER:g.kind==='points'?999999:ticket?999:LIMIT_PIECE_MAX;
  if(!Number.isSafeInteger(previous)||previous<0||previous>max-g.amount){
    $('mailStatus').textContent='所持上限を超えるため受け取れません。';return;
  }
  if(target)target[key]=previous+g.amount;else if(ticket)limitedTickets+=g.amount;else coins+=g.amount;
  schoolMailClaimed.add(m.id);
  if(!save(m.id)){
    if(target)target[key]=previous;else if(ticket)limitedTickets=previous;else coins=previous;
    schoolMailClaimed.delete(m.id);
    $('mailStatus').textContent='保存できなかったため受け取れませんでした。別のタブを閉じ、ページを再読み込みしてお試しください。';
    return;
  }
  renderMailBadge();renderSchoolMail();$('mailListBack').focus?.();
  $('mailStatus').textContent=`${mailGiftName(g)} ×${numJP(g.amount)}を受け取りました。`;
}

let gachaPity=readGachaPity();
let skipSortiePick=false;
let controlScheme='stick';
let coins=GACHA_PREVIEW&&!previewEnded()?100000:0,normalTickets=0,limitedTickets=0,owned=[...STARTER],party=['レイン'],promotedStarter=null;
let limitLevels=Object.create(null),limitPieces=Object.create(null),rosterMigrated=false,growthMigrated=false;
try{
  const rawSave=gameStorage.getItem('dd_save');
  const s=JSON.parse(rawSave||'null');
  if(s){
    coins=s.coins??coins;
    normalTickets=campaignAmount(s.normalTickets);
    limitedTickets=campaignAmount(s.limitedTickets);
    const m=migrateRoster(s);
    owned=m.owned;party=m.party;limitLevels=m.ranks;limitPieces=m.pieces;rosterMigrated=m.migrated;
    promotedStarter=validPromotion(s.promotedStarter,owned);
    schoolMailRead=readMailIds(s.schoolMail?.read);
    schoolMailClaimed=readMailIds(s.schoolMail?.claimed);
    gachaPity=readGachaPity(s.gachaPity);
    if(rosterMigrated)try{
      const key='dd_save_pre_unique_roster';
      if(!gameStorage.getItem(key))gameStorage.setItem(key,rawSave);
    }catch{}
    studentBreaks=loadBreaks(s.studentBreaks,owned);breakMaterials=loadBreakMaterials(s.breakMaterials);
    studentLevels=loadStudentLevels(s.studentLevels,owned);
    // 突破の上限を超えたレベルは、上限まで下げる
    for(const id of owned)if(studentLevelOf(studentLevels[id])>levelCapOf(id))studentLevels[id]=levelCapOf(id);
    gearBag=readGears(s.gears);gearEquips=readGearEquips(s.equips,owned,gearBag);equipQuest=readEquipQuest(s.equipQuest);skipSortiePick=s.skipSortiePick===true;controlScheme=s.controlScheme==='drag'?'drag':'stick';
    gearSeq=gearBag.reduce((max,g)=>Math.max(max,g.id),0)+1;
    teacherName=sanitizeTeacherName(s.teacherName);
    for(const id of owned){
      const level=studentLevelOf(studentLevels[id]);
      const xp=s.studentXP?.[id];
      if(level<levelCapOf(id)&&Number.isSafeInteger(xp)&&xp>0)studentXP[id]=Math.min(xp,levelXP(level)-1);
    }
    const legacyXP=campaignAmount(s.campaign?.xpMaterials),legacyRankStock=campaignAmount(s.storyLimitMaterials);
    if(legacyXP||legacyRankStock){
      growthMigrated=true;
      const members=owned.filter(id=>studentLevelOf(studentLevels[id])<levelCapOf(id));
      const total=legacyXP*4;
      for(const [i,id] of members.entries())addStudentXP(id,Math.floor(total/members.length)+Number(i<total%members.length));
      coins+=legacyRankStock*100;
    }
    trainingStamina=readStamina(s.trainingStamina);
    campaignSave=readCampaignSave(s.campaign);
    campaignRatings=readCampaignRatings(s.campaignRatings);
    drillStars=readDrillStars(s.drillStars);
    breakStars=readBreakStars(s.breakStars);
    expBooks=Number.isSafeInteger(Number(s.expBooks))&&Number(s.expBooks)>0?Math.min(9999,Number(s.expBooks)):0;
    const minimumTeacherXP=(campaignSave.cleared-campaignSave.pending.length)*TEACHER_CLEAR_XP;
    teacherXP=Math.max(minimumTeacherXP,campaignAmount(s.teacherXP));
    challengeSave=readChallengeSave(s.challenge);
    if(Array.isArray(s.claimedAchievements))for(const a of ACHIEVEMENTS)
      if(s.claimedAchievements.includes(a.id))claimedAchievements.add(a.id);
    if(Array.isArray(s.claimedChapters))for(const chapter of CAMPAIGN_CHAPTERS)
      if(s.claimedChapters.includes(chapter.id))claimedChapters.add(chapter.id);
    selectedMission=CAMPAIGN[Math.min(campaignSave.cleared,CAMPAIGN.length-1)].id;
    eventCleared=Number.isSafeInteger(s.eventCleared)?Math.max(0,Math.min(EVENT_STAGES.length,s.eventCleared)):0;
  }
}catch(e){}
if(!party.length)party=[owned[0]];
// セーブコードを読み込んだあと、再読み込みまで古い状態で上書きしないようにする
let saveLocked=false;
function save(newMailClaim){
  if(saveLocked)return false;
  try{
    let stored=null;try{stored=JSON.parse(gameStorage.getItem('dd_save')||'null');}catch{}
    // 古いタブからの保存が、別のタブで受け取った配布と受取記録を消さないようにする。
    const priorClaims=readMailIds(stored?.schoolMail?.claimed);
    if(priorClaims.has(newMailClaim)||[...priorClaims].some(id=>!schoolMailClaimed.has(id)))return false;
    for(const id of readMailIds(stored?.schoolMail?.read))schoolMailRead.add(id);
    gameStorage.setItem('dd_save',JSON.stringify({coins,normalTickets,limitedTickets,owned,party,limitLevels,limitPieces,studentLevels,studentXP,studentBreaks,breakMaterials,breakStars,expBooks,gears:gearBag,equips:gearEquips,equipQuest,skipSortiePick,controlScheme,trainingStamina,campaign:campaignSave,eventCleared,campaignRatings,drillStars,teacherXP,teacherName,claimedChapters:[...claimedChapters],claimedAchievements:[...claimedAchievements],challenge:challengeSave,promotedStarter,gachaPity,schoolMail:{read:[...schoolMailRead],claimed:[...schoolMailClaimed]}}));
    return true;
  }catch{return false;}
}
const legacyChapterBonuses=creditCompletedChapters();
const legacyBlade=unlockBladeStudent();
if(rosterMigrated||growthMigrated||legacyChapterBonuses.length||legacyBlade)save();

let promoSelection=null;
function renderPromotion(){
  $('promoStatus').textContent=promotedStarter?`${displayName(charOf(promotedStarter))}はSSRに昇格済み`:'所持：1枚（未使用）';
  $('promoOpen').hidden=!!promotedStarter;
}
function renderPromoPreview(){
  const c=promoSelection&&charOf(promoSelection);
  $('promoApply').disabled=!c||!!promotedStarter;
  if(!c){$('promoPreview').textContent='キャラを選ぶと昇格後の効果が見られます。';return;}
  const level=limitLevels[c.name]||0,lv=studentLevelOf(studentLevels[c.name]);
  $('promoPreview').textContent=`${displayName(c)}：${unitRarity(c,false,level)} → SSR（${level}凸 → 0凸）\n最大HP ${limitHP(c,level,false,lv)} → ${limitHP(c,0,true,lv)}\n基本攻撃 ${shownAttack(c,level,false,lv)} → ${shownAttack(c,0,true,lv)}`;
}
function openPromotion(){
  if(promotedStarter||run||N.mode||!$('trainingOv').classList.contains('show'))return;
  promoSelection=null;
  const list=$('promoChoices');list.replaceChildren();
  for(const name of STARTER){
    if(!owned.includes(name))continue;
    const c=charOf(name),button=document.createElement('button'),label=document.createElement('span');
    button.type='button';button.className='chip';button.setAttribute('aria-pressed','false');
    label.textContent=displayName(c);button.append(skinThumb(c.skin),label);
    button.onclick=()=>{
      promoSelection=name;
      for(const b of list.children){b.className='chip'+(b===button?' sel':'');b.setAttribute('aria-pressed',String(b===button));}
      renderPromoPreview();
    };
    list.appendChild(button);
  }
  renderPromoPreview();
  $('trainingOv').inert=true;$('promoOv').classList.add('show');
  $('promoDialogTitle').focus?.();
}
function closePromotion(){
  $('promoOv').classList.remove('show');$('trainingOv').inert=false;promoSelection=null;
  (promotedStarter?$('trainingTitle'):$('promoOpen')).focus?.();
}
function applyPromotion(){
  if(promotedStarter||!validPromotion(promoSelection,owned)||!$('promoOv').classList.contains('show')||run||N.mode)return;
  promotedStarter=promoSelection;
  delete limitLevels[promotedStarter];
  save();closePromotion();renderMenu();
}
$('promoOpen').onclick=openPromotion;
$('promoCancel').onclick=closePromotion;
$('promoApply').onclick=applyPromotion;
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('promoOv').classList.contains('show')){e.preventDefault();closePromotion();}
});


// 期間限定クエスト：作戦を押したときだけ詳細と出撃ボタンをポップアップで出す
function openEventBrief(){const b=document.querySelector('#eventOv .event-brief');b.classList.add('open');$('eventSortie').focus?.({preventScroll:true});}
function closeEventBrief(){document.querySelector('#eventOv .event-brief')?.classList.remove('open');}
$('eventBriefClose').onclick=()=>{closeEventBrief();$('eventMissions').children[eventSelected%5]?.focus?.({preventScroll:true});};
for(const id of ['eventSortie','eventHost','eventJoin','eventReplayIntro','eventReplayOutro'])$(id).addEventListener('click',closeEventBrief);
$('eventBack').addEventListener('click',closeEventBrief);
