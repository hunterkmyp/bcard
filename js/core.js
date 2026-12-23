// B카드 규칙 엔진 (화면과 분리 · Node 에서도 돌아감)
(function (R) {
const D = R.BD, ANTE = [0, 300, 750, 1800, 4200, 9000, 17000, 30000, 48000];
function rnd(G) { G.rs = (G.rs + 0x6D2B79F5) | 0; let t = Math.imul(G.rs ^ G.rs >>> 15, 1 | G.rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const pick = (G, a) => a[Math.floor(rnd(G) * a.length)];
function shuffle(G, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(G) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const chipOf = r => r == 14 ? 11 : r > 10 ? 10 : r;

function newRun(deck, seed) {
  const G = { v: 2, deck, rs: seed == null ? (Math.random() * 2 ** 31) | 0 : seed, ante: 1, bi: 0, gold: 4 + (deck == 'isle' ? 10 : 0), uid: 1, cards: [], draw: [], hand: [], heroes: [], cons: [], relics: [], lv: {}, played: {}, consMax: 2,
    gone: 0, embUsed: 0, total: 0, best: 0, bestHand: '', phase: 'blind', bossSeen: [], score: 0, hands: 0, disc: 0, reward: null, win: false, relicDone: 0 };
  D.HKEYS.forEach(k => { G.lv[k] = 1; G.played[k] = 0; });
  for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) G.cards.push({ i: G.uid++, r, s, e: '' });
  setAnte(G); return G;
}
const relic = (G, k) => G.relics.includes(k);
const pass = (G, k) => G.heroes.reduce((a, j) => a + ((D.H[j.id].pass || {})[k] || 0), 0);
const heroMax = G => 5 + (relic(G, 'crown') ? 1 : 0);
const handSize = G => 8 + pass(G, 'size') + (relic(G, 'orb') ? 1 : 0) + (G.phase == 'play' && boss(G) && boss(G).size || 0);
const maxHands = G => 4 + pass(G, 'hands') + (G.deck == 'horde' ? 1 : 0) + (relic(G, 'hourglass') ? 1 : 0);
const maxDisc = G => 3 + pass(G, 'disc') + (G.deck == 'pact' ? 1 : 0) + (relic(G, 'banner') ? 1 : 0);
const boss = G => G.bi == 2 ? D.BOSS[G.boss] : null;
function setAnte(G) {
  const last = G.ante % 8 == 0; let c = D.BOSS.map((b, i) => i).filter(i => last ? D.BOSS[i].a == 99 : D.BOSS[i].a <= G.ante);
  const f = c.filter(i => !G.bossSeen.includes(i)); if (f.length) c = f; else G.bossSeen = [];
  G.boss = pick(G, c); G.bossSeen.push(G.boss);
  const lim = Math.min(D.FOE.length, 5 + G.ante * 2), f0 = Math.max(0, lim - 9), a = shuffle(G, [...Array(lim - f0).keys()]); G.foes = [f0 + a[0], f0 + a[1]];
}
function targetOf(G, bi) {
  const base = G.ante <= 8 ? ANTE[G.ante] : ANTE[8] * Math.pow(1.7 + .12 * (G.ante - 9), G.ante - 8), b = D.BOSS[G.boss];
  const t = base * (bi == 0 ? 1 : bi == 1 ? 1.5 : 2 * (b.mul || 1)); const u = Math.pow(10, Math.max(1, Math.floor(Math.log10(t)) - 1)); return Math.round(t / u) * u;
}
const target = G => targetOf(G, G.bi);
const foeOf = (G, bi) => bi == 2 ? [D.BOSS[G.boss].id, D.BOSS[G.boss].n] : D.FOE[G.foes[bi]];

function startBlind(G) {
  G.phase = 'play'; G.score = 0; G.usedDisc = 0; G.usedHands = []; G.stun = -1; G.hand = []; G.draw = shuffle(G, G.cards);
  const b = boss(G) || {}; G.hands = b.one ? 1 : maxHands(G); G.disc = b.nodisc ? 0 : maxDisc(G);
  G.seenHeroes = null; stun(G); fill(G);
}
function stun(G) { const b = boss(G); G.stun = b && b.stun && G.heroes.length ? Math.floor(rnd(G) * G.heroes.length) : -1; }
function fill(G) { const n = handSize(G), got = []; while (G.hand.length < n && G.draw.length) { const c = G.draw.pop(); G.hand.push(c); got.push(c.i); } return got; }
const debuffed = (G, c) => { const b = G.phase == 'play' && boss(G); return !!b && (b.suit != null && c.e != 'stone' && (c.s == b.suit || c.e == 'wild') || b.face && c.e != 'stone' && c.r > 10 && c.r < 14) || false; };

function evalHand(cards) {
  const st = cards.filter(c => c.e == 'stone'), cs = cards.filter(c => c.e != 'stone'), by = {};
  cs.forEach(c => (by[c.r] = by[c.r] || []).push(c));
  const g = Object.values(by).sort((a, b) => b.length - a.length || b[0].r - a[0].r), n = g.map(x => x.length);
  let flush = false, straight = false;
  if (cs.length == 5) {
    flush = [0, 1, 2, 3].some(s => cs.every(c => c.s == s || c.e == 'wild'));
    if (n[0] == 1) { const v = cs.map(c => c.r).sort((a, b) => a - b); straight = v[4] - v[0] == 4 || v.join() == '2,3,4,5,14'; }
  }
  let k = 'high', sc = [];
  if (n[0] == 5) { k = flush ? 'ffive' : 'five'; sc = cs; }
  else if (flush && n[0] == 3 && n[1] == 2) { k = 'fhouse'; sc = cs; }
  else if (flush && straight) { k = 'sf'; sc = cs; }
  else if (n[0] == 4) { k = 'four'; sc = g[0]; }
  else if (n[0] == 3 && n[1] == 2) { k = 'full'; sc = cs; }
  else if (flush) { k = 'flush'; sc = cs; } else if (straight) { k = 'straight'; sc = cs; }
  else if (n[0] == 3) { k = 'three'; sc = g[0]; } else if (n[0] == 2 && n[1] == 2) { k = 'two'; sc = [...g[0], ...g[1]]; }
  else if (n[0] == 2) { k = 'pair'; sc = g[0]; } else if (cs.length) sc = [g[0][0]];
  const has = { pair: n[0] >= 2, two: n[0] >= 2 && n[1] >= 2, three: n[0] >= 3, straight, flush, four: n[0] >= 4, high: true, full: n[0] == 3 && n[1] == 2 };
  return { k, score: cards.filter(c => sc.includes(c) || st.includes(c)), has };
}
const baseOf = (G, k) => { const h = D.HAND[k], l = G.lv[k] - 1; let c = h[1] + h[3] * l, m = h[2] + h[4] * l; if (boss(G) && boss(G).half && G.phase == 'play') { c = Math.max(1, Math.floor(c / 2)); m = Math.max(1, Math.floor(m / 2)); } return [c, m]; };
function bonds(G) {     // 인연: 같은 종족 2명 배수 +8, 3명 배수 ×2
  const n = {}; G.heroes.forEach(j => { const r = D.H[j.id].race; if (r >= 0) (n[r] = n[r] || new Set()).add(j.id); });
  return Object.entries(n).filter(e => e[1].size > 1).map(e => ({ race: +e[0], n: e[1].size }));
}
function resolve(G, i) { let k = i, t = 0; while (G.heroes[k] && D.H[G.heroes[k].id].copy && t++ < 9) k++; return G.heroes[k] && !D.H[G.heroes[k].id].copy ? G.heroes[k] : null; }

function score(G, cards, isReal) {
  const real = !!isReal, ev = evalHand(cards), [bc, bm] = baseOf(G, ev.k), steps = [], b = boss(G) || {};
  const S = { G, cards, k: ev.k, chips: bc, mult: bm, real, gold: 0, first: null, broke: [],
    is: (c, s) => c.e != 'stone' && (c.s == s || c.e == 'wild'), num: c => c.e != 'stone', face: c => c.e != 'stone' && c.r > 10 && c.r < 14, has: k => !!ev.has[k], rnd: () => isReal ? rnd(G) : 1,
    four: () => { const live = ev.score.filter(c => c.e != 'stone' && !debuffed(G, c)); const go = (s, used) => s == 4 || live.some((c, i) => !(used >> i & 1) && (c.s == s || c.e == 'wild') && go(s + 1, used | 1 << i)); return go(0, 0); } };
  const zero = b.once && G.usedHands.includes(ev.k) || b.same && G.usedHands.length && G.usedHands[0] != ev.k;
  const ap = (o, src) => { if (!o) return; if (o.c) S.chips += o.c; if (o.m) S.mult += o.m; if (o.x) S.mult *= o.x; if (o.g) { S.gold += o.g; if (isReal) G.gold += o.g; } S.mult = Math.round(S.mult * 100) / 100; steps.push({ ...src, o, chips: S.chips, mult: S.mult }); };
  const each = f => G.heroes.forEach((j, i) => { if (i == G.stun) return; const t = resolve(G, i); if (t) f(D.H[t.id], t, i); });
  if (isReal) G.heroes.forEach((j, i) => { const h = D.H[j.id]; if (i != G.stun && h.before && h.before(S, j)) steps.push({ hero: i, up: 1, chips: S.chips, mult: S.mult }); });
  S.first = ev.score.find(c => S.face(c) && !debuffed(G, c));
  for (const c of ev.score) {
    if (debuffed(G, c)) { steps.push({ card: c.i, dead: 1, chips: S.chips, mult: S.mult }); continue; }
    let rep = 1; const who = []; each((h, j, i) => { const r = h.rep ? h.rep(S, c) : 0; if (r) { rep += r; who.push(i); } });
    for (let t = 0; t < rep; t++) {
      if (t) steps.push({ hero: who[t - 1], again: 1, chips: S.chips, mult: S.mult });
      ap({ c: (c.e == 'stone' ? 50 : chipOf(c.r)) + (c.x || 0) + (c.e == 'bonus' ? 30 : 0), m: c.e == 'mult' ? 4 : 0, x: c.e == 'glass' ? 2 : 0 }, { card: c.i });
      each((h, j, i) => h.card && ap(h.card(S, c, j), { hero: i, on: c.i }));
    }
    if (isReal && c.e == 'glass' && rnd(G) < .25) S.broke.push(c);
  }
  for (const c of G.hand) {
    if (cards.includes(c) || debuffed(G, c)) continue;
    if (c.e == 'steel') ap({ x: 1.5 }, { card: c.i });
    if (c.e != 'stone') each((h, j, i) => h.held && ap(h.held(S, c, j), { hero: i, on: c.i }));
  }
  G.heroes.forEach((j, i) => {
    if (i == G.stun) return; if (j.ed == 'foil') ap({ c: 50 }, { hero: i }); if (j.ed == 'holo') ap({ m: 10 }, { hero: i });
    const t = resolve(G, i); if (t && D.H[t.id].hand) ap(D.H[t.id].hand(S, t), { hero: i }); if (j.ed == 'poly') ap({ x: 1.5 }, { hero: i });
  });
  bonds(G).forEach(q => ap(q.n == 2 ? { m: 8 } : { x: 2 }, { bond: q.race }));
  return { k: ev.k, base: [bc, bm], score: ev.score.map(c => c.i), steps, chips: S.chips, mult: S.mult, total: zero ? 0 : Math.floor(S.chips * S.mult), zero, broke: S.broke, gold: S.gold };
}
function canPlay(G, cards) {
  if (G.phase != 'play' || G.hands < 1 || !cards.length || cards.length > 5) return false; const b = boss(G);
  return !(b && b.five && cards.length < 5 && G.hand.length >= 5);
}
function play(G, ids) {
  const cards = G.hand.filter(c => ids.includes(c.i)); if (!canPlay(G, cards)) return null;
  G.hands--; const b = boss(G) || {}; if (b.toll) G.gold = Math.max(0, G.gold - cards.length);
  const r = score(G, cards, true); G.usedHands.push(r.k); G.played[r.k]++;
  G.score += r.total; G.total += r.total; if (r.total > G.best) { G.best = r.total; G.bestHand = r.k; }
  G.hand = G.hand.filter(c => !cards.includes(c)); if (r.broke.length) destroy(G, r.broke);
  r.dropped = []; r.win = G.score >= target(G);
  if (r.win) winBlind(G);
  else {
    if (b.drop && G.hands > 0) for (let i = 0; i < b.drop && G.hand.length; i++) { const c = pick(G, G.hand); G.hand.splice(G.hand.indexOf(c), 1); r.dropped.push(c.i); }
    if (G.hands > 0) { fill(G); stun(G); } check(G);
  }
  r.lose = G.phase == 'over'; return r;
}
function check(G) { if (G.hands < 1 || !G.hand.length && !G.draw.length) G.phase = 'over'; }
function discard(G, ids) {
  const cards = G.hand.filter(c => ids.includes(c.i)); if (G.phase != 'play' || G.disc < 1 || !cards.length || cards.length > 5) return false;
  G.disc--; G.usedDisc++; G.hand = G.hand.filter(c => !cards.includes(c)); G.heroes.forEach(j => { const h = D.H[j.id]; if (h.disc) h.disc(G, j, cards.length); }); fill(G); check(G); return true;
}
function winBlind(G) {
  const last = G.bi == 2, rows = [[last ? '보스 처치' : '적 처치', last ? (G.ante % 8 ? 5 : 8) : 3 + G.bi]];
  if (G.hands) rows.push([`남은 핸드 ${G.hands}회`, G.hands]);
  const au = G.hand.filter(c => c.e == 'gold' && !debuffed(G, c)).length; if (au) rows.push([`황금 카드 ${au}장`, au * 3]);
  G.heroes.forEach((j, i) => { const t = resolve(G, i), h = t && D.H[t.id]; if (h && h.end) rows.push([D.H[j.id].n, h.end(G, t)]); });
  const it = Math.min(relic(G, 'bag') ? 10 : 5, Math.floor(G.gold / 5)); if (it) rows.push(['이자', it]);
  if (last) G.heroes.forEach(j => { const h = D.H[j.id]; if (h.boss) h.boss(G, j); });
  G.reward = rows; G.hand = []; G.draw = []; G.stun = -1; G.phase = 'reward';
  if (last && G.ante == 8 && !G.win) { G.win = true; G.justWon = true; }
}
function collect(G) { G.gold += G.reward.reduce((a, r) => a + r[1], 0); G.reward = null; next(G); openShop(G); }
function next(G) { if (++G.bi > 2) { G.bi = 0; G.ante++; setAnte(G); } }

// ---- 상점 ----
function randEmb(G) { return pick(G, D.HKEYS.filter(k => !D.SECRET.includes(k) || G.played[k])); }
function randHero(G, not = [], leg) {
  const own = G.heroes.map(j => j.id).concat(not), x = rnd(G), r = leg && x < .06 ? 4 : x < .62 ? 1 : x < .92 ? 2 : 3;
  let a = Object.keys(D.H).filter(k => D.H[k].r == r && !own.includes(k)); if (!a.length) a = Object.keys(D.H).filter(k => D.H[k].r < 4 && !own.includes(k)); if (!a.length) a = ['kyle'];
  const id = pick(G, a), y = rnd(G), ed = y < .015 ? 'poly' : y < .045 ? 'holo' : y < .09 ? 'foil' : ''; return { t: 'hero', id, ed, cost: D.COST[D.H[id].r] + (ed ? D.ED[ed][2] : 0) };
}
function randCard(G) { const c = { r: 2 + Math.floor(rnd(G) * 13), s: Math.floor(rnd(G) * 4), e: pick(G, ['bonus', 'mult', 'wild', 'glass', 'steel', 'stone', 'gold']) }; return { t: 'card', c }; }
function genCards(G) {
  const out = [], ids = []; for (let i = 0; i < 2 + (relic(G, 'horn') ? 1 : 0); i++) {
    const x = rnd(G); if (x < .66 || G.freeHero && !i) { const h = randHero(G, ids); if (G.freeHero && !i) { h.cost = 0; G.freeHero = 0; } ids.push(h.id); out.push(h); }
    else if (x < .84) out.push({ t: 'emb', id: randEmb(G), cost: 3 }); else out.push({ t: 'spell', id: pick(G, Object.keys(D.SP)), cost: 3 });
  } return out;
}
function openShop(G) {
  G.phase = 'shop'; const p = shuffle(G, ['hero', 'hero', 'emblem', 'emblem', 'spell', 'spell', 'card']);
  const rl = Object.keys(D.RELIC).filter(k => !relic(G, k));
  if (G.relicAnte != G.ante) { G.relicAnte = G.ante; G.relicOffer = rl.length ? pick(G, rl) : null; }
  G.shop = { cards: genCards(G), packs: [p[0], p.find(q => q != p[0])].map(k => ({ t: 'pack', id: k, cost: D.PACK[k][2] })), rr: 5, who: Math.floor(rnd(G) * D.SELL.length), line: Math.floor(rnd(G) * D.LINE.length) };
}
const rrCost = G => Math.max(1, G.shop.rr - (relic(G, 'key') ? 2 : 0));
function reroll(G) { const c = rrCost(G); if (G.phase != 'shop' || G.gold < c) return false; G.gold -= c; G.shop.rr++; G.shop.cards = genCards(G); G.heroes.forEach(j => { const h = D.H[j.id]; if (h.reroll) h.reroll(G, j); }); return true; }
const sellPrice = j => Math.max(1, Math.floor((D.COST[D.H[j.id].r] + (j.ed ? D.ED[j.ed][2] : 0)) / 2));
function room(G, it) { return it.t == 'hero' ? G.heroes.length < heroMax(G) ? '' : '영웅 자리가 가득 찼습니다' : it.t == 'emb' || it.t == 'spell' ? G.cons.length < G.consMax ? '' : '소모품 자리가 가득 찼습니다' : ''; }
function take(G, it) {
  if (it.t == 'hero') G.heroes.push({ id: it.id, ed: it.ed || '' }); else if (it.t == 'card') G.cards.push({ i: G.uid++, ...it.c }); else G.cons.push({ t: it.t, id: it.id });
}
function buy(G, kind, i) {      // 문제가 있으면 이유를 돌려줌
  if (G.phase != 'shop') return '지금은 살 수 없습니다';
  if (kind == 'relic') { if (!G.relicOffer) return '없음'; if (G.gold < 10) return '금화가 모자랍니다'; G.gold -= 10; G.relics.push(G.relicOffer); if (G.relicOffer == 'book') G.consMax++; if (G.relicOffer == 'horn') { const x = randHero(G, G.shop.cards.map(c => c && c.id)); G.shop.cards.push(x); } G.relicOffer = null; return ''; }
  const a = kind == 'pack' ? G.shop.packs : G.shop.cards, it = a[i]; if (!it) return '없음'; if (G.gold < it.cost) return '금화가 모자랍니다';
  if (kind != 'pack') { const w = room(G, it); if (w) return w; }
  G.gold -= it.cost; a[i] = null; if (kind == 'pack') openPack(G, it.id); else take(G, it); return '';
}
function openPack(G, k) {
  const items = [], ids = []; for (let n = 0; items.length < 3 && n < 60; n++) {
    const x = k == 'hero' ? randHero(G, ids, true) : k == 'emblem' ? { t: 'emb', id: randEmb(G) } : k == 'spell' ? { t: 'spell', id: pick(G, Object.keys(D.SP)) } : randCard(G);
    if (x.id && ids.includes(x.id)) continue; ids.push(x.id); items.push(x);
  } G.pack = { k, items }; G.phase = 'pack';
}
function choose(G, i) { const it = G.pack.items[i]; if (it.t == 'emb') levelUp(G, it.id); else { const w = room(G, it); if (w) return w; take(G, it); } G.pack = null; G.phase = 'shop'; return ''; }
function skipPack(G) { G.pack = null; G.phase = 'shop'; }
function leaveShop(G) { G.shop = null; G.phase = 'blind'; }
function sellHero(G, i) { const j = G.heroes[i]; if (!j) return 0; const p = sellPrice(j); G.gold += p; G.heroes.splice(i, 1); if (G.stun == i) G.stun = -1; else if (G.stun > i) G.stun--; return p; }
function sellCons(G, i) { G.cons.splice(i, 1); G.gold++; return 1; }
function moveHero(G, i, j) { const [h] = G.heroes.splice(i, 1); G.heroes.splice(j, 0, h); if (G.stun == i) G.stun = j; else if (G.stun > i && G.stun <= j) G.stun--; else if (G.stun < i && G.stun >= j && G.stun >= 0) G.stun++; }
function levelUp(G, k) { G.lv[k]++; G.embUsed++; }
function destroy(G, cs) { const s = new Set(cs.map(c => c.i)); G.cards = G.cards.filter(c => !s.has(c.i)); G.hand = G.hand.filter(c => !s.has(c.i)); G.draw = G.draw.filter(c => !s.has(c.i)); G.gone += cs.length; }
function useCons(G, i, ids) {
  const it = G.cons[i]; if (!it) return '없음'; if (it.t == 'emb') { G.cons.splice(i, 1); levelUp(G, it.id); return ''; }
  const sp = D.SP[it.id], t = G.hand.filter(c => ids.includes(c.i));
  if (sp.need) { if (G.phase != 'play') return '전투 중에 카드를 골라 쓰는 주문입니다'; if (t.length < sp.need[0] || t.length > sp.need[1]) return sp.need[0] == sp.need[1] ? `카드를 ${sp.need[0]}장 고르세요` : `카드를 ${sp.need[0]}~${sp.need[1]}장 고르세요`; }
  G.cons.splice(i, 1); sp.fn(G, t, API); if (G.phase == 'play') { if (!G.hand.length) fill(G); check(G); } return '';
}
function skipBlind(G) {
  if (G.phase != 'blind' || G.bi > 1) return null; const x = Math.floor(rnd(G) * 4); let m;
  if (x == 0) { G.gold += 8; m = '금화 8개를 주웠습니다'; } else if (x == 1) { const k = randEmb(G); levelUp(G, k); m = `${D.HAND[k][0]} 레벨이 올랐습니다`; }
  else if (x == 2 && G.cons.length < G.consMax) { const k = pick(G, Object.keys(D.SP)); G.cons.push({ t: 'spell', id: k }); m = `주문 「${D.SP[k].n}」을 얻었습니다`; }
  else { G.freeHero = 1; m = '다음 상점의 첫 영웅이 공짜입니다'; } next(G); return m;
}
const API = { newRun, targetOf, target, foeOf, boss, startBlind, evalHand, score, canPlay, play, discard, collect, reroll, rrCost, buy, choose, skipPack, leaveShop, sellHero, sellCons, moveHero, sellPrice, useCons, skipBlind, heroMax, handSize, maxHands, maxDisc, debuffed, bonds, baseOf, destroy, randEmb, relic, chipOf, room };
R.BC = API;
})(typeof window != 'undefined' ? window : globalThis);
