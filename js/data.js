// B카드 자료: 문양 · 족보 · 영웅 · 주문 · 유물 · 적 (멜리스 대륙 세계관)
(function (R) {
const SUIT = ['태양', '잎', '불꽃', '심연'];
const RN = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const LEAD = [['장인 왕 토린', '수석 발명가 핑클', '대왕 발렌티누스 3세'], ['진주 여왕 네리사', '여왕 실바니아', '바람의 현자 아에로스'],
  ['갈기 군주 레오니스', '보석 군주 크리스탈', '대족장 바르카스'], ['가면 군주 모라크', '조수 군주 탈라사', '망령 군주 카론']];
const RACE = ['멜리스인', '실바리', '브론단', '푸카', '아에리', '나이아드', '카르족', '모르나크', '스킬라', '펠루', '잿망령', '니브'];
// 족보: 이름, 칩, 배수, 레벨당 칩, 레벨당 배수, 문장 그림
const HAND = {
  high: ['하이 카드', 5, 1, 10, 1, 'melis'], pair: ['원 페어', 10, 2, 15, 1, 'silvari'], two: ['투 페어', 20, 2, 20, 1, 'brondan'],
  three: ['트리플', 30, 3, 20, 2, 'puka'], straight: ['스트레이트', 30, 4, 30, 3, 'aeri'], flush: ['플러시', 35, 4, 15, 2, 'naiad'],
  full: ['풀 하우스', 40, 4, 25, 2, 'kar'], four: ['포카드', 60, 7, 30, 3, 'mornak'], sf: ['스트레이트 플러시', 100, 8, 40, 4, 'scylla'],
  five: ['파이브 카드', 120, 12, 35, 3, 'pelu'], fhouse: ['플러시 하우스', 140, 14, 40, 4, 'ashwraith'], ffive: ['플러시 파이브', 160, 16, 50, 3, 'niv'] };
const HKEYS = Object.keys(HAND), SECRET = ['five', 'fhouse', 'ffive'];
const EMB = { melis: '태양 문장', silvari: '잎새 문장', brondan: '모루 문장', puka: '톱니 문장', aeri: '깃털 문장', naiad: '파도 문장', kar: '불뿔 문장', mornak: '가면 문장', scylla: '바다뱀 문장', pelu: '사자 문장', ashwraith: '등불 문장', niv: '보석 문장' };
const ENH = { bonus: ['푸른 카드', '칩 +30'], mult: ['붉은 카드', '배수 +4'], wild: ['무지개 카드', '모든 문양으로 침'], glass: ['수정 카드', '배수 ×2, 1/4 확률로 깨짐'],
  steel: ['강철 카드', '손에 들고 있으면 배수 ×1.5'], stone: ['바위 카드', '칩 +50, 숫자와 문양 없음'], gold: ['황금 카드', '전투가 끝날 때 손에 있으면 금화 +3'] };
const ED = { foil: ['은빛', '칩 +50', 2], holo: ['별빛', '배수 +10', 3], poly: ['무지갯빛', '배수 ×1.5', 5] };

const suitM = s => ({ d: `득점한 ${SUIT[s]} 카드마다 배수 +3`, card: (S, c) => S.is(c, s) && { m: 3 } });
const has = (k, o, t) => ({ d: `${HAND[k][0]}가 들어간 족보면 ${t}`, hand: S => S.has(k) && o });
const H = {   // r 등급(1 일반 2 고급 3 희귀 4 전설)
  kyle: { n: '카일', r: 1, d: '배수 +4', hand: () => ({ m: 4 }) },
  rina: { n: '리나', r: 1, ...suitM(0) },
  toby: { n: '토비', r: 1, d: '남은 버리기 1회마다 칩 +30', hand: S => S.G.disc > 0 && { c: 30 * S.G.disc } },
  eirin: { n: '에이린', r: 1, ...suitM(1) },
  silperion: { n: '실페리온', r: 2, d: '득점한 카드에 네 문양이 모두 있으면 배수 ×3', hand: S => S.four() && { x: 3 } },
  lunasil: { n: '루나실', r: 2, d: '손에 남은 Q마다 배수 +13', held: (S, c) => c.r == 12 && { m: 13 } },
  torgrim: { n: '토르그림', r: 1, ...has('pair', { m: 8 }, '배수 +8') },
  baldur: { n: '발두르', r: 1, ...has('three', { m: 12 }, '배수 +12') },
  brunhild: { n: '브룬힐드', r: 2, d: '카드를 3장 이하로 내면 배수 +18', hand: S => S.cards.length <= 3 && { m: 18 } },
  pip: { n: '핍', r: 2, d: j => `상점을 새로고침할 때마다 배수 +2 (지금 +${j.v || 0})`, hand: (S, j) => j.v && { m: j.v }, reroll: (G, j) => { j.v = (j.v || 0) + 2; } },
  cog: { n: '코그', r: 2, d: '득점한 강화 카드마다 칩 +30, 배수 +3', card: (S, c) => c.e && { c: 30, m: 3 } },
  tinker: { n: '팅커', r: 3, d: '전투의 마지막 핸드에서 득점 카드가 한 번 더 발동', rep: S => S.G.hands == 0 ? 1 : 0 },
  ciel: { n: '시엘', r: 1, ...has('straight', { c: 100 }, '칩 +100') },
  aura: { n: '아우라', r: 2, d: j => `스트레이트를 낼 때마다 칩 +20 성장 (지금 +${j.v || 0})`, before: (S, j) => { if (S.has('straight')) { j.v = (j.v || 0) + 20; return 1; } }, hand: (S, j) => j.v && { c: j.v } },
  windrick: { n: '윈드릭', r: 2, d: '득점한 2·3·4·5가 한 번 더 발동', rep: (S, c) => c.r <= 5 && c.e != 'stone' ? 1 : 0 },
  marina_hero: { n: '마리나', r: 1, ...has('two', { m: 10 }, '배수 +10') },
  coral: { n: '코랄', r: 1, d: '전투가 끝날 때마다 금화 +4', end: () => 4 },
  nereus: { n: '네레우스', r: 2, ...has('flush', { x: 2 }, '배수 ×2') },
  drakan: { n: '드라칸', r: 1, ...suitM(2) },
  agni: { n: '아그니', r: 3, d: '득점한 불꽃 카드마다 배수 ×1.25', card: (S, c) => S.is(c, 2) && { x: 1.25 } },
  kargon: { n: '카르곤', r: 2, d: '이번 전투에서 버린 적이 없으면 배수 ×2', hand: S => !S.G.usedDisc && { x: 2 } },
  nox: { n: '녹스', r: 1, ...suitM(3) },
  mirage: { n: '미라지', r: 2, d: '오른쪽에 있는 영웅의 능력을 따라 함', copy: 1 },
  shadow: { n: '쉐도우', r: 3, d: '핸드마다 처음 득점한 J·Q·K의 배수 ×2', card: (S, c) => S.face(c) && S.first == c && { x: 2 } },
  tide: { n: '타이드', r: 1, ...has('flush', { c: 80 }, '칩 +80') },
  nerid: { n: '네리드', r: 1, d: '버리기를 쓸 때마다 금화 +1', disc: G => { G.gold++; return 1; } },
  coralis: { n: '코랄리스', r: 2, d: '손패 +1장', pass: { size: 1 } },
  kairon: { n: '카이런', r: 1, d: '득점한 A·3·5·7·9마다 칩 +30', card: (S, c) => S.num(c) && (c.r == 14 || c.r < 10 && c.r % 2) && { c: 30 } },
  lyra: { n: '리라', r: 1, d: '득점한 2·4·6·8·10마다 배수 +4', card: (S, c) => S.num(c) && c.r <= 10 && c.r % 2 == 0 && { m: 4 } },
  brock: { n: '브록', r: 2, d: '전투마다 핸드 +1회', pass: { hands: 1 } },
  valen: { n: '발렌', r: 3, d: j => `보스를 쓰러뜨릴 때마다 ×0.5 성장 (지금 ×${(1.5 + (j.v || 0)).toFixed(1)})`, hand: (S, j) => ({ x: 1.5 + (j.v || 0) }), boss: (G, j) => { j.v = (j.v || 0) + .5; } },
  silvana: { n: '실바나', r: 2, d: (j, G) => `덱에서 사라진 카드마다 배수 +4 (지금 +${4 * (G ? G.gone : 0)})`, hand: S => S.G.gone && { m: 4 * S.G.gone } },
  draven: { n: '드레이븐', r: 3, d: '손에 남은 K마다 배수 ×1.5', held: (S, c) => c.r == 13 && { x: 1.5 } },
  rubian: { n: '루비안', r: 1, d: '득점한 J·Q·K마다 50% 확률로 금화 +2', card: (S, c) => S.face(c) && S.rnd() < .5 && { g: 2 } },
  sapphire: { n: '사파이어', r: 3, d: (j, G) => `지금까지 쓴 문장마다 ×0.1 (지금 ×${(1 + .1 * (G ? G.embUsed : 0)).toFixed(1)})`, hand: S => S.G.embUsed && { x: 1 + .1 * S.G.embUsed } },
  topaz: { n: '토파즈', r: 2, d: '가진 금화 1개마다 칩 +3', hand: S => S.G.gold > 0 && { c: 3 * S.G.gold } },
  leviathan: { n: '레비아탄', r: 4, d: j => `카드를 20장 버릴 때마다 ×1 성장 (지금 ×${1 + Math.floor((j.v || 0) / 20)}, ${(j.v || 0) % 20}/20장)`, hand: (S, j) => (j.v || 0) >= 20 && { x: 1 + Math.floor(j.v / 20) }, disc: (G, j, n) => { j.v = (j.v || 0) + n; } },
  terragon: { n: '테라곤', r: 4, d: '득점한 카드가 영구히 칩 +10', card: (S, c) => { if (S.real) c.x = (c.x || 0) + 10; return { c: 10 }; } },
  voltar: { n: '볼타르', r: 4, d: '득점한 모든 카드가 한 번 더 발동', rep: () => 1 },
  vortex: { n: '볼텍스', r: 4, d: '손에 남은 카드마다 배수 ×1.2', held: () => ({ x: 1.2 }) },
};
const fixJosa = s => s.replace('트리플가', '트리플이');
for (const k in H) if (typeof H[k].d == 'string') H[k].d = fixJosa(H[k].d);
Object.keys(H).forEach((k, i) => { H[k].race = i < 36 ? Math.floor(i / 3) : -1; });
const COST = [0, 4, 6, 8, 20], RARE = ['', '일반', '고급', '희귀', '전설'];

const conv = s => ({ need: [1, 3], d: `고른 카드 최대 3장을 ${SUIT[s]} 문양으로 바꿈`, fn: (G, t) => t.forEach(c => c.s = s) });
const enh = (e, n) => ({ need: [1, n], d: `고른 카드 ${n > 1 ? '최대 ' + n + '장' : '1장'}을 ${ENH[e][0]}로 바꿈 (${ENH[e][1]})`, fn: (G, t) => t.forEach(c => c.e = e) });
const SP = {
  wall: { cls: 'knight', n: '강철의 성벽', ...enh('steel', 1) },
  split: { cls: 'knight', n: '대지 가르기', need: [1, 2], d: '고른 카드 최대 2장을 덱에서 없앰', fn: (G, t, A) => A.destroy(G, t) },
  ember: { cls: 'mage', n: '불씨 연쇄', ...conv(2) },
  meteor: { cls: 'mage', n: '유성 낙하', ...enh('mult', 2) },
  beast: { cls: 'hunter', n: '야수 부르기', ...conv(1) },
  pierce: { cls: 'hunter', n: '관통 사격', need: [1, 2], d: '고른 카드 최대 2장의 숫자를 1 올림', fn: (G, t) => t.forEach(c => c.r = c.r == 14 ? 2 : c.r + 1) },
  dawn: { cls: 'priest', n: '새벽의 손길', ...enh('bonus', 2) },
  shield: { cls: 'priest', n: '빛의 축복', d: '가진 금화를 두 배로 (최대 +20)', fn: G => { G.gold += Math.max(0, Math.min(20, G.gold)); } },
  judge: { cls: 'paladin', n: '황혼의 심판', ...conv(0) },
  bless: { cls: 'paladin', n: '황금 서약', ...enh('gold', 1) },
  spirit: { cls: 'shaman', n: '정령 소환', d: '무작위 문장을 최대 2장 얻음', fn: (G, t, A) => { for (let i = 0; i < 2 && G.cons.length < G.consMax; i++) G.cons.push({ t: 'emb', id: A.randEmb(G) }); } },
  totem: { cls: 'shaman', n: '무지개 토템', ...enh('wild', 1) },
  clone: { cls: 'rogue', n: '그림자 분신', need: [2, 2], d: '카드 2장을 고르면 왼쪽 카드가 오른쪽 카드와 똑같아짐', fn: (G, t) => { const [a, b] = t; a.r = b.r; a.s = b.s; a.e = b.e; a.x = b.x; } },
  steal: { cls: 'rogue', n: '소매치기', d: '영웅들의 판매 값만큼 금화를 얻음 (최대 30)', fn: (G, t, A) => { G.gold += Math.min(30, G.heroes.reduce((a, j) => a + A.sellPrice(j), 0)); } },
  pact: { cls: 'warlock', n: '어둠의 계약', ...conv(3) },
  curse: { cls: 'warlock', n: '수정 저주', ...enh('glass', 1) },
};
const RELIC = { hourglass: ['시간의 모래시계', '전투마다 핸드 +1회'], banner: ['전장의 깃발', '전투마다 버리기 +1회'], crown: ['군주의 왕관', '영웅 자리 +1'], orb: ['예지의 수정구', '손패 +1장'],
  book: ['주문 책', '소모품 자리 +1'], key: ['황금 열쇠', '새로고침 값 -2'], bag: ['니브의 돈주머니', '이자 한도 5 → 10'], horn: ['풍요의 뿔', '상점 카드 +1장'] };
const PACK = { hero: ['영웅 상자', '영웅 3명 가운데 1명', 6], emblem: ['문장 상자', '문장 3장 가운데 1장', 4], spell: ['주문 상자', '주문 3장 가운데 1장', 4], card: ['카드 상자', '강화 카드 3장 가운데 1장', 4] };
const FOE = [['foe_goblin', '고블린 광부'], ['foe_wolf', '회색 늑대'], ['foe_skel', '해골 병사'], ['foe_bat', '동굴 박쥐'], ['foe_witch', '늪지 마녀'], ['foe_knight', '떠도는 기사'], ['foe_treant', '성난 나무 정령'], ['foe_lizardman', '붉은 비늘 전사'],
  ['foe_wraith', '잿빛 원혼'], ['foe_mummy', '미라 수호병'], ['foe_centaur', '켄타우로스 창병'], ['foe_brute', '오우거 투사'], ['foe_wyvern', '협곡 와이번'], ['foe_dragoon', '흑철 용기사'], ['foe_gemgolem', '수정 골렘'], ['foe_golem', '용암 골렘']];
// 보스: 이름, 설명, 효과 / a = 나오기 시작하는 장
const BOSS = [
  { id: 'boss_oldtree', n: '노목 수호령', d: '잎 카드가 힘을 잃음', a: 1, suit: 1 },
  { id: 'boss_lavagolem', n: '용암 심장 거인', d: '불꽃 카드가 힘을 잃음', a: 1, suit: 2 },
  { id: 'boss_siren', n: '심해 마녀 세이렌', d: '심연 카드가 힘을 잃음', a: 1, suit: 3 },
  { id: 'boss_clockgiant', n: '시계태엽 거인', d: '태양 카드가 힘을 잃음', a: 1, suit: 0 },
  { id: 'boss_spiderqueen', n: '수정 거미 여왕', d: '손패 -1장', a: 1, size: -1 },
  { id: 'boss_hydra', n: '독 히드라', d: '낸 카드 1장마다 금화 -1', a: 1, toll: 1 },
  { id: 'boss_scarecrow', n: '허수아비 군주', d: 'J·Q·K가 힘을 잃음', a: 2, face: 1 },
  { id: 'boss_ymir', n: '서리 거인 이므르', d: '버리기를 쓸 수 없음', a: 2, nodisc: 1 },
  { id: 'boss_basilis', n: '흑요석 사막 추적자 바실리스', d: '카드를 꼭 5장 내야 함', a: 2, five: 1 },
  { id: 'boss_krakenlord', n: '심해 촉수 군주 크라켄로드', d: '핸드 1회뿐, 대신 체력이 낮음', a: 3, one: 1, mul: .5 },
  { id: 'boss_scorpion', n: '모래 폭풍 거신 스코르피온', d: '체력이 아주 많음', a: 3, mul: 1.6 },
  { id: 'villain_omega', n: '공허의 수호자 오메가', d: '핸드를 낼 때마다 손패 2장이 버려짐', a: 3, drop: 2 },
  { id: 'boss_stardragon', n: '공허의 별빛룡', d: '족보의 기본 칩과 배수가 절반', a: 3, half: 1 },
  { id: 'villain_morgan', n: '잿빛 왕 모르간', d: '이번 전투에서 낸 족보를 또 내면 피해 0', a: 4, once: 1 },
  { id: 'villain_acheron_post', n: '탑의 주인 아케론', d: '처음 낸 족보만 피해를 줌', a: 4, same: 1 },
  { id: 'villain_malakar', n: '총괄 조율사 말라카르', d: '핸드마다 영웅 1명이 멈춤, 체력이 많음', a: 99, stun: 1, mul: 1.25 },
];
const DECK = { pact: ['맹약의 덱', '전투마다 버리기 +1회', 'sel_alliance'], horde: ['연맹의 덱', '전투마다 핸드 +1회', 'sel_horde'], isle: ['등대섬 덱', '금화 +10으로 시작', 'bella_auctioneer'] };
const SELL = [['merchant_goldie', '골디'], ['merchant_nix', '닉스'], ['merchant_pips', '핍스'], ['nyaong', '냐옹카']];
const LINE = ['천천히 골라 봐, 다음 적은 더 세거든.', '금화 5개마다 이자가 붙는 건 알고 있지?', '같은 종족 영웅을 모으면 인연이 생겨.', '영웅은 왼쪽부터 차례로 힘을 써.', '문장은 족보를 영원히 강하게 해 주지.', '상자는 열어 봐야 아는 거야.'];
R.BD = { SUIT, RN, LEAD, RACE, HAND, HKEYS, SECRET, EMB, ENH, ED, H, COST, RARE, SP, RELIC, PACK, FOE, BOSS, DECK, SELL, LINE };
})(typeof window != 'undefined' ? window : globalThis);
