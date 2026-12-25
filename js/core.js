// B카드 규칙 엔진 (화면과 분리 · Node 에서도 돌아감)
(function (R) {
const D = R.BD, ANTE = [[0, 300, 800, 2000, 5000, 11000, 20000, 35000, 50000], [0, 300, 900, 2600, 8000, 18000, 34000, 58000, 90000], [0, 300, 1000, 3200, 9000, 25000, 50000, 90000, 150000]];
function rnd(G) { G.rs = (G.rs + 0x6D2B79F5) | 0; let t = Math.imul(G.rs ^ G.rs >>> 15, 1 | G.rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const pick = (G, a) => a[Math.floor(rnd(G) * a.length)];
function shuffle(G, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(G) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function weigh(G, o) { const e = Object.entries(o).filter(x => x[1] > 0); let t = rnd(G) * e.reduce((a, x) => a + x[1], 0); for (const [k, w] of e) if ((t -= w) < 0) return k; return e[0][0]; }
const chipOf = r => r == 14 ? 11 : r > 10 ? 10 : r;
const hash = s => { let h = 2166136261; for (const c of String(s).toUpperCase()) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };
const SEEDCH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', mkSeed = () => Array.from({ length: 8 }, () => SEEDCH[Math.floor(Math.random() * 32)]).join('');

// ---- 새 모험 ----
const BASE = () => ({ v: 3, stake: 1, ch: null, mod: {}, tags: [], offer: [], skips: 0, spUsed: 0, ocUsed: 0, embKinds: [], lastC: null, fd: [], anteCards: [], rel: [], queue: [], notes: [], nHands: 0, thrift: 0, infl: 0, juggle: 0 });
function newRun(deck, seed, o = {}) {
  const text = typeof seed == 'string' && seed ? seed.toUpperCase() : null, sd = text || mkSeed();
  const G = { ...BASE(), deck, seed: sd, custom: !!text, day: o.day || 0, rs: typeof seed == 'number' ? seed : hash(sd), ante: 1, bi: 0, gold: 4, uid: 1, cards: [], draw: [], hand: [], heroes: [], cons: [], relics: [], lv: {}, played: {},
    gone: 0, embUsed: 0, total: 0, best: 0, bestHand: '', phase: 'blind', bossSeen: [], score: 0, hands: 0, disc: 0, reward: null, win: false, stake: o.stake || 1, ch: o.ch == null ? null : o.ch };
  if (G.ch != null) { G.deck = 'plainest'; G.mod = JSON.parse(JSON.stringify(D.CHAL[G.ch][2])); }
  D.HKEYS.forEach(k => { G.lv[k] = 1; G.played[k] = 0; });
  for (let s = 0; s < 4; s++) for (let r = 2; r <= 14; r++) G.cards.push({ i: G.uid++, r, s, e: '' });
  const face = c => c.r > 10 && c.r < 14, md = G.mod.deck;
  if (deck == 'isle') G.gold += 10; if (deck == 'spell') { G.relics.push('book'); G.cons.push({ t: 'spell', id: 'echo' }, { t: 'spell', id: 'echo' }); } if (deck == 'star') G.relics.push('lens'); if (deck == 'ghost') G.cons.push({ t: 'occ', id: 'hex' });
  if (deck == 'plain' && G.ch == null || md == 'noface') G.cards = G.cards.filter(c => !face(c)); if (deck == 'twin') G.cards.forEach(c => c.s = c.s < 2 ? 1 : 2); if (deck == 'fate') G.relics.push('quill', 'compass', 'horn'); if (deck == 'chaos') G.cards.forEach(c => { c.r = 2 + Math.floor(rnd(G) * 13); c.s = Math.floor(rnd(G) * 4); });
  if (md == 'stoneface') G.cards.forEach(c => { if (face(c)) c.e = 'stone'; }); if (md == 'glass') G.cards.forEach(c => c.e = 'glass'); if (md == 'redseal') G.cards.forEach(c => c.seal = 'red');
  if (G.mod.gold) G.gold = G.mod.gold; (G.mod.h || []).forEach(id => G.heroes.push(G.mod.loose ? { id, ed: '' } : { id, ed: '', et: 1 }));
  setAnte(G); return G;
}
function load(G) {        // 저장된 판 되살리기: 옛 판 채우기 + 손패와 덱의 카드를 같은 것으로 다시 연결
  if (!G || !(G.v >= 2)) return null; const b = BASE(); for (const k in b) if (G[k] === undefined) G[k] = b[k];
  if (G.v == 2) { G.v = 3; G.seed = ''; if (G.relicOffer) G.rel = [G.relicOffer]; delete G.consMax; if (G.freeHero) G.tags.push('fine'); G.offer = [randTag(G), randTag(G)]; if (G.shop) { G.shop.cards.concat(G.shop.packs).forEach(it => { if (it) it.base = it.cost; }); reprice(G); } if (G.pack) { G.pack.n = 1; G.pack.back = 'shop'; } }
  const m = new Map(G.cards.map(c => [c.i, c])); G.hand = G.hand.map(c => m.get(c.i)).filter(Boolean); G.draw = G.draw.map(c => m.get(c.i)).filter(Boolean); return G;
}
// ---- 셈 ----
const relic = (G, k) => G.relics.includes(k), rel2 = (G, k) => (relic(G, k) ? 1 : 0) + (relic(G, k + '2') ? 1 : 0);
const alive = j => !j.gone && j.pe !== 0, any = (G, f) => G.heroes.some(j => alive(j) && D.H[j.id][f]), countF = (G, f) => G.heroes.filter(j => alive(j) && D.H[j.id][f]).length;
const pass = (G, k) => G.heroes.reduce((a, j) => { const h = D.H[j.id]; return !alive(j) ? a : a + ((h.pass || (h.pf ? h.pf(j) : {}))[k] || 0); }, 0);
const heroMax = G => (G.mod.ban || []).includes('hero') ? 0 : Math.max(0, 5 + rel2(G, 'crown') + (G.deck == 'mask' ? 1 : G.deck == 'prism' ? -1 : 0) + (G.mod.heroMax || 0) + G.heroes.filter(j => j.ed == 'nega').length);
const consMax = G => 2 + (relic(G, 'book') ? 1 : 0) - (G.deck == 'star' ? 1 : 0);
const handSize = G => Math.max(1, 8 + pass(G, 'size') + rel2(G, 'orb') + (G.deck == 'prism' ? 2 : 0) + (G.mod.size || 0) - (G.mod.tax ? Math.max(0, Math.floor(G.gold / 5)) : 0) + (G.phase == 'play' ? (bf(G).size || 0) + (G.jug || 0) : 0));
const maxHands = G => Math.max(1, 4 + pass(G, 'hands') + rel2(G, 'hourglass') + (G.deck == 'horde' ? 1 : G.deck == 'mask' ? -1 : 0) + (G.mod.hands || 0));
const maxDisc = G => any(G, 'nodisc') ? 0 : Math.max(0, 3 + pass(G, 'disc') + rel2(G, 'banner') + (G.deck == 'pact' ? 1 : 0) - (G.stake >= 5 ? 1 : 0) + (G.mod.disc || 0));
const boss = G => G.bi == 2 ? D.BOSS[G.boss] : null;
const bf = G => G.bi != 2 || G.phase != 'play' || G.bossOff || any(G, 'chicot') ? {} : D.BOSS[G.boss];     // 지금 살아 있는 보스 능력
const chance = (G, n, d) => rnd(G) < n * 2 ** countF(G, 'luck') / d;
const opts = G => ({ four: any(G, 'four'), short: any(G, 'short'), smear: any(G, 'smear'), splash: any(G, 'splash') });
const interest = G => G.deck == 'gold' || G.mod.noInt ? 0 : Math.max(0, Math.min(relic(G, 'bag2') ? 20 : relic(G, 'bag') ? 10 : 5, Math.floor(G.gold / 5))) * (1 + countF(G, 'moon'));
const canPay = (G, c) => c <= 0 || G.gold - c >= (any(G, 'debt') ? -20 : 0);

function pickBoss(G) {
  const last = G.ante % 8 == 0; let c = D.BOSS.map((b, i) => i).filter(i => (last ? D.BOSS[i].a == 99 : D.BOSS[i].a <= G.ante) && !(D.BOSS[i].leaf && banned(G, 'hero')));
  const f = c.filter(i => !G.bossSeen.includes(i)); if (f.length) c = f; else G.bossSeen = G.bossSeen.filter(i => !c.includes(i)); const d = c.filter(i => i != G.boss); G.boss = pick(G, d.length ? d : c); G.bossSeen.push(G.boss);
}
const randTag = G => pick(G, Object.keys(D.TAG).filter(k => !(G.mod.ban || []).some(b => ({ hero: ['fine', 'rare', 'nega', 'foil', 'holo', 'poly', 'phero', 'duo'], emb: ['pemb'], spell: ['pspell'] })[b].includes(k)) && !(G.ante < 2 && ['nega', 'pemb', 'pocc', 'handy', 'thrift', 'duo', 'orbit', 'relic'].includes(k))));
function setAnte(G) {
  G.boss = -1; pickBoss(G); G.anteCards = []; G.swapped = 0; G.offer = [randTag(G), randTag(G)];
  const lim = Math.min(D.FOE.length, 5 + G.ante * 2), f0 = Math.max(0, lim - 9), a = shuffle(G, [...Array(lim - f0).keys()]); G.foes = [f0 + a[0], f0 + a[1]];
}
function targetOf(G, bi) {
  const T = ANTE[G.stake >= 6 ? 2 : G.stake >= 3 ? 1 : 0], b = D.BOSS[G.boss], base = G.ante < 1 ? 100 : G.ante <= 8 ? T[G.ante] : T[8] * Math.pow(1.7 + .12 * (G.ante - 9), G.ante - 8);
  const t = base * (bi == 0 ? 1 : bi == 1 ? 1.5 : 2 * (G.bossOff || any(G, 'chicot') ? 1 : b.mul || 1)) * (G.deck == 'storm' ? 2 : 1) * (G.mod.tgt || 1); const u = Math.pow(10, Math.max(1, Math.floor(Math.log10(t)) - 1)); return Math.round(t / u) * u;
}
const target = G => targetOf(G, G.bi), foeOf = (G, bi) => bi == 2 ? [D.BOSS[G.boss].id, D.BOSS[G.boss].n] : D.FOE[G.foes[bi]];

// ---- 전투 시작 · 뽑기 ----
const note = (G, s) => { if (s) G.notes.push(s); };
function sweep(G) { const st = G.heroes[G.stun]; G.heroes = G.heroes.filter(j => { if (j.gone) note(G, `${D.H[j.id].n}: ${j.gone}`); return !j.gone; }); G.stun = st ? G.heroes.indexOf(st) : -1; }
function run(G, hook, ...a) { G.heroes.slice().forEach(j => { const h = D.H[j.id]; if (alive(j) && h[hook]) h[hook](G, j, ...a); }); sweep(G); }
function startBlind(G) {
  G.phase = 'play'; G.score = 0; G.usedDisc = 0; G.usedHands = []; G.stun = -1; G.hand = []; G.draw = []; G.fd = []; G.bossOff = 0; G.soldIn = 0; G.force = 0; G.hide = 0; G.jug = 0;
  G.tags = G.tags.filter(t => t != 'juggle' || (G.jug += 3, 0));
  run(G, 'start', API); const b = bf(G); G.draw = shuffle(G, G.cards); G.hands = b.one ? 1 : maxHands(G); G.disc = b.nodisc ? 0 : maxDisc(G);
  if (b.acorn && G.heroes.length) { G.heroes = shuffle(G, G.heroes); G.hide = 1; }
  stun(G); fill(G); run(G, 'first', API); force(G);
}
function stun(G) { G.stun = bf(G).stun && G.heroes.length ? Math.floor(rnd(G) * G.heroes.length) : -1; }
function force(G) { if (!bf(G).bell) { G.force = 0; return; } if (!G.hand.some(c => c.i == G.force) && G.hand.length) G.force = pick(G, G.hand).i; }
function fill(G, played) {
  const b = bf(G), first = !G.usedHands.length && !G.usedDisc, n = b.serpent && !first ? G.hand.length + 3 : handSize(G);
  while (G.hand.length < n && G.draw.length) { const c = G.draw.pop(); G.hand.push(c); if (b.wheel && chance(G, 1, 7) || b.house && first || b.mark && isFace(G, c) || b.fish && played || G.mod.fog && rnd(G) < .25) G.fd.push(c.i); }
}
const isFace = (G, c) => c.e != 'stone' && (c.r > 10 && c.r < 14 || any(G, 'allface'));
function debuffed(G, c) {
  const b = bf(G); if (b.leaf && !G.soldIn && !banned(G, 'hero') || b.pillar && G.anteCards.includes(c.i)) return true; if (c.e == 'stone') return false;
  return b.suit != null && (c.s == b.suit || c.e == 'wild' || any(G, 'smear') && c.s % 2 == b.suit % 2) || !!b.face && isFace(G, c);
}
// ---- 족보 ----
const suitOk = (c, s, sm) => c.e != 'stone' && (c.s == s || c.e == 'wild' || !!sm && c.s % 2 == s % 2);
function evalHand(cards, o = {}) {
  const st = cards.filter(c => c.e == 'stone'), cs = cards.filter(c => c.e != 'stone'), by = {}, need = o.four ? 4 : 5;
  cs.forEach(c => (by[c.r] = by[c.r] || []).push(c)); const g = Object.values(by).sort((a, b) => b.length - a.length || b[0].r - a[0].r), n = g.map(x => x.length);
  let fl = null, sr = null;
  if (cs.length >= need) {
    for (let s = 0; s < 4; s++) { const f = cs.filter(c => suitOk(c, s, o.smear)); if (f.length >= need && (!fl || f.length > fl.length)) fl = f; }
    const v = [...new Set(cs.flatMap(c => c.r == 14 ? [1, 14] : [c.r]))].sort((a, b) => a - b), gap = o.short ? 2 : 1; let run = [v[0]];
    for (let i = 1; i <= v.length; i++) { if (i < v.length && v[i] - v[i - 1] <= gap) run.push(v[i]); else { const q = new Set(run.map(x => x == 1 ? 14 : x)); if (q.size >= need && (!sr || q.size > sr.size)) sr = q; run = [v[i]]; } }
  }
  const flush = !!fl, straight = !!sr, sc5 = straight && cs.filter(c => sr.has(c.r)); let k = 'high', sc = [];
  if (n[0] == 5) { k = flush ? 'ffive' : 'five'; sc = cs; } else if (flush && n[0] == 3 && n[1] == 2) { k = 'fhouse'; sc = cs; }
  else if (flush && straight) { k = 'sf'; sc = cs.filter(c => fl.includes(c) || sc5.includes(c)); } else if (n[0] == 4) { k = 'four'; sc = g[0]; } else if (n[0] == 3 && n[1] == 2) { k = 'full'; sc = cs; }
  else if (flush) { k = 'flush'; sc = fl; } else if (straight) { k = 'straight'; sc = sc5; } else if (n[0] == 3) { k = 'three'; sc = g[0]; } else if (n[0] == 2 && n[1] == 2) { k = 'two'; sc = [...g[0], ...g[1]]; }
  else if (n[0] == 2) { k = 'pair'; sc = g[0]; } else if (cs.length) sc = [g[0][0]];
  const has = { pair: n[0] >= 2, two: n[0] >= 2 && n[1] >= 2, three: n[0] >= 3, straight, flush, four: n[0] >= 4, high: true, full: n[0] == 3 && n[1] == 2 };
  return { k, score: o.splash ? cards.slice() : cards.filter(c => sc.includes(c) || st.includes(c)), has };
}
const baseOf = (G, k, dl = 0) => { const h = D.HAND[k], l = Math.max(1, G.lv[k] - dl) - 1; let c = h[1] + h[3] * l, m = h[2] + h[4] * l; if (bf(G).half) { c = Math.max(1, Math.floor(c / 2)); m = Math.max(1, Math.floor(m / 2)); } return [c, m]; };
function bonds(G) {     // 인연: 같은 무리 2명 배수 +8, 3명 배수 ×2
  const n = {}; G.heroes.forEach(j => { const r = D.H[j.id].race; if (r >= 0 && alive(j)) (n[r] = n[r] || new Set()).add(j.id); });
  return Object.entries(n).filter(e => e[1].size > 1).map(e => ({ race: +e[0], n: e[1].size }));
}
function resolve(G, i) { let k = i, t = 0; while (G.heroes[k] && D.H[G.heroes[k].id].copy) { if (t++ > 9) return null; k = D.H[G.heroes[k].id].copy == 2 ? 0 : k + 1; } return G.heroes[k] && alive(G.heroes[k]) ? G.heroes[k] : null; }

// ---- 점수: 순서대로 일어난 일(steps)을 함께 돌려줘 화면이 그대로 보여 줌 ----
function score(G, cards, isReal) {
  const real = isReal === true, est = isReal === 'est', ev = evalHand(cards, opts(G)), b = bf(G), [bc, bm] = baseOf(G, ev.k, !real && b.arm ? 1 : 0), steps = [], sm = any(G, 'smear'), af = any(G, 'allface'), cap = c => G.mod.chipGold ? Math.min(c, Math.max(0, G.gold)) : c;
  const S = { est, G, A: API, cards, k: ev.k, chips: cap(bc), mult: bm, real, gold: 0, first: null, broke: [], kill: [], scored: ev.score, rest: G.hand.filter(c => !cards.includes(c)), nth: G.usedHands.length + 1, last: real ? G.hands == 0 : G.hands == 1,
    is: (c, s) => suitOk(c, s, sm), num: c => c.e != 'stone', face: c => c.e != 'stone' && (af || c.r > 10 && c.r < 14), has: k => !!ev.has[k], rnd: () => real ? rnd(G) : 1, p: (n, d) => real && chance(G, n, d), dead: c => debuffed(G, c), chip: c => chipOf(c.r),
    four: () => { const live = ev.score.filter(c => c.e != 'stone' && !debuffed(G, c)); const go = (s, used) => s == 4 || live.some((c, i) => !(used >> i & 1) && suitOk(c, s, sm) && go(s + 1, used | 1 << i)); return go(0, 0); } };
  const zero = b.once && G.usedHands.includes(ev.k) || b.same && G.usedHands.length && G.usedHands[0] != ev.k;
  const ap = (o, src) => { if (!o || typeof o != 'object') return; if (o.c) S.chips = cap(S.chips + o.c); if (o.m) S.mult += o.m; if (o.x) S.mult *= o.x; if (o.g) { S.gold += o.g; if (real || est) G.gold += o.g; } S.mult = Math.round(S.mult * 100) / 100; if (o.c || o.m || o.x || o.g || o.t) steps.push({ ...src, o, chips: S.chips, mult: S.mult }); };
  const each = f => G.heroes.forEach((j, i) => { if (i == G.stun || !alive(j)) return; const t = resolve(G, i); if (t) f(D.H[t.id], t, i); });
  const glow = (ed, src) => { if (ed == 'foil') ap({ c: 50 }, src); if (ed == 'holo') ap({ m: 10 }, src); if (ed == 'poly') ap({ x: 1.5 }, src); };
  if (est) G.played[ev.k]++;
  if (real || est) G.heroes.forEach((j, i) => { const h = D.H[j.id]; if (i == G.stun || !alive(j)) return; const u = h.before && h.before(S, j); if (u) steps.push({ hero: i, up: 1, chips: S.chips, mult: S.mult }); });
  if (est) G.played[ev.k]--;
  S.first = ev.score.find(c => S.face(c) && !debuffed(G, c));
  for (const c of ev.score) {
    if (debuffed(G, c)) { steps.push({ card: c.i, dead: 1, chips: S.chips, mult: S.mult }); continue; }
    const who = c.seal == 'red' ? [-1] : []; each((h, j, i) => { const r = h.rep ? h.rep(S, c, j) : 0; for (let q = 0; q < r; q++) who.push(i); });
    for (let t = 0; t <= who.length; t++) {
      if (t) steps.push(who[t - 1] < 0 ? { card: c.i, again: 1, chips: S.chips, mult: S.mult } : { hero: who[t - 1], again: 1, chips: S.chips, mult: S.mult });
      const o = { c: (c.e == 'stone' ? 50 : chipOf(c.r)) + (c.x || 0) + (c.e == 'bonus' ? 30 : 0), m: c.e == 'mult' ? 4 : 0, x: c.e == 'glass' ? 2 : 0, g: c.seal == 'gold' ? 3 : 0 };
      if (c.e == 'lucky' && real) { const a = chance(G, 1, 5), z = chance(G, 1, 15); if (a) o.m += 20; if (z) o.g += 20; if (a || z) G.heroes.forEach(j => alive(j) && D.H[j.id].lucky && D.H[j.id].lucky(G, j)); }
      ap(o, { card: c.i }); glow(c.ed, { card: c.i }); each((h, j, i) => h.card && ap(h.card(S, c, j), { hero: i, on: c.i }));
    }
    if (real && c.e == 'glass' && chance(G, 1, 4)) S.broke.push(c);
  }
  for (const c of S.rest) {
    if (debuffed(G, c)) continue; const who = c.seal == 'red' ? [-1] : []; each((h, j, i) => { if (h.hrep) who.push(i); }); let did = 0;
    for (let t = 0; t <= who.length; t++) { const n0 = steps.length; if (c.e == 'steel') ap({ x: 1.5 }, { card: c.i }); if (c.e != 'stone') each((h, j, i) => h.held && ap(h.held(S, c, j), { hero: i, on: c.i })); did = steps.length > n0; if (!did) break; }
  }
  G.heroes.forEach((j, i) => { if (i == G.stun || !alive(j)) return; if (j.ed != 'poly') glow(j.ed, { hero: i }); const t = resolve(G, i); if (t && D.H[t.id].hand) ap(D.H[t.id].hand(S, t), { hero: i }); if (j.ed == 'poly') glow('poly', { hero: i }); });
  bonds(G).forEach(q => ap(q.n == 2 ? { m: 8 } : { x: 2 }, { bond: q.race }));
  if (relic(G, 'lens2')) G.cons.forEach((c, i) => { if (c.t == 'emb' && c.id == ev.k) ap({ x: 1.5 }, { cons: i }); });
  if (G.deck == 'storm') { const v = Math.floor((S.chips + S.mult) / 2); S.chips = S.mult = v; steps.push({ bal: 1, chips: v, mult: v }); }
  return { S, k: ev.k, base: [cap(bc), bm], score: ev.score.map(c => c.i), steps, chips: S.chips, mult: S.mult, total: zero ? 0 : Math.floor(S.chips * S.mult), zero, broke: S.broke, gold: S.gold };
}
// 예상 피해: 판의 복사본에서, 실제로 낼 때 점수보다 먼저 일어나는 일(금화를 뺏는 우두머리 · 성장 영웅)까지 적용해 계산. 확률 효과는 뺌
function estimate(G, cards) {
  const C = load(JSON.parse(JSON.stringify(G))), cs = cards.map(c => C.hand.find(x => x.i == c.i)), b = bf(C), k = evalHand(cs, opts(C)).k;
  if (b.toll) C.gold = Math.min(C.gold, Math.max(0, C.gold - cs.length)); if (b.ox && k == mostPlayed(C)) C.gold = Math.min(0, C.gold);
  return score(C, cs, 'est');
}
function canPlay(G, cards) {
  if (G.phase != 'play' || G.hands < 1 || !cards.length || cards.length > 5) return false; const b = bf(G);
  return !(b.five && cards.length < 5 && G.hand.length >= 5) && !(b.bell && G.force && !cards.some(c => c.i == G.force));
}
const mostPlayed = G => { const m = Math.max(...D.HKEYS.map(k => G.played[k])); return m ? D.HKEYS.slice().reverse().find(k => G.played[k] == m) : null; };
function play(G, ids) {
  const cards = G.hand.filter(c => ids.includes(c.i)); if (!canPlay(G, cards)) return null; const b = bf(G), k = evalHand(cards, opts(G)).k;
  G.hands--; G.nHands++; if (b.toll) G.gold = Math.min(G.gold, Math.max(0, G.gold - cards.length)); if (b.ox && k == mostPlayed(G)) { G.gold = Math.min(0, G.gold); note(G, '말코프에게 금화를 빼앗겼습니다'); } if (b.arm && G.lv[k] > 1) G.lv[k]--;
  G.played[k]++; G.heroes.forEach(j => alive(j) && D.H[j.id].pre && D.H[j.id].pre(G, k, API) && note(G, `${D.HAND[k][0]} 레벨이 올랐습니다`)); const full = G.score == 0;
  const r = score(G, cards, true), S = r.S; delete r.S; G.score += r.total; G.total += r.total; if (r.total > G.best) { G.best = r.total; G.bestHand = r.k; }
  G.hand = G.hand.filter(c => !cards.includes(c)); G.anteCards.push(...cards.map(c => c.i)); G.fd = G.fd.filter(i => !ids.includes(i));
  G.heroes.slice().forEach(j => { const h = D.H[j.id]; if (alive(j) && h.after) { const m = h.after(S, j, API); if (typeof m == 'string') note(G, m && `${h.n}: ${m}`); } });
  G.usedHands.push(r.k); if (r.broke.length) { destroy(G, r.broke); G.heroes.forEach(j => alive(j) && D.H[j.id].broke && D.H[j.id].broke(G, j, r.broke.length)); } if (S.kill.length) destroy(G, S.kill); sweep(G);
  r.dropped = []; r.win = G.score >= target(G); r.oneshot = r.win && full && G.bi == 2;
  if (r.win) winBlind(G);
  else {
    if (b.drop && G.hands > 0) for (let i = 0; i < b.drop && G.hand.length; i++) { const c = pick(G, G.hand); G.hand.splice(G.hand.indexOf(c), 1); r.dropped.push(c.i); }
    if (G.hands > 0) { fill(G, 1); stun(G); force(G); } check(G); if (G.phase == 'reward') r.win = r.saved = true;
  }
  r.lose = G.phase == 'over'; return r;
}
function check(G) {
  if (!(G.hands < 1 || !G.hand.length && !G.draw.length)) return; const s = G.heroes.find(j => alive(j) && D.H[j.id].save);
  if (s && G.score >= target(G) * .25) { s.gone = '당신을 지키고 떠났습니다'; sweep(G); winBlind(G, 1); } else G.phase = 'over';
}
function discard(G, ids) {
  const cards = G.hand.filter(c => ids.includes(c.i)); if (G.phase != 'play' || G.disc < 1 || !cards.length || cards.length > 5 || bf(G).bell && G.force && !ids.includes(G.force)) return false;
  G.disc--; G.usedDisc++; if (G.mod.discCost) G.gold = Math.min(G.gold, Math.max(0, G.gold - 1)); G.hand = G.hand.filter(c => !cards.includes(c)); cards.forEach(c => { if (c.seal == 'purple' && !debuffed(G, c)) giveSpell(G); });
  G.fd = G.fd.filter(i => !ids.includes(i)); run(G, 'disc', cards.length, cards, API); fill(G); force(G); check(G); return true;
}
function winBlind(G, saved) {
  const last = G.bi == 2, m = G.mod, rows = [], add = (n, v) => { if (v) rows.push([n, v]); };
  add(saved ? '간신히 버팀' : last ? '우두머리 처치' : '적 처치', saved || m.loose || !last && (m.noRew || G.stake >= 2 && G.bi == 0) ? 0 : last ? (G.ante % 8 ? 5 : 8) : 3 + G.bi);
  if (!m.loose) add(`남은 핸드 ${G.hands}회`, G.hands * (G.deck == 'gold' ? 2 : 1)); if (G.deck == 'gold') add(`남은 버리기 ${G.disc}회`, G.disc);
  const live = G.hand.filter(c => !debuffed(G, c)), au = live.reduce((a, c) => a + (c.e == 'gold' ? 1 + (c.seal == 'red' ? 1 : 0) + countF(G, 'hrep') : 0), 0); add(`황금 카드 ${au}번`, au * 3);
  live.forEach(c => { if (c.seal == 'blue' && G.usedHands.length && G.cons.length < consMax(G)) G.cons.push({ t: 'emb', id: G.usedHands[G.usedHands.length - 1] }); });
  G.heroes.forEach((j, i) => { const t = i != G.stun && alive(j) && resolve(G, i), h = t && D.H[t.id]; if (h && h.end) add(D.H[j.id].n, h.end(G, t)); });
  if (last) { const n = G.tags.filter(t => t == 'invest').length; if (n) { add('투자 징표', 25 * n); G.tags = G.tags.filter(t => t != 'invest'); } }
  add('이자', interest(G)); G.heroes.forEach(j => { if (j.re) add(D.H[j.id].n + ' 품삯', -3); });
  if (last) { G.heroes.forEach(j => { const h = D.H[j.id]; if (alive(j) && h.boss) h.boss(G, j); }); if (G.deck == 'mirror') addTag(G, 'double'); }
  G.heroes.forEach(j => { if (j.pe > 0) j.pe--; }); run(G, 'turn', API);
  G.thrift += G.disc; G.reward = rows; G.hand = []; G.draw = []; G.fd = []; G.stun = -1; G.hide = 0; G.phase = 'reward';
  if (last && G.ante == 8 && !G.win) { G.win = true; G.justWon = true; }
}
function collect(G) { G.gold += G.reward.reduce((a, r) => a + r[1], 0); G.reward = null; next(G); openShop(G); }
function next(G) { if (++G.bi > 2) { G.bi = 0; G.ante++; setAnte(G); } }

// ---- 나오는 것 ----
const banned = (G, k) => (G.mod.ban || []).includes(k);
function randEmb(G) { return pick(G, D.HKEYS.filter(k => !D.SECRET.includes(k) || G.played[k])); }
const randSpell = G => pick(G, Object.keys(D.SP)), randOcc = G => pick(G, Object.keys(D.OC).filter(k => !D.OC[k].rare)), randPlain = G => ({ r: 2 + Math.floor(rnd(G) * 13), s: Math.floor(rnd(G) * 4), e: '' }), randEnh = G => pick(G, Object.keys(D.ENH));
function randHero(G, not = [], leg, rar, stick) {
  const own = G.heroes.map(j => j.id).concat(not), x = rnd(G), r = rar || (leg && x < .012 ? 4 : x < .68 ? 1 : x < .94 ? 2 : 3);
  let a = Object.keys(D.H).filter(k => D.H[k].r == r && !own.includes(k)); if (!a.length) a = Object.keys(D.H).filter(k => D.H[k].r < 4 && !own.includes(k));
  const id = pick(G, a), y = rnd(G), f = relic(G, 'mirror2') ? 4 : relic(G, 'mirror') ? 2 : 1, ed = y < .004 ? 'nega' : y < .004 + .01 * f ? 'poly' : y < .004 + .032 * f ? 'holo' : y < .004 + .07 * f ? 'foil' : '', it = { t: 'hero', id, ed, base: D.COST[D.H[id].r] + (ed ? D.ED[ed][2] : 0) };
  if (stick) { if (G.mod.allEt) it.et = 1; else if (G.stake >= 4 && rnd(G) < .3) it.et = 1; else if (G.stake >= 7 && rnd(G) < .3) it.pe = 5; if (G.stake >= 8 && rnd(G) < .3) { it.re = 1; it.base = 1; } } return it;
}
function randCard(G, p = 1) { const c = randPlain(G); if (rnd(G) < .4 * p) c.e = randEnh(G); if (rnd(G) < .1 * p) c.ed = pick(G, ['foil', 'foil', 'holo', 'poly']); if (rnd(G) < .2 * p) c.seal = pick(G, Object.keys(D.SEAL)); return { t: 'card', c, base: 1 + (c.e ? 1 : 0) + (c.ed ? 2 : 0) + (c.seal ? 1 : 0) }; }
const addHero = (G, h) => { const j = { id: h.id, ed: h.ed || '' }; for (const k of ['et', 'pe', 're']) if (h[k]) j[k] = h[k]; if (G.mod.allEt) j.et = 1; G.heroes.push(j); };
const giveSpell = G => !banned(G, 'spell') && G.cons.length < consMax(G) && !!G.cons.push({ t: 'spell', id: randSpell(G) }), giveOcc = G => G.cons.length < consMax(G) && !!G.cons.push({ t: 'occ', id: randOcc(G) });
function addCard(G, c, toHand) {
  const n = { ...c, i: G.uid++ }; G.cards.push(n); if (toHand && (G.phase == 'play' || G.pack && G.pack.hand)) G.hand.push(n); else if (G.phase == 'play') G.draw.splice(Math.floor(rnd(G) * (G.draw.length + 1)), 0, n);
  G.heroes.forEach(j => alive(j) && D.H[j.id].add && D.H[j.id].add(G, j, 1)); return n;
}
const copyCard = c => { const n = { ...c }; delete n.i; return n; };
function destroy(G, cs) { const s = new Set(cs.map(c => c.i)); G.cards = G.cards.filter(c => !s.has(c.i)); G.hand = G.hand.filter(c => !s.has(c.i)); G.draw = G.draw.filter(c => !s.has(c.i)); G.gone += cs.length; }
const killRand = (G, n) => destroy(G, shuffle(G, G.hand).slice(0, n));
function levelUp(G, k, n = 1) { G.lv[k] += n; return true; }

// ---- 징표 ----
function addTag(G, t) { let n = 1; if (t != 'double') { n += G.tags.filter(x => x == 'double').length; G.tags = G.tags.filter(x => x != 'double'); } for (let i = 0; i < n; i++) { G.tags.push(t); fire(G); } }
function fire(G) {        // 바로 쓰이는 징표
  const P = { pcard: 'card*', pspell: 'spell*', pemb: 'emblem*', phero: 'hero*', pocc: 'occult' };
  G.tags = G.tags.filter(t => {
    if (P[t]) { G.queue.push(P[t]); return 0; }
    if (t == 'boss') pickBoss(G); else if (t == 'handy') G.gold += G.nHands; else if (t == 'thrift') G.gold += G.thrift; else if (t == 'speed') G.gold += 5 * G.skips; else if (t == 'econ') G.gold += Math.max(0, Math.min(40, G.gold));
    else if (t == 'orbit') { const k = randEmb(G); levelUp(G, k, 3); note(G, `${D.HAND[k][0]} 레벨 +3`); } else if (t == 'duo') { for (let i = 0; i < 2; i++) if (G.heroes.length < heroMax(G)) addHero(G, randHero(G, [], 0, 1)); } else return 1; return 0;
  });
}
function skipBlind(G) { if (G.phase != 'blind' || G.bi > 1) return null; const t = G.offer[G.bi]; G.skips++; next(G); addTag(G, t); nextPack(G, 'blind'); return `「${D.TAG[t][0]}」을 얻었습니다`; }
function swapBoss(G) { if (!relic(G, 'dice') && !relic(G, 'dice2') || G.swapped && !relic(G, 'dice2')) return '이번 장에는 더 바꿀 수 없습니다'; if (!canPay(G, 10)) return '금화가 모자랍니다'; G.gold -= 10; G.swapped = 1; pickBoss(G); return ''; }

// ---- 상점 ----
function cost(G, it) {
  if (it.free) return 0; if (any(G, 'freeEmb') && (it.t == 'emb' || it.t == 'pack' && it.id.startsWith('emblem'))) return 0; if (it.re) return 1;
  return Math.max(1, Math.floor(((it.base == null ? it.cost : it.base) + (G.mod.infl ? G.infl : 0)) * (relic(G, 'coupon2') ? .5 : relic(G, 'coupon') ? .75 : 1)));
}
function reprice(G) { if (G.shop) G.shop.cards.concat(G.shop.packs).forEach(it => { if (it) it.cost = cost(G, it); }); }
const relicCost = G => cost(G, { t: 'relic', base: 10 });
function relicPool(G) { return Object.keys(D.RELIC).filter(k => !relic(G, k) && !G.rel.includes(k) && (!k.endsWith('2') || relic(G, k.slice(0, -1))) && !(k.startsWith('tablet') && G.ante < 2) && !(k.startsWith('crown') && banned(G, 'hero'))); }
function oneCard(G, ids) {
  const w = { hero: banned(G, 'hero') ? 0 : 20, emb: banned(G, 'emb') ? 0 : 5 * (relic(G, 'compass2') ? 4 : relic(G, 'compass') ? 2 : 1), spell: banned(G, 'spell') ? 0 : 5 * (relic(G, 'quill2') ? 4 : relic(G, 'quill') ? 2 : 1), card: relic(G, 'cards') ? 5 : 0, occ: G.deck == 'ghost' ? 3 : 0 }; if (!w.hero && !w.card) w.card = 6;
  const k = weigh(G, w), it = k == 'hero' ? randHero(G, ids, false, 0, 1) : k == 'emb' ? { t: 'emb', id: randEmb(G), base: 3 } : k == 'spell' ? { t: 'spell', id: randSpell(G), base: 3 } : k == 'occ' ? { t: 'occ', id: randOcc(G), base: 4 } : randCard(G, relic(G, 'cards2') ? 1.5 : 0); if (it.t == 'hero') ids.push(it.id); return it;
}
function genCards(G) { const ids = []; return Array.from({ length: 2 + rel2(G, 'horn') }, () => oneCard(G, ids)); }
function randPack(G, not) { const w = {}; for (const k in D.PACK) { const b = D.PACK[k][5]; w[k] = k == not || banned(G, { hero: 'hero', emblem: 'emb', spell: 'spell' }[b]) ? 0 : ({ hero: 2, emblem: 4, spell: 4, card: 3, occult: .7 })[b] * (k.endsWith('*') ? .12 : k.endsWith('+') ? .5 : 1); } return weigh(G, w); }
function openShop(G) {
  G.phase = 'shop'; if (G.relicAnte != G.ante) { G.relicAnte = G.ante; G.rel = []; const p = relicPool(G); if (p.length) G.rel.push(pick(G, p)); }
  const p1 = !G.shopped && !banned(G, 'hero') ? 'hero' : randPack(G), p2 = randPack(G, p1); G.shopped = 1;
  G.shop = { cards: genCards(G), packs: [p1, p2].map(k => ({ t: 'pack', id: k, base: D.PACK[k][2] })), rr: 5, fr: any(G, 'chaos') ? 1 : 0, who: Math.floor(rnd(G) * D.SELL.length), line: Math.floor(rnd(G) * D.LINE.length) };
  let slot = 0; const ids = G.shop.cards.map(c => c.id); G.tags = G.tags.filter(t => {
    if (t == 'fine' || t == 'rare' || D.ED[t]) { if (slot >= G.shop.cards.length) return 1; const h = randHero(G, ids, 0, t == 'fine' ? 2 : t == 'rare' ? 3 : 0); if (D.ED[t]) h.ed = t; h.free = 1; ids.push(h.id); G.shop.cards[slot++] = h; return 0; }
    if (t == 'relic') { const p = relicPool(G); if (p.length) G.rel.push(pick(G, p)); return 0; } if (t == 'dice') { G.shop.rr = 0; return 0; } if (t == 'coupon') { G.shop.cards.concat(G.shop.packs).forEach(x => x.free = 1); return 0; } return 1;
  }); reprice(G);
}
const rrCost = G => G.shop.fr ? 0 : Math.max(0, G.shop.rr - 2 * rel2(G, 'key'));
function reroll(G) { const c = rrCost(G); if (G.phase != 'shop' || !canPay(G, c)) return false; G.gold -= c; if (G.shop.fr) G.shop.fr = 0; else G.shop.rr++; G.shop.cards = genCards(G); reprice(G); G.heroes.forEach(j => { const h = D.H[j.id]; if (alive(j) && h.reroll) h.reroll(G, j); }); return true; }
const sellPrice = j => Math.max(1, Math.floor((j.re ? 1 : D.COST[D.H[j.id].r] + (j.ed ? D.ED[j.ed][2] : 0)) / 2)) + (j.val || 0);
function room(G, it) { return it.t == 'hero' ? G.heroes.length < heroMax(G) + (it.ed == 'nega' ? 1 : 0) ? '' : '영웅 자리가 가득 찼습니다' : it.t == 'emb' || it.t == 'spell' || it.t == 'occ' ? G.cons.length < consMax(G) ? '' : '소모품 자리가 가득 찼습니다' : ''; }
function take(G, it) { if (it.t == 'hero') addHero(G, it); else if (it.t == 'card') addCard(G, it.c); else G.cons.push({ t: it.t, id: it.id }); }
function buy(G, kind, i) {      // 문제가 있으면 이유를 돌려줌
  if (G.phase != 'shop') return '지금은 살 수 없습니다';
  if (kind == 'relic') { const k = G.rel[i || 0]; if (!k) return '없음'; const c = relicCost(G); if (!canPay(G, c)) return '금화가 모자랍니다'; G.gold -= c; G.infl++; G.relics.push(k); G.rel.splice(i || 0, 1); if (k.startsWith('horn')) G.shop.cards.push(oneCard(G, G.shop.cards.map(c => c && c.id))); if (k.startsWith('tablet')) { G.mod[k == 'tablet' ? 'hands' : 'disc'] = (G.mod[k == 'tablet' ? 'hands' : 'disc'] || 0) - 1; G.ante = Math.max(1, G.ante - 1); G.relicAnte = G.ante; setAnte(G); } reprice(G); return ''; }
  const a = kind == 'pack' ? G.shop.packs : G.shop.cards, it = a[i]; if (!it) return '없음'; if (!canPay(G, it.cost)) return '금화가 모자랍니다'; if (kind != 'pack') { const w = room(G, it); if (w) return w; }
  G.gold -= it.cost; G.infl++; a[i] = null; if (kind == 'pack') openPack(G, it.id, 'shop'); else take(G, it); reprice(G); return '';
}
function openPack(G, id, back) {
  const [, , , n, picks, k] = D.PACK[id], items = [], ids = []; for (let q = 0; items.length < n && q < 90; q++) {
    let x; if (k == 'hero') x = randHero(G, ids, true, 0, 1); else if (k == 'emblem') x = !q && relic(G, 'lens') && mostPlayed(G) ? { t: 'emb', id: mostPlayed(G) } : rnd(G) < .008 ? { t: 'occ', id: 'hole' } : { t: 'emb', id: randEmb(G) };
    else if (k == 'spell') x = rnd(G) < .008 ? { t: 'occ', id: 'soul' } : relic(G, 'book2') && rnd(G) < .2 ? { t: 'occ', id: randOcc(G) } : { t: 'spell', id: randSpell(G) }; else if (k == 'occult') x = { t: 'occ', id: rnd(G) < .012 ? pick(G, ['soul', 'hole']) : randOcc(G) }; else x = randCard(G);
    if (x.id && ids.includes(x.id)) continue; ids.push(x.id); items.push(x);
  }
  G.pack = { k: id, items, n: picks, back, hand: k == 'spell' || k == 'occult' }; G.phase = 'pack'; run(G, 'pack', API);
  if (G.pack.hand) { G.draw = shuffle(G, G.cards); G.hand = []; G.fd = []; while (G.hand.length < handSize(G) && G.draw.length) G.hand.push(G.draw.pop()); }
}
function nextPack(G, back) { if (G.queue.length) openPack(G, G.queue.shift(), back); else G.phase = back; }
function closePack(G) { const b = G.pack.back; if (G.pack.hand) { G.hand = []; G.draw = []; } G.pack = null; nextPack(G, b); }
function choose(G, i, ids = []) {
  const it = G.pack.items[i]; if (!it) return '없음';
  if (it.t == 'emb') useEmb(G, it.id); else if (it.t == 'spell' || it.t == 'occ') { const e = useSpell(G, it, ids); if (e) return e; } else { const w = room(G, it); if (w) return w; take(G, it); }
  if (!G.pack) return ''; G.pack.items.splice(i, 1); if (--G.pack.n < 1 || !G.pack.items.length) closePack(G); return '';
}
function skipPack(G) { run(G, 'skipPack'); closePack(G); }
function leaveShop(G) { run(G, 'leave', API); G.shop = null; G.phase = 'blind'; }
function sold(G) { G.heroes.forEach(j => alive(j) && D.H[j.id].sold && D.H[j.id].sold(G, j)); }
function sellHero(G, i) {
  const j = G.heroes[i]; if (!j || j.et) return 0; const p = sellPrice(j), st = G.heroes[G.stun]; G.gold += p; G.heroes.splice(i, 1); const h = D.H[j.id], b0 = bf(G); if (h.sell && j.pe !== 0) h.sell(G, j, API);
  if (G.bossOff && b0.id) { if (b0.one) G.hands = Math.max(1, maxHands(G) - G.usedHands.length); if (b0.nodisc) G.disc = maxDisc(G); G.fd = []; G.hide = 0; G.force = 0; } sold(G); G.soldIn = 1; G.stun = st && !G.bossOff ? G.heroes.indexOf(st) : -1; if (G.phase == 'shop' && G.queue.length) nextPack(G, 'shop'); reprice(G); return p;
}
function sellCons(G, i) { G.cons.splice(i, 1); G.gold++; sold(G); return 1; }
function moveHero(G, i, j) { const st = G.heroes[G.stun], [h] = G.heroes.splice(i, 1); G.heroes.splice(j, 0, h); G.stun = st ? G.heroes.indexOf(st) : -1; }

// ---- 소모품 ----
function useEmb(G, k) { levelUp(G, k); G.embUsed++; if (!G.embKinds.includes(k)) G.embKinds.push(k); G.lastC = { t: 'emb', id: k }; }
function useSpell(G, it, ids) {      // 문제가 있으면 이유를 돌려줌
  const sp = it.t == 'occ' ? D.OC[it.id] : D.SP[it.id], hand = G.phase == 'play' || G.pack && G.pack.hand, t = G.hand.filter(c => ids.includes(c.i));
  if (sp.need) { if (!hand) return '전투 중에 카드를 골라 쓰는 카드입니다'; if (t.length < sp.need[0] || t.length > sp.need[1]) return sp.need[0] == sp.need[1] ? `손패에서 카드를 ${sp.need[0]}장 고르세요` : `손패에서 카드를 ${sp.need[0]}~${sp.need[1]}장 고르세요`; }
  if (sp.hand && !(hand && G.hand.length)) return '손패가 있을 때 쓸 수 있습니다'; if (sp.room && G.heroes.length >= heroMax(G)) return '영웅 자리가 가득 찼습니다'; if (sp.any && !G.heroes.length || sp.ed0 && !G.heroes.some(j => !j.ed)) return '쓸 수 있는 영웅이 없습니다'; const e = sp.chk && sp.chk(G, API, it); if (e) return e;
  const i = G.cons.indexOf(it); if (i >= 0) G.cons.splice(i, 1); const m = sp.fn(G, t, API); if (typeof m == 'string') note(G, m); if (it.t == 'occ') G.ocUsed++; else { G.spUsed++; if (it.id != 'echo') G.lastC = { t: 'spell', id: it.id }; }
  G.heroes.forEach(j => { if (!j.ed) j.ed = ''; }); if (G.phase == 'play') { if (!G.hand.length) fill(G); force(G); check(G); } return '';
}
function useCons(G, i, ids) { const it = G.cons[i]; if (!it) return '없음'; if (it.t == 'emb') { G.cons.splice(i, 1); useEmb(G, it.id); return ''; } return useSpell(G, it, ids); }
const API = { rnd, pick, chance, addCard, copyCard, randPlain, randEnh, killRand, giveSpell, giveOcc, addHero, randHero, consMax, levelUp, opts, any, addTag, load, bf, mkSeed, interest, canPay, cost, relicCost, swapBoss, isFace, alive, mostPlayed, openPack, reprice, newRun, targetOf, target, foeOf, boss, startBlind, evalHand, score, estimate, canPlay, play, discard, collect, reroll, rrCost, buy, choose, skipPack, leaveShop, sellHero, sellCons, moveHero, sellPrice, useCons, skipBlind, heroMax, handSize, maxHands, maxDisc, debuffed, bonds, baseOf, destroy, randEmb, relic, chipOf, room };
R.BC = API;
})(typeof window != 'undefined' ? window : globalThis);
