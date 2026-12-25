// 순위: 인터넷이 되면 Firestore(bcard-e2281), 안 되면 이 기기 기록만
(function () {
const BASE = window.BCARD_DB || 'https://firestore.googleapis.com/v1/projects/bcard-e2281/databases/(default)/documents';
async function req(p, body) { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); try { const r = await fetch(BASE + p, { method: 'POST', body: JSON.stringify(body), signal: c.signal }); if (!r.ok) throw Error(r.status); return await r.json(); } finally { clearTimeout(t); } }
const clean = n => [...String(n).replace(/[<>&"'\s]+/g, ' ').trim()].slice(0, 12).join('');
window.BRANK = {
  clean,
  async top() { const j = await req(':runQuery', { structuredQuery: { from: [{ collectionId: 'rank' }], orderBy: [{ field: { fieldPath: 's' }, direction: 'DESCENDING' }], limit: 20 } }), seen = {}; return j.filter(x => x.document).map(x => { const f = x.document.fields; return { n: f.n.stringValue, s: +f.s.integerValue, a: +f.a.integerValue }; }).filter(x => !seen[x.n] && (seen[x.n] = 1)).slice(0, 10); },
  send(n, s, a) { return req('/rank', { fields: { n: { stringValue: clean(n) }, s: { integerValue: String(Math.max(1, Math.min(1e8, Math.floor(s)))) }, a: { integerValue: String(Math.min(100, a)) } } }); },
  local() { try { const a = JSON.parse(localStorage.bcard_rec || '[]'); return Array.isArray(a) ? a.filter(x => x && typeof x == 'object') : []; } catch (e) { return []; } },
  addLocal(r) { try { const a = this.local(); a.push(r); a.sort((x, y) => y.s - x.s); localStorage.bcard_rec = JSON.stringify(a.slice(0, 10)); } catch (e) { } },
};
})();
