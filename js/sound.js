// 소리: 배경음 10곡(snd/*.mp3)과 효과음(js/sfx.js). 곡은 전투와 상점을 오가도 끊기지 않고 이어짐
(function () {
const SONG = [['maple', '단풍 선술집의 저녁'], ['lighthouse', '등대섬의 밤'], ['hearth', '모닥불 곁에서'], ['mugs', '느린 맥주잔'], ['silverwood', '은빛 숲의 자장가'], ['traveler', '여행자의 이야기'], ['rain', '비 오는 루미안'], ['harbor', '사금 항구의 뱃노래'], ['ashking', '잿빛 왕의 그림자', 1], ['lastlamp', '마지막 등불', 1]];
const vol = { m: .5, s: .7, f: .35 }; let ac, sg, fg, buf = {}, on = false, mode = 'inn', cur = null, list = [], keep = null, only = false, cb = null;
const PEN = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];      // 점수 셈 소리는 다섯 음 음계로 올라감
async function init() {
  if (ac) { if (ac.state == 'suspended') ac.resume(); start(); retry(); return; } const C = window.AudioContext || window.webkitAudioContext; on = true; start(); if (!C) return; ac = new C(); sg = ac.createGain(); fg = ac.createGain(); const k = ac.createDynamicsCompressor(); sg.connect(k); fg.connect(k); k.connect(ac.destination); setVol();
  for (const n in window.BSFX) { const s = atob(BSFX[n].split(',')[1]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); ac.decodeAudioData(a.buffer, b => { buf[n] = b; if (n == 'hearth') { const q = ac.createBufferSource(); q.buffer = b; q.loop = true; q.loopStart = .06; q.loopEnd = b.duration - .06; q.connect(fg); q.start(); } }, () => { }); }
}
function setVol() { if (ac) { sg.gain.value = vol.s * .9; fg.gain.value = vol.f * .5; } if (cur && !cur.fade) cur.a.volume = vol.m * .8; if (cur) vol.m > 0 ? on && !document.hidden && cur.a.paused && cur.a.play().catch(() => { }) : cur.a.pause(); }
function retry() { if (cur && cur.a.paused && vol.m > 0 && !document.hidden) cur.a.play().catch(() => { }); }      // 폰은 손을 뗄 때부터 재생이 허용되므로 다시 시도
function fx(n, k = 0) { if (!ac || !buf[n] || vol.s <= 0) return; const q = ac.createBufferSource(); q.buffer = buf[n]; q.playbackRate.value = n == 'chip' || n == 'mult' || n == 'x' ? 2 ** (PEN[Math.min(PEN.length - 1, k)] / 12) : /pick|drop|deal|btn|flip/.test(n) ? .94 + Math.random() * .12 : 1; q.connect(sg); q.start(); }
function fade(o, to, ms, end) { const from = o.a.volume, t0 = Date.now(); clearInterval(o.fade); o.fade = setInterval(() => { const p = Math.min(1, (Date.now() - t0) / ms); try { o.a.volume = from + (to() - from) * p; } catch (e) { } if (p == 1) { clearInterval(o.fade); o.fade = 0; if (end) end(); } }, 40); }
function go(id, at) { const old = cur, a = new Audio('snd/' + id + '.mp3?v=' + (window.BV || 0)); a.volume = 0; if (at) a.currentTime = at; cur = { id, a }; const me = cur; a.onended = () => { if (cur == me) only ? go(id) : next(); }; a.onerror = () => { if (cur == me) cur = null; }; if (vol.m > 0 && !document.hidden) a.play().catch(() => { }); fade(me, () => vol.m * .8, 1400); if (old) fade(old, () => 0, 900, () => { old.a.pause(); old.a.onended = null; }); if (cb) cb(me.id); }
function next() { const p = SONG.filter(s => !!s[2] == (mode == 'boss')).map(s => s[0]); list = list.filter(x => p.includes(x) && (!cur || x != cur.id)); if (!list.length) { list = p.filter(x => !cur || x != cur.id); for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } } go(list.shift()); }
function start() { if (on && !cur) next(); }
function music(m) { m = m == 'boss' ? 'boss' : 'inn'; if (m == mode) return; mode = m; if (!on || only) return; if (m == 'boss') { if (cur) keep = [cur.id, cur.a.currentTime]; list = []; next(); } else if (keep) { go(...keep); keep = null; } else next(); }
document.addEventListener('visibilitychange', () => { const h = document.hidden; if (ac) h ? ac.suspend() : ac.resume(); if (cur) h ? cur.a.pause() : vol.m > 0 && cur.a.play().catch(() => { }); });
addEventListener('pointerdown', init); addEventListener('pointerup', init); addEventListener('touchend', init); addEventListener('keydown', init);
window.BS = { fx, music, next, songs: SONG, pick: go, now: () => cur && cur.id, get only() { return only; }, set only(v) { only = v; }, set onsong(f) { cb = f; }, set: (m, s, f) => { vol.m = m; vol.s = s; if (f != null) vol.f = f; setVol(); } };
})();
