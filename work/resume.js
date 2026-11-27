// やまみちカルテ 経路計算の再開用スクリプト
// 使い方は RESUME.md を参照。https://nlftp.mlit.go.jp/ksj/index.html を開いたタブで実行する。
// 手順1: loadBase() で人口メッシュと病院を読み込む
// 手順2: window._REG に checkpoint の regs を入れる（中身を貼り付ける）
// 手順3: runRemaining(remainingMeshIds) で残りを計算
// 手順4: exportPartial() で続きの結果をダウンロードし、merge.py で checkpoint と合わせる

window.unzipList = async (url) => {
  const buf = await (await fetch(url)).arrayBuffer(); const dv = new DataView(buf);
  let eocd = -1; for (let i = buf.byteLength - 22; i >= 0; i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
  const n = dv.getUint16(eocd + 10, true), cdOff = dv.getUint32(eocd + 16, true); let p = cdOff; const ents = [];
  for (let k = 0; k < n; k++) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    const nb = new Uint8Array(buf, p + 46, nl); let name; try { name = new TextDecoder('utf-8', { fatal: true }).decode(nb); } catch (e) { name = new TextDecoder('shift_jis').decode(nb); }
    ents.push({ name, method, csize, usize, lho }); p += 46 + nl + el + cl;
  }
  return { buf, ents };
};
window.unzipFile = async (z, e) => {
  const dv = new DataView(z.buf); const p = e.lho; const nl = dv.getUint16(p + 26, true), el = dv.getUint16(p + 28, true);
  const data = new Uint8Array(z.buf, p + 30 + nl + el, e.csize); if (e.method === 0) return data.slice().buffer;
  return await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
};
window.readDBF = (dbf, enc) => {
  const dv = new DataView(dbf); const nrec = dv.getUint32(4, true), hlen = dv.getUint16(8, true), rlen = dv.getUint16(10, true); const fields = [];
  for (let o = 32; o < hlen - 1; o += 32) { const nm = new TextDecoder().decode(new Uint8Array(dbf, o, 11)).replace(/\0.*$/, ''); fields.push({ nm, len: dv.getUint8(o + 16) }); }
  const dec = new TextDecoder(enc || 'utf-8'); const recs = [];
  for (let i = 0; i < nrec; i++) { let off = hlen + i * rlen + 1; const r = {}; for (const f of fields) { r[f.nm] = dec.decode(new Uint8Array(dbf, off, f.len)).trim(); off += f.len; } recs.push(r); }
  return { fields, recs };
};

window.loadBase = async () => {
  const FULL = new Set(['34208', '34209', '34210', '34214', '34215', '34368', '34369', '34431', '34462', '34545']);
  const PART = new Set(['34101', '34102', '34103', '34104', '34105', '34106', '34107', '34108', '34202', '34203', '34204', '34205', '34207', '34211', '34212', '34213']);
  const cen = id => { const a = +id.slice(0, 2), b = +id.slice(2, 4), c = +id[4], d = +id[5], e = +id[6], f = +id[7]; return [b + 100 + d * 7.5 / 60 + f * 45 / 3600 + 22.5 / 3600, a / 1.5 + c * 5 / 60 + e * 30 / 3600 + 15 / 3600]; };
  const z = await unzipList('/ksj/gml/data/m1kr6/m1kr6-24/1km_mesh_2024_34_SHP.zip');
  const { recs } = readDBF(await unzipFile(z, z.ents.find(e => e.name.endsWith('.dbf'))), 'utf-8');
  const M = [];
  for (const r of recs) {
    const p = +r.PTN_2020 || 0; if (p <= 0) continue;
    const codes = r.SHICODE.split(/[^0-9]+/).filter(Boolean);
    const full = codes.some(c => FULL.has(c)), part = codes.some(c => PART.has(c));
    let kind = ''; if (full) kind = '全域'; else if (part && p <= 200) kind = '一部(低密度)'; else continue;
    const [lon, lat] = cen(r.MESH_ID);
    M.push({ id: r.MESH_ID, code: codes[0], kind, pop: p, p65_25: +r.PTC_2025 || 0, p25: +r.PTN_2025 || 0, lon, lat });
  }
  window._M = M;
  const z4 = await unzipList('/ksj/gml/data/P04/P04-20/P04-20_34_GML.zip');
  const g4 = JSON.parse(new TextDecoder().decode(await unzipFile(z4, z4.ents.find(e => e.name.endsWith('.geojson')))));
  window._HOS = g4.features.filter(f => f.properties.P04_001 === 1).map(f => ({ n: f.properties.P04_002, x: f.geometry.coordinates[0], y: f.geometry.coordinates[1] }));
  return { meshes: M.length, hospitals: window._HOS.length };
};

const km = (a, b) => { const r = Math.PI / 180, dx = (a.x - b.x) * Math.cos((a.y + b.y) / 2 * r) * 111.32, dy = (a.y - b.y) * 110.57; return Math.hypot(dx, dy); };
const tri = (x, y, d) => [[x - d, y - d], [x + d, y - d], [x, y + d], [x - d, y - d]];
window._polys = (cat, c) => {
  const D = 0.0004;
  let regs = window._REG.filter(r => (cat === 'winter' ? (r[0] === 'winter' || r[0] === 'snow') : r[0] === cat) && !(cat === 'work' && /４ｔ/.test(r[5])));
  regs = regs.map(r => ({ r, d: km({ x: r[2], y: r[3] }, c) })).filter(o => o.d < 50).sort((a, b) => a.d - b.d).slice(0, 24);
  return regs.map(o => tri(o.r[2], o.r[3], D));
};
window._mx = async (src, tgt, ex) => {
  const body = { sources: src.map(p => ({ lat: p.y, lon: p.x })), targets: tgt.map(p => ({ lat: p.y, lon: p.x })), costing: 'auto' };
  if (ex && ex.length) body.exclude_polygons = ex;
  for (let a = 0; a < 3; a++) {
    try {
      const r = await fetch('https://valhalla1.openstreetmap.de/sources_to_targets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.status === 429) { await new Promise(s => setTimeout(s, 5000)); continue; }
      const j = await r.json(); if (!j.sources_to_targets) return { err: j.error || r.status };
      return { m: j.sources_to_targets.map(row => { let best = null; for (const c of row) { if (c && c.time != null && (best == null || c.time < best.t)) best = { t: c.time, d: c.distance, i: c.to_index }; } return best; }) };
    } catch (e) { await new Promise(s => setTimeout(s, 3000)); }
  }
  return { err: 'fail' };
};

// remainingIds: checkpoint の remainingMeshIds
window.runRemaining = async (remainingIds) => {
  const want = new Set(remainingIds); const M = window._M;
  const idx = M.map((m, i) => want.has(m.id) ? i : -1).filter(i => i >= 0)
    .sort((a, b) => (M[a].code + M[a].lat.toFixed(1)).localeCompare(M[b].code + M[b].lat.toFixed(1)) || M[a].lon - M[b].lon);
  const J = window._job = { done: 0, total: 0, err: [], running: true }; window._R2 = window._R2 || {};
  try {
    const chunks = []; for (let i = 0; i < idx.length; i += 20) chunks.push(idx.slice(i, i + 20)); J.total = chunks.length * 4;
    for (const ch of chunks) {
      if (J.abort) break;
      const pts = ch.map(i => ({ x: M[i].lon, y: M[i].lat }));
      const c = { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
      const tg = window._HOS.map(d => ({ ...d, k: km(d, c) })).sort((a, b) => a.k - b.k).slice(0, 5);
      for (const sc of ['base', 'winter', 'rain', 'work']) {
        const ex = sc === 'base' ? null : window._polys(sc, c); let res;
        if (sc !== 'base' && (!ex || !ex.length)) res = { m: null };
        else { res = await window._mx(pts, tg, ex); await new Promise(s => setTimeout(s, 1100)); }
        if (res.err) J.err.push([sc, M[ch[0]].id, String(res.err)]);
        ch.forEach((mi, j) => { const R = window._R2[M[mi].id] || (window._R2[M[mi].id] = {}); R[sc] = res.m === null ? 'same' : (res.m ? (res.m[j] ? [res.m[j].t, res.m[j].d, tg[res.m[j].i].n] : 'none') : 'err'); });
        J.done++;
      }
    }
  } catch (e) { J.fatal = String(e); }
  J.running = false;
};

// 続きの結果（メッシュID→結果）をダウンロードする。途中で止めてもよい
window.exportPartial = (name) => {
  const complete = {}; for (const [id, v] of Object.entries(window._R2 || {})) { if (v.base !== undefined && v.winter !== undefined && v.rain !== undefined && v.work !== undefined) complete[id] = v; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ saved: new Date().toISOString(), results: complete })], { type: 'application/json' }));
  a.download = name || 'yamamichi_partial.json'; document.body.appendChild(a); a.click(); a.remove();
  return Object.keys(complete).length;
};
