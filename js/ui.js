// B카드 화면
(function () {
const $ = s => document.querySelector(s), B = BC, D = BD, st = $('#stage'), wait = ms => new Promise(r => setTimeout(r, ms));
let G = null, busy = false, port = false, W = 720, H = 405, sel = [], els = {}, deck = 'pact', sort = 'r', tipFor = null, sent = false;
const opt = Object.assign({ m: .4, s: .7, sp: 1, nick: '' }, load('bcard_opt'));
function load(k) { try { return JSON.parse(localStorage[k] || 'null'); } catch (e) { return null; } }
function store(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage[k] = JSON.stringify(v); } catch (e) { } }
const save = () => store('bcard_run', G && G.phase != 'over' ? G : null), saveOpt = () => { store('bcard_opt', opt); BS.set(opt.m, opt.s); };
const fmt = n => n >= 1e9 ? (n / 1e8).toFixed(1) + '억' : (Math.round(n * 100) / 100).toLocaleString('ko-KR'), dl = ms => wait(ms / [1, 1.8, 3.5][opt.sp]);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---- 그림 ----
function bg(a, k) { const m = BA[a], p = m.pos[k]; return `background-image:url(img/${a}.png);background-position:-${p[0] * m.w}px -${p[1] * m.h}px;`; }
const pic = (a, k, st = '') => `<div style="${bg(a, k)}width:${BA[a].w}px;height:${BA[a].h}px;background-repeat:no-repeat;flex:none;${st}"></div>`;
const faceHTML = c => `<i class="sh"></i><div class="in"><i style="${bg('base', c.e ? 'front_' + c.e : 'front')}"></i>${c.e == 'stone' ? '' : `<i style="${bg('face', c.s + '_' + c.r)}"></i>`}${c.x ? `<span class="xp">+${c.x}</span>` : ''}</div>`;
function itemHTML(it) {
  if (it.t == 'card') return `<div class="card">${faceHTML(it.c)}</div>`;
  const n = it.t == 'hero' ? D.H[it.id].n : it.t == 'emb' ? D.EMB[D.HAND[it.id][5]] : D.SP[it.id].n, a = it.t == 'hero' ? 'hero' : 'cons', k = it.t == 'hero' ? it.id : it.t == 'emb' ? D.HAND[it.id][5] : D.SP[it.id].cls;
  return `<div class="card ${it.ed ? 'ed-' + it.ed : ''} ${n.length > 5 ? 'long' : ''}"><i class="sh"></i><div class="in"><i style="${bg(a, k)}"></i><span class="nm">${n}</span></div></div>`;
}
const desc = j => { const d = D.H[j.id].d; return typeof d == 'function' ? d(j, G) : d; };
const cardName = c => c.e == 'stone' ? '바위 카드' : `${D.SUIT[c.s]} ${D.RN[c.r] || c.r}`;
function info(it) {
  if (it.t == 'hero') { const h = D.H[it.id]; return `<h3 class="au">${h.n}</h3><div>${desc(it)}</div>${it.ed ? `<div class="bl">${D.ED[it.ed][0]}: ${D.ED[it.ed][1]}</div>` : ''}<span class="rk r${h.r}">${D.RARE[h.r]}</span>${h.race >= 0 ? ` <span class="dim">${D.RACE[h.race]}</span>` : ' <span class="dim">수호 거수</span>'}`; }
  if (it.t == 'emb') { const h = D.HAND[it.id], l = G ? G.lv[it.id] : 1; return `<h3 class="au">${D.EMB[h[5]]}</h3><div>${h[0]} 레벨 ${l} → ${l + 1}<br><span class="bl">칩 +${h[3]}</span> <span class="rd">배수 +${h[4]}</span></div>`; }
  if (it.t == 'spell') return `<h3 class="au">${D.SP[it.id].n}</h3><div>${D.SP[it.id].d}</div><span class="rk r4">주문</span>`;
  if (it.t == 'relic') return `<h3 class="au">${D.RELIC[it.id][0]}</h3><div>${D.RELIC[it.id][1]}</div><span class="rk r2">유물 · 계속 유지</span>`;
  if (it.t == 'pack') return `<h3 class="au">${D.PACK[it.id][0]}</h3><div>${D.PACK[it.id][1]}을 고름</div>`;
  const c = it.c; return `<h3 class="au">${cardName(c)}</h3>${c.r > 10 && c.r < 14 && c.e != 'stone' ? `<div>${D.LEAD[c.s][c.r - 11]}</div>` : ''}<div class="bl">칩 +${(c.e == 'stone' ? 0 : B.chipOf(c.r)) + (c.x || 0)}</div>${c.e ? `<div class="gr">${D.ENH[c.e][0]}: ${D.ENH[c.e][1]}</div>` : ''}${G && B.debuffed(G, c) ? '<div class="rd">보스 때문에 힘을 잃음</div>' : ''}`;
}
// ---- 설명 풍선 ----
function pos(el) { const a = el.getBoundingClientRect(), b = st.getBoundingClientRect(), k = b.width / W; return { x: (a.left - b.left) / k, y: (a.top - b.top) / k, w: a.width / k, h: a.height / k }; }
function tip(el, html, btns) {
  const t = $('#tip'), p = pos(el); t.innerHTML = html + (btns ? '<div class="bt"></div>' : ''); (btns || []).forEach(([n, c, f, dis]) => { const b = document.createElement('button'); b.textContent = n; b.className = c; b.disabled = !!dis; b.onclick = e => { e.stopPropagation(); f(); }; t.lastChild.append(b); });
  t.className = 'box on'; const w = 172, h = t.offsetHeight; let x = p.x + p.w / 2 - w / 2, y = p.y + p.h + 8; if (y + h > H - 4) y = p.y - h - 10; if (y < 4) { y = Math.max(5, Math.min(H - h - 6, p.y)); x = p.x + p.w + 8; if (x + w > W - 4) x = p.x - w - 8; }
  t.style.left = Math.max(5, Math.min(W - w - 5, x)) + 'px'; t.style.top = y + 'px'; t.style.pointerEvents = btns ? 'auto' : 'none';
}
function hideTip() { $('#tip').className = ''; tipFor = null; }
function hover(el, f) { el.addEventListener('pointerenter', e => { if (e.pointerType == 'mouse' && !tipFor && !busy) tip(el, f()); }); el.addEventListener('pointerleave', e => { if (!tipFor) hideTip(); }); }
let tt; function toast(s, bad) { const t = $('#toast'); t.textContent = s; t.className = 'on'; if (bad) BS.fx('no'); clearTimeout(tt); tt = setTimeout(() => t.className = '', 1500); }
function modal(html, cls = '') { hideTip(); const m = $('#modal'); m.innerHTML = `<div class="box ${cls}">${html}</div>`; m.className = 'on'; m.onclick = e => { if (e.target == m && m.dataset.lock != '1') closeM(); }; m.dataset.lock = ''; m.querySelectorAll('[data-x]').forEach(b => b.onclick = closeM); return m; }
function closeM() { $('#modal').className = ''; $('#modal').innerHTML = ''; }

// ---- 크기 ----
function fit() {
  const w = innerWidth, h = innerHeight; port = h > w * 1.05; if (port) { W = 300; H = Math.max(540, Math.min(680, Math.round(300 * h / w))); } else { W = 720; H = 405; }
  const k = Math.min(w / W, h / H); st.style.width = W + 'px'; st.style.height = H + 'px'; st.style.setProperty('--h', H + 'px'); st.style.transform = `translate(${Math.floor((w - W * k) / 2)}px,${Math.floor((h - H * k) / 2)}px) scale(${k})`; st.classList.toggle('port', port); if (G) render(); else if ($('#area').classList.contains('menu')) menu();
}
// ---- 그리기 ----
function panel(prev) {
  const p = $('#panel'), play = G.phase == 'play', b = B.boss(G), f = B.foeOf(G, G.bi);
  const k = prev && prev.k; p.className = 'box'; p.style.display = '';
  p.innerHTML = `<div class="t ${b && play ? 'bs' : ''}"><b>제${G.ante}장 ${G.ante > 8 ? '(무한)' : '/ 8'}</b>${port ? `<span>${play ? f[1] : ''}</span>` : ''}</div>
  ${port ? '' : `<div class="in" style="min-height:${b && play ? 58 : 22}px"><b class="${b ? 'rd' : ''}">${play ? f[1] : G.phase == 'blind' ? '전투 준비' : G.phase == 'reward' ? '승리' : '떠돌이 상점'}</b>${b && play ? `<div class="au">${b.d}</div>` : ''}</div>`}
  <div class="in"><span class="dim">준 피해</span><div class="big" id="sc">${fmt(play || G.phase == 'reward' || G.phase == 'over' ? G.score : 0)}</div></div>
  <div class="cmw"><div class="in" style="margin-bottom:4px"><b id="hn">${k ? D.HAND[k][0] : '족보'}</b> <span class="lv" id="hl" style="${k ? '' : 'visibility:hidden'}">Lv.${k ? G.lv[k] : 1}</span>${prev && prev.bad ? `<div class="rd">${prev.bad}</div>` : ''}</div><div class="cm"><div class="c" id="ch">${prev ? fmt(prev.c) : 0}</div>×<div class="m" id="mu">${prev ? fmt(prev.m) : 0}</div></div></div>
  <div class="fx"><div class="in"><span class="dim">핸드</span><div class="big bl">${play ? G.hands : B.maxHands(G)}</div></div><div class="in"><span class="dim">버리기</span><div class="big rd">${play ? G.disc : B.maxDisc(G)}</div></div></div>
  <div class="in" ${port ? 'style="display:none"' : ''}><div class="big au" id="gd">$${fmt(G.gold)}</div></div>
  <div class="menu3" style="${port ? '' : 'margin-top:auto;display:grid;grid-template-columns:1fr 1fr;gap:5px'}"><button data-a="hands">족보</button><button data-a="deck">덱 ${G.cards.length}</button><button data-a="opt">설정</button><button data-a="help">도움말</button></div>`;
  if (port) { p.children[1].insertAdjacentHTML('afterend', ''); const g = document.createElement('div'); p.querySelector('.t').insertAdjacentHTML('beforeend', `<b class="au" id="gd">$${fmt(G.gold)}</b>`); p.querySelector('[data-a=help]').style.display = 'none'; p.querySelector('.cmw').style.display = p.querySelector('.menu3').style.display = G.phase == 'play' ? '' : 'none'; if (G.phase != 'play') p.querySelector('.t').insertAdjacentHTML('afterbegin', ''); }
  p.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { BS.fx('btn'); ({ hands: vHands, deck: vDeck, opt: vOpt, help: vHelp })[b.dataset.a](); });
}
function bars() {
  const hb = $('#heroes'), cb = $('#cons'), hw = port ? 204 : 384, cw = port ? 82 : 158, n = G.heroes.length, m = G.cons.length; hb.style.display = cb.style.display = '';
  hb.innerHTML = n ? '' : `<div class="hint">영웅 카드 자리</div>`; cb.innerHTML = m ? '' : `<div class="hint">주문<br>문장</div>`;
  const lay = (el, w, n, i) => { const s = n > 1 ? Math.min(77, (w - 72) / (n - 1)) : 0; el.style.transform = `translate(${Math.round((w - 72 - s * (n - 1)) / 2 + s * i)}px,0)`; };
  G.heroes.forEach((j, i) => { hb.insertAdjacentHTML('beforeend', itemHTML({ t: 'hero', ...j })); const el = hb.lastChild; if (i == G.stun) el.classList.add('stun'); lay(el, hw, n, i); hover(el, () => info({ t: 'hero', ...j })); el.onclick = e => { e.stopPropagation(); heroTip(el, i); }; });
  G.cons.forEach((c, i) => { cb.insertAdjacentHTML('beforeend', itemHTML(c)); const el = cb.lastChild; lay(el, cw, m, i); hover(el, () => info(c)); el.onclick = e => { e.stopPropagation(); if (busy) return; tipFor = el; tip(el, info(c), [['쓰기', 'green', () => { const er = B.useCons(G, i, sel); if (er) return toast(er, 1); BS.fx('magic'); sel = []; hideTip(); render(); save(); }], ['팔기 $1', 'gold', () => { B.sellCons(G, i); BS.fx('sell'); hideTip(); render(); save(); }]]); }; });
  hb.insertAdjacentHTML('beforeend', `<span class="cnt">${n}/${B.heroMax(G)}</span>`); cb.insertAdjacentHTML('beforeend', `<span class="cnt">${m}/${G.consMax}</span>`);
  const bo = B.bonds(G); if (bo.length) hb.insertAdjacentHTML('beforeend', `<span id="bond">${bo.slice(0, port ? 1 : 3).map(q => `${D.RACE[q.race]} 인연 ${q.n == 2 ? '+8' : '×2'}`).join(' · ')}</span>`);
}
function heroTip(el, i) {
  if (busy) return; if (tipFor == el) return hideTip(); BS.fx('pick'); tipFor = el; const j = G.heroes[i], mv = d => { B.moveHero(G, i, i + d); BS.fx('deal'); render(); save(); heroTip($('#heroes').querySelectorAll('.card')[i + d], i + d); };
  tip(el, info({ t: 'hero', ...j }), [['◀', '', () => mv(-1), i == 0], [`팔기 $${B.sellPrice(j)}`, 'gold', () => { B.sellHero(G, i); BS.fx('sell'); hideTip(); render(); save(); }], ['▶', '', () => mv(1), i == G.heroes.length - 1]]);
}
function handPos(i, n, up) {
  const w = port ? 290 : 468, x0 = port ? 5 : 164, y = port ? H - 180 : 298, s = n > 1 ? Math.min(port ? 60 : 66, (w - 72) / (n - 1)) : 0, m = (n - 1) / 2; const a = port ? 0 : (i - m) * 1.1;
  return [x0 + (w - 72 - s * (n - 1)) / 2 + s * i, y + (port ? 0 : Math.abs(i - m) ** 2 * .45) - (up ? 14 : 0), a];
}
const put = (el, [x, y, a = 0, k = 1], z) => { el.style.transform = `translate(${x}px,${y}px) rotate(${a}deg) scale(${k})`; if (z != null) el.style.zIndex = z; };
function sorted() { const h = G.hand.slice(), so = (a, b) => sort == 'r' ? b.r - a.r || a.s - b.s : a.s - b.s || b.r - a.r; return h.sort((a, b) => (a.e == 'stone') - (b.e == 'stone') || so(a, b)); }
function cards() {
  const root = $('#cards'), h = G.phase == 'play' ? sorted() : [], keep = new Set(h.map(c => c.i)); G.phase == 'play' && (G.hand = h);
  for (const k in els) if (!keep.has(+k)) { els[k].remove(); delete els[k]; }
  let nw = 0; h.forEach((c, i) => {
    let el = els[c.i]; const key = [c.r, c.s, c.e, c.x || 0].join(); if (!el) { el = els[c.i] = document.createElement('div'); el.className = 'card'; put(el, [W + 20, H - 60, 20]); root.append(el); el.getBoundingClientRect(); el.style.transitionDelay = nw * 35 + 'ms'; const d = nw++; setTimeout(() => { BS.fx('deal'); el.style.transitionDelay = ''; }, d * 35 + 10); hover(el, () => info({ t: 'card', c: el.c })); el.onclick = e => { e.stopPropagation(); tap(el.c.i); }; }
    el.c = c; if (el.key != key) { el.innerHTML = faceHTML(c); el.key = key; } el.className = 'card' + (sel.includes(c.i) ? ' sel' : '') + (B.debuffed(G, c) ? ' dead' : ''); put(el, handPos(i, h.length, sel.includes(c.i)), i + 1);
  });
}
function tap(i) { if (busy || G.phase != 'play') return; if (tipFor) hideTip(); if (sel.includes(i)) { sel = sel.filter(x => x != i); BS.fx('drop'); } else if (sel.length < 5) { sel.push(i); BS.fx('pick'); } else return toast('카드는 5장까지 고를 수 있습니다', 1); cards(); preview(); ctrl(); }
function preview() {
  const cs = G.hand.filter(c => sel.includes(c.i)); if (!cs.length) return panel(); const k = B.evalHand(cs).k, [c, m] = B.baseOf(G, k), b = B.boss(G) || {}; let bad = '';
  if (b.once && G.usedHands.includes(k) || b.same && G.usedHands.length && G.usedHands[0] != k) bad = '피해 0!'; else if (!B.canPlay(G, cs)) bad = '5장을 내야 함'; panel({ k, c, m, bad });
}
function ctrl() {
  const c = $('#ctrl'); if (G.phase != 'play') return c.innerHTML = ''; const cs = G.hand.filter(c => sel.includes(c.i));
  c.innerHTML = `<button class="go blue" ${busy || !B.canPlay(G, cs) ? 'disabled' : ''}>핸드 내기</button><button class="go red" ${busy || !cs.length || !G.disc ? 'disabled' : ''}>버리기</button><div class="s"><button>숫자순</button><button>문양순</button></div>`; const b = c.querySelectorAll('button'); b[0].onclick = doPlay; b[1].onclick = doDisc; b[2].onclick = () => { sort = 'r'; BS.fx('btn'); cards(); }; b[3].onclick = () => { sort = 's'; BS.fx('btn'); cards(); };
}
function foe() {
  const f = $('#foe'); if (G.phase != 'play') { f.innerHTML = ''; f.style.display = 'none'; return; } f.style.display = ''; const [id] = B.foeOf(G, G.bi), a = G.bi == 2 ? 'boss' : 'foe', t = B.target(G), left = Math.max(0, t - G.score);
  if (f.dataset.k != G.ante + '.' + G.bi || !f.firstChild) { f.dataset.k = G.ante + '.' + G.bi; f.className = ''; f.innerHTML = `<div class="hp"><div></div><span></span></div><div class="sp" style="${bg(a, id)}width:${BA[a].w}px;height:${BA[a].h}px"></div>`; } f.querySelector('.hp div').style.width = left / t * 100 + '%'; f.querySelector('.hp span').textContent = `${fmt(left)} / ${fmt(t)}`;
}
function render() {
  if (!G) return; const ph = G.phase; st.classList.toggle('up', ph != 'play'); const b = $('#bg'); b.className = (ph == 'play' && G.bi == 2 ? 'boss' : ph == 'shop' || ph == 'pack' ? 'shop' : '') + (ph == 'play' ? '' : ' dim'); BS.music(ph == 'shop' || ph == 'pack' || ph == 'reward' ? 'shop' : ph == 'play' ? G.bi == 2 ? 'boss' : 'battle' : 'menu');
  $('#area').className = ''; bars(); foe(); cards(); if (sel.length && ph == 'play') preview(); else panel(); ctrl(); ({ blind: aBlind, reward: aReward, shop: aShop, pack: aPack }[ph] || (() => $('#area').innerHTML = ''))();
}
// ---- 전투 ----
function pop(txt, x, y, cls) { const e = document.createElement('div'); e.className = 'num ' + cls; e.textContent = txt; e.style.left = x + 'px'; e.style.top = y + 'px'; $('#fx').append(e); setTimeout(() => e.remove(), 800); }
function sparks(x, y, n, cols) { for (let i = 0; i < n; i++) { const e = document.createElement('div'), a = Math.random() * 6.3, d = 14 + Math.random() * 42; e.className = 'spk'; e.style.cssText = `left:${x}px;top:${y}px;background:${cols[i % cols.length]};--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d)}px`; $('#fx').append(e); setTimeout(() => e.remove(), 600); } }
const jolt = (el, c) => { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); setTimeout(() => el.classList.remove(c), 330); };
function setCM(c, m) { const a = $('#ch'), b = $('#mu'); if (!a) return; const w = (e, v) => { const s = fmt(v); if (e.textContent != s) { e.textContent = s; e.classList.toggle('sm', s.length > (port ? 3 : 4)); jolt(e, 'pop'); } }; w(a, c); w(b, m); }
async function doPlay() {
  if (busy) return; const ids = sel.slice(), before = G.hand.filter(c => ids.includes(c.i)); if (!B.canPlay(G, before)) return; busy = true; hideTip(); ctrl(); const hs = $('#heroes').querySelectorAll('.card'), old = G.score, tgt = B.target(G); const mine = {}; before.forEach(c => { mine[c.i] = els[c.i]; });
  const rest = G.hand.filter(c => !ids.includes(c.i)), hid = { ...els }; const r = B.play(G, ids); sel = [];
  G.phase != 'over' && save(); $('#hn').textContent = D.HAND[r.k][0]; $('#hl').textContent = 'Lv.' + G.lv[r.k]; $('#hl').style.visibility = ''; setCM(...r.base); rest.forEach((c, i) => put(hid[c.i], handPos(i, rest.length), i + 1));
  const n = before.length, stp = port ? 50 : 74, x0 = port ? 150 - (72 + stp * (n - 1)) / 2 : 346 - (72 + stp * (n - 1)) / 2, y0 = port ? Math.min(170, H - 410) : 166; before.forEach((c, i) => { mine[c.i].classList.remove('sel'); put(mine[c.i], [x0 + stp * i, y0 + (r.score.includes(c.i) ? 0 : 14)], 20 + i); }); BS.fx('deal'); await dl(420);
  let k = 0; for (const s of r.steps) {
    const src = s.card ? hid[s.card] : s.on ? hid[s.on] : null, he = s.hero != null ? hs[s.hero] : null; if (src) jolt(src, 'hit'); if (he) jolt(he, 'hit'); const e = he && !s.on ? he : src || $('#heroes'), p = pos(e), x = p.x + p.w / 2, y = he && !s.on || s.bond != null ? p.y + p.h - 4 : p.y - 14;
    if (s.dead) pop('무효', x, y, ''); else if (s.up) pop('성장!', x, y, 'green'); else if (s.again) pop('한 번 더!', x, y, 'vio'); else { const o = s.o, name = s.bond != null ? D.RACE[s.bond] + ' 인연 ' : ''; let d = 0; for (const [q, tx, cl, fx] of [['c', '+', 'blue', 'chip'], ['m', '배수 +', 'red', 'mult'], ['x', '×', 'red', 'x'], ['g', '$+', 'gold', 'coin']]) if (o[q]) { pop(name + tx + Math.round(o[q] * 100) / 100, x, y - d, cl); d += 17; BS.fx(fx, k); } k++; setCM(s.chips, s.mult); }
    await dl(s.dead ? 160 : Math.max(120, 290 - k * 9));
  }
  setCM(r.chips, r.mult); await dl(240);
  const fp = pos($('#foe')), fx = fp.x + fp.w / 2, fy = fp.y + fp.h * .42; before.forEach((c, i) => setTimeout(() => put(mine[c.i], [fx - 36, fy - 50, 200, .3], 30), i * 45 / (opt.sp + 1))); await dl(230 + n * 40);
  const e = document.createElement('div'); e.className = 'dmg'; e.textContent = r.zero ? '피해 0' : fmt(r.total); e.style.left = Math.min(W - (port ? 70 : 90), fx) + 'px'; e.style.top = fy - 20 + 'px'; $('#fx').append(e); setTimeout(() => e.remove(), 1150);
  before.forEach(c => { mine[c.i].style.transition = 'opacity .1s'; mine[c.i].style.opacity = 0; }); if (r.zero) BS.fx('no'); else { const big = r.total > tgt * .5; BS.fx(big ? 'big' : 'hit'); jolt($('#foe'), 'hurt'); if (big) jolt(st, 'shake'); sparks(fx, fy, big ? 34 : 16, ['#ffe27a', '#ff8a3c', '#fff', '#d4362a']); }
  if (r.broke.length) { BS.fx('brk'); toast(`수정 카드 ${r.broke.length}장이 깨졌습니다`); } if (r.gold) BS.fx('coin'); const nl = Math.max(0, tgt - old - r.total); $('#foe .hp div').style.width = nl / tgt * 100 + '%'; $('#foe .hp span').textContent = `${fmt(nl)} / ${fmt(tgt)}`; $('#sc').textContent = fmt(old + r.total); jolt($('#sc'), 'pop'); await dl(560); before.forEach(c => { mine[c.i].remove(); delete els[c.i]; });
  if (r.win) { $('#foe').className = 'die'; BS.fx('win'); sparks(fx, fy, 40, ['#ffe27a', '#fff', '#9fe0ff']); await dl(850); } busy = false; if (r.lose) return over(); render(); save(); if (G.justWon) { G.justWon = false; victory(); }
}
async function doDisc() { if (busy || !sel.length || !G.disc) return; busy = true; hideTip(); const ids = sel.slice(); ids.forEach((i, k) => put(els[i], [W + 30, H - 130 + k * 8, 40])); BS.fx('deal'); await dl(200); B.discard(G, ids); sel = []; busy = false; if (G.phase == 'over') return over(); render(); save(); }

// ---- 전투 고르기 · 정산 · 상점 ----
function aBlind() {
  const a = $('#area'); a.innerHTML = '<div class="blinds"></div>'; ['첫 번째 적', '두 번째 적', '우두머리'].forEach((t, i) => { const [id, n] = B.foeOf(G, i), at = i == 2 ? 'boss' : 'foe', b = D.BOSS[G.boss], cur = i == G.bi; if (port && i < G.bi) return;
    a.firstChild.insertAdjacentHTML('beforeend', `<div class="bl1 box ${cur ? 'cur' : 'off'}"><h3>${i < G.bi ? '쓰러뜨림' : t}</h3><div class="pic">${pic(at, id, at == 'boss' && !port ? 'bottom:-24px' : 'bottom:-14px')}</div><b>${n}</b><div class="hpv">${port ? '체력 ' : ''}${fmt(B.targetOf(G, i))}</div><p class="${i == 2 ? 'au' : 'dim'}">${i == 2 ? b.d : `보상 $${3 + i}`}</p>${cur ? `<div class="bt"><button class="red" data-go>싸우기</button>${i < 2 ? '<button data-sk>건너뛰기</button>' : ''}</div>` : ''}</div>`); });
  a.querySelector('[data-go]').onclick = () => { BS.fx('btn'); sel = []; B.startBlind(G); render(); save(); const b = B.boss(G); if (b) toast(b.d); }; const s = a.querySelector('[data-sk]'); if (s) { s.onclick = () => { const m = B.skipBlind(G); BS.fx('magic'); render(); save(); toast(m); }; hover(s, () => '싸우지 않고 넘어갑니다. 상점에 들르지 못하는 대신 작은 선물을 받습니다.'); }
}
function aReward() { const a = $('#area'), t = G.reward.reduce((x, r) => x + r[1], 0); a.innerHTML = `<div class="rew box"><h2>승리!</h2>${G.reward.map(r => `<p><span>${r[0]}</span><b class="au">$${r[1]}</b></p>`).join('')}<button class="gold">금화 $${t} 받고 상점으로</button></div>`; a.querySelector('button').onclick = () => { BS.fx('coin'); B.collect(G); render(); save(); }; }
function buy(kind, i) { const e = B.buy(G, kind, i); if (e) return toast(e, 1); BS.fx('buy'); hideTip(); render(); save(); }
function aShop() {
  const a = $('#area'), s = G.shop; a.innerHTML = `<div class="shop"><div class="row" data-r="1"></div><div class="row" data-r="2"></div></div>`; const [r1, r2] = a.querySelectorAll('.row'), good = (row, html, it, cost, f) => { row.insertAdjacentHTML('beforeend', `<div class="good">${html}<button class="gold" ${G.gold < cost ? 'disabled' : ''}>${cost ? '$' + cost : '공짜'}</button></div>`); const g = row.lastChild, v = g.firstElementChild; hover(v, () => info(it)); v.onclick = e => { e.stopPropagation(); if (tipFor == v) return hideTip(); BS.fx('pick'); tipFor = v; tip(v, info(it), [[cost ? '사기 $' + cost : '받기', 'gold', f, G.gold < cost]]); }; g.querySelector('button').onclick = f; };
  const who = D.SELL[s.who]; r1.innerHTML = `<div style="display:flex;align-items:${port ? 'center' : 'flex-end'};gap:4px;${port ? 'width:100%;justify-content:center' : 'flex-direction:column;align-items:center'}"><div class="say">${D.LINE[s.line]}</div><div class="npc" style="${bg('npc', who[0])}${port ? '' : 'height:74px'}"></div></div>`;
  s.cards.forEach((it, i) => it && good(r1, itemHTML(it), it, it.cost, () => buy('card', i))); if (!s.cards.some(x => x)) r1.insertAdjacentHTML('beforeend', '<div class="dim" style="width:150px;text-align:center">카드가 다 팔렸습니다</div>');
  s.packs.forEach((it, i) => it && good(r2, `<div class="pk">${pic('pack', it.id, 'margin:auto')}<b>${D.PACK[it.id][0]}</b></div>`, it, it.cost, () => buy('pack', i))); if (G.relicOffer) good(r2, `<div class="pk">${pic('relic', G.relicOffer, 'margin:5px auto')}<b>${D.RELIC[G.relicOffer][0]}</b></div>`, { t: 'relic', id: G.relicOffer }, 10, () => buy('relic'));
  r2.insertAdjacentHTML('beforeend', `<div style="display:flex;flex-direction:${port ? 'row' : 'column'};gap:8px;align-self:center;${port ? 'width:100%;justify-content:center' : ''}"><button class="green" ${G.gold < B.rrCost(G) ? 'disabled' : ''} style="padding:7px 10px 8px">새로고침 $${B.rrCost(G)}</button><button class="red" style="padding:9px 14px 10px">다음 전투</button></div>`); const b = r2.lastChild.children; b[0].onclick = () => { if (B.reroll(G)) { BS.fx('deal'); hideTip(); render(); save(); } }; b[1].onclick = () => { BS.fx('btn'); hideTip(); B.leaveShop(G); render(); save(); };
}
function aPack() {
  const a = $('#area'), p = G.pack; a.innerHTML = `<div class="packv"><h2>${D.PACK[p.k][0]}</h2><div class="sub">하나를 고르세요</div><div class="row"></div><button>받지 않고 닫기</button></div>`; const r = a.querySelector('.row');
  p.items.forEach((it, i) => { r.insertAdjacentHTML('beforeend', `<div class="good">${itemHTML(it)}<button class="green">고르기</button></div>`); const g = r.lastChild, v = g.firstElementChild, f = () => { const e = B.choose(G, i); if (e) return toast(e, 1); BS.fx('magic'); hideTip(); render(); save(); }; hover(v, () => info(it)); v.onclick = e => { e.stopPropagation(); if (tipFor == v) return hideTip(); tipFor = v; tip(v, info(it), [['고르기', 'green', f]]); }; g.querySelector('button').onclick = f; }); a.querySelector('.packv > button').onclick = () => { B.skipPack(G); BS.fx('btn'); hideTip(); render(); save(); };
}
// ---- 창 ----
function vHands() { const ks = D.HKEYS.filter(k => !D.SECRET.includes(k) || G.played[k]).reverse(); modal(`<h2>족보</h2><table>${ks.map(k => { const [c, m] = B.baseOf(G, k); return `<tr><td><span class="lv">Lv.${G.lv[k]}</span> <b>${D.HAND[k][0]}</b></td><td class="r"><b class="bl">${c}</b> × <b class="rd">${m}</b></td><td class="r dim">${G.played[k]}번 냄</td></tr>`; }).join('')}</table><div class="foot"><button data-x>닫기</button></div>`); }
function vDeck() { const left = new Set(G.phase == 'play' ? G.draw.map(c => c.i) : G.cards.map(c => c.i)); modal(`<h2>덱</h2><div style="text-align:center" class="dim">남은 카드 ${left.size} / ${G.cards.length}${G.phase == 'play' ? ' · 어두운 카드는 이미 뽑음' : ''}</div>${[0, 1, 2, 3].map(s => `<div class="deckrow mini">${G.cards.filter(c => c.s == s).sort((a, b) => b.r - a.r).map(c => `<div class="card ${left.has(c.i) ? '' : 'used'}">${faceHTML(c)}</div>`).join('')}</div>`).join('')}${G.relics.length ? `<h3>가진 유물</h3>${G.relics.map(k => `<div>${D.RELIC[k][0]} <span class="dim">${D.RELIC[k][1]}</span></div>`).join('')}` : ''}<div class="foot"><button data-x>닫기</button></div>`, 'wide'); }
function vOpt() {
  const m = modal(`<h2>설정</h2><label class="set">배경음악 <input type="range" min="0" max="1" step=".05" value="${opt.m}"></label><label class="set">효과음 <input type="range" min="0" max="1" step=".05" value="${opt.s}"></label><div class="set">점수 계산 속도 <button class="sp"></button></div><div class="foot">${G ? '<button class="red" data-q>그만두기</button>' : ''}<button data-full>전체 화면</button><button data-x>닫기</button></div>`, 'nar'), r = m.querySelectorAll('input'), sp = m.querySelector('.sp'), nm = () => sp.textContent = ['보통', '빠름', '아주 빠름'][opt.sp]; nm();
  r[0].oninput = () => { opt.m = +r[0].value; saveOpt(); }; r[1].oninput = () => { opt.s = +r[1].value; saveOpt(); BS.fx('chip'); }; sp.onclick = () => { opt.sp = (opt.sp + 1) % 3; saveOpt(); nm(); }; m.querySelector('[data-full]').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => { }); };
  const q = m.querySelector('[data-q]'); if (q) q.onclick = () => { if (busy) return toast('계산이 끝난 뒤에 누르세요', 1); save(); G = null; closeM(); menu(); };
}
function vHelp() { modal(`<h2>놀이 방법</h2><h3>목표</h3>카드로 포커 족보를 만들어 적의 체력을 0으로 만듭니다. 피해 = <b class="bl">칩</b> × <b class="rd">배수</b>. 한 장(章)마다 적 둘과 우두머리 하나, 제8장의 말라카르를 쓰러뜨리면 승리입니다.<h3>전투</h3>카드를 1~5장 골라 「핸드 내기」. 마음에 안 드는 카드는 「버리기」로 바꿉니다. 핸드를 다 쓰기 전에 이겨야 합니다.<h3>문양</h3>태양 · 잎 · 불꽃 · 심연. 같은 문양 5장이면 플러시입니다.<h3>영웅</h3>상점에서 데려옵니다. 왼쪽부터 차례로 힘을 쓰니 ×배수 영웅은 오른쪽이 좋습니다. 영웅을 누르면 자리를 바꾸거나 팔 수 있습니다.<h3>인연</h3>같은 종족 영웅이 2명이면 배수 +8, 3명이면 배수 ×2.<h3>문장 · 주문 · 유물</h3>문장은 족보 레벨을 올리고, 주문은 카드를 바꾸고, 유물은 끝까지 남습니다.<h3>금화</h3>금화 5개마다 이자 1 (최대 5). 남은 핸드 1회마다 1.<h3>단축키</h3>1~9 카드 고르기 · Enter 내기 · D 버리기 · S 정렬<div class="foot"><button data-x>닫기</button></div>`); }
function vBook() { const o = G; modal(`<h2>영웅 도감</h2><div class="grid">${Object.keys(D.H).map(k => `<div data-k="${k}">${itemHTML({ t: 'hero', id: k })}</div>`).join('')}</div><div id="bi" style="position:sticky;bottom:-12px;background:#1d1428;padding:8px;min-height:62px;text-align:center" class="dim">영웅을 누르면 설명이 나옵니다</div><div class="foot"><button data-x>닫기</button></div>`, 'wide').querySelectorAll('[data-k]').forEach(e => e.onclick = () => { BS.fx('pick'); $('#bi').className = ''; $('#bi').innerHTML = info({ t: 'hero', id: e.dataset.k }); }); }
const rkT = a => a.length ? `<table>${a.map((r, i) => `<tr><td><b class="${i < 3 ? 'au' : 'dim'}">${i + 1}</b></td><td>${esc(r.n || '나')}</td><td class="r"><b>${fmt(r.s)}</b></td><td class="r dim">제${r.a}장</td></tr>`).join('')}</table>` : '<div class="dim" style="text-align:center;padding:8px">아직 기록이 없습니다</div>';
async function fillRank(box) { box.innerHTML = '<div class="dim" style="text-align:center">불러오는 중…</div>'; try { box.innerHTML = rkT(await BRANK.top()); } catch (e) { box.innerHTML = '<div class="dim" style="text-align:center;padding:6px">온라인 순위에 연결할 수 없습니다</div>'; } }
function vRank() { const m = modal(`<h2>순위</h2><h3>온라인 (총 피해)</h3><div class="on"></div><h3>이 기기 기록</h3>${rkT(BRANK.local())}<div class="foot"><button data-x>닫기</button></div>`); fillRank(m.querySelector('.on')); }
function result(title, sub, again) {
  const r = { s: G.total, a: G.ante, best: G.best, bh: G.bestHand }; const m = modal(`<h2>${title}</h2><div style="text-align:center">${sub}</div><table><tr><td>총 피해</td><td class="r"><b class="au">${fmt(r.s)}</b></td></tr><tr><td>가장 센 핸드</td><td class="r">${r.bh ? D.HAND[r.bh][0] : '-'} <b class="au">${fmt(r.best)}</b></td></tr><tr><td>도달</td><td class="r">제${r.a}장</td></tr></table>${again ? '' : `<div class="set sd" style="justify-content:center"><input type="text" maxlength="12" placeholder="닉네임 (12자까지)" value="${esc(opt.nick)}"><button class="blue">순위에 올리기</button></div><h3>온라인 순위</h3><div class="on"></div>`}<div class="foot"></div>`); m.dataset.lock = 1; if (again) return m; fillRank(m.querySelector('.on')); BRANK.addLocal({ n: opt.nick, s: r.s, a: r.a });
  const b = m.querySelector('.sd button'), i = m.querySelector('.sd input'); if (r.s < 1) m.querySelector('.sd').style.display = 'none'; b.onclick = async () => { const n = BRANK.clean(i.value); if (!n) return toast('닉네임을 적어 주세요', 1); if (sent) return; sent = true; b.disabled = true; opt.nick = n; saveOpt(); try { await BRANK.send(n, r.s, r.a); b.textContent = '올렸습니다'; fillRank(m.querySelector('.on')); } catch (e) { sent = false; b.disabled = false; toast('올리지 못했습니다. 인터넷을 확인하세요', 1); } }; return m;
}
function over() { save(); foe(); BS.fx('lose'); BS.music('menu'); const f = B.foeOf(G, G.bi), m = result('패배', `${f[1]}에게 졌습니다. 남은 체력 ${fmt(Math.max(0, B.target(G) - G.score))}`), g = m.querySelector('.foot'); g.innerHTML = '<button class="red">다시 도전</button><button>처음 화면</button>'; g.children[0].onclick = () => { closeM(); start(); }; g.children[1].onclick = () => { G = null; closeM(); menu(); }; }
function victory() { BS.fx('win'); const m = result('대륙을 지켰다!', '총괄 조율사 말라카르를 쓰러뜨렸습니다. 이어서 무한 모드로 계속할 수 있습니다.', 1), g = m.querySelector('.foot'); g.innerHTML = '<button class="red">무한 모드 계속</button><button>여기서 끝내기</button>'; g.children[0].onclick = closeM; g.children[1].onclick = () => { store('bcard_run', null); sent = false; const n = result('승리 기록', '훌륭한 모험이었습니다.'), f = n.querySelector('.foot'); f.innerHTML = '<button>처음 화면</button>'; f.children[0].onclick = () => { G = null; closeM(); menu(); }; }; }
// ---- 첫 화면 ----
function start() { sent = false; sel = []; hideTip(); G = B.newRun(deck); render(); save(); }
function menu() {
  ['#panel', '#heroes', '#cons', '#foe'].forEach(s => $(s).style.display = 'none'); $('#ctrl').innerHTML = ''; for (const k in els) { els[k].remove(); delete els[k]; } hideTip(); $('#bg').className = 'dim'; BS.music('menu'); const a = $('#area'), run = load('bcard_run'); a.className = 'menu'; const fan = [['hero', 'kyle'], ['hero', 'agni'], ['hero', 'voltar'], ['hero', 'sapphire'], ['hero', 'shadow']];
  a.innerHTML = `<div class="logo">B카드</div><div class="sub">멜리스 대륙의 카드 결투</div><div class="fan">${fan.map(([t, id], i) => itemHTML({ t, id }).replace('class="card', `style="transform:translate(${114 + (i - 2) * 48}px,${4 + Math.abs(i - 2) ** 2 * 3}px) rotate(${(i - 2) * 7}deg)" class="card`)).join('')}</div><div class="decks">${Object.entries(D.DECK).map(([k, d]) => `<div class="deck box ${k == deck ? 'on' : ''}" data-d="${k}"><div class="pic">${pic('npc', d[2])}</div><b>${d[0]}</b><div class="dim">${d[1]}</div></div>`).join('')}</div><div class="mb">${run && run.v == 2 ? '<button class="go green" data-c>이어하기</button>' : ''}<button class="go red" data-n>새 게임</button></div><div class="mb"><button data-r>순위</button><button data-b>영웅 도감</button><button data-h>도움말</button><button data-o>설정</button></div>`;
  a.querySelectorAll('[data-d]').forEach(e => e.onclick = () => { deck = e.dataset.d; BS.fx('pick'); menu(); }); const on = (s, f) => { const e = a.querySelector(s); if (e) e.onclick = () => { BS.fx('btn'); f(); }; }; on('[data-c]', () => { G = run; sel = []; sent = false; render(); }); on('[data-n]', start); on('[data-r]', vRank); on('[data-b]', vBook); on('[data-h]', vHelp); on('[data-o]', vOpt);
}
addEventListener('resize', fit); addEventListener('contextmenu', e => e.preventDefault()); st.addEventListener('click', e => { if (tipFor && !e.target.closest('#tip')) hideTip(); });
addEventListener('keydown', e => { if (e.target.tagName == 'INPUT') return; const md = $('#modal').classList.contains('on'); if (e.key == 'Escape') { if (md) { if ($('#modal').dataset.lock != 1) closeM(); } else if (G) vOpt(); return; } if (md || !G || G.phase != 'play' || busy) return; if (/^[1-9]$/.test(e.key)) { const c = G.hand[+e.key - 1]; if (c) tap(c.i); } else if (e.key == 'Enter') { e.preventDefault(); doPlay(); } else if (e.key == 'd' || e.key == 'ㅇ') doDisc(); else if (e.key == 's' || e.key == 'ㄴ') { sort = sort == 'r' ? 's' : 'r'; cards(); } });
saveOpt(); fit(); menu(); window.BUI = { get G() { return G; }, set G(v) { G = v; }, render, get busy() { return busy; } };
})();
