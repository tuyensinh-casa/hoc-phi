{
/* ============================================================ tiện ích */
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { if (v === '' || v == null) return 0; if (typeof v === 'number') return v; const s = String(v).replace(/\s/g, '').replace(/đ$/i, ''); const n = +s.replace(/\./g, '').replace(',', '.'); return isNaN(n) ? 0 : n; };
const money = v => Math.round(+v || 0).toLocaleString('vi-VN');
const pct = v => (Math.round((+v || 0) * 1000) / 10).toLocaleString('vi-VN') + '%';
const fd = s => s ? HP.fmtD(typeof s === 'number' ? s : HP.toN(s)) : '';
const fm = s => fd(s).slice(3);
const clone = o => JSON.parse(JSON.stringify(o ?? null));
const safe = s => String(s).replace(/[^A-Za-z0-9_\-.~:@+]/g, '_').replace(/^\.+$/, '_');
const todayS = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const KY = [1, 3, 6, 12];
const toast = (t, ms = 2800) => { const e = $('#toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => e.style.display = 'none', ms); };
const ask = (title, bodyHTML, ok = 'Đồng ý', read) => new Promise(res => {
  const d = $('#dlg'); $('#dlgT').textContent = title; $('#dlgB').innerHTML = bodyHTML; $('#dlgOk').textContent = ok; $('#dlgOk').hidden = !ok; $('#dlgNo').textContent = ok ? 'Hủy' : 'Đóng';
  d.onclose = () => { const yes = d.returnValue === 'yes'; res(yes ? (read ? read($('#dlgB')) : true) : false); }; d.returnValue = ''; d.showModal();
  if (ask.after) { ask.after($('#dlgB')); ask.after = null; }
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
const optList = (arr, val, blank = true) => (blank ? '<option value=""></option>' : '') + arr.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(val ?? '') ? 'selected' : ''}>${esc(t)}</option>`; }).join('');
const empty = (t, sub = '') => `<div class="card" style="text-align:center;padding:36px 18px"><b>${t}</b>${sub ? `<p class="muted" style="margin:6px 0 0">${sub}</p>` : ''}</div>`;
const ph = (title, sub, actions = '') => `<div class="ph"><div class="t"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="bar">${actions}</div>` : ''}</div>`;

/* ============================================================ trạng thái & dữ liệu */
const COLS = ['hs', 'lichsu', 'kythu', 'kyhs', 'sothu', 'tienan', 'phatsinh', 'dongphuc'];
const S = { coSo: 'FLC', cfg: undefined, loaded: {}, q: '', f: {}, ky: null, sel: null, tab: {}, imp: null, tv: {}, cfgDraft: null, busy: false };
COLS.forEach(c => S[c] = {});
let db = null, dl = null, unsubs = [], ver = 0, cache = {}, dirty = false;
try { const c = localStorage.getItem('hp_coso'); if (c) S.coSo = c; } catch (e) {}

const base = () => `cs/${S.coSo}`;
function subscribe() {
  unsubs.forEach(u => u()); unsubs = []; S.loaded = {}; S.cfg = undefined; COLS.forEach(c => S[c] = {}); S.ky = null; inval(); render();
  if (!db) return;
  const timer = setTimeout(() => { if (S.cfg === undefined) { S.netSlow = true; render(); } }, 10000);
  unsubs.push(db.doc(`cfg/${S.coSo}`).onSnapshot(s => {
    if (!s.metadata.fromCache || s.exists) { clearTimeout(timer); S.netSlow = false; }
    S.cfg = s.exists ? clone(s.data()) : (s.metadata.fromCache ? undefined : null);
    inval(); render();
  }, e => { clearTimeout(timer); S.err = e.message; render(); }));
  for (const n of COLS) {
    unsubs.push(db.collection(`${base()}/${n}`).onSnapshot(s => {
      const o = {}; s.docs.forEach(d => { o[d.id] = Object.assign({ _id: d.id }, d.data()); }); S[n] = o;
      if (!s.metadata.fromCache) S.loaded[n] = true;
      inval(); soon();
    }, e => { S.err = e.message; render(); }));
  }
}
function inval() { ver++; }
let soonT = 0;
function soon() { clearTimeout(soonT); soonT = setTimeout(() => render(), 120); }
async function put(path, data) {
  try { await db.doc(path).set(data); return true; }
  catch (e) { toast(e.code === 'quota_exceeded' ? 'Dữ liệu đã đầy, không lưu được' : 'Không lưu được: ' + (e.message || e.code), 5000); return false; }
}
async function del(path) { try { await db.doc(path).delete(); return true; } catch (e) { toast('Không xóa được: ' + (e.message || e.code)); return false; } }

/* ---------- kỳ thu ---------- */
const kyList = () => Object.values(S.kythu).sort((a, b) => String(a.dau).localeCompare(String(b.dau)));
const kyById = id => S.kythu[id];
function curKy() {
  const L = kyList(); if (!L.length) return null;
  if (S.ky && S.kythu[S.ky]) return S.kythu[S.ky];
  const d = L.filter(k => k.trangThai !== 'chot'); return d[0] || L[L.length - 1];
}
const kyOpts = (val, extra = []) => optList([...extra, ...kyList().slice().reverse().map(k => [k._id, `${k.ten}${k.trangThai === 'chot' ? ' (đã chốt)' : ''}`])], val, false);
function kyCtx(K) { return HP.ctx(S.cfg, S.coSo, { ten: K.ten, dau: K.dau, cuoi: K.cuoi, id: K._id, truocTu: K.truocTu, truocDen: K.truocDen }); }

/* ---------- học sinh ---------- */
const allHS = () => Object.values(S.hs).sort((a, b) => String(a.ma).localeCompare(String(b.ma)));
const hsByMa = ma => S.hs[safe(ma)] || Object.values(S.hs).find(h => h.ma === ma);
const studentName = ma => (hsByMa(ma) || {}).ten || '';
const lopList = () => [...new Set(allHS().map(h => h.lop).filter(Boolean))].sort();
const hsOptions = val => optList(allHS().map(h => [h.ma, `${h.ma} – ${h.ten}${h.lop ? ' (' + h.lop + ')' : ''}`]), val);
function filterHS(list, q, f = {}) {
  const nq = norm(q);
  return list.filter(h => {
    if (nq && !norm(`${h.ma} ${h.ten} ${h.lop} ${h.tenKH} ${h.sdt}`).includes(nq)) return false;
    if (f.lop && h.lop !== f.lop) return false;
    if (f.tt && (h.trangThai || '') !== f.tt) return false;
    return true;
  });
}
// ngày đã đóng HP đến khi bắt đầu dùng phần mềm
const legacyDen = ma => Math.max(0, ...Object.values(S.lichsu).filter(x => x.ma === ma).map(x => HP.toN(x.den)));
const hpDenDau = h => h.hpDenDau ? HP.toN(h.hpDenDau) : legacyDen(h.ma);
const soDuNgay = () => (S.cfg && S.cfg.SoDuNgay) || '2026-12-31';

/* ---------- tính toán ---------- */
function normSothu() {
  const byTen = {}; kyList().forEach(k => byTen[k.ten] = k._id);
  return Object.values(S.sothu).map(x => x.kyId ? x : Object.assign({}, x, { kyId: byTen[x.kyTen] || 'DAU' }));
}
function frozen(K, ma) { return S.kyhs[`${K._id}__${safe(ma)}`]; }
function calc() {
  if (cache.v === ver) return cache;
  const cfg = S.cfg; if (!cfg) return {};
  const tienan = {}; Object.values(S.tienan).forEach(t => tienan[t.ma] = t.months || {});
  const sothu = normSothu();
  const hs = allHS();
  const kys = kyList();
  const per = {};   // per[kyId][ma] = bill view
  const paid = {};  // paidTo đang chạy
  hs.forEach(h => paid[h.ma] = hpDenDau(h));
  for (const K of kys) {
    const C = kyCtx(K); const isChot = K.trangThai === 'chot';
    const data = { sothu, tienan, phatsinh: Object.values(S.phatsinh), dongphuc: Object.values(S.dongphuc) };
    const m = per[K._id] = {};
    for (const h of hs) {
      const fz = isChot ? frozen(K, h.ma) : null;
      if (isChot) {
        if (fz) { m[h.ma] = Object.assign({ frozen: true }, fz); if (fz.hpDen) paid[h.ma] = Math.max(paid[h.ma], HP.toN(fz.hpDen)); }
        continue;
      }
      try {
        const b = HP.billing(C, h, Object.assign({ lichsu: [{ ma: h.ma, den: HP.toS(paid[h.ma]) }] }, data));
        m[h.ma] = liveView(C, K, h, b);
        if (b.O) paid[h.ma] = Math.max(paid[h.ma], b.N);
      } catch (e) { m[h.ma] = { ma: h.ma, warn: ['Lỗi tính: ' + e.message], phaiNop: 0, lines: { I: [], II: [], B: [] }, misa: [] }; }
    }
  }
  // sổ cái công nợ
  const ledger = {};
  for (const h of hs) {
    const st = sothu.filter(x => x.ma === h.ma);
    const payK = id => st.filter(x => x.kyId === id).reduce((s, x) => s + num(x.tien), 0);
    let bal = num(h.soDuDau) - payK('DAU');
    const rows = [];
    for (const K of kys) {
      const v = per[K._id][h.ma]; const pn = v ? num(v.phaiNop) : 0; const pd = payK(K._id);
      rows.push({ K, noTruoc: bal, phaiNop: pn, tong: bal + pn, daNop: pd, conLai: bal + pn - pd });
      bal = bal + pn - pd;
    }
    const known = new Set(['DAU', ...kys.map(k => k._id)]);
    const other = st.filter(x => !known.has(x.kyId)).reduce((s, x) => s + num(x.tien), 0);
    ledger[h.ma] = { soDu: num(h.soDuDau), traDau: payK('DAU'), rows, bal: bal - other, byKy: Object.fromEntries(rows.map(r => [r.K._id, r])), payments: st };
  }
  cache = { v: ver, hs, kys, per, ledger, sothu, tienan, paidNow: paid };
  return cache;
}
// khung biểu phí / MISA từ kết quả engine
function liveView(C, K, h, b) {
  return {
    ma: h.ma, ten: h.ten, lop: h.lop, ky: num(h.ky), paidTo: b.paidTo ? HP.toS(b.paidTo) : '',
    hpTu: b.O ? HP.toS(b.J) : '', hpDen: b.O ? HP.toS(b.N) : '', soThang: b.O,
    hp: b.hp, banTru: b.banTru, btDays: b.btDays, ptt: b.ptt, hl: b.hl, bus: b.bus, dongPhuc: b.dongPhuc, trongMuon: b.trongMuon, nopMuon: b.nopMuon, khac: b.khac,
    tongThu: b.tongThu, tongHoan: b.tongHoan, cpDays: b.cpDays, leDays: b.leDays, phaiNop: b.phaiNop, ud: b.ud, warn: b.warn,
    lines: noticeLines(C, K, h, b), misa: misaLines(C, K, h, b), dp: b.dpList.map(x => ({ hh: x.hh, ten: x.ten, dvt: x.dvt, sl: num(x.sl), gia: num(x.gia) })),
  };
}

/* ============================================================ khung & điều hướng */
const NAV = [
  ['', [['tong-quan', 'Tổng quan', '⌂']]],
  ['THIẾT LẬP (làm 1 lần)', [['cai-dat', 'Cài đặt phí & ưu đãi', 1], ['hoc-sinh', 'Hồ sơ học sinh', 2], ['uu-dai', 'Học phí & ưu đãi từng bé', 3], ['so-du', 'Số dư đầu kỳ', 4]]],
  ['HẰNG THÁNG', [['tien-an', 'Sổ tiền ăn', 5], ['phat-sinh', 'Phát sinh & đồng phục', 6]]],
  ['KỲ THU', [['ky-thu', 'Tạo & chốt kỳ thu', 7], ['bieu-phi', 'Biểu phí gửi PH', 8], ['misa', 'Xuất MISA', 9]]],
  ['THEO DÕI', [['thu-tien', 'Thu tiền', 10], ['cong-no', 'Công nợ', 11], ['so-qd', 'Sổ quyết định riêng', '§'], ['du-toan', 'Dự toán', 12], ['tu-van', 'Tư vấn phụ huynh', '?']]],
];
const VIEWS = {};
const route = () => { const h = location.hash.slice(1).split('/')[0]; return VIEWS[h] ? h : 'tong-quan'; };
function drawNav() {
  const r = route();
  $('#nav').innerHTML = NAV.map(([g, items]) => (g ? `<div class="grp">${g}</div>` : '') + items.map(([id, t, n]) => `<a href="#${id}" class="${id === r ? 'on' : ''}"><span class="n">${n}</span>${t}</a>`).join('')).join('');
  const TB = [['tong-quan', 'Tổng quan', '⌂'], ['ky-thu', 'Kỳ thu', 7], ['bieu-phi', 'Biểu phí', 8], ['thu-tien', 'Thu tiền', 10]];
  $('#tabbar').innerHTML = TB.map(([id, t, n]) => `<a href="#${id}" class="${id === r ? 'on' : ''}"><span class="n">${n}</span>${t}</a>`).join('') + `<button id="tbMore" class="${TB.some(x => x[0] === r) ? '' : 'on'}"><span class="n">☰</span>Thêm</button>`;
  $('#shNav').innerHTML = $('#nav').innerHTML;
  $('#tbMore').onclick = () => { $('#sheet').hidden = false; };
  $('#navM').innerHTML = NAV.map(([g, items]) => `<optgroup label="${esc(g || 'Chung')}">${items.map(([id, t]) => `<option value="${id}" ${id === r ? 'selected' : ''}>${esc(t)}</option>`).join('')}</optgroup>`).join('');
}
function render(force) {
  const a = document.activeElement;
  if (!force && a && a.closest && a.closest('#app') && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && a.type !== 'file' && a.type !== 'checkbox') { dirty = true; return; }
  if (!force && $('#dlg').open) { dirty = true; return; }
  dirty = false;
  drawNav();
  const r = route(); const app = $('#app');
  if (!db) { app.innerHTML = `<p class="loading">${S.noDb ? 'Không kết nối được kho dữ liệu. Hãy đăng nhập claude.ai và mở lại trang.' : 'Đang kết nối kho dữ liệu…'}</p>`; return; }
  if (S.cfg === undefined) { app.innerHTML = `<p class="loading">${S.netSlow ? 'Chưa tải được dữ liệu, mạng có thể đang chậm…' : 'Đang tải dữ liệu…'}</p>`; return; }
  if (S.cfg === null) { app.innerHTML = noCfg(); bindNoCfg(); return; }
  const sy = window.scrollY;
  try { VIEWS[r](app); } catch (e) { console.error(e); app.innerHTML = `<div class="card"><b>Có lỗi khi hiển thị trang này.</b><p class="muted">${esc(e.message)}</p></div>`; }
  if (!force) window.scrollTo(0, sy);
}
document.addEventListener('focusout', () => setTimeout(() => { if (dirty && !(document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))) render(); }, 60));
addEventListener('hashchange', () => { S.imp = null; render(true); window.scrollTo(0, 0); });
const setCoSo = v => { S.coSo = v; try { localStorage.setItem('hp_coso', v); } catch (x) {} S.sel = null; S.cfgDraft = null; $('#coso').value = v; $('#cosoM').value = v; subscribe(); };
$('#cosoM').innerHTML = $('#coso').innerHTML; $('#coso').value = S.coSo; $('#cosoM').value = S.coSo;
$('#coso').onchange = e => setCoSo(e.target.value); $('#cosoM').onchange = e => setCoSo(e.target.value);
$('#navM').onchange = e => { location.hash = e.target.value; };
$('#shX').onclick = () => { $('#sheet').hidden = true; };
$('#sheet').onclick = e => { if (e.target.id === 'sheet' || e.target.closest('a')) $('#sheet').hidden = true; };
$('#dlg').addEventListener('close', () => setTimeout(() => { if (dirty) render(); }, 30));

function noCfg() {
  return `${ph(`Cơ sở ${esc(S.coSo)} chưa có dữ liệu`, 'Bắt đầu bằng việc tạo phần cài đặt cho cơ sở này.')}
  <div id="seedBox"></div>
  <div class="card"><h2>Sao chép cài đặt từ cơ sở khác</h2><p class="muted">Chép chính sách, danh mục ưu đãi, đơn giá và mã MISA, sau đó sửa lại ở mục Cài đặt.</p>
  <div class="bar"><select id="ncFrom" style="width:auto">${['FLC', 'HK', 'KM'].filter(x => x !== S.coSo).map(x => `<option>${x}</option>`).join('')}</select><button class="pri" id="ncCopy">Sao chép cài đặt</button></div></div>`;
}
async function seedOffer() {
  if (!$('#seedBox')) return;
  seedOffer.c = seedOffer.c || {};
  if (!(S.coSo in seedOffer.c)) { seedOffer.c[S.coSo] = null; try { const r = await fetch(`seed-${S.coSo}.json`); if (r.ok) seedOffer.c[S.coSo] = await r.json(); } catch (e) {} }
  const docs = seedOffer.c[S.coSo]; const box = $('#seedBox');
  if (!docs || !box || box.innerHTML) return;
  const n = Object.keys(docs).filter(k => k.includes('/hs/')).length;
  box.innerHTML = `<div class="card"><h2>Có sẵn dữ liệu chuyển từ file Excel</h2><p>${n} học sinh, ưu đãi, ngày đã đóng học phí, tiền ăn và cài đặt của cơ sở ${esc(S.coSo)}.</p><div class="bar"><button class="pri" id="seedGo">Nạp dữ liệu ban đầu</button><span id="seedProg" class="muted"></span></div></div>`;
  $('#seedGo').onclick = async () => {
    $('#seedGo').disabled = true; S.busy = true;
    const keys = Object.keys(docs).filter(k => !k.startsWith('cfg/')).concat(Object.keys(docs).filter(k => k.startsWith('cfg/')));
    let i = 0, bad = 0;
    for (const k of keys) { if (!(await put(k, docs[k]))) bad++; i++; const pr = $('#seedProg'); if (pr) pr.textContent = `Đã nạp ${i}/${keys.length}… đừng đóng trang`; await sleep(20); }
    S.busy = false; toast(bad ? `Xong, ${bad} mục lỗi` : 'Đã nạp xong dữ liệu', 5000);
  };
}
function bindNoCfg() {
  seedOffer();
  $('#ncCopy').onclick = async () => {
    const src = await db.doc(`cfg/${$('#ncFrom').value}`).get();
    if (!src.exists) return toast('Cơ sở nguồn cũng chưa có cài đặt');
    const c = clone(src.data()); c.chuongTrinh = []; await put(`cfg/${S.coSo}`, c); toast('Đã tạo cài đặt');
  };
}

/* ============================================================ TỔNG QUAN */
VIEWS['tong-quan'] = app => {
  const { hs, per, ledger } = calc(); const cf = S.cfg; const cs = (cf.coSo || {})[S.coSo] || {};
  const act = hs.filter(h => h.trangThai === 'Đang học');
  const K = curKy();
  const missHP = act.filter(h => !num(h.hpGoc) && !num(h.hpCoDinh)).length, missKy = act.filter(h => !num(h.ky)).length;
  const missDen = act.filter(h => !hpDenDau(h)).length;
  const coSoDu = hs.filter(h => h.soDuDau !== undefined && h.soDuDau !== '').length;
  const lastMonth = K ? HP.toS(HP.som(HP.toN(K.dau), -1)).slice(0, 7) : '';
  const taDone = Object.values(S.tienan).some(t => (t.months || {})[lastMonth]);
  const v = K ? per[K._id] || {} : {};
  const tot = k => Object.values(v).reduce((s, x) => s + num(x[k]), 0);
  const L = K ? act.map(h => (ledger[h.ma] || {}).byKy?.[K._id]).filter(Boolean) : [];
  const sum = k => L.reduce((s, r) => s + r[k], 0);
  const step = (ok, n, t, sub, href, todo) => `<a class="step ${ok ? 'done' : todo ? 'todo' : ''}" href="#${href}"><b><span class="d">${ok ? '✓' : n}</span>${t}</b><small>${sub}</small></a>`;
  app.innerHTML = `${ph(`Cơ sở ${esc(cs.ten || S.coSo)}`, `${act.length} bé đang học · năm học ${esc(cf.NamHoc || '')}`)}
  <div class="card"><h2>Quy trình mỗi kỳ thu</h2><p class="muted" style="margin-top:-4px">Làm lần lượt từ trái sang phải. Ô màu cam là việc nên làm tiếp.</p>
  <div class="steps">
    ${step((cf.chinhSach || []).length && cs.tienAn, 1, 'Cài đặt', 'Phí, chính sách, ưu đãi, MISA', 'cai-dat')}
    ${step(act.length && !missHP && !missKy, 2, 'Học sinh & ưu đãi', missHP || missKy ? `${missHP} bé thiếu HP gốc, ${missKy} bé thiếu kỳ đóng` : `${act.length} bé đủ thông tin`, missHP || missKy ? 'uu-dai' : 'hoc-sinh', missHP || missKy)}
    ${step(!missDen && coSoDu, 3, 'Số dư đầu kỳ', `${act.length - missDen}/${act.length} bé có ngày đóng HP đến · ${coSoDu} bé đã nhập công nợ ${fd(soDuNgay())}`, 'so-du', !coSoDu)}
    ${step(K && taDone, 4, 'Tiền ăn & phát sinh', K ? (taDone ? `Đã có số nghỉ tháng ${fm(lastMonth + '-01')}` : `Chưa nhập nghỉ phép tháng ${fm(lastMonth + '-01')}`) : 'Nhập số ngày nghỉ, trông muộn, đồng phục', 'tien-an', K && !taDone && coSoDu)}
    ${step(K && K.trangThai === 'chot', 5, 'Kỳ thu', K ? `${esc(K.ten)}: ${K.trangThai === 'chot' ? 'đã chốt' : 'đang nháp'}` : 'Chưa tạo kỳ thu nào', 'ky-thu', !K || K.trangThai !== 'chot')}
    ${step(false, 6, 'Biểu phí & MISA', 'In PDF gửi phụ huynh, xuất file hóa đơn', 'bieu-phi')}
    ${step(false, 7, 'Thu tiền & công nợ', 'Nhập sao kê, theo dõi còn nợ', 'thu-tien')}
  </div></div>
  ${K ? `<h2>${esc(K.ten)} <span class="badge ${K.trangThai === 'chot' ? 'g' : 'y'}">${K.trangThai === 'chot' ? 'Đã chốt' : 'Nháp'}</span></h2>
  <div class="kpis">
    <div class="kpi blue"><b>${money(tot('phaiNop'))}</b><span>Phải thu kỳ này</span></div>
    <div class="kpi"><b>${money(sum('noTruoc'))}</b><span>Nợ (+) / thừa (−) chuyển sang</span></div>
    <div class="kpi green"><b>${money(sum('daNop'))}</b><span>Đã thu</span></div>
    <div class="kpi red"><b>${money(sum('conLai'))}</b><span>Còn phải thu</span></div>
  </div>
  <div class="kpis">
    <div class="kpi"><b>${money(tot('hp'))}</b><span>Học phí</span></div>
    <div class="kpi"><b>${money(tot('banTru'))}</b><span>Bán trú</span></div>
    <div class="kpi"><b>${money(tot('ptt') + tot('hl'))}</b><span>Phát triển trường + học liệu</span></div>
    <div class="kpi"><b>${money(tot('tongHoan'))}</b><span>Hoàn kỳ trước</span></div>
  </div>` : empty('Chưa có kỳ thu', 'Sau khi cài đặt và nhập số dư đầu kỳ, vào "Tạo & chốt kỳ thu" để tạo kỳ đầu tiên.')}`;
};

/* ============================================================ CÀI ĐẶT */
const getP = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
const setP = (o, p, v) => { const ks = p.split('.'); let a = o; ks.slice(0, -1).forEach(k => a = a[k] = a[k] || {}); a[ks[ks.length - 1]] = v; };
function inputFor(t, v, attrs) {
  if (t === 'date') return `<input type="date" ${attrs} value="${esc(v || '')}">`;
  if (t === 'money') return `<input class="n" inputmode="numeric" ${attrs} value="${v ? money(v) : ''}">`;
  if (t === 'pct') return `<input class="n" ${attrs} value="${v !== '' && v != null ? Math.round(v * 1000) / 10 : ''}" style="min-width:70px">`;
  if (t === 'num') return `<input class="n" ${attrs} value="${esc(v ?? '')}" style="min-width:60px">`;
  if (t === 'gd') return `<select ${attrs}>${optList([['Đặc biệt', 'Đặc biệt (thay chính sách chung)'], ['Riêng', 'Riêng (cộng thêm)']], v)}</select>`;
  if (t === 'kyd') return `<select ${attrs}>${optList([['0', 'Mọi kỳ'], ['1', '1 tháng'], ['3', '3 tháng'], ['6', '6 tháng'], ['9', '9 tháng'], ['12', '12 tháng']], v === '' || v == null ? '0' : v, false)}</select>`;
  return `<input ${attrs} value="${esc(v ?? '')}" ${t === 'w' ? 'style="min-width:220px"' : ''}>`;
}
const readVal = (t, v) => t === 'money' ? num(v) : t === 'pct' ? (v === '' ? '' : num(v) / 100) : (t === 'num' || t === 'kyd') ? (v === '' ? '' : num(v)) : v;
const CS = p => `coSo.${S.coSo}.${p}`;
const CFG_TABS = [
  ['coso', 'Cơ sở & in ấn', () => [['Thông tin in trên biểu phí', [[CS('ten'), 'Tên cơ sở'], [CS('he'), 'Hệ (quốc tế / song ngữ)'], [CS('td1'), 'Dòng tiêu đề 1 (tên công ty)', 'w'], [CS('td2'), 'Dòng 2 (địa chỉ)', 'w'], [CS('td3'), 'Số điện thoại'], [CS('td4'), 'Website'], [CS('td5'), 'Email'], ['NguoiLap', 'Người lập biểu']]], ['Tài khoản nhận tiền (in trên biểu phí)', [[CS('tkTen'), 'Tên tài khoản', 'w'], [CS('tkSo'), 'Số tài khoản'], [CS('tkNH'), 'Ngân hàng']]]]],
  ['phi', 'Loại phí & đơn giá', () => [['Học phí', [[CS('dgNgay'), 'HP theo ngày khi nhập học giữa tháng (đ/ngày)', 'money'], ['LamTron', 'Làm tròn HP sau giảm (-3 = nghìn đồng)', 'num']]], ['Bán trú & xe', [[CS('tienAn'), 'Phí bán trú (đ/ngày)', 'money']]], ['Phí phát triển trường & học liệu (thu tháng 7)', [['MocHSCu', 'Nhập học trước ngày này tính là HS cũ', 'date'], ['PTT_Cu', 'PTT/năm – HS cũ', 'money'], ['HL_Cu', 'Học liệu/năm – HS cũ', 'money'], [CS('pttMoi'), 'PTT/năm – HS mới', 'money'], [CS('hlMoi'), 'Học liệu/năm – HS mới', 'money'], ['PTT_Thang', 'Nhập học từ tháng 8: PTT (đ/tháng)', 'money'], ['HL_Thang', 'Nhập học từ tháng 8: học liệu (đ/tháng, để trống = bằng PTT)', 'money']]], ['Phí phát sinh', [['TM1', 'Trông muộn 17h30–17h59 (đ/lần)', 'money'], ['TM2', 'Trông muộn 18h00–18h14', 'money'], ['TM3', 'Trông muộn 18h15–18h29', 'money'], ['TM4', 'Trông muộn 18h30–19h29 (đ/lần, VD 200.000)', 'money'], ['TM5', 'Trông muộn 19h30–20h29 (đ/lần, VD 300.000)', 'money'], ['PhiNopMuon', 'Phí nộp học phí muộn (đ/ngày)', 'money']]]], 'hangHoa'],
  ['chinhsach', 'Chính sách ưu đãi chung', () => [], 'chinhSach'],
  ['danhmuc', 'Danh mục ưu đãi', () => [], 'dmUuDai'],
  ['chuongtrinh', 'Chương trình ưu đãi', () => []],
  ['namhoc', 'Năm học & ngày lễ', () => [['Năm học', [['NamHoc', 'Năm học (in trên phí PTT/HL)'], ['ThangTA', 'Tháng đầu năm học (sổ tiền ăn)', 'date'], ['SoDuNgay', 'Ngày chốt số dư đầu kỳ', 'date']]]]],
  ['misa', 'MISA', () => [['Thông tin chứng từ bán hàng', [['M_PTTT', 'Phương thức thanh toán'], ['M_LapHD', 'Lập kèm hóa đơn'], ['M_DaLap', 'Đã lập hóa đơn'], ['M_MauSo', 'Mẫu số HĐ'], ['M_KyHieu', 'Ký hiệu HĐ'], ['M_TienTo', 'Tiền tố số CT dịch vụ'], ['M_TienToBH', 'Tiền tố số CT đồng phục'], ['M_SoBD', 'Số chứng từ bắt đầu', 'num']]], ['Tài khoản hạch toán (cần kế toán xác nhận)', [['M_TKNo', 'TK Nợ'], ['M_TKDV', 'TK doanh thu dịch vụ'], ['M_TKHH', 'TK doanh thu hàng hóa'], ['M_Thue', '% thuế GTGT'], ['M_Kho', 'Mã kho'], ['M_TKGV', 'TK giá vốn'], ['M_TKKho', 'TK kho']]]], 'misaDV'],
];
const TABLES = {
  chinhSach: ['Chính sách chung theo năm học / khóa', [['ma', 'Mã'], ['ten', 'Diễn giải', 'w'], ['tu', 'Áp dụng từ', 'date'], ['ky', 'Kỳ đóng', 'num'], ['nam', 'Từ năm học thứ', 'num'], ['pct', '% giảm', 'pct'], ['tran', 'Trần tổng giảm %', 'pct'], ['soUD', 'Số UĐ tối đa', 'num'], ['note', 'Số QĐ / ghi chú', 'w']], 'Mỗi dòng 1 mức giảm theo kỳ đóng. Năm học mới có chính sách mới: thêm dòng với ngày áp dụng mới, không xóa dòng cũ. Bé nào cần trần riêng (VD 20%) thì đặt ở trang "Học phí & ưu đãi từng bé", không sửa ở đây.'],
  dmUuDai: ['Danh mục loại ưu đãi', [['ma', 'Mã'], ['ten', 'Tên (in lên biểu phí)', 'w'], ['pct', '% mặc định', 'pct'], ['gd', 'Loại', 'gd'], ['ky', 'Áp dụng khi đóng', 'kyd'], ['qd', 'Số QĐ'], ['note', 'Ghi chú', 'w']], '"Đặc biệt" = ưu đãi giai đoạn đầu có hạn, khi còn hạn thì chưa áp chính sách chung. "Riêng" = cộng thêm cùng chính sách chung.'],
  misaDV: ['Mã dịch vụ MISA cho từng khoản thu', [['stt', 'STT', 'num'], ['ten', 'Khoản thu', 'w'], ['ma', 'Mã dịch vụ MISA'], ['hd', 'Tên in trên hóa đơn', 'w'], ['dvt', 'ĐVT']], 'Thứ tự dòng cố định: 1 HP theo ngày, 2–3 HP tháng, 4 bán trú, 5 xe bus, 6 PTT năm, 7 HL năm, 8–11 trông muộn (11 = 18h30–19h29), 12 nộp muộn, 13 phí khác, 14–15 PTT/HL theo tháng, 16 trông muộn 19h30–20h29 (trống thì dùng mã dòng 11).'],
  hangHoa: ['Danh mục đồng phục (mã hàng MISA)', [['ma', 'Mã hàng'], ['ten', 'Tên hàng', 'w'], ['dvt', 'ĐVT'], ['gia', 'Đơn giá', 'money']], 'Dùng khi nhập đồng phục ở mục Phát sinh. Mặt hàng chưa có giá thì nhập giá khi bán.'],
};
VIEWS['cai-dat'] = app => {
  if (!S.cfgDraft) S.cfgDraft = clone(S.cfg);
  const c = S.cfgDraft; const tab = S.tab.cfg || 'coso';
  const T = CFG_TABS.find(t => t[0] === tab) || CFG_TABS[0];
  const changed = JSON.stringify(c) !== JSON.stringify(S.cfg);
  const fields = T[2]().map(([t, fs]) => `<div class="card"><h2>${t}</h2><div class="grid">${fs.map(([p, l, ty]) => `<label class="f"><span>${l}</span>${inputFor(ty, getP(c, p), `data-p="${p}" data-t="${ty || ''}"`)}</label>`).join('')}</div></div>`).join('');
  const table = key => { const [title, fs, note] = TABLES[key]; return `<div class="card"><h2>${title}</h2>${note ? `<p class="note">${note}</p>` : ''}
    <div class="tbl"><table><thead><tr>${fs.map(f => `<th>${f[1]}</th>`).join('')}<th></th></tr></thead><tbody>
    ${(c[key] || []).map((r, i) => `<tr>${fs.map(([k, , ty]) => `<td>${inputFor(ty, r[k], `data-tb="${key}" data-i="${i}" data-k="${k}" data-t="${ty || ''}"`)}</td>`).join('')}<td><button class="link" data-tdel="${key}" data-i="${i}" aria-label="Xóa dòng">✕</button></td></tr>`).join('')}
    </tbody></table></div><div class="bar"><button data-tadd="${key}">+ Thêm dòng</button></div></div>`; };
  let body = fields + (T[3] ? table(T[3]) : '');
  if (tab === 'namhoc') body += `<div class="card"><h2>Ngày nghỉ lễ</h2><p class="note">Mỗi dòng 1 ngày (dd/mm/yyyy). Bán trú thu đủ các ngày T2–T6; ngày lễ trùng ngày thường được hoàn ở kỳ sau.</p><textarea id="cfgLe" rows="8" style="max-width:320px">${esc((c.ngayLe || []).map(fd).join('\n'))}</textarea></div>`;
  if (tab === 'chuongtrinh') body += ctEditor(c);
  app.innerHTML = `${ph('Cài đặt phí & ưu đãi', `Cơ sở ${esc(S.coSo)}. Thay đổi chỉ áp dụng cho các kỳ thu chưa chốt.`, `<button class="pri" id="cfgSave" ${changed ? '' : 'disabled'}>Lưu cài đặt</button><button id="cfgUndo" ${changed ? '' : 'disabled'}>Bỏ thay đổi</button>`)}
  <div class="tabs">${CFG_TABS.map(t => `<button data-tab="${t[0]}" class="${t[0] === tab ? 'on' : ''}">${t[1]}</button>`).join('')}</div>${body}`;
  const re = () => render(true);
  const mark = () => { $('#cfgSave').disabled = false; $('#cfgUndo').disabled = false; };
  $$('[data-tab]').forEach(b => b.onclick = () => { S.tab.cfg = b.dataset.tab; re(); });
  $$('[data-p]').forEach(e => e.onchange = () => { setP(c, e.dataset.p, readVal(e.dataset.t, e.value)); mark(); });
  $$('[data-tb]').forEach(e => e.onchange = () => { c[e.dataset.tb][+e.dataset.i][e.dataset.k] = readVal(e.dataset.t, e.value); mark(); });
  $$('[data-tdel]').forEach(b => b.onclick = () => { c[b.dataset.tdel].splice(+b.dataset.i, 1); re(); });
  $$('[data-tadd]').forEach(b => b.onclick = () => { (c[b.dataset.tadd] = c[b.dataset.tadd] || []).push({}); re(); });
  if ($('#cfgLe')) $('#cfgLe').onchange = e => { c.ngayLe = e.target.value.split(/\n+/).map(parseDate).filter(Boolean).sort(); mark(); };
  bindCt(c, re, mark);
  $('#cfgSave').onclick = async () => { $$('#app input,#app select,#app textarea').forEach(e => e.blur()); await sleep(40); if (await put(`cfg/${S.coSo}`, clone(c))) { toast('Đã lưu cài đặt'); S.cfgDraft = null; } };
  $('#cfgUndo').onclick = () => { S.cfgDraft = null; re(); };
};
function ctEditor(c) {
  return `<p class="note">Mỗi chương trình theo 1 quyết định (VD "Chính sách chào hè 2027"), dành cho HS mới. Gắn bé vào chương trình ở trang "Học phí & ưu đãi từng bé": các ưu đãi tự áp, hạn tính từ tháng học trọn đầu tiên. Bé được cho thêm thì nhập thêm ưu đãi riêng của bé.</p>
  ${(c.chuongTrinh || []).map((p, i) => `<div class="card"><div class="grid">
    ${[['ma', 'Mã'], ['ten', 'Tên chương trình'], ['qd', 'Số quyết định'], ['ngayQD', 'Ngày QĐ', 'date'], ['tu', 'Áp dụng HS nhập học từ', 'date'], ['den', 'Đến ngày', 'date'], ['tran', 'Trần giảm khi còn UĐ đặc biệt (%)', 'pct'], ['soUD', 'Số UĐ tối đa', 'num'], ['note', 'Ghi chú']].map(([k, l, ty]) => `<label class="f"><span>${l}</span>${inputFor(ty, p[k], `data-ct="${i}" data-k="${k}" data-t="${ty || ''}"`)}</label>`).join('')}</div>
    <p class="note">${Object.values(S.hs).filter(h => h.ctMa === p.ma).length} bé đang áp dụng</p>
    <div class="tbl"><table><thead><tr><th>Ưu đãi</th><th>Loại</th><th>Áp dụng khi đóng</th><th>% giảm</th><th>Hiệu lực (số tháng)</th><th>Hoặc đến ngày</th><th></th></tr></thead><tbody>
    ${(p.items || []).map((it, j) => `<tr><td><select data-cti="${i}" data-j="${j}" data-k="ud">${optList((c.dmUuDai || []).map(u => [u.ma, u.ma + ' – ' + u.ten]), it.ud)}</select></td><td>${inputFor('gd', it.gd, `data-cti="${i}" data-j="${j}" data-k="gd" data-t="gd"`)}</td><td>${inputFor('kyd', it.ky, `data-cti="${i}" data-j="${j}" data-k="ky" data-t="kyd"`)}</td><td>${inputFor('pct', it.pct, `data-cti="${i}" data-j="${j}" data-k="pct" data-t="pct"`)}</td><td>${inputFor('num', it.thang, `data-cti="${i}" data-j="${j}" data-k="thang" data-t="num"`)}</td><td>${inputFor('date', it.den, `data-cti="${i}" data-j="${j}" data-k="den" data-t="date"`)}</td><td><button class="link" data-ctidel="${i}" data-j="${j}" aria-label="Xóa">✕</button></td></tr>`).join('')}
    </tbody></table></div><div class="bar"><button data-ctiadd="${i}">+ Thêm ưu đãi</button><span class="sp"></span><button class="danger" data-ctdel="${i}">Xóa chương trình</button></div></div>`).join('') || empty('Chưa có chương trình ưu đãi nào')}
  <div class="bar"><button class="pri" id="ctAdd">+ Thêm chương trình</button></div>`;
}
function bindCt(c, re, mark) {
  $$('[data-ct]').forEach(e => e.onchange = () => { c.chuongTrinh[+e.dataset.ct][e.dataset.k] = readVal(e.dataset.t, e.value); mark(); });
  $$('[data-cti]').forEach(e => e.onchange = () => { c.chuongTrinh[+e.dataset.cti].items[+e.dataset.j][e.dataset.k] = readVal(e.dataset.t, e.value); mark(); });
  $$('[data-ctidel]').forEach(b => b.onclick = () => { c.chuongTrinh[+b.dataset.ctidel].items.splice(+b.dataset.j, 1); re(); });
  $$('[data-ctiadd]').forEach(b => b.onclick = () => { const p = c.chuongTrinh[+b.dataset.ctiadd]; (p.items = p.items || []).push({ ud: '', gd: 'Đặc biệt', ky: '', pct: '', thang: 12, den: '' }); re(); });
  $$('[data-ctdel]').forEach(b => b.onclick = () => { c.chuongTrinh.splice(+b.dataset.ctdel, 1); re(); });
  if ($('#ctAdd')) $('#ctAdd').onclick = () => { (c.chuongTrinh = c.chuongTrinh || []).push({ ma: 'CT' + ((c.chuongTrinh || []).length + 1), ten: '', items: [] }); re(); };
}

/* ============================================================ NHẬP EXCEL DÙNG CHUNG */
function parseDate(v) {
  if (v == null || v === '') return '';
  if (v instanceof Date) { const d = new Date(v.getTime() + 12 * 3600e3); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = XLSX.SSF.parse_date_code(v); return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`; }
  const m = String(v).match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/); if (m) { const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  const m2 = String(v).match(/(\d{4})-(\d{2})-(\d{2})/); return m2 ? m2[0] : '';
}
function parseMonth(v) {
  if (v == null || v === '') return '';
  if (v instanceof Date || typeof v === 'number') return parseDate(v).slice(0, 7);
  const m = String(v).match(/(\d{1,2})[\/\-.](\d{4})/); if (m) return `${m[2]}-${m[1].padStart(2, '0')}`;
  const d = parseDate(v); return d ? d.slice(0, 7) : '';
}
function matchStudent(text) {
  const hs = allHS(); const t = norm(text); const tc = t.replace(/\s/g, '');
  for (const h of hs) { const code = norm(h.ma).replace(/\s/g, ''); if (code && tc.includes(code)) return [h.ma, 'mã HS']; }
  const byName = hs.filter(h => h.ten && (' ' + t + ' ').includes(' ' + norm(h.ten) + ' '));
  if (byName.length === 1) return [byName[0].ma, 'tên bé'];
  if (byName.length > 1) { const lop = byName.filter(h => h.lop && t.includes(norm(h.lop))); if (lop.length === 1) return [lop[0].ma, 'tên bé + lớp']; return ['', 'trùng tên ' + byName.length + ' bé']; }
  const byPH = hs.filter(h => h.tenKH && norm(String(h.tenKH).replace(/^.*?-\s*/, '')).length > 5 && t.includes(norm(String(h.tenKH).replace(/^.*?-\s*/, ''))));
  if (byPH.length === 1) return [byPH[0].ma, 'tên PH'];
  return ['', ''];
}
function resolveStudent(ma, ten, nd) {
  if (ma) { const h = hsByMa(String(ma).trim()) || allHS().find(x => norm(x.ma) === norm(ma)); if (h) return [h.ma, 'mã HS']; }
  if (ten) { const L = allHS().filter(h => norm(h.ten) === norm(ten)); if (L.length === 1) return [L[0].ma, 'họ tên']; if (L.length > 1) return ['', `trùng tên ${L.length} bé`]; }
  if (nd) return matchStudent(nd);
  return ['', ma || ten ? 'không tìm thấy' : ''];
}
const F = (k, l, re, type = 'text', ex) => ({ k, l, re, type, ex });
const fMa = F('ma', 'Mã HS', [/^ma hs$|ma hoc sinh|^ma$/]), fTen = F('ten', 'Họ tên bé', [/ho ten|ten be|ten hoc sinh|^ten$|^ho va ten/]);
const PSF = [['tm1', 'Trông muộn 17h30-17h59 (lần)'], ['tm2', 'Trông muộn 18h-18h14 (lần)'], ['tm3', 'Trông muộn 18h15-18h29 (lần)'], ['tm4', 'Trông muộn 18h30-19h29 (lần)'], ['tm5', 'Trông muộn 19h30-20h29 (lần)'], ['nm', 'Nộp muộn (ngày)'], ['adjCP', 'Điều chỉnh ngày hoàn bán trú (+/-)'], ['ptt', 'Điều chỉnh PTT (+/- đ)'], ['hl', 'Điều chỉnh học liệu (+/- đ)'], ['khac', 'Phí khác (đ)'], ['khacND', 'Nội dung phí khác'], ['hoan', 'Hoàn khác / voucher (đ)'], ['hoanND', 'Nội dung hoàn']];
const isMoneyPS = k => ['ptt', 'hl', 'khac', 'hoan'].includes(k);
const IMP = {
  hs: { title: 'học sinh', student: false, fields: [fMa, fTen, F('lop', 'Lớp', [/^lop/]), F('ngaySinh', 'Ngày sinh', [/ngay sinh|sinh nhat/], 'date'), F('nhapHoc', 'Ngày nhập học', [/nhap hoc|ngay vao/], 'date'), F('trangThai', 'Trạng thái', [/trang thai/]), F('maKH', 'Mã KH MISA', [/ma kh|ma khach/]), F('tenKH', 'Tên phụ huynh', [/phu huynh|khach hang|ten ph|bo me/]), F('sdt', 'SĐT', [/sdt|dien thoai|phone/]), F('email', 'Email', [/email|mail/]), F('cccd', 'MST/CCCD', [/cccd|mst|ma so thue|cmnd/]), F('diaChi', 'Địa chỉ', [/dia chi/]), F('hpGoc', 'HP gốc/tháng', [/hp goc|hoc phi goc|muc hoc phi/], 'money'), F('ky', 'Kỳ đóng (tháng)', [/ky dong|ky dang ky|goi dong/], 'num')],
    check: r => !r.ma ? 'Thiếu mã HS' : (!r.ten && !hsByMa(r.ma)) ? 'Thiếu họ tên' : '',
    note: r => hsByMa(r.ma) ? 'Cập nhật' : 'Thêm mới',
    apply: async r => { const h = hsByMa(r.ma); const d = h ? clone(h) : { ma: r.ma, trangThai: 'Đang học', uuDai: [], csMa: 'HIENHANH', ky: 3 }; delete d._id;
      for (const f of IMP.hs.fields) if (r[f.k] !== '' && r[f.k] != null && !(f.type === 'money' && !r[f.k])) d[f.k] = r[f.k];
      return put(`${base()}/hs/${safe(d.ma)}`, d); } },
  sodu: { title: 'số dư đầu kỳ', student: true, fields: [fMa, fTen, F('den', 'Đã đóng HP đến ngày', [/dong hp den|da dong|hp den|den ngay/], 'date'), F('soDu', 'Số dư (+ còn nợ, − nộp thừa)', [/so du|cong no|con no|con lai/], 'money'), F('note', 'Ghi chú', [/ghi chu|note/])],
    apply: async r => patchHS(r.ma, Object.assign(r.den ? { hpDenDau: r.den } : {}, r._has.soDu ? { soDuDau: r.soDu } : {}, r.note ? { soDuNote: r.note } : {})) },
  tienan: { title: 'tiền ăn', student: true, extra: 'thang', fields: [fMa, fTen, F('thang', 'Tháng (mm/yyyy, trống = tháng đang chọn)', [/^thang/], 'month'), F('cp', 'Nghỉ có phép (ngày)', [/co phep|nghi cp|^cp$/], 'num'), F('kp', 'Nghỉ không phép (ngày)', [/khong phep|nghi kp|^kp$/], 'num'), F('note', 'Ghi chú', [/ghi chu/])],
    apply: async (r, I) => { const key = r.thang || I.thang; const t = clone(Object.values(S.tienan).find(x => x.ma === r.ma) || { ma: r.ma, months: {} }); delete t._id; t.months = t.months || {};
      t.months[key] = { cp: num(r.cp), kp: num(r.kp), note: r.note || '' }; return put(`${base()}/tienan/${safe(r.ma)}`, t); } },
  phatsinh: { title: 'phát sinh', student: true, extra: 'ky', fields: [fMa, fTen, ...PSF.map(([k, l]) => F(k, l, [new RegExp('^' + norm(l).split(' ').slice(0, 3).join(' '))], /ND$/.test(k) ? 'text' : isMoneyPS(k) ? 'money' : 'num'))],
    apply: async (r, I) => { const id = `${I.ky}__${safe(r.ma)}`; const p = Object.assign({ ma: r.ma, kyId: I.ky }, clone(S.phatsinh[id] || {})); delete p._id;
      PSF.forEach(([k]) => { if (r._has[k]) p[k] = r[k]; }); return put(`${base()}/phatsinh/${id}`, p); } },
  dongphuc: { title: 'đồng phục', student: true, extra: 'ky', fields: [fMa, fTen, F('hh', 'Mã hàng hoặc tên hàng', [/ma hang|mat hang|ten hang|hang hoa/]), F('sl', 'Số lượng', [/so luong|^sl$/], 'num'), F('gia', 'Đơn giá (trống = theo danh mục)', [/don gia|gia/], 'money')],
    check: r => { const it = findHH(r.hh); return !it ? 'Không có mặt hàng này trong danh mục' : !(num(r.gia) || num(it.gia)) ? 'Chưa có đơn giá' : ''; },
    apply: async (r, I, i) => { const it = findHH(r.hh); return put(`${base()}/dongphuc/D${Date.now()}_${i}`, { ngay: todayS(), ma: r.ma, hh: it.ma, ten: it.ten, dvt: it.dvt, sl: num(r.sl) || 1, gia: num(r.gia) || num(it.gia), kyId: I.ky }); } },
  sothu: { title: 'khoản thu (sao kê ngân hàng hoặc bảng thu)', student: true, extra: 'kythu', fields: [F('ngay', 'Ngày', [/ngay giao dich/, /ngay|date/], 'date'), F('tien', 'Số tiền', [/ghi co|credit|tien vao/, /so tien|thanh tien|amount/, /tien/], 'money'), F('nd', 'Nội dung', [/noi dung|dien giai|mo ta|description|chi tiet|ghi chu/]), fMa, fTen, F('hinhThuc', 'Hình thức', [/hinh thuc/])],
    keep: r => num(r.tien) > 0,
    dup: r => Object.values(S.sothu).some(x => x.ngay === r.ngay && num(x.tien) === num(r.tien) && x.ma === r.ma),
    apply: async (r, I, i) => put(`${base()}/sothu/I${Date.now()}_${i}`, { ngay: r.ngay, ma: r.ma, tien: num(r.tien), hinhThuc: r.hinhThuc || 'Chuyển khoản', kyId: I.ky, note: String(r.nd || '').slice(0, 200), tao: todayS(), nguon: I.name }) },
};
const findHH = v => { const L = S.cfg.hangHoa || []; return L.find(x => norm(x.ma) === norm(v)) || L.find(x => norm(x.ten) === norm(v)); };
async function patchHS(ma, patch) { const h = hsByMa(ma); if (!h) return false; const d = Object.assign(clone(h), patch); delete d._id; return put(`${base()}/hs/${safe(ma)}`, d); }
function impBox(key, help = '') {
  return `<div class="drop" id="ib-${key}"><div class="bar" style="margin:0"><b>Nạp ${IMP[key].title} từ Excel</b><span class="sp"></span><button data-tpl="${key}">Tải file mẫu</button><label class="pri" style="display:inline-flex;align-items:center;padding:7px 14px;border-radius:8px;background:var(--pri);color:#fff;font-weight:600;cursor:pointer;min-height:38px">Chọn file…<input type="file" data-impf="${key}" accept=".xlsx,.xls,.csv" hidden></label></div>${help ? `<p class="note">${help}</p>` : ''}<div id="imp-${key}"></div></div>`;
}
function bindImp(key, opts = {}) {
  const b = $(`[data-tpl="${key}"]`); if (!b) return;
  b.onclick = () => { const sp = IMP[key]; const h = allHS()[0] || {};
    const ex = sp.fields.map(f => f.k === 'ma' ? h.ma || 'FLC.0001' : f.k === 'ten' ? h.ten || 'Nguyễn Văn A' : f.k === 'lop' ? h.lop || '' : f.type === 'date' ? '01/01/2027' : f.type === 'month' ? '' : f.type === 'money' ? (f.k === 'soDu' ? 1500000 : f.k === 'tien' ? 25000000 : '') : f.type === 'num' ? (f.k === 'ky' ? 3 : '') : '');
    saveFile(`Mau_nhap_${key}.xlsx`, xlsxBlob([['Nhap lieu', [sp.fields.map(f => f.l), ex]]])); };
  $(`[data-impf="${key}"]`).onchange = e => readImp(key, e.target.files[0], opts);
  if (S.imp && S.imp.key === key) drawImp();
}
async function readImp(key, file, opts) {
  if (!file) return;
  try {
    const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
    const sp = IMP[key];
    const score = r => sp.fields.filter(f => r.some(c => f.re.some(re => re.test(norm(c))))).length;
    let hr = 0, best = -1; aoa.slice(0, 30).forEach((r, i) => { const s = score(r.map(String)); if (s > best) { best = s; hr = i; } });
    const head = aoa[hr].map(c => String(c).trim()); const used = new Set(); const c = {};
    for (const f of sp.fields) { c[f.k] = -1; for (const re of f.re) { const i = head.findIndex((h, j) => !used.has(j) && re.test(norm(h)) && !/ghi no|debit|rut/.test(norm(h))); if (i >= 0) { c[f.k] = i; used.add(i); break; } } }
    S.imp = Object.assign({ key, name: file.name, head, rows: aoa.slice(hr + 1).filter(r => r.some(x => String(x).trim())), c, ky: opts.ky || (curKy() || {})._id || 'DAU', thang: opts.thang || '' }, S.imp && S.imp.key === key ? { ky: S.imp.ky, thang: S.imp.thang } : {});
    if (opts.ky) S.imp.ky = opts.ky; if (opts.thang) S.imp.thang = opts.thang;
    buildImp(); drawImp();
  } catch (e) { toast('Không đọc được file: ' + e.message, 5000); }
}
function buildImp() {
  const I = S.imp; const sp = IMP[I.key];
  I.list = I.rows.map(r => {
    const o = { _has: {} };
    for (const f of sp.fields) { const i = I.c[f.k]; const raw = i >= 0 ? r[i] : ''; o._has[f.k] = i >= 0 && String(raw).trim() !== '';
      o[f.k] = f.type === 'date' ? parseDate(raw) : f.type === 'month' ? parseMonth(raw) : f.type === 'money' ? num(raw) : f.type === 'num' ? (raw === '' ? '' : num(raw)) : String(raw ?? '').trim(); }
    if (sp.student) { const [ma, how] = resolveStudent(o.ma, o.ten, o.nd); o.ma = ma; o.how = how; }
    return o;
  }).filter(o => !sp.keep || sp.keep(o));
  I.list.forEach(o => { o.err = (sp.student && !o.ma) ? 'Chưa xác định học sinh' : sp.check ? sp.check(o) : ''; o.dup = sp.dup ? sp.dup(o) : false; o.on = !o.err && !o.dup; });
}
function drawImp() {
  const I = S.imp; const el = I && $('#imp-' + I.key); if (!el) return; const sp = IMP[I.key];
  const colSel = f => `<label class="f"><span>${esc(f.l)}</span><select data-ic="${f.k}">${optList([[-1, '(không có)'], ...I.head.map((h, i) => [i, h || 'Cột ' + (i + 1)])], I.c[f.k], false)}</select></label>`;
  const nOn = I.list.filter(x => x.on).length;
  const show = sp.fields.filter(f => I.c[f.k] >= 0 && !(sp.student && (f.k === 'ma' || f.k === 'ten')));
  const fmt = (f, v) => f.type === 'date' ? fd(v) : f.type === 'money' ? money(v) : f.type === 'month' ? (v ? fm(v + '-01') : '') : esc(v);
  el.innerHTML = `<p><b>${esc(I.name)}</b>: ${I.list.length} dòng, ${nOn} dòng sẵn sàng nhập${I.list.some(x => x.err) ? `, <span class="warn">${I.list.filter(x => x.err).length} dòng cần xem lại</span>` : ''}.</p>
  ${sp.extra === 'ky' || sp.extra === 'kythu' ? `<div class="bar"><span>Ghi vào kỳ thu</span><select id="iKy" style="width:auto">${kyOpts(I.ky, sp.extra === 'kythu' ? [['DAU', `Trả nợ đầu kỳ (trước ${fd(HP.toN(soDuNgay()) + 1)})`]] : [])}</select></div>` : ''}
  ${sp.extra === 'thang' ? `<div class="bar"><span>Tháng (khi file không có cột tháng)</span><input type="month" id="iTh" value="${esc(I.thang)}" style="width:auto"></div>` : ''}
  <details><summary class="muted" style="cursor:pointer">Ghép cột (phần mềm tự đoán, sửa nếu sai)</summary><div class="grid" style="margin-top:8px">${sp.fields.map(colSel).join('')}</div></details>
  <div class="tbl" style="margin-top:8px;max-height:50vh"><table><thead><tr><th>Nhập</th>${sp.student ? '<th>Học sinh</th>' : '<th>Mã HS</th><th>Họ tên</th>'}${show.map(f => `<th>${esc(f.l)}</th>`).join('')}<th>Kết quả</th></tr></thead><tbody>
  ${I.list.slice(0, 400).map((x, i) => `<tr><td><input type="checkbox" data-io="${i}" ${x.on ? 'checked' : ''} ${x.err ? 'disabled' : ''}></td>
    ${sp.student ? `<td><select data-im="${i}" style="min-width:220px">${hsOptions(x.ma)}</select><small class="muted">${esc(x.how)}</small></td>` : `<td>${esc(x.ma)}</td><td>${esc(x.ten)}</td>`}
    ${show.map(f => `<td class="${f.type === 'money' || f.type === 'num' ? 'r' : 'wrap'}" style="max-width:340px">${fmt(f, x[f.k])}</td>`).join('')}
    <td>${x.err ? `<span class="warn">${esc(x.err)}</span>` : x.dup ? '<span class="warn">Có thể trùng khoản đã nhập</span>' : sp.note ? esc(sp.note(x)) : ''}</td></tr>`).join('')}
  </tbody></table></div>
  <div class="bar"><button class="pri" id="impGo" ${nOn ? '' : 'disabled'}>Nhập ${nOn} dòng</button><button id="impX">Bỏ</button><span id="impP" class="muted"></span></div>`;
  $$('[data-ic]').forEach(s => s.onchange = () => { I.c[s.dataset.ic] = +s.value; buildImp(); drawImp(); });
  $$('[data-io]').forEach(c => c.onchange = () => { I.list[+c.dataset.io].on = c.checked; $('#impGo').textContent = `Nhập ${I.list.filter(x => x.on).length} dòng`; });
  $$('[data-im]').forEach(s => s.onchange = () => { const x = I.list[+s.dataset.im]; x.ma = s.value; x.how = 'chọn tay'; x.err = !x.ma ? 'Chưa xác định học sinh' : sp.check ? sp.check(x) : ''; x.on = !x.err; drawImp(); });
  if ($('#iKy')) $('#iKy').onchange = e => { I.ky = e.target.value; };
  if ($('#iTh')) $('#iTh').onchange = e => { I.thang = e.target.value; };
  $('#impX').onclick = () => { S.imp = null; el.innerHTML = ''; };
  $('#impGo').onclick = async () => {
    if ((sp.extra === 'ky') && !kyById(I.ky)) return toast('Chọn kỳ thu');
    if (sp.extra === 'thang' && !I.thang && I.list.some(x => x.on && !x.thang)) return toast('Chọn tháng');
    const go = I.list.filter(x => x.on); let n = 0; S.busy = true; $('#impGo').disabled = true;
    for (let i = 0; i < go.length; i++) { if (await sp.apply(go[i], I, i)) n++; const p = $('#impP'); if (p) p.textContent = `Đã nhập ${n}/${go.length}…`; await sleep(25); }
    S.busy = false; toast(`Đã nhập ${n} dòng`); S.imp = null; render(true);
  };
}

/* ============================================================ HỒ SƠ HỌC SINH */
const TT = ['Đang học', 'Bảo lưu', 'Nghỉ học', 'Ra trường'];
const HS_FORM = [['ma', 'Mã HS'], ['ten', 'Họ tên bé'], ['lop', 'Lớp'], ['ngaySinh', 'Ngày sinh', 'date'], ['nhapHoc', 'Ngày nhập học', 'date'], ['trangThai', 'Trạng thái', 'sel'], ['raTruong', 'Ngày ra trường / ngày nghỉ học (nếu khác 30/6 năm bé 6 tuổi)', 'date'], ['blTu', 'Bảo lưu từ ngày', 'date'], ['blDen', 'Bảo lưu đến ngày', 'date'], ['maKH', 'Mã khách hàng MISA'], ['tenKH', 'Tên phụ huynh (in hóa đơn)'], ['sdt', 'Số điện thoại'], ['email', 'Email'], ['cccd', 'MST / CCCD'], ['diaChi', 'Địa chỉ'], ['ghiChu', 'Ghi chú']];
VIEWS['hoc-sinh'] = app => {
  const hs = allHS(); const f = S.f;
  const list = filterHS(hs, S.q, { lop: f.lop, tt: f.tt ?? 'Đang học' });
  app.innerHTML = `${ph('Hồ sơ học sinh', 'Thông tin bé và thông tin xuất hóa đơn. Học phí và ưu đãi đặt ở bước 3.', '<button class="pri" id="addHS">+ Thêm học sinh</button>')}
  <div class="bar"><input id="hq" placeholder="Tìm mã, tên bé, lớp, phụ huynh, SĐT…" value="${esc(S.q)}" style="max-width:320px">
  <select id="hl" style="width:auto">${optList([['', 'Tất cả lớp'], ...lopList()], f.lop, false)}</select>
  <select id="ht" style="width:auto">${optList([['', 'Mọi trạng thái'], ...TT], f.tt ?? 'Đang học', false)}</select><span class="sp"></span><span class="muted">${list.length} bé</span><button id="hx">Xuất Excel</button></div>
  <div class="tbl"><table><thead><tr><th>Mã</th><th>Họ tên</th><th>Lớp</th><th>Ngày sinh</th><th>Nhập học</th><th>Trạng thái</th><th>Phụ huynh</th><th>SĐT</th><th>Mã KH MISA</th></tr></thead><tbody>
  ${list.map(h => `<tr class="click" data-ma="${esc(h.ma)}"><td class="nw">${esc(h.ma)}</td><td><b>${esc(h.ten)}</b></td><td>${esc(h.lop)}</td><td>${fd(h.ngaySinh) || '<span class="warn">thiếu</span>'}</td><td>${fd(h.nhapHoc)}</td><td><span class="badge ${h.trangThai === 'Đang học' ? 'g' : ''}">${esc(h.trangThai || '')}</span></td><td>${esc(h.tenKH)}</td><td class="nw">${esc(h.sdt)}</td><td>${h.maKH ? esc(h.maKH) : '<span class="warn">thiếu</span>'}</td></tr>`).join('') || '<tr><td colspan="9" class="muted">Không có học sinh phù hợp</td></tr>'}
  </tbody></table></div>
  <h3>Nạp danh sách từ Excel</h3>${impBox('hs', 'Có mã HS thì cập nhật hồ sơ đó (chỉ ghi đè ô có dữ liệu), mã mới thì thêm học sinh.')}`;
  $('#hq').oninput = e => { S.q = e.target.value; }; $('#hq').onchange = () => render(true);
  $('#hl').onchange = e => { f.lop = e.target.value; render(true); };
  $('#ht').onchange = e => { f.tt = e.target.value; render(true); };
  $('#addHS').onclick = () => editHS(null);
  $$('tr.click').forEach(tr => tr.onclick = () => editHS(tr.dataset.ma));
  $('#hx').onclick = () => saveFile(`Hoc_sinh_${S.coSo}.xlsx`, xlsxBlob([['Hoc sinh', [HS_FORM.map(x => x[1]), ...list.map(h => HS_FORM.map(([k, , t]) => t === 'date' ? fd(h[k]) : h[k] ?? ''))]]]));
  bindImp('hs');
};
async function editHS(ma) {
  const h = ma ? clone(hsByMa(ma)) : { ma: '', ten: '', trangThai: 'Đang học', ky: 3, uuDai: [], csMa: 'HIENHANH' };
  const html = `<div class="grid">${HS_FORM.map(([k, l, t]) => `<label class="f"><span>${l}</span>${t === 'sel' ? `<select data-hf="${k}">${optList(TT, h[k], false)}</select>` : `<input data-hf="${k}" ${t === 'date' ? 'type="date"' : ''} value="${esc(h[k] ?? '')}" ${k === 'ma' && ma ? 'readonly' : ''}>`}</label>`).join('')}</div>
  ${ma ? `<p class="note"><a href="#uu-dai" id="goUD">Xem học phí & ưu đãi của bé →</a></p><label style="display:flex;gap:8px;align-items:center;margin-top:8px" class="warn"><input type="checkbox" data-hf="_del"> Xóa hồ sơ này (lịch sử thu tiền vẫn giữ)</label>` : ''}`;
  ask.after = b => { const g = b.querySelector('#goUD'); if (g) g.onclick = () => { S.sel = ma; $('#dlg').close(); }; };
  const r = await ask(ma ? h.ten : 'Thêm học sinh', html, 'Lưu', b => { const o = {}; b.querySelectorAll('[data-hf]').forEach(e => o[e.dataset.hf] = e.type === 'checkbox' ? e.checked : e.value.trim()); return o; });
  if (!r) return;
  if (r._del) { await del(`${base()}/hs/${safe(ma)}`); return toast('Đã xóa hồ sơ'); }
  delete r._del;
  if (!r.ma || !r.ten) return toast('Cần nhập mã HS và họ tên');
  if (!ma && hsByMa(r.ma)) return toast('Mã HS đã tồn tại');
  const d = Object.assign(h, r); delete d._id;
  if (await put(`${base()}/hs/${safe(d.ma)}`, d)) toast('Đã lưu ' + d.ten);
}

/* ============================================================ HỌC PHÍ & ƯU ĐÃI TỪNG BÉ */
VIEWS['uu-dai'] = app => {
  const hs = allHS(); const { paidNow } = calc();
  const f = S.f; const cf = S.cfg;
  let list = filterHS(hs, S.q, { lop: f.lop, tt: 'Đang học' });
  if (f.ud === 'thieu') list = list.filter(h => (!num(h.hpGoc) && !num(h.hpCoDinh)) || !num(h.ky));
  if (f.ud === 'db') list = list.filter(h => h.ctMa || (h.uuDai || []).some(u => (u.gd || ((cf.dmUuDai || []).find(x => x.ma === u.ma) || {}).gd) === 'Đặc biệt'));
  if (f.ud === 'kt') list = list.filter(h => h.canKiemTra);
  if (!S.sel || !hsByMa(S.sel)) S.sel = (list[0] || hs[0] || {}).ma;
  if (!S.draft || S.draft._for !== S.sel) S.draft = S.sel ? Object.assign(clone(hsByMa(S.sel)), { _for: S.sel }) : null;
  app.innerHTML = `${ph('Học phí & ưu đãi từng bé', 'Nhập 1 lần khi bé nhập học: HP gốc, kỳ đóng, các ưu đãi kèm thời hạn. Phần mềm tự áp từng tháng đến khi ra trường.')}
  <div class="split"><div>
    <input id="uq" placeholder="Tìm bé…" value="${esc(S.q)}">
    <div class="bar"><select id="ul">${optList([['', 'Tất cả lớp'], ...lopList()], f.lop, false)}</select>
    <select id="uf">${optList([['', 'Tất cả bé đang học'], ['thieu', 'Thiếu HP gốc / kỳ đóng'], ['db', 'Có ưu đãi đặc biệt / chương trình'], ['kt', 'Cần kiểm tra (từ file cũ)']], f.ud, false)}</select></div>
    <div class="list" id="ulist">${list.map(h => `<a href="#uu-dai" data-ma="${esc(h.ma)}" class="${h.ma === S.sel ? 'on' : ''}"><b>${esc(h.ten)}</b>${h.canKiemTra ? ' <span class="badge y">kiểm tra</span>' : ''}<br><small>${esc(h.ma)} · ${esc(h.lop || '')} · ${num(h.hpGoc) ? money(h.hpGoc) : '<span class="warn">thiếu HP</span>'} · đóng ${esc(h.ky || '?')}T · đã đóng đến ${fd(paidNow[h.ma]) || '—'}</small></a>`).join('') || '<p class="muted" style="padding:10px">Không có</p>'}</div>
  </div><div id="udet"></div></div>`;
  $('#uq').oninput = e => { S.q = e.target.value; }; $('#uq').onchange = () => render(true);
  $('#ul').onchange = e => { f.lop = e.target.value; render(true); };
  $('#uf').onchange = e => { f.ud = e.target.value; render(true); };
  $$('#ulist a').forEach(a => a.onclick = e => { e.preventDefault(); S.sel = a.dataset.ma; S.draft = null; render(true); });
  drawUD();
};
function drawUD() {
  const el = $('#udet'); const h = S.draft; const cf = S.cfg;
  if (!h) { el.innerHTML = empty('Chưa có học sinh', 'Thêm học sinh ở bước 2.'); return; }
  const udOpts = (cf.dmUuDai || []).map(u => [u.ma, `${u.ten} (${pct(u.pct)})`]);
  const ctOpts = (cf.chuongTrinh || []).map(c => [c.ma, `${c.ten}${c.qd ? ' (QĐ ' + c.qd + ')' : ''}`]);
  const csOpts = [...new Set((cf.chinhSach || []).map(c => c.ma))].map(m => [m, `${m} – ${((cf.chinhSach || []).find(c => c.ma === m) || {}).ten || ''}`]);
  const fld = (k, l, t, opts, ph = '') => {
    const v = h[k] ?? '';
    if (t === 'sel') return `<label class="f"><span>${l}</span><select data-k="${k}">${opts}</select></label>`;
    if (t === 'money') return `<label class="f"><span>${l}</span><input class="n" inputmode="numeric" data-k="${k}" data-t="money" value="${num(v) ? money(v) : ''}" placeholder="${ph}"></label>`;
    if (t === 'pct') return `<label class="f"><span>${l}</span><input class="n" data-k="${k}" data-t="pct" value="${num(v) ? Math.round(v * 1000) / 10 : ''}" placeholder="${ph}"></label>`;
    return `<label class="f"><span>${l}</span><input class="n" data-k="${k}" data-t="int" value="${num(v) || ''}" placeholder="${ph}"></label>`;
  };
  el.innerHTML = `<div class="card"><div class="bar" style="margin-top:0"><div style="flex:1"><h2 style="margin:0">${esc(h.ten)}</h2><span class="muted">${esc(h.ma)} · lớp ${esc(h.lop || '')} · nhập học ${fd(h.nhapHoc) || '<span class="warn">thiếu</span>'} · ${h.ngaySinh ? 'ra trường ' + fd(HP.raTruong(h)) : '<span class="warn">thiếu ngày sinh</span>'}</span></div><button class="pri" id="saveUD">Lưu</button></div>
  ${h.canKiemTra ? `<p class="note warn">Từ file cũ, cần kiểm tra: ${esc(h.canKiemTra)}</p>` : ''}
  <h3>Học phí</h3><div class="grid">
    ${fld('hpGoc', 'HP gốc/tháng (cố định đến khi ra trường)', 'money')}
    ${fld('ky', 'Kỳ đóng phụ huynh đăng ký', 'sel', optList([['1', '1 tháng (ngoại lệ)'], ['3', '3 tháng'], ['6', '6 tháng'], ['12', '12 tháng']], h.ky))}
    ${fld('xeBus', 'Xe bus/tháng', 'money')}
    ${fld('hpCoDinh', 'HP/tháng cố định (bỏ qua ưu đãi)', 'money', '', 'không dùng')}
    ${fld('dgNgay', 'HP theo ngày tháng đầu (nếu khác)', 'money', '', money((cf.coSo[S.coSo] || {}).dgNgay))}
  </div>
  <h3>Chính sách áp dụng</h3><div class="grid">
    ${fld('ctMa', 'Chương trình ưu đãi (HS mới)', 'sel', optList(ctOpts, h.ctMa))}
    ${fld('csMa', 'Chính sách chung khi hết ưu đãi đặc biệt', 'sel', optList(csOpts, h.csMa || 'HIENHANH', false))}
    ${fld('capChung', 'Trần giảm riêng của bé (%)', 'pct', '', 'theo chính sách')}
    ${fld('nChung', 'Số ưu đãi tối đa riêng', 'int', '', 'theo chính sách')}
    ${fld('capDB', 'Trần khi còn UĐ đặc biệt (%)', 'pct', '', '25')}
    ${fld('nDB', 'Số UĐ tối đa khi còn UĐ đặc biệt', 'int', '', '2')}
  </div></div>
  <div class="card"><h2>Ưu đãi riêng của bé</h2>
  <p class="note">Mỗi ưu đãi 1 dòng. Trống "Từ" = từ khi nhập học; trống "Đến" = đến khi ra trường. Mỗi tháng lấy các ưu đãi cao nhất (kể cả % chính sách chung theo kỳ đóng), giảm nối tiếp, chặn trần.</p>
  <div class="tbl"><table><thead><tr><th>Ưu đãi</th><th>Loại</th><th>Áp dụng khi đóng</th><th>% giảm</th><th>Từ ngày</th><th>Đến ngày</th><th>Lý do / ghi chú</th><th>Số QĐ</th><th>Ngày ký</th><th>Người duyệt</th><th></th></tr></thead><tbody>
  ${(h.uuDai || []).map((u, i) => { const d = (cf.dmUuDai || []).find(x => x.ma === u.ma) || {};
    return `<tr><td><select data-u="${i}" data-f="ma" style="min-width:200px">${optList(udOpts, u.ma)}</select></td><td><select data-u="${i}" data-f="gd">${optList([['', 'Theo danh mục: ' + (d.gd || '')], 'Đặc biệt', 'Riêng'], u.gd, false)}</select></td>
    <td><select data-u="${i}" data-f="ky">${optList([['', 'Theo danh mục: ' + (d.ky ? d.ky + 'T' : 'mọi kỳ')], ['0', 'Mọi kỳ'], ['3', '3T'], ['6', '6T'], ['9', '9T'], ['12', '12T']], u.ky === 0 ? '0' : u.ky, false)}</select></td>
    <td><input class="n" style="width:80px" data-u="${i}" data-f="pct" value="${u.pct !== '' && u.pct != null ? Math.round(u.pct * 1000) / 10 : ''}" placeholder="${d.pct != null ? Math.round(d.pct * 1000) / 10 : ''}"></td>
    <td><input type="date" data-u="${i}" data-f="tu" value="${esc(u.tu)}"></td><td><input type="date" data-u="${i}" data-f="den" value="${esc(u.den)}"></td>
    <td><input data-u="${i}" data-f="note" value="${esc(u.note)}" style="min-width:140px"></td><td><input data-u="${i}" data-f="qd" value="${esc(u.qd)}" placeholder="${esc(d.qd || '')}" style="width:120px"></td><td><input type="date" data-u="${i}" data-f="ngayKy" value="${esc(u.ngayKy)}"></td><td><input data-u="${i}" data-f="duyet" value="${esc(u.duyet)}" style="width:110px"></td><td><button class="link" data-delu="${i}" aria-label="Xóa ưu đãi">✕</button></td></tr>`; }).join('') || '<tr><td colspan="11" class="muted">Chưa có ưu đãi riêng</td></tr>'}
  </tbody></table></div><div class="bar"><button id="addUD">+ Thêm ưu đãi</button><span class="note">Ưu đãi khác chính sách (đổi %, ưu đãi đặc biệt) cần ghi đủ lý do, số QĐ, ngày ký, người duyệt. Ô Số QĐ để trống thì lấy số QĐ của danh mục (chữ mờ).</span></div>
  <h3>Quyết định riêng khác (không phải % ưu đãi)</h3>
  <p class="note">VD: hoàn 1 phần cọc / PTT / học liệu, thu PTT theo tháng, mức miễn giảm ốm khác 70%, trần ưu đãi riêng. Ở đây chỉ ghi quyết định; số tiền thực thu / hoàn vẫn nhập ở "Phát sinh" của kỳ.</p>
  <div class="tbl"><table><thead><tr><th>Nội dung</th><th>Số tiền / mức</th><th>Từ ngày</th><th>Đến ngày</th><th>Lý do</th><th>Số QĐ</th><th>Ngày ký</th><th>Người duyệt</th><th></th></tr></thead><tbody>
  ${(h.qdKhac || []).map((q, i) => `<tr><td><input data-q="${i}" data-f="noiDung" value="${esc(q.noiDung)}" style="min-width:180px"></td><td><input data-q="${i}" data-f="muc" value="${esc(q.muc)}" style="width:120px"></td><td><input type="date" data-q="${i}" data-f="tu" value="${esc(q.tu)}"></td><td><input type="date" data-q="${i}" data-f="den" value="${esc(q.den)}"></td><td><input data-q="${i}" data-f="lyDo" value="${esc(q.lyDo)}" style="min-width:140px"></td><td><input data-q="${i}" data-f="qd" value="${esc(q.qd)}" style="width:120px"></td><td><input type="date" data-q="${i}" data-f="ngayKy" value="${esc(q.ngayKy)}"></td><td><input data-q="${i}" data-f="duyet" value="${esc(q.duyet)}" style="width:110px"></td><td><button class="link" data-delq="${i}" aria-label="Xóa quyết định">✕</button></td></tr>`).join('') || '<tr><td colspan="9" class="muted">Chưa có</td></tr>'}
  </tbody></table></div><div class="bar"><button id="addQD">+ Thêm quyết định</button></div>
  ${h.ghiChuCu ? `<p class="note">Ghi chú ưu đãi ở file cũ: ${esc(h.ghiChuCu)}</p>` : ''}
  <div id="tl"></div></div>
  <div class="card"><h2>Lộ trình học phí từng tháng</h2>
  <div class="bar"><span>Nếu đóng</span><select id="rmK" style="width:auto">${optList(KY.map(k => [k, k + ' tháng']), S.rmK || h.ky || 3, false)}</select><span class="note">Tính trên HP gốc; tháng nào ưu đãi thay đổi thì tách dòng.</span></div><div id="rm"></div></div>`;
  $$('#udet [data-k]').forEach(e => e.addEventListener('change', () => {
    const k = e.dataset.k, t = e.dataset.t; let v = e.value;
    if (t === 'money') { v = num(v); e.value = v ? money(v) : ''; } else if (t === 'pct') v = v === '' ? 0 : num(v) / 100; else if (t === 'int' || k === 'ky') v = v === '' ? 0 : num(v);
    h[k] = v; preview();
  }));
  $$('#udet [data-u]').forEach(e => e.addEventListener('change', () => {
    const u = h.uuDai[+e.dataset.u], f = e.dataset.f; let v = e.value;
    if (f === 'pct') v = v === '' ? '' : num(v) / 100; if (f === 'ky') v = v === '' ? '' : +v;
    u[f] = v; preview();
  }));
  $$('#udet [data-delu]').forEach(bt => bt.onclick = () => { h.uuDai.splice(+bt.dataset.delu, 1); drawUD(); });
  $('#addUD').onclick = () => { (h.uuDai = h.uuDai || []).push({ ma: '', gd: '', ky: '', pct: '', tu: '', den: '', note: '', qd: '', ngayKy: '', duyet: '' }); drawUD(); };
  $$('#udet [data-q]').forEach(e => e.addEventListener('change', () => { h.qdKhac[+e.dataset.q][e.dataset.f] = e.value; preview(); }));
  $$('#udet [data-delq]').forEach(bt => bt.onclick = () => { h.qdKhac.splice(+bt.dataset.delq, 1); drawUD(); });
  $('#addQD').onclick = () => { (h.qdKhac = h.qdKhac || []).push({ noiDung: '', muc: '', tu: todayS(), den: '', lyDo: '', qd: '', ngayKy: '', duyet: '' }); drawUD(); };
  $('#rmK').onchange = e => { S.rmK = +e.target.value; preview(); };
  $('#saveUD').onclick = async () => { $$('#udet input,#udet select').forEach(e => e.blur()); await sleep(30); const d = clone(h); delete d._for; delete d._id; d.uuDai = (d.uuDai || []).filter(u => u.ma); d.qdKhac = (d.qdKhac || []).filter(q => q.noiDung); if (await put(`${base()}/hs/${safe(d.ma)}`, d)) { toast('Đã lưu ' + d.ten); S.draft = null; } };
  preview();
}
function preview() {
  const h = S.draft; if (!h || !$('#tl')) return;
  const C = HP.ctx(S.cfg, S.coSo);
  const nh = HP.toN(h.nhapHoc);
  if (!nh) { $('#tl').innerHTML = '<p class="note">Nhập ngày nhập học (ở hồ sơ học sinh) để xem lộ trình.</p>'; $('#rm').innerHTML = ''; return; }
  const G = HP.raTruong(h) || HP.som(nh, 36) - 1;
  const rows = HP.udRows(C, h).concat(HP.ctRows(C, h));
  const span = G - nh || 1; const P = x => Math.max(0, Math.min(100, (x - nh) / span * 100));
  const colr = r => r.nguon === 'Chương trình' ? 'var(--pri)' : r.gd === 'Đặc biệt' ? '#c98a00' : 'var(--green)';
  const today = HP.toN(todayS());
  $('#tl').innerHTML = `<h3>Thời gian hiệu lực</h3><div class="tl-axis"><span>Nhập học ${fd(nh)}</span><span>${HP.raTruong(h) ? 'Ra trường ' + fd(G) : 'Chưa có ngày sinh: hiển thị 3 năm'}</span></div>
    ${rows.map(r => { const a = P(Math.max(r.tu, nh)), z = P(Math.min(r.den, G)); return `<div class="tl-row"><div>${esc(r.ten)} <b>${pct(r.pct)}</b>${r.ky ? ' (đóng ' + r.ky + 'T)' : ''}<br><small class="muted">${esc(r.gd)}${r.nguon === 'Chương trình' ? ' · ' + esc(r.note) : ''}${r.qd ? ' · QĐ ' + esc(r.qd) : ''}${r.ngayKy ? ' ký ' + fd(r.ngayKy) : ''}${r.duyet ? ' · ' + esc(r.duyet) : ''}${r.nguon === 'Riêng' && r.note ? ' · ' + esc(r.note) : ''}</small></div><div class="tl-track"><div class="tl-seg" style="left:${a}%;width:${Math.max(1, z - a)}%;background:${colr(r)}">${r.den < HP.FAR ? 'đến ' + fd(r.den) : 'đến khi ra trường'}</div>${today > nh && today < G ? `<div style="position:absolute;left:${P(today)}%;top:-3px;bottom:-3px;border-left:2px solid var(--red)" title="Hôm nay"></div>` : ''}</div></div>`; }).join('') || '<p class="note">Chưa có ưu đãi nào.</p>'}
    ${(h.qdKhac || []).filter(q => q.noiDung).map(q => { const t1 = q.tu ? HP.toN(q.tu) : nh, t2 = q.den ? HP.toN(q.den) : G; const a = P(Math.max(t1, nh)), z = P(Math.min(t2, G)); return `<div class="tl-row"><div>${esc(q.noiDung)} <b>${esc(q.muc || '')}</b><br><small class="muted">QĐ riêng${q.qd ? ' · QĐ ' + esc(q.qd) : ' · <span class="warn">thiếu số QĐ</span>'}${q.ngayKy ? ' ký ' + fd(q.ngayKy) : ''}${q.duyet ? ' · ' + esc(q.duyet) : ''}${q.lyDo ? ' · ' + esc(q.lyDo) : ''}</small></div><div class="tl-track"><div class="tl-seg" style="left:${a}%;width:${Math.max(1, z - a)}%;background:#8a8fa3">${q.den ? 'đến ' + fd(q.den) : 'không thời hạn'}</div></div></div>`; }).join('')}
    <p class="note">Vạch đỏ: hôm nay. Vàng: giai đoạn đặc biệt; xanh lá: ưu đãi riêng cộng thêm; xanh dương: theo chương trình; xám: quyết định riêng khác.</p>`;
  const k = S.rmK || num(h.ky) || 3;
  const ms = HP.roadmap(C, h, nh, HP.raTruong(h) ? 84 : 36, k);
  const grp = [];
  for (const m of ms) { const key = m.fee + '|' + m.text.join(';'); const g = grp[grp.length - 1]; if (g && g.key === key) { g.n++; g.to = m.E; } else grp.push({ key, from: m.E, to: m.E, n: 1, m }); }
  $('#rm').innerHTML = `<div class="tbl"><table><thead><tr><th>Từ tháng</th><th>Đến tháng</th><th class="r">Số tháng</th><th>Năm học thứ</th><th>Ưu đãi được xét</th><th class="r">% giảm</th><th class="r">HP/tháng</th></tr></thead><tbody>
    ${grp.map(g => `<tr ${g.from <= today && HP.eom(g.to) >= today ? 'class="sel"' : ''}><td>${fm(g.from)}</td><td>${fm(g.to)}</td><td class="r">${g.n}</td><td>${g.m.namThu}</td><td>${esc(g.m.text.join('; ') || 'Không')}${g.m.H ? ' <span class="badge y">đặc biệt</span>' : ''}</td><td class="r">${pct(g.m.disc)}</td><td class="r"><b>${money(g.m.fee)}</b></td></tr>`).join('')}
    </tbody></table></div>`;
}

/* ============================================================ SỐ DƯ ĐẦU KỲ */
VIEWS['so-du'] = app => {
  const hs = allHS(); const f = S.f; const nd = soDuNgay();
  const list = filterHS(hs, S.q, { lop: f.lop, tt: f.tt ?? 'Đang học' });
  const no = hs.reduce((s, h) => s + Math.max(0, num(h.soDuDau)), 0), thua = hs.reduce((s, h) => s + Math.min(0, num(h.soDuDau)), 0);
  app.innerHTML = `${ph(`Số dư đầu kỳ đến ${fd(nd)}`, 'Căn cứ để thu kỳ đầu tiên trên phần mềm. Nhập 1 lần khi bắt đầu dùng; các kỳ sau phần mềm tự chuyển nợ hoặc tiền thừa sang.')}
  <div class="kpis"><div class="kpi red"><b>${money(no)}</b><span>Phụ huynh còn nợ</span></div><div class="kpi green"><b>${money(-thua)}</b><span>Phụ huynh nộp thừa</span></div><div class="kpi"><b>${hs.filter(h => h.soDuDau !== undefined && h.soDuDau !== '').length}/${hs.length}</b><span>Bé đã nhập số dư</span></div></div>
  <div class="card"><b>Cách nhập</b><ul style="margin:6px 0 0;padding-left:20px"><li><b>Đã đóng HP đến</b>: ngày cuối cùng bé đã đóng học phí (VD bé đóng 12 tháng đến 31/05/2027). Kỳ thu tiếp theo sẽ tính học phí từ ngày sau đó.</li><li><b>Số dư</b>: số dương là phụ huynh còn nợ đến ${fd(nd)}, số âm là nộp thừa (VD -500.000). Biểu phí kỳ đầu tự cộng nợ hoặc trừ tiền thừa.</li><li>Ngày chốt số dư đổi được ở Cài đặt → Năm học.</li></ul></div>
  <div class="bar"><input id="sq" placeholder="Tìm bé…" value="${esc(S.q)}" style="max-width:280px"><select id="sl" style="width:auto">${optList([['', 'Tất cả lớp'], ...lopList()], f.lop, false)}</select><select id="st" style="width:auto">${optList([['', 'Mọi trạng thái'], ...TT], f.tt ?? 'Đang học', false)}</select></div>
  <div class="tbl"><table><thead><tr><th>Mã</th><th>Họ tên</th><th>Lớp</th><th class="r">Kỳ đóng</th><th>Đã đóng HP đến</th><th class="r">Số dư đến ${fd(nd)}</th><th>Ghi chú</th></tr></thead><tbody>
  ${list.map(h => { const legacy = !h.hpDenDau && legacyDen(h.ma); return `<tr><td class="nw">${esc(h.ma)}</td><td><b>${esc(h.ten)}</b></td><td>${esc(h.lop)}</td><td class="r">${esc(h.ky || '')}</td>
    <td><input type="date" data-sd="${esc(h.ma)}" data-f="hpDenDau" value="${esc(h.hpDenDau || (legacy ? HP.toS(legacy) : ''))}" style="width:auto">${legacy ? '<br><small class="muted">từ file cũ</small>' : ''}</td>
    <td><input class="n" inputmode="numeric" data-sd="${esc(h.ma)}" data-f="soDuDau" value="${h.soDuDau !== undefined && h.soDuDau !== '' ? money(h.soDuDau) : ''}" placeholder="0" style="width:140px"></td>
    <td><input data-sd="${esc(h.ma)}" data-f="soDuNote" value="${esc(h.soDuNote)}"></td></tr>`; }).join('')}
  </tbody></table></div>
  <h3>Nạp từ Excel</h3>${impBox('sodu', 'File gồm mã HS (hoặc họ tên), ngày đã đóng HP đến, số dư. Ô trống thì giữ nguyên số đang có.')}`;
  $('#sq').oninput = e => { S.q = e.target.value; }; $('#sq').onchange = () => render(true);
  $('#sl').onchange = e => { f.lop = e.target.value; render(true); };
  $('#st').onchange = e => { f.tt = e.target.value; render(true); };
  $$('[data-sd]').forEach(e => e.addEventListener('change', async () => {
    const k = e.dataset.f; let v = e.value;
    if (k === 'soDuDau') { v = v.trim() === '' ? '' : num(v); e.value = v === '' ? '' : money(v); }
    if (await patchHS(e.dataset.sd, { [k]: v })) toast('Đã lưu', 1200);
  }));
  bindImp('sodu');
};

/* ============================================================ SỔ TIỀN ĂN */
VIEWS['tien-an'] = app => {
  const hs = allHS(); const C = HP.ctx(S.cfg, S.coSo);
  const m0 = HP.toN(S.cfg.ThangTA || todayS());
  const months = Array.from({ length: 24 }, (_, i) => HP.som(m0, i));
  if (!S.taMonth) { const t = HP.som(HP.toN(todayS())); S.taMonth = months.includes(t) ? t : months[0]; }
  const key = HP.toS(S.taMonth).slice(0, 7);
  const tOf = ma => Object.values(S.tienan).find(x => x.ma === ma) || { ma, months: {} };
  const list = filterHS(hs.filter(h => h.trangThai === 'Đang học' || (tOf(h.ma).months || {})[key]), S.q, { lop: S.f.lop });
  const rows = list.map(h => { const t = tOf(h.ma).months[key] || {}; const nd = HP.schoolDays(C, h, S.taMonth), le = HP.holidaysIn(C, h, S.taMonth); return { h, t, nd, le, an: Math.max(0, nd - le - num(t.cp) - num(t.kp)), hoan: (num(t.cp) + le) * C.tienAn }; });
  const T = k => rows.reduce((s, r) => s + (typeof r[k] === 'number' ? r[k] : 0), 0);
  app.innerHTML = `${ph(`Sổ tiền ăn tháng ${fm(S.taMonth)}`, `Nhập số ngày nghỉ có phép (báo trước 7h, được hoàn) và không phép (không hoàn). Bán trú ${money(C.tienAn)}đ/ngày. Kỳ thu sau tự hoàn ngày có phép và ngày lễ.`)}
  <div class="bar"><select id="tm" style="width:auto">${optList(months.map(m => [m, 'Tháng ' + fm(m)]), S.taMonth, false)}</select>
  <input id="tq" placeholder="Tìm bé…" value="${esc(S.q)}" style="max-width:240px"><select id="tl2" style="width:auto">${optList([['', 'Tất cả lớp'], ...lopList()], S.f.lop, false)}</select></div>
  <div class="kpis"><div class="kpi"><b>${rows.length}</b><span>Bé</span></div><div class="kpi"><b>${rows.reduce((s, r) => s + num(r.t.cp), 0)}</b><span>Ngày nghỉ có phép</span></div><div class="kpi"><b>${rows.reduce((s, r) => s + num(r.t.kp), 0)}</b><span>Ngày nghỉ không phép</span></div><div class="kpi blue"><b>${money(T('hoan'))}</b><span>Tiền hoàn kỳ sau</span></div></div>
  <div class="tbl"><table><thead><tr><th>Mã</th><th>Họ tên</th><th>Lớp</th><th class="r">Ngày học</th><th class="r">Ngày lễ</th><th class="r">Nghỉ có phép</th><th class="r">Nghỉ không phép</th><th class="r">Ăn thực tế</th><th class="r">Tiền hoàn</th><th>Ghi chú</th></tr></thead><tbody>
  ${rows.map(({ h, t, nd, le, an, hoan }) => `<tr><td class="nw">${esc(h.ma)}</td><td>${esc(h.ten)}</td><td>${esc(h.lop)}</td><td class="r">${nd}</td><td class="r">${le || ''}</td>
    <td><input class="n" style="width:70px" inputmode="numeric" data-ta="${esc(h.ma)}" data-f="cp" value="${t.cp || ''}"></td><td><input class="n" style="width:70px" inputmode="numeric" data-ta="${esc(h.ma)}" data-f="kp" value="${t.kp || ''}"></td>
    <td class="r">${an}</td><td class="r">${money(hoan)}</td><td><input data-ta="${esc(h.ma)}" data-f="note" value="${esc(t.note)}"></td></tr>`).join('')}
  </tbody></table></div>
  <h3>Nạp từ Excel</h3>${impBox('tienan', 'File gồm mã HS (hoặc họ tên), số ngày nghỉ có phép, không phép. Có cột tháng thì nạp được nhiều tháng 1 lần.')}`;
  $('#tm').onchange = e => { S.taMonth = +e.target.value; render(true); };
  $('#tq').oninput = e => { S.q = e.target.value; }; $('#tq').onchange = () => render(true);
  $('#tl2').onchange = e => { S.f.lop = e.target.value; render(true); };
  $$('[data-ta]').forEach(e => e.addEventListener('change', async () => {
    const ma = e.dataset.ta; const t = clone(tOf(ma)); delete t._id; t.ma = ma; t.months = t.months || {};
    const m = t.months[key] = t.months[key] || {}; m[e.dataset.f] = e.dataset.f === 'note' ? e.value : num(e.value);
    if (!m.cp && !m.kp && !m.note) delete t.months[key];
    await put(`${base()}/tienan/${safe(ma)}`, t);
  }));
  bindImp('tienan', { thang: key });
};

/* ============================================================ PHÁT SINH & ĐỒNG PHỤC */
VIEWS['phat-sinh'] = app => {
  const K = curKy();
  if (!K) { app.innerHTML = ph('Phát sinh & đồng phục', '') + empty('Chưa có kỳ thu', 'Phát sinh và đồng phục được ghi vào 1 kỳ thu. Tạo kỳ thu trước ở mục "Tạo & chốt kỳ thu".'); return; }
  const tab = S.tab.ps || 'ps'; const lock = K.trangThai === 'chot';
  const hs = allHS(); const hh = S.cfg.hangHoa || [];
  const psOf = ma => S.phatsinh[`${K._id}__${safe(ma)}`] || {};
  const dps = Object.values(S.dongphuc).filter(x => x.kyId === K._id).sort((a, b) => String(a.ma).localeCompare(String(b.ma)));
  const list = filterHS(hs.filter(h => h.trangThai === 'Đang học'), S.q, { lop: S.f.lop });
  const shown = S.f.psAll ? list : list.filter(h => PSF.some(([k]) => psOf(h.ma)[k]));
  app.innerHTML = `${ph('Phát sinh & đồng phục', 'Trông muộn, nộp muộn, phí và hoàn khác, đồng phục mua thêm. Ghi vào kỳ thu đang chọn.', `<span>Kỳ thu</span><select id="psK" style="width:auto">${kyOpts(K._id)}</select>`)}
  ${lock ? '<div class="card warn">Kỳ này đã chốt. Muốn sửa phát sinh, mở lại kỳ ở mục "Tạo & chốt kỳ thu".</div>' : ''}
  <div class="tabs"><button data-pt="ps" class="${tab === 'ps' ? 'on' : ''}">Phát sinh khác (${Object.values(S.phatsinh).filter(x => x.kyId === K._id).length} bé)</button><button data-pt="dp" class="${tab === 'dp' ? 'on' : ''}">Đồng phục (${dps.length} dòng)</button></div>
  ${tab === 'ps' ? `
  <div class="bar"><input id="pq" placeholder="Tìm bé…" value="${esc(S.q)}" style="max-width:240px"><select id="pl" style="width:auto">${optList([['', 'Tất cả lớp'], ...lopList()], S.f.lop, false)}</select>
  <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="pAll" ${S.f.psAll ? 'checked' : ''}> Hiện tất cả bé (để nhập tay)</label></div>
  <div class="tbl"><table><thead><tr><th>Bé</th>${PSF.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>
  ${shown.map(h => { const p = psOf(h.ma); return `<tr><td><b>${esc(h.ten)}</b><br><small class="muted">${esc(h.ma)} · ${esc(h.lop)}</small></td>${PSF.map(([k]) => `<td><input ${/ND$/.test(k) ? '' : 'class="n" inputmode="numeric"'} style="width:${/ND$/.test(k) ? 160 : isMoneyPS(k) ? 110 : 70}px" data-ps="${esc(h.ma)}" data-f="${k}" value="${p[k] ? (/ND$/.test(k) ? esc(p[k]) : isMoneyPS(k) ? money(p[k]) : p[k]) : ''}" ${lock ? 'disabled' : ''}></td>`).join('')}</tr>`; }).join('') || `<tr><td colspan="${PSF.length + 1}" class="muted">Chưa có phát sinh. Nạp từ Excel bên dưới hoặc tích "Hiện tất cả bé" để nhập tay.</td></tr>`}
  </tbody></table></div>
  ${lock ? '' : `<h3>Nạp từ Excel</h3>${impBox('phatsinh', 'File gồm mã HS (hoặc họ tên) và các cột phát sinh như file mẫu. Cột nào có trong file thì ghi đè cột đó.')}`}` : `
  ${lock ? '' : `<div class="card"><h2>Thêm đồng phục</h2><div class="grid"><label class="f"><span>Học sinh</span><select id="dM">${hsOptions('')}</select></label>
  <label class="f"><span>Mặt hàng</span><select id="dH">${optList(hh.map(x => [x.ma, `${x.ten}${x.gia ? ' – ' + money(x.gia) : ''}`]), '')}</select></label>
  <label class="f"><span>Số lượng</span><input class="n" id="dS" value="1"></label><label class="f"><span>Đơn giá (trống = theo danh mục)</span><input class="n" id="dG"></label></div>
  <div class="bar"><button class="pri" id="dAdd">Thêm</button></div></div>`}
  <div class="tbl"><table><thead><tr><th>Bé</th><th>Mặt hàng</th><th class="r">SL</th><th class="r">Đơn giá</th><th class="r">Thành tiền</th><th></th></tr></thead><tbody>
  ${dps.map(x => `<tr><td>${esc(studentName(x.ma))} <small class="muted">${esc(x.ma)}</small></td><td>${esc(x.ten)}</td><td class="r">${esc(x.sl)}</td><td class="r">${money(x.gia)}</td><td class="r">${money(num(x.sl) * num(x.gia))}</td><td>${lock ? '' : `<button class="link" data-ddp="${esc(x._id)}" aria-label="Xóa">✕</button>`}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Chưa có</td></tr>'}
  </tbody><tfoot><tr><td colspan="4">Tổng</td><td class="r">${money(dps.reduce((s, x) => s + num(x.sl) * num(x.gia), 0))}</td><td></td></tr></tfoot></table></div>
  ${lock ? '' : `<h3>Nạp từ Excel</h3>${impBox('dongphuc', 'File gồm mã HS (hoặc họ tên), mã hàng hoặc tên hàng đúng như danh mục ở Cài đặt, số lượng, đơn giá.')}`}`}`;
  $('#psK').onchange = e => { S.ky = e.target.value; render(true); };
  $$('[data-pt]').forEach(b => b.onclick = () => { S.tab.ps = b.dataset.pt; S.imp = null; render(true); });
  if (tab === 'ps') {
    $('#pq').oninput = e => { S.q = e.target.value; }; $('#pq').onchange = () => render(true);
    $('#pl').onchange = e => { S.f.lop = e.target.value; render(true); };
    $('#pAll').onchange = e => { S.f.psAll = e.target.checked; render(true); };
    $$('[data-ps]').forEach(e => e.addEventListener('change', async () => {
      const ma = e.dataset.ps; const p = Object.assign({ ma, kyId: K._id }, clone(psOf(ma))); delete p._id;
      const k = e.dataset.f; p[k] = /ND$/.test(k) ? e.value : num(e.value);
      if (isMoneyPS(k) && p[k]) e.value = money(p[k]);
      await put(`${base()}/phatsinh/${K._id}__${safe(ma)}`, p);
    }));
    bindImp('phatsinh', { ky: K._id });
  } else {
    if ($('#dAdd')) $('#dAdd').onclick = async () => {
      const ma = $('#dM').value, code = $('#dH').value; const it = hh.find(x => x.ma === code);
      if (!ma || !it) return toast('Chọn học sinh và mặt hàng');
      const gia = num($('#dG').value) || num(it.gia); if (!gia) return toast('Mặt hàng chưa có giá, nhập đơn giá');
      await put(`${base()}/dongphuc/D${Date.now()}`, { ngay: todayS(), ma, hh: it.ma, ten: it.ten, dvt: it.dvt, sl: num($('#dS').value) || 1, gia, kyId: K._id }); toast('Đã thêm');
    };
    $$('[data-ddp]').forEach(bt => bt.onclick = () => del(`${base()}/dongphuc/${bt.dataset.ddp}`));
    bindImp('dongphuc', { ky: K._id });
  }
};

/* ============================================================ FILE */
async function saveFile(name, data) {
  if (!dl) { toast('Trang này chưa tải file được ở chế độ xem hiện tại'); return; }
  try { await dl.save({ filename: name, data }); } catch (e) { if (e.code !== 'declined') toast('Không tải được: ' + (e.message || e.code)); }
}
function xlsxBlob(sheets) {
  const wb = XLSX.utils.book_new();
  for (const [name, aoa] of sheets) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), name.slice(0, 31));
  return new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })]);
}

/* ============================================================ DÒNG BIỂU PHÍ & MISA */
function noticeLines(C, K, h, b) {
  const cf = S.cfg; const k = num(h.ky);
  const I = [], II = [], B = [];
  const mLines = b.hpLines.filter(l => !l.day);
  b.hpLines.forEach(l => {
    if (l.day) I.push([`Học phí từ ${fd(l.tu)} đến ${fd(l.den)} (tính theo ngày học)`, 'Ngày', l.qty, l.price, l.amount]);
    else { const gi = mLines.indexOf(l) + 1;
      const t = k >= 6 ? `Học phí gói ${k} tháng${b.O !== k && gi === 1 ? ` (thu ${b.O} tháng)` : ''}${mLines.length > 1 ? ' – giai đoạn ' + gi : ''} từ ${fd(l.tu)} đến ${fd(l.den)}` : `Học phí từ ${fd(l.tu)} đến ${fd(l.den)}`;
      I.push([t + (gi > 1 ? ' (thay đổi ưu đãi)' : ''), 'Tháng', l.qty, l.price, l.amount]); }
  });
  I.push([`Phí dịch vụ bán trú từ ${fd(Math.max(C.dau, HP.toN(h.nhapHoc)))} đến ${fd(b.G ? Math.min(C.cuoi, b.G) : C.cuoi)}`, 'Ngày', b.btDays, C.tienAn, b.banTru]);
  I.push(['Phí xe buýt', 'Tháng', b.bus ? b.soThangKy : 0, b.bus ? b.bus / b.soThangKy : 0, b.bus]);
  I.push([`Phí phát triển trường năm học ${cf.NamHoc || ''}`, '', '', '', b.ptt]);
  I.push([`Phí học liệu và hoạt động ngoại khóa năm học ${cf.NamHoc || ''}`, '', '', '', b.hl]);
  b.dpList.forEach(x => II.push([`Đồng phục: ${x.ten}`, x.dvt || '', num(x.sl), num(x.gia), num(x.sl) * num(x.gia)]));
  [['17h30-17h59', 'TM1'], ['18h-18h14', 'TM2'], ['18h15-18h29', 'TM3'], ['18h30-19h29', 'TM4'], ['19h30-20h29', 'TM5']].forEach(([t, kk], i) => II.push([`Phí trông muộn (${t})`, 'Lần', b.tm[i], num(cf[kk]), b.tm[i] * num(cf[kk])]));
  II.push(['Phí nộp học phí muộn', 'Ngày', b.nmDays, num(cf.PhiNopMuon), b.nopMuon]);
  II.push([`Phí khác${b.khacND ? ' (' + b.khacND + ')' : ''}`, '', '', '', b.khac]);
  const kt = `tháng ${fm(b.kt1)} - ${fm(b.kt2)}`;
  B.push([`Phí bán trú hoàn ngày nghỉ có phép (${kt})`, 'Ngày', b.cpDays, C.tienAn, b.cpDays * C.tienAn]);
  B.push([`Phí bán trú hoàn ngày nghỉ lễ (${kt})`, 'Ngày', b.leDays, C.tienAn, b.leDays * C.tienAn]);
  B.push([`Hoàn khác${b.hoanND ? ' (' + b.hoanND + ')' : ''}`, '', '', '', b.hoanKhac]);
  const nz = a => a.filter(r => Math.abs(r[4]) >= 1);
  return { I: nz(I), II: nz(II), B: nz(B) };
}
function misaLines(C, K, h, b) {
  const cf = S.cfg, md = i => (cf.misaDV || [])[i - 1] || {};
  const L = [];
  const add = (i, ten, qty, price) => { const amount = Math.round(qty * price); if (!amount) return; const d = md(i); L.push({ ma: d.ma || '', ten: `${d.hd || ''} ${ten} của bé ${h.ten}`.replace(/\s+/g, ' ').trim(), dvt: d.dvt || '', qty, price, amount }); };
  for (const l of b.hpLines) add(l.day ? 1 : 2, `từ ${fd(l.tu)}-${fd(l.den)}`, l.qty, l.price);
  add(4, K.ten, b.btDays - b.cpDays - b.leDays, C.tienAn);
  if (b.bus) add(5, K.ten, b.soThangKy, b.bus / b.soThangKy);
  const yr = v => v === C.pttMoi || v === num(cf.PTT_Cu) || v === C.hlMoi || v === num(cf.HL_Cu);
  const perM = (v, rate) => Math.round(v / (rate || v)) || 1;
  const pttR = num(cf.PTT_Thang), hlR = num(cf.HL_Thang) || pttR;
  if (b.ptt) { if (yr(b.ptt)) add(6, cf.NamHoc || '', 1, b.ptt); else add(14, cf.NamHoc || '', perM(b.ptt, pttR), b.ptt / perM(b.ptt, pttR)); }
  if (b.hl) { if (yr(b.hl)) add(7, cf.NamHoc || '', 1, b.hl); else add(15, cf.NamHoc || '', perM(b.hl, hlR), b.hl / perM(b.hl, hlR)); }
  ['TM1', 'TM2', 'TM3', 'TM4'].forEach((k, i) => add(8 + i, K.ten, b.tm[i], num(cf[k])));
  if (b.tm[4]) add(md(16).ma ? 16 : 11, K.ten + ' (19h30-20h29)', b.tm[4], num(cf.TM5));
  add(12, K.ten, b.nmDays, num(cf.PhiNopMuon));
  if (b.khac) add(13, b.khacND || K.ten, 1, b.khac);
  return L;
}

/* ============================================================ KỲ THU */
function nextKyDefault() {
  const L = kyList(); const last = L[L.length - 1];
  const d = last ? HP.toN(last.cuoi) + 1 : HP.toN(soDuNgay()) + 1;
  const [y, m] = HP.ymd(d); const q = Math.floor((m - 1) / 3) + 1;
  return { ten: `Quý ${['I', 'II', 'III', 'IV'][q - 1]}.${y}`, dau: HP.toS(d), cuoi: HP.toS(HP.eom(d, 2)), hanNop: HP.toS(d + 7), ngayLap: HP.toS(d), truocTu: HP.toS(HP.som(d, -3)), truocDen: HP.toS(d - 1) };
}
async function kyForm(K) {
  const k = K ? clone(K) : nextKyDefault();
  const F = [['ten', 'Tên kỳ (in trên biểu phí)'], ['dau', 'Từ ngày', 'date'], ['cuoi', 'Đến ngày', 'date'], ['hanNop', 'Hạn nộp', 'date'], ['ngayLap', 'Ngày lập biểu / chứng từ MISA', 'date'], ['truocTu', 'Hoàn tiền ăn của các tháng từ', 'date'], ['truocDen', 'đến', 'date']];
  const r = await ask(K ? 'Sửa kỳ thu' : 'Tạo kỳ thu mới', `<p class="muted">Kỳ thu lấy học phí theo kỳ đóng của từng bé, bán trú theo số ngày học, và hoàn ngày nghỉ có phép + nghỉ lễ của các tháng kỳ trước.</p><div class="grid">${F.map(([f, l, t]) => `<label class="f"><span>${l}</span><input data-kf="${f}" ${t ? 'type="date"' : ''} value="${esc(k[f] || '')}"></label>`).join('')}</div>`, K ? 'Lưu' : 'Tạo kỳ thu', b => { const o = {}; b.querySelectorAll('[data-kf]').forEach(e => o[e.dataset.kf] = e.value); return o; });
  if (!r) return;
  if (!r.ten || !r.dau || !r.cuoi || r.cuoi < r.dau) return toast('Cần tên kỳ, ngày đầu và ngày cuối hợp lệ');
  const id = K ? K._id : 'K' + r.dau.slice(0, 7).replace('-', '') + (S.kythu['K' + r.dau.slice(0, 7).replace('-', '')] ? '_' + Date.now() % 1000 : '');
  const d = Object.assign(K ? clone(K) : { trangThai: 'nhap', tao: todayS() }, r); delete d._id;
  if (await put(`${base()}/kythu/${id}`, d)) { S.ky = id; toast(K ? 'Đã lưu' : 'Đã tạo ' + r.ten); }
}
const khacOf = v => num(v.bus) + num(v.dongPhuc) + num(v.trongMuon) + num(v.nopMuon) + num(v.khac);
VIEWS['ky-thu'] = app => {
  const { hs, per, ledger } = calc(); const L = kyList(); const K = curKy();
  const tabs = `<div class="tabs">${L.map(k => `<button data-ky="${k._id}" class="${K && k._id === K._id ? 'on' : ''}">${esc(k.ten)} <span class="badge ${k.trangThai === 'chot' ? 'g' : 'y'}">${k.trangThai === 'chot' ? 'đã chốt' : 'nháp'}</span></button>`).join('')}</div>`;
  if (!K) {
    app.innerHTML = `${ph('Tạo & chốt kỳ thu', 'Mỗi kỳ (thường là 1 quý) gồm học phí, bán trú, phí năm học, phát sinh và hoàn tiền kỳ trước.', '<button class="pri" id="kNew">+ Tạo kỳ thu mới</button>')}${empty('Chưa có kỳ thu nào', `Kiểm tra lại Cài đặt, Học phí & ưu đãi và Số dư đầu kỳ, rồi bấm "Tạo kỳ thu mới". Kỳ đầu tiên mặc định là quý sau ngày chốt số dư ${fd(soDuNgay())}.`)}`;
    $('#kNew').onclick = () => kyForm(); return;
  }
  const lock = K.trangThai === 'chot'; const v = per[K._id] || {};
  const act = hs.filter(h => h.trangThai === 'Đang học');
  const rows = hs.filter(h => v[h.ma] && (h.trangThai === 'Đang học' || num(v[h.ma].phaiNop) || (ledger[h.ma].byKy[K._id] || {}).tong)).map(h => ({ h, v: v[h.ma], l: ledger[h.ma].byKy[K._id] }));
  const missHP = act.filter(h => (!num(h.hpGoc) && !num(h.hpCoDinh)) || !num(h.ky));
  const tm = []; for (let m = HP.som(HP.toN(K.truocTu || K.dau)); m <= HP.toN(K.truocDen || K.dau); m = HP.som(m, 1)) tm.push(HP.toS(m).slice(0, 7));
  const taCnt = m => Object.values(S.tienan).filter(t => (t.months || {})[m]).length;
  const nPS = Object.values(S.phatsinh).filter(x => x.kyId === K._id).length, nDP = Object.values(S.dongphuc).filter(x => x.kyId === K._id).length;
  const INFO = ['Chưa có ngày sinh', 'Đã đóng HP hết kỳ này']; const realW = r => (r.v.warn || []).filter(w => !INFO.includes(w)); const nW = rows.filter(r => realW(r).length).length; const nNS = rows.filter(r => (r.v.warn || []).includes('Chưa có ngày sinh')).length;
  const earlierDraft = L.find(k => k.dau < K.dau && k.trangThai !== 'chot');
  const laterChot = L.find(k => k.dau > K.dau && k.trangThai === 'chot');
  const T = f => rows.reduce((s, r) => s + num(f(r)), 0);
  const chk = (ok, t, href) => `<li class="${ok ? 'ok' : 'warn'}">${ok ? '✓' : '!'} ${t}${href ? ` · <a href="#${href}">mở</a>` : ''}</li>`;
  app.innerHTML = `${ph('Tạo & chốt kỳ thu', 'Kỳ nháp tự tính lại khi bạn sửa dữ liệu. Chốt kỳ sau khi đã kiểm tra và gửi biểu phí; kỳ đã chốt giữ nguyên số liệu.', '<button id="kNew">+ Tạo kỳ thu mới</button>')}
  ${tabs}
  <div class="card"><div class="bar" style="margin-top:0"><div style="flex:1"><h2 style="margin:0">${esc(K.ten)} <span class="badge ${lock ? 'g' : 'y'}">${lock ? 'Đã chốt ' + fd(K.ngayChot) : 'Nháp'}</span></h2>
  <span class="muted">Từ ${fd(K.dau)} đến ${fd(K.cuoi)} · hạn nộp ${fd(K.hanNop)} · hoàn tiền ăn tháng ${fm(K.truocTu)} – ${fm(K.truocDen)}</span></div>
  ${lock ? `<button id="kOpen" ${laterChot ? 'disabled title="Mở lại kỳ sau trước"' : ''}>Mở lại kỳ</button>` : `<button id="kEdit">Sửa thông tin kỳ</button><button class="danger" id="kDel">Xóa kỳ</button><button class="pri" id="kChot" ${earlierDraft ? 'disabled' : ''}>Chốt kỳ</button>`}</div>
  ${lock ? '' : `<h3>Kiểm tra trước khi chốt</h3><ul style="margin:0;padding-left:4px;list-style:none;line-height:1.9">
    ${chk(!missHP.length, missHP.length ? `${missHP.length} bé thiếu HP gốc hoặc kỳ đóng` : 'Tất cả bé đã có HP gốc và kỳ đóng', missHP.length ? 'uu-dai' : '')}
    ${chk(tm.every(m => taCnt(m)), 'Sổ tiền ăn kỳ trước: ' + tm.map(m => `tháng ${fm(m + '-01')} (${taCnt(m)} bé có nghỉ)`).join(', '), 'tien-an')}
    ${chk(true, `Phát sinh: ${nPS} bé · đồng phục: ${nDP} dòng`, 'phat-sinh')}
    ${chk(!nW, nW ? `${nW} bé có cảnh báo cần xem (lọc "Có cảnh báo")` : 'Không có cảnh báo')}
    ${nNS ? `<li class="muted">· ${nNS} bé chưa có ngày sinh: chưa tự rút kỳ năm cuối được · <a href="#hoc-sinh">bổ sung</a></li>` : ''}
    ${earlierDraft ? chk(false, `Cần chốt ${esc(earlierDraft.ten)} trước`) : ''}</ul>`}
  </div>
  <div class="kpis">
    <div class="kpi blue"><b>${money(T(r => r.v.phaiNop))}</b><span>Phải nộp kỳ này</span></div>
    <div class="kpi"><b>${money(T(r => r.l && r.l.noTruoc))}</b><span>Nợ (+) / thừa (−) kỳ trước</span></div>
    <div class="kpi"><b>${money(T(r => r.l && r.l.tong))}</b><span>Tổng cần thanh toán</span></div>
    <div class="kpi green"><b>${money(T(r => r.l && r.l.daNop))}</b><span>Đã thu</span></div>
    <div class="kpi red"><b>${money(T(r => r.l && r.l.conLai))}</b><span>Còn lại</span></div>
  </div>
  <div class="bar"><input id="kq" placeholder="Tìm bé…" value="${esc(S.q)}" style="max-width:260px"><select id="kl" style="width:auto">${optList([['', 'Tất cả lớp'], ...lopList()], S.f.lop, false)}</select>
  <select id="kf" style="width:auto">${optList([['', 'Tất cả'], ['thu', 'Có khoản thu'], ['no', 'Còn phải nộp'], ['warn', `Có cảnh báo (${nW})`]], S.f.k, false)}</select><span class="sp"></span><button id="kX">Xuất bảng kỳ thu</button></div>
  <div class="tbl"><table><thead><tr><th>Mã</th><th>Họ tên</th><th>Lớp</th><th class="r">Kỳ</th><th>Thu HP</th><th class="r">Học phí</th><th class="r">Bán trú</th><th class="r">PTT+HL</th><th class="r">Khác</th><th class="r">Hoàn</th><th class="r">Phải nộp</th><th class="r">Nợ/thừa trước</th><th class="r">Cần thanh toán</th><th class="r">Đã thu</th><th>Cảnh báo</th></tr></thead><tbody id="kb"></tbody><tfoot id="kft"></tfoot></table></div>`;
  const draw = () => {
    let list = rows.filter(r => filterHS([r.h], S.q, { lop: S.f.lop }).length);
    if (S.f.k === 'thu') list = list.filter(r => num(r.v.phaiNop));
    if (S.f.k === 'no') list = list.filter(r => r.l && r.l.conLai >= 1000);
    if (S.f.k === 'warn') list = list.filter(r => realW(r).length);
    $('#kb').innerHTML = list.map(({ h, v: b, l }) => `<tr class="click" data-ma="${esc(h.ma)}"><td class="nw">${esc(h.ma)}</td><td><b>${esc(h.ten)}</b></td><td>${esc(h.lop)}</td><td class="r">${esc(b.ky || h.ky || '')}</td>
      <td class="nw">${b.soThang ? `${fd(b.hpTu)} – ${fd(b.hpDen)} (${b.soThang}T)` : `<span class="muted">đã đóng đến ${fd(b.paidTo) || '—'}</span>`}</td><td class="r">${money(b.hp)}</td><td class="r">${money(b.banTru)}</td><td class="r">${money(num(b.ptt) + num(b.hl))}</td><td class="r">${money(khacOf(b))}</td><td class="r">${money(b.tongHoan)}</td>
      <td class="r"><b>${money(b.phaiNop)}</b></td><td class="r">${l && Math.abs(l.noTruoc) >= 1 ? money(l.noTruoc) : ''}</td><td class="r"><b>${money(l && l.tong)}</b></td><td class="r ok">${l && l.daNop ? money(l.daNop) : ''}</td><td class="warn wrap" style="font-size:12px">${esc((b.warn || []).filter(w => w !== 'Chưa có ngày sinh').join('; '))}</td></tr>`).join('') || '<tr><td colspan="15" class="muted">Không có</td></tr>';
    const t = f => list.reduce((s, r) => s + num(f(r)), 0);
    $('#kft').innerHTML = `<tr><td colspan="5">${list.length} bé</td><td class="r">${money(t(r => r.v.hp))}</td><td class="r">${money(t(r => r.v.banTru))}</td><td class="r">${money(t(r => num(r.v.ptt) + num(r.v.hl)))}</td><td class="r">${money(t(r => khacOf(r.v)))}</td><td class="r">${money(t(r => r.v.tongHoan))}</td><td class="r">${money(t(r => r.v.phaiNop))}</td><td class="r">${money(t(r => r.l && r.l.noTruoc))}</td><td class="r">${money(t(r => r.l && r.l.tong))}</td><td class="r">${money(t(r => r.l && r.l.daNop))}</td><td></td></tr>`;
    $$('#kb tr.click').forEach(tr => tr.onclick = () => { S.bpSel = tr.dataset.ma; location.hash = 'bieu-phi'; });
  };
  draw();
  $('#kq').oninput = e => { S.q = e.target.value; draw(); };
  $('#kl').onchange = e => { S.f.lop = e.target.value; draw(); };
  $('#kf').onchange = e => { S.f.k = e.target.value; draw(); };
  $$('[data-ky]').forEach(b => b.onclick = () => { S.ky = b.dataset.ky; render(true); });
  $('#kNew').onclick = () => kyForm();
  if ($('#kEdit')) $('#kEdit').onclick = () => kyForm(K);
  if ($('#kDel')) $('#kDel').onclick = async () => { if (await ask('Xóa ' + K.ten, '<p>Xóa kỳ thu nháp này? Phát sinh, đồng phục và khoản thu đã ghi vào kỳ vẫn giữ lại.</p>', 'Xóa')) { await del(`${base()}/kythu/${K._id}`); S.ky = null; } };
  if ($('#kChot')) $('#kChot').onclick = () => chotKy(K, rows);
  if ($('#kOpen')) $('#kOpen').onclick = () => moLai(K);
  $('#kX').onclick = () => saveFile(`Ky_thu_${S.coSo}_${K._id}.xlsx`, xlsxBlob([[K.ten, [['Mã HS', 'Họ tên', 'Lớp', 'Kỳ đóng', 'Đã đóng HP đến', 'Thu HP từ', 'Thu HP đến', 'Số tháng', 'Học phí', 'Ngày bán trú', 'Bán trú', 'PTT', 'Học liệu', 'Xe bus', 'Đồng phục', 'Trông muộn', 'Nộp muộn', 'Phí khác', 'Tổng thu', 'Ngày CP hoàn', 'Ngày lễ hoàn', 'Tổng hoàn', 'Phải nộp kỳ này', 'Nợ/thừa kỳ trước', 'Tổng cần thanh toán', 'Đã thu', 'Còn lại', 'Ưu đãi', 'Cảnh báo'],
    ...rows.map(({ h, v: b, l }) => [h.ma, h.ten, h.lop, b.ky || h.ky, fd(b.paidTo), fd(b.hpTu), fd(b.hpDen), b.soThang, b.hp, b.btDays, b.banTru, b.ptt, b.hl, b.bus, b.dongPhuc, b.trongMuon, b.nopMuon, b.khac, b.tongThu, b.cpDays, b.leDays, b.tongHoan, b.phaiNop, l ? l.noTruoc : 0, l ? l.tong : 0, l ? l.daNop : 0, l ? l.conLai : 0, b.ud, (b.warn || []).join('; ')])]]]));
};
async function chotKy(K, rows) {
  const list = rows.filter(r => r.v.soThang || Math.abs(num(r.v.phaiNop)) >= 1 || (r.l && Math.abs(r.l.noTruoc) >= 1));
  const ok = await ask('Chốt ' + K.ten, `<p>Lưu cố định biểu phí của ${list.length} bé: học phí đóng đến ngày nào, số phải nộp, nợ hoặc tiền thừa kỳ trước. Sau khi chốt, sửa hồ sơ hay ưu đãi không làm đổi số của kỳ này; kỳ sau tự tính tiếp từ ngày đã đóng.</p><p>Thu tiền vẫn nhập bình thường sau khi chốt. Cần sửa thì bấm "Mở lại kỳ".</p>`, 'Chốt kỳ');
  if (!ok) return;
  S.busy = true; let n = 0;
  for (const { h, v, l } of list) {
    const d = clone(v); delete d.frozen;
    Object.assign(d, { kyId: K._id, noTruoc: l ? l.noTruoc : 0, ngayChot: todayS() });
    if (await put(`${base()}/kyhs/${K._id}__${safe(h.ma)}`, d)) n++;
    toast(`Đang chốt ${n}/${list.length}… đừng đóng trang`, 4000); await sleep(25);
  }
  await put(`${base()}/kythu/${K._id}`, (() => { const d = Object.assign(clone(K), { trangThai: "chot", ngayChot: todayS(), soBe: n }); delete d._id; return d; })());
  S.busy = false; toast(`Đã chốt ${K.ten} (${n} bé)`, 5000);
}
async function moLai(K) {
  if (!(await ask('Mở lại ' + K.ten, '<p>Mở lại kỳ để sửa. Số liệu sẽ tính lại theo dữ liệu hiện tại (hồ sơ, ưu đãi, tiền ăn, phát sinh). Biểu phí đã gửi có thể khác số mới.</p>', 'Mở lại'))) return;
  S.busy = true; const ids = Object.keys(S.kyhs).filter(id => id.startsWith(K._id + '__')); let n = 0;
  for (const id of ids) { await del(`${base()}/kyhs/${id}`); n++; toast(`Đang mở lại ${n}/${ids.length}…`, 3000); await sleep(20); }
  const d = clone(K); delete d._id; d.trangThai = 'nhap'; delete d.ngayChot;
  await put(`${base()}/kythu/${K._id}`, d); S.busy = false; toast('Đã mở lại kỳ');
}

/* ============================================================ BIỂU PHÍ */
function noticeHTML(v, K, l) {
  const cf = S.cfg; const cs = (cf.coSo || {})[S.coSo] || {};
  const { I, II, B } = v.lines || { I: [], II: [], B: [] };
  const sI = I.reduce((s, r) => s + r[4], 0), sII = II.reduce((s, r) => s + r[4], 0), sB = B.reduce((s, r) => s + r[4], 0);
  const noTruoc = v.frozen ? num(v.noTruoc) : (l ? l.noTruoc : 0);
  const row = r => `<tr><td>${esc(r[0])}</td><td style="text-align:center">${esc(r[1])}</td><td style="text-align:center">${r[2] === '' ? '' : esc(String(r[2]).replace('.', ','))}</td><td style="text-align:right">${r[3] === '' ? '' : money(r[3])}</td><td style="text-align:right">${money(r[4])}</td></tr>`;
  const sec = (t, x, cls = 'sec') => `<tr class="${cls}"><td colspan="4">${t}</td><td style="text-align:right">${money(x)}</td></tr>`;
  const hdr = t => `<tr class="hdr"><td>${t}</td><td style="text-align:center">Đơn vị</td><td style="text-align:center">Số lượng</td><td style="text-align:right">Mức phí</td><td style="text-align:right">Thành tiền</td></tr>`;
  const ln = new Date(HP.toN(K.ngayLap || K.dau) * 86400000);
  const C = B.length ? 'C' : 'B';
  const tong = num(v.phaiNop) + noTruoc;
  return `<div class="paper"><div style="font-weight:700;font-size:15px">${esc(cs.td1)}</div><div style="font-size:12px">${esc(cs.td2)}<br>${esc(cs.td3)} · ${esc(cs.td4)} · ${esc(cs.td5)}</div>
  <h2 style="text-align:center;margin:18px 0 2px;font-size:20px">BIỂU PHÍ ${esc(String(K.ten).toUpperCase())}</h2><div style="text-align:center;font-size:12px">Thời gian: ${fd(K.dau)} - ${fd(K.cuoi)}</div>
  <p style="margin:14px 0 4px"><b>Họ tên bé:</b> <span style="font-size:16px;font-weight:700">${esc(v.ten)}</span> &nbsp; <b>Lớp:</b> ${esc(v.lop)}</p>
  <p style="font-size:12px;margin:0 0 8px">Ưu đãi học phí: ${esc(v.ud || 'Không có / đã đóng học phí')}</p>
  <div style="text-align:right;font-size:12px">Đơn vị: VNĐ</div>
  <table style="width:100%;border-collapse:collapse;font-size:13px">
  ${sec('A. Tổng các khoản phí thu kỳ này' + (II.length ? ' = (I) + (II)' : ''), sI + sII)}${hdr('Nội dung')}
  ${sec('I. Các khoản phí định kỳ', sI)}${I.map(row).join('')}
  ${II.length ? sec('II. Các khoản phát sinh khác', sII) + II.map(row).join('') : ''}
  ${B.length ? `<tr><td colspan="5" style="border:0;height:8px"></td></tr>${sec('B. Tổng các khoản phí hoàn từ kỳ trước', sB)}${hdr('Các khoản phí')}${B.map(row).join('')}` : ''}
  <tr><td colspan="5" style="border:0;height:8px"></td></tr>${sec(`${C}. Tổng phí kỳ này${B.length ? ' = (A) - (B)' : ''}`, v.phaiNop, Math.abs(noTruoc) >= 1000 ? 'sec' : 'tot')}
  ${Math.abs(noTruoc) >= 1000 ? sec(noTruoc > 0 ? 'D. Công nợ kỳ trước chưa thanh toán' : 'D. Tiền nộp thừa kỳ trước (được trừ)', noTruoc) + sec(tong >= 0 ? `TỔNG CẦN THANH TOÁN = (${C}) + (D)` : 'Số dư còn thừa, chuyển sang kỳ sau', tong, 'tot') : ''}
  </table>
  <div style="font-size:12px;margin-top:12px;line-height:1.5">
  <p>Điều kiện hoàn phí dịch vụ bán trú: Phụ huynh thông báo xin nghỉ trước 7h sáng ngày bé nghỉ qua app Littlelives hoặc hòm mail cơ sở bé theo học.</p>
  <p>Lưu ý: Phụ huynh vui lòng thanh toán chậm nhất ngày ${fd(K.hanNop)}. Quá hạn, Nhà trường thu phí nộp muộn ${money(cf.PhiNopMuon)}đ/ngày.</p>
  <p>Hình thức thanh toán: tiền mặt, quẹt thẻ hoặc chuyển khoản. Tên tài khoản: ${esc(cs.tkTen)} – Số tài khoản: ${esc(cs.tkSo)} – Ngân hàng: ${esc(cs.tkNH)}</p>
  <p>Cú pháp chuyển khoản: ${esc(v.ten)} lớp ${esc(v.lop)} nộp tiền ${esc(K.ten)}</p>
  <p>Xác nhận hoàn thành học phí: Từ 17h-17h30 hàng ngày, Nhà trường gửi email xác nhận số tiền đã chuyển khoản trong ngày; chuyển khoản sau 17h (hoặc ngày nghỉ) sẽ được xác nhận vào ngày làm việc tiếp theo.</p></div>
  <div style="display:flex;justify-content:flex-end;margin-top:12px"><div style="text-align:center;font-size:13px">Hà Nội, ngày ${String(ln.getUTCDate()).padStart(2, '0')} tháng ${String(ln.getUTCMonth() + 1).padStart(2, '0')} năm ${ln.getUTCFullYear()}<br><b>Người lập biểu</b><br><br><br><br><b>${esc(cf.NguoiLap || '')}</b></div></div></div>`;
}
VIEWS['bieu-phi'] = app => {
  const K = curKy();
  if (!K) { app.innerHTML = ph('Biểu phí gửi phụ huynh', '') + empty('Chưa có kỳ thu', 'Tạo kỳ thu trước, biểu phí sẽ có ở đây.'); return; }
  const { hs, per, ledger } = calc(); const v = per[K._id] || {};
  const all = hs.filter(h => v[h.ma] && (Math.abs(num(v[h.ma].phaiNop)) >= 1 || Math.abs((ledger[h.ma].byKy[K._id] || {}).tong || 0) >= 1));
  const sent = K.daXuat || {}; const nSent = Object.keys(sent).length;
  const tongOf = x => num((ledger[x.ma].byKy[K._id] || {}).tong);
  const chg = x => nSent && (!sent[x.ma] || Math.abs(num(sent[x.ma].tien) - tongOf(x)) >= 1);
  const nChg = all.filter(chg).length;
  let list = filterHS(all, S.q, { lop: S.f.lop });
  if (S.f.bpChg && nSent) list = list.filter(chg);
  if (!S.bpSel || !list.some(h => h.ma === S.bpSel)) S.bpSel = (list[0] || {}).ma;
  const h = list.find(x => x.ma === S.bpSel);
  app.innerHTML = `${ph('Biểu phí gửi phụ huynh', 'Khoản bằng 0 tự ẩn. Bé đóng gói 6 hoặc 12 tháng ghi rõ "Học phí gói … tháng từ … đến …". Nợ hoặc tiền thừa kỳ trước tự cộng/trừ.', `<span>Kỳ thu</span><select id="bK" style="width:auto">${kyOpts(K._id)}</select>`)}
  ${K.trangThai !== 'chot' ? `<div class="card"><span class="badge y">Nháp</span> Số liệu còn thay đổi theo dữ liệu. Cách làm: xuất biểu phí trước (coi các ngày còn lại là đi học đủ) → ngày cuối tháng nhập ngày nghỉ còn thiếu ở Sổ tiền ăn → lọc <b>"Bé thay đổi"</b> và xuất lại các bé đó (PDF ghi "Bản điều chỉnh") → chốt kỳ.
    ${nSent ? `<div class="bar"><span>Đã xuất <b>${nSent}</b> bé (lần gần nhất ${fd(K.ngayXuat)}). <b class="${nChg ? 'warn' : ''}">${nChg}</b> bé có số tiền khác bản đã gửi hoặc chưa xuất.</span><label style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="bChg" ${S.f.bpChg ? 'checked' : ''}> Chỉ hiện bé thay đổi</label></div>` : ''}</div>` : ''}
  <div class="split"><div>
    <input id="bq" placeholder="Tìm bé…" value="${esc(S.q)}">
    <div class="bar"><select id="bl">${optList([['', `Tất cả lớp (${all.length} bé)`], ...lopList()], S.f.lop, false)}</select></div>
    <div class="bar"><button class="pri" id="bpAll" ${list.length ? '' : 'disabled'}>Tải PDF ${list.length} bé đang lọc</button></div><div id="bpProg" class="muted"></div>
    <div class="list">${list.map(x => { const l = ledger[x.ma].byKy[K._id] || {}; const sx = sent[x.ma]; return `<a href="#bieu-phi" data-ma="${esc(x.ma)}" class="${x.ma === S.bpSel ? 'on' : ''}"><b>${esc(x.ten)}</b>${chg(x) ? ` <span class="badge y">${sx ? 'đổi' : 'chưa xuất'}</span>` : ''}<br><small>${esc(x.ma)} · ${esc(x.lop)} · cần TT <b>${money(l.tong)}</b>đ${chg(x) && sx ? ` (đã gửi ${money(sx.tien)}đ)` : ''}</small></a>`; }).join('') || '<p class="muted" style="padding:10px">Không có bé nào có phí</p>'}</div>
  </div><div>${h ? `<div class="bar" style="margin-top:0"><button class="pri" id="bpOne">Tải PDF bé này</button></div><div class="scroll">${noticeHTML(v[h.ma], K, ledger[h.ma].byKy[K._id])}</div>` : ''}</div></div>`;
  $('#bK').onchange = e => { S.ky = e.target.value; render(true); };
  $('#bq').oninput = e => { S.q = e.target.value; }; $('#bq').onchange = () => render(true);
  $('#bl').onchange = e => { S.f.lop = e.target.value; render(true); };
  if ($('#bChg')) $('#bChg').onchange = e => { S.f.bpChg = e.target.checked; render(true); };
  $$('.list a[data-ma]').forEach(a => a.onclick = e => { e.preventDefault(); S.bpSel = a.dataset.ma; render(true); });
  if ($('#bpOne')) $('#bpOne').onclick = () => makePdf(K, [h], `Bieu_phi_${safe(h.ma)}_${K._id}.pdf`);
  $('#bpAll').onclick = () => makePdf(K, list, `Bieu_phi_${S.coSo}_${K._id}${S.f.lop ? '_' + safe(S.f.lop) : ''}.pdf`);
};
let h2pLoading = null;
function loadH2P() { if (window.html2pdf) return Promise.resolve(); return h2pLoading || (h2pLoading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'; s.onload = res; s.onerror = () => { h2pLoading = null; rej(new Error('không tải được thư viện PDF')); }; document.head.appendChild(s); })); }
async function makePdf(K, list, name) {
  if (!dl) return toast('Trang này chưa tải file được ở chế độ xem hiện tại');
  const prog = $('#bpProg') || { set textContent(x) {} };
  try {
    prog.textContent = 'Đang chuẩn bị…'; await loadH2P();
    const { per, ledger } = calc();
    const wrap = document.createElement('div'); wrap.style.cssText = 'position:absolute;left:0;top:0;z-index:50;background:#fff';
    const box = document.createElement('div'); box.style.cssText = 'width:794px;background:#fff';
    const sent = K.daXuat || {}; const draft = K.trangThai !== 'chot';
    const tongOf = h => num((ledger[h.ma].byKy[K._id] || {}).tong);
    const isAdj = h => draft && sent[h.ma] && Math.abs(num(sent[h.ma].tien) - tongOf(h)) >= 1;
    const banner = `<div style="text-align:right;font-size:11px;font-weight:700;color:#b00020">BẢN ĐIỀU CHỈNH ngày ${fd(todayS())} – thay thế biểu phí đã gửi trước đó</div>`;
    box.innerHTML = list.map((h, i) => `<div style="${i ? 'page-break-before:always;' : ''}">${noticeHTML(per[K._id][h.ma], K, ledger[h.ma].byKy[K._id]).replace('<div class="paper">', '<div class="paper">' + (isAdj(h) ? banner : ''))}</div>`).join('');
    box.querySelectorAll('.paper').forEach(p => { p.style.border = '0'; p.style.maxWidth = 'none'; p.style.padding = '24px 36px'; p.style.borderRadius = '0'; });
    wrap.appendChild(box); document.body.appendChild(wrap);
    prog.textContent = `Đang tạo PDF ${list.length} trang…`;
    const blob = await window.html2pdf().set({ margin: [6, 0, 6, 0], filename: name, image: { type: 'jpeg', quality: 0.95 }, html2canvas: { scale: 2, backgroundColor: '#ffffff' }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }, pagebreak: { mode: ['css'] } }).from(box).outputPdf('blob');
    wrap.remove(); prog.textContent = '';
    if (draft) {   // ghi lại số tiền đã gửi để biết bé nào thay đổi sau này
      const ds = Object.assign({}, sent); const today = todayS();
      list.forEach(h => { const old = ds[h.ma]; ds[h.ma] = { tien: tongOf(h), ngay: today, lan: (old ? num(old.lan) : 0) + 1 }; });
      const d = Object.assign(clone(K), { daXuat: ds, ngayXuat: today }); delete d._id;
      put(`${base()}/kythu/${K._id}`, d);
    }
    await saveFile(name, blob);
  } catch (e) { prog.textContent = ''; document.querySelectorAll('body>div[style*="z-index:50"]').forEach(x => x.remove()); toast('Không tạo được PDF: ' + e.message, 5000); }
}

/* ============================================================ MISA */
const MV = ['Phương thức thanh toán', 'Lập kèm hóa đơn', 'Đã lập hóa đơn', 'Ngày hạch toán (*)', 'Ngày chứng từ (*)', 'Số chứng từ (*)', 'Mẫu số HĐ', 'Ký hiệu HĐ', 'Số hóa đơn', 'Ngày hóa đơn', 'Mã khách hàng', 'Tên khách hàng', 'Địa chỉ', 'Mã số thuế', 'Người nộp', 'Nộp vào TK', 'Tên ngân hàng', 'Diễn giải/Lý do nộp', 'Mã nhân viên bán hàng', 'Mã dịch vụ (*)', 'Tên dịch vụ', 'Là dòng ghi chú', 'Hàng khuyến mại', 'TK Tiền/Chi phí/Nợ (*)', 'TK Doanh thu/Có (*)', 'ĐVT', 'Số lượng', 'Đơn giá', 'Thành tiền', 'Tỷ lệ CK (%)', 'Tiền chiết khấu', 'TK chiết khấu', '% thuế GTGT', '% thuế suất KHAC', 'Tiền thuế GTGT', 'TK thuế GTGT', 'HH không TH trên tờ khai thuế GTGT'];
const MBH = ['Hình thức bán hàng', 'Phương thức thanh toán', 'Kiêm phiếu xuất kho', 'Lập kèm hóa đơn', 'Đã lập hóa đơn', 'Ngày hạch toán (*)', 'Ngày chứng từ (*)', 'Số chứng từ (*)', 'Số phiếu xuất', 'Mẫu số HĐ', 'Ký hiệu HĐ', 'Số hóa đơn', 'Ngày hóa đơn', 'Mã khách hàng', 'Tên khách hàng', 'Địa chỉ', 'Mã số thuế', 'Đơn vị giao đại lý', 'Người nộp', 'Nộp vào TK', 'Tên ngân hàng', 'Diễn giải/Lý do nộp', 'Lý do xuất', 'Mã hàng (*)', 'Tên hàng', 'Là dòng ghi chú', 'Hàng khuyến mại', 'Chiết khấu thương mại', 'TK Tiền/Chi phí/Nợ (*)', 'TK Doanh thu/Có (*)', 'ĐVT', 'Số lượng', 'Đơn giá', 'Thành tiền', 'Tỷ lệ CK (%)', 'Tiền chiết khấu', 'TK chiết khấu', 'Giá tính thuế XK', '% thuế xuất khẩu', 'Tiền thuế xuất khẩu', 'TK thuế xuất khẩu', '% thuế GTGT', '% thuế suất KHAC', 'Tiền thuế GTGT', 'TK thuế GTGT', 'HH không TH trên tờ khai thuế GTGT', 'Mã kho', 'TK giá vốn', 'TK Kho', 'Đơn giá vốn', 'Tiền vốn', 'Hàng hóa giữ hộ/bán hộ'];
function misaRows(K) {
  const { hs, per } = calc(); const cf = S.cfg; const v = per[K._id] || {}; const nl = fd(K.ngayLap || K.dau);
  const dv = [MV], bh = [MBH]; let n = 0, m = 0; const miss = [];
  for (const h of hs) {
    const b = v[h.ma]; if (!b) continue;
    const L = (b.misa || []).filter(l => l.amount > 0);
    if (L.length && num(b.phaiNop) > 0) { n++; if (!h.maKH) miss.push(h.ten);
      const so = (cf.M_TienTo || 'HP') + String(num(cf.M_SoBD || 1) + n - 1).padStart(4, '0');
      for (const l of L) dv.push([cf.M_PTTT, cf.M_LapHD, cf.M_DaLap, nl, nl, so, cf.M_MauSo, cf.M_KyHieu, '', nl, h.maKH || '', h.tenKH || '', h.diaChi || '', '', h.tenKH || '', '', '', `Thu tiền ${K.ten} của bé ${h.ten}`, '', l.ma, l.ten, 'Không', 'Không', cf.M_TKNo, cf.M_TKDV, l.dvt, l.qty, l.price, l.amount, '', '', '', cf.M_Thue, '', '', '', '']); }
    if ((b.dp || []).length) { m++;
      const so = (cf.M_TienToBH || 'DP') + String(num(cf.M_SoBD || 1) + m - 1).padStart(4, '0');
      for (const it of b.dp) { const r = new Array(MBH.length).fill('');
        Object.assign(r, { 0: 'Bán hàng hóa trong nước', 1: cf.M_PTTT, 2: 'Có', 3: cf.M_LapHD, 4: cf.M_DaLap, 5: nl, 6: nl, 7: so, 9: cf.M_MauSo, 10: cf.M_KyHieu, 12: nl, 13: h.maKH || '', 14: h.tenKH || '', 15: h.diaChi || '', 18: h.tenKH || '', 21: `Bán đồng phục ${K.ten} cho bé ${h.ten}`, 22: `Xuất kho đồng phục cho bé ${h.ten}`, 23: it.hh, 24: it.ten, 25: 'Không', 26: 'Không', 28: cf.M_TKNo, 29: cf.M_TKHH, 30: it.dvt, 31: it.sl, 32: it.gia, 33: it.sl * it.gia, 41: cf.M_Thue, 46: cf.M_Kho, 47: cf.M_TKGV, 48: cf.M_TKKho });
        bh.push(r); } }
  }
  return { dv, bh, n, m, miss };
}
VIEWS['misa'] = app => {
  const K = curKy();
  if (!K) { app.innerHTML = ph('Xuất MISA', '') + empty('Chưa có kỳ thu'); return; }
  const R = misaRows(K); const sumDV = R.dv.slice(1).reduce((s, r) => s + num(r[28]), 0);
  const noCode = (S.cfg.misaDV || []).filter(x => !x.ma).map(x => x.ten);
  app.innerHTML = `${ph('Xuất MISA', 'Tạo file nạp vào MISA mục Bán hàng: bán dịch vụ (học phí, bán trú, phí năm học, trông muộn…) và bán hàng (đồng phục).', `<span>Kỳ thu</span><select id="mK" style="width:auto">${kyOpts(K._id)}</select>`)}
  <div class="kpis"><div class="kpi blue"><b>${R.n}</b><span>Chứng từ bán dịch vụ</span></div><div class="kpi"><b>${money(sumDV)}</b><span>Tổng tiền dịch vụ</span></div><div class="kpi"><b>${R.m}</b><span>Chứng từ đồng phục</span></div></div>
  <div class="card"><h2>Tải file</h2><div class="bar"><button class="pri" id="mDV" ${R.n ? '' : 'disabled'}>Mẫu bán dịch vụ (${R.dv.length - 1} dòng)</button><button id="mBH" ${R.m ? '' : 'disabled'}>Mẫu bán hàng – đồng phục (${R.bh.length - 1} dòng)</button></div>
  <p class="note">Ngày chứng từ = ngày lập của kỳ (${fd(K.ngayLap || K.dau)}). Số chứng từ bắt đầu từ ${esc(S.cfg.M_TienTo || 'HP')}${String(num(S.cfg.M_SoBD || 1)).padStart(4, '0')}, đổi ở Cài đặt → MISA.</p>
  ${R.miss.length ? `<p class="warn">${R.miss.length} bé chưa có mã khách hàng MISA: ${esc(R.miss.slice(0, 8).join(', '))}${R.miss.length > 8 ? '…' : ''}</p>` : ''}
  ${noCode.length ? `<p class="warn">Khoản thu chưa có mã dịch vụ MISA: ${esc(noCode.join(', '))}</p>` : ''}
  <p class="note">Tài khoản hạch toán đang là ${esc(S.cfg.M_TKNo)} / ${esc(S.cfg.M_TKDV)} / ${esc(S.cfg.M_TKHH)}, thuế ${esc(S.cfg.M_Thue)}: nhờ kế toán xác nhận trước khi nạp lần đầu.</p></div>
  <h3>Xem trước 30 dòng đầu</h3>
  <div class="tbl"><table><thead><tr><th>Số CT</th><th>Mã KH</th><th>Mã DV</th><th>Tên dịch vụ</th><th>ĐVT</th><th class="r">SL</th><th class="r">Đơn giá</th><th class="r">Thành tiền</th></tr></thead><tbody>
  ${R.dv.slice(1, 31).map(r => `<tr><td>${esc(r[5])}</td><td>${esc(r[10])}</td><td>${esc(r[19])}</td><td>${esc(r[20])}</td><td>${esc(r[25])}</td><td class="r">${esc(r[26])}</td><td class="r">${money(r[27])}</td><td class="r">${money(r[28])}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">Không có</td></tr>'}</tbody></table></div>`;
  $('#mK').onchange = e => { S.ky = e.target.value; render(true); };
  $('#mDV').onclick = () => saveFile(`MISA_ban_dich_vu_${S.coSo}_${K._id}.xlsx`, xlsxBlob([['Ban dich vu', R.dv]]));
  $('#mBH').onclick = () => saveFile(`MISA_ban_hang_dong_phuc_${S.coSo}_${K._id}.xlsx`, xlsxBlob([['Ban hang', R.bh]]));
};

/* ============================================================ THU TIỀN */
const kyName = id => id === 'DAU' ? 'Nợ đầu kỳ' : (kyById(id) || {}).ten || id || '';
VIEWS['thu-tien'] = app => {
  const { sothu } = calc(); const K = curKy();
  const fk = S.f.stk ?? (K ? K._id : '');
  const nq = norm(S.q);
  const list = sothu.filter(x => (!fk || x.kyId === fk) && (!nq || norm(`${x.ma} ${studentName(x.ma)} ${x.note}`).includes(nq))).sort((a, b) => String(b.ngay).localeCompare(String(a.ngay)));
  const dauOpt = [['DAU', `Trả nợ đầu kỳ (trước ${fd(HP.toN(soDuNgay()) + 1)})`]];
  app.innerHTML = `${ph(`Thu tiền: ${money(list.reduce((s, x) => s + num(x.tien), 0))}đ`, 'Mỗi khoản thu ghi vào 1 kỳ thu. Tiền thừa tự chuyển sang kỳ sau, tiền thiếu thành công nợ.')}
  <div class="card"><h2>Thêm 1 khoản thu</h2><div class="grid">
    <label class="f"><span>Ngày</span><input type="date" id="sN" value="${todayS()}"></label>
    <label class="f"><span>Học sinh</span><select id="sM">${hsOptions('')}</select></label>
    <label class="f"><span>Số tiền</span><input class="n" id="sT" inputmode="numeric"></label>
    <label class="f"><span>Hình thức</span><select id="sH">${optList(['Chuyển khoản', 'Tiền mặt', 'Quẹt thẻ'], 'Chuyển khoản', false)}</select></label>
    <label class="f"><span>Ghi vào kỳ</span><select id="sK">${kyOpts(K ? K._id : 'DAU', dauOpt)}</select></label>
    <label class="f"><span>Ghi chú</span><input id="sG"></label>
  </div><div class="bar"><button class="pri" id="sAdd">Thêm</button></div></div>
  <h3>Nạp từ Excel (sao kê ngân hàng hoặc bảng thu)</h3>
  ${impBox('sothu', 'Phần mềm tự nhận cột ngày, số tiền, nội dung và đoán học sinh theo mã HS, tên bé hoặc tên phụ huynh trong nội dung chuyển khoản. Bỏ qua dòng tiền ra. Kiểm tra lại trước khi nhập.')}
  <h3>Danh sách</h3>
  <div class="bar"><select id="sFk" style="width:auto">${kyOpts(fk, [['', 'Mọi kỳ'], ...dauOpt])}</select><input id="sQ" placeholder="Tìm…" value="${esc(S.q)}" style="max-width:240px"><span class="sp"></span><button id="sX">Xuất Excel</button></div>
  <div class="tbl"><table><thead><tr><th>Ngày</th><th>Mã</th><th>Họ tên</th><th class="r">Số tiền</th><th>Hình thức</th><th>Kỳ</th><th>Ghi chú</th><th></th></tr></thead><tbody>
  ${list.map(x => `<tr><td class="nw">${fd(x.ngay)}</td><td class="nw">${esc(x.ma)}</td><td>${esc(studentName(x.ma))}</td><td class="r">${money(x.tien)}</td><td>${esc(x.hinhThuc)}</td><td>${esc(kyName(x.kyId))}</td><td class="wrap" style="max-width:320px">${esc(x.note)}</td><td><button class="link" data-dst="${esc(x._id)}" aria-label="Xóa">✕</button></td></tr>`).join('') || '<tr><td colspan="8" class="muted">Chưa có</td></tr>'}
  </tbody></table></div>`;
  $('#sAdd').onclick = async () => {
    const d = { ngay: $('#sN').value, ma: $('#sM').value, tien: num($('#sT').value), hinhThuc: $('#sH').value, kyId: $('#sK').value, note: $('#sG').value, tao: todayS() };
    if (!d.ma || !d.tien) return toast('Chọn học sinh và nhập số tiền');
    if (await put(`${base()}/sothu/T${Date.now()}`, d)) { toast('Đã thêm'); $('#sT').value = ''; $('#sG').value = ''; }
  };
  $('#sFk').onchange = e => { S.f.stk = e.target.value; render(true); };
  $('#sQ').onchange = e => { S.q = e.target.value; render(true); };
  $('#sX').onclick = () => saveFile(`Thu_tien_${S.coSo}.xlsx`, xlsxBlob([['Thu tien', [['Ngày', 'Mã HS', 'Họ tên', 'Số tiền', 'Hình thức', 'Kỳ', 'Ghi chú'], ...list.map(x => [fd(x.ngay), x.ma, studentName(x.ma), num(x.tien), x.hinhThuc, kyName(x.kyId), x.note])]]]));
  $$('[data-dst]').forEach(bt => bt.onclick = async () => { if (await ask('Xóa khoản thu', '<p>Xóa khoản thu này?</p>', 'Xóa')) del(`${base()}/sothu/${bt.dataset.dst}`); });
  bindImp('sothu', { ky: K ? K._id : 'DAU' });
};

/* ============================================================ CÔNG NỢ */
VIEWS['cong-no'] = app => {
  const { hs, ledger } = calc(); const fk = S.f.cnk || 'all'; const K = fk !== 'all' ? kyById(fk) : null;
  let rows = hs.map(h => { const L = ledger[h.ma]; const r = K ? L.byKy[K._id] : null;
    return K ? { h, a: r ? r.noTruoc : 0, b: r ? r.phaiNop : 0, c: r ? r.tong : 0, d: r ? r.daNop : 0, e: r ? r.conLai : 0 }
      : { h, a: L.soDu, b: L.rows.reduce((s, x) => s + x.phaiNop, 0), c: L.soDu + L.rows.reduce((s, x) => s + x.phaiNop, 0), d: L.payments.reduce((s, x) => s + num(x.tien), 0), e: L.bal }; });
  rows = rows.filter(r => filterHS([r.h], S.q, { lop: S.f.lop }).length);
  if (S.f.cn === 'no') rows = rows.filter(r => r.e >= 1000); else if (S.f.cn === 'thua') rows = rows.filter(r => r.e <= -1000); else if (!S.f.cn) rows = rows.filter(r => Math.abs(r.e) >= 1000 || Math.abs(r.c) >= 1000);
  rows.sort((x, y) => y.e - x.e);
  const T = k => rows.reduce((s, r) => s + r[k], 0);
  const H = K ? ['Nợ/thừa kỳ trước', 'Phải nộp kỳ', 'Cần thanh toán', 'Đã thu trong kỳ', 'Còn lại'] : [`Số dư ${fd(soDuNgay())}`, 'Tổng phải nộp các kỳ', 'Tổng phải thu', 'Tổng đã thu', 'Còn nợ (+) / thừa (−)'];
  app.innerHTML = `${ph(`Công nợ phụ huynh`, 'Số dương là phụ huynh còn nợ, số âm là nộp thừa (tự trừ vào kỳ sau). Bấm vào 1 bé để xem lịch sử phải nộp và đã nộp.')}
  <div class="kpis"><div class="kpi red"><b>${money(rows.reduce((s, r) => s + Math.max(0, r.e), 0))}</b><span>Còn nợ</span></div><div class="kpi green"><b>${money(-rows.reduce((s, r) => s + Math.min(0, r.e), 0))}</b><span>Nộp thừa</span></div><div class="kpi"><b>${rows.filter(r => r.e >= 1000).length}</b><span>Bé còn nợ</span></div></div>
  <div class="bar"><select id="ck" style="width:auto">${kyOpts(fk, [['all', 'Lũy kế đến nay']])}</select><input id="cq" placeholder="Tìm…" value="${esc(S.q)}" style="max-width:240px"><select id="cl" style="width:auto">${optList([['', 'Tất cả lớp'], ...lopList()], S.f.lop, false)}</select>
  <select id="cf" style="width:auto">${optList([['', 'Bé có phát sinh'], ['no', 'Chỉ bé còn nợ'], ['thua', 'Chỉ bé nộp thừa'], ['all', 'Tất cả']], S.f.cn, false)}</select><span class="sp"></span><button id="cx">Xuất Excel</button></div>
  <div class="tbl"><table><thead><tr><th>Mã</th><th>Họ tên</th><th>Lớp</th><th>Phụ huynh</th><th>SĐT</th>${H.map(x => `<th class="r">${x}</th>`).join('')}</tr></thead><tbody>
  ${rows.map(r => `<tr class="click" data-ma="${esc(r.h.ma)}"><td class="nw">${esc(r.h.ma)}</td><td><b>${esc(r.h.ten)}</b></td><td>${esc(r.h.lop)}</td><td>${esc(r.h.tenKH)}</td><td class="nw">${esc(r.h.sdt)}</td><td class="r">${money(r.a)}</td><td class="r">${money(r.b)}</td><td class="r">${money(r.c)}</td><td class="r ok">${money(r.d)}</td><td class="r ${r.e >= 1000 ? 'warn' : r.e <= -1000 ? 'ok' : ''}"><b>${money(r.e)}</b></td></tr>`).join('') || '<tr><td colspan="10" class="muted">Không có</td></tr>'}
  </tbody><tfoot><tr><td colspan="5">${rows.length} bé</td><td class="r">${money(T('a'))}</td><td class="r">${money(T('b'))}</td><td class="r">${money(T('c'))}</td><td class="r">${money(T('d'))}</td><td class="r">${money(T('e'))}</td></tr></tfoot></table></div>`;
  $('#ck').onchange = e => { S.f.cnk = e.target.value; render(true); };
  $('#cq').onchange = e => { S.q = e.target.value; render(true); };
  $('#cl').onchange = e => { S.f.lop = e.target.value; render(true); };
  $('#cf').onchange = e => { S.f.cn = e.target.value; render(true); };
  $$('tr.click').forEach(tr => tr.onclick = () => showLedger(tr.dataset.ma));
  $('#cx').onclick = () => saveFile(`Cong_no_${S.coSo}_${K ? K._id : 'luyke'}.xlsx`, xlsxBlob([['Cong no', [['Mã HS', 'Họ tên', 'Lớp', 'Phụ huynh', 'SĐT', ...H], ...rows.map(r => [r.h.ma, r.h.ten, r.h.lop, r.h.tenKH, r.h.sdt, r.a, r.b, r.c, r.d, r.e])]]]));
};
function ledgerRows(ma) {
  const L = calc().ledger[ma]; const h = hsByMa(ma); const out = []; let bal = 0;
  const push = (ngay, nd, no, co) => { bal += no - co; out.push({ ngay, nd, no, co, bal }); };
  push(soDuNgay(), `Số dư đầu kỳ${h.soDuNote ? ' (' + h.soDuNote + ')' : ''}`, L.soDu, 0);
  L.payments.filter(x => x.kyId === 'DAU').sort((a, b) => String(a.ngay).localeCompare(String(b.ngay))).forEach(x => push(x.ngay, `Nộp tiền – trả nợ đầu kỳ${x.note ? ': ' + x.note : ''}`, 0, num(x.tien)));
  for (const r of L.rows) {
    const v = calc().per[r.K._id][ma];
    if (Math.abs(r.phaiNop) >= 1) push(r.K.ngayLap || r.K.dau, `Phải nộp ${r.K.ten}${v && v.soThang ? ` (HP ${fd(v.hpTu)} – ${fd(v.hpDen)})` : ''}${r.K.trangThai !== 'chot' ? ' – nháp' : ''}`, r.phaiNop, 0);
    L.payments.filter(x => x.kyId === r.K._id).sort((a, b) => String(a.ngay).localeCompare(String(b.ngay))).forEach(x => push(x.ngay, `Nộp tiền ${r.K.ten} (${x.hinhThuc || ''})${x.note ? ': ' + x.note : ''}`, 0, num(x.tien)));
  }
  return out;
}
async function showLedger(ma) {
  const h = hsByMa(ma); const R = ledgerRows(ma); const last = R[R.length - 1] || { bal: 0 };
  $('#dlg').style.maxWidth = '900px';
  await ask(`${h.ten} – lịch sử học phí`, `<p class="muted">${esc(h.ma)} · lớp ${esc(h.lop)} · PH ${esc(h.tenKH)} ${esc(h.sdt)} · kỳ đóng ${esc(h.ky)}T · đã đóng HP đến <b>${fd(calc().paidNow[ma]) || '—'}</b></p>
  <div class="tbl" style="max-height:60vh"><table><thead><tr><th>Ngày</th><th>Nội dung</th><th class="r">Phải nộp</th><th class="r">Đã nộp</th><th class="r">Còn nợ</th></tr></thead><tbody>
  ${R.map(r => `<tr><td class="nw">${fd(r.ngay)}</td><td class="wrap">${esc(r.nd)}</td><td class="r">${r.no ? money(r.no) : ''}</td><td class="r ok">${r.co ? money(r.co) : ''}</td><td class="r"><b>${money(r.bal)}</b></td></tr>`).join('')}
  </tbody></table></div><p><b>${last.bal >= 0 ? 'Còn nợ' : 'Nộp thừa'}: ${money(Math.abs(last.bal))}đ</b></p>`, '');
  $('#dlg').style.maxWidth = '';
}

/* ============================================================ DỰ TOÁN */
VIEWS['du-toan'] = app => {
  const { hs, paidNow } = calc(); const n = S.f.dtN || 4;
  const L = kyList(); const last = L[L.length - 1];
  const start = S.f.dtFrom || (last ? HP.toS(HP.toN(last.cuoi) + 1) : HP.toS(HP.toN(soDuNgay()) + 1));
  const act = hs.filter(h => h.trangThai === 'Đang học');
  const paid = {}; act.forEach(h => paid[h.ma] = paidNow[h.ma] || 0);
  const Q = [];
  for (let i = 0, d = HP.som(HP.toN(start)); i < n; i++, d = HP.som(d, 3)) {
    const [y, m] = HP.ymd(d); const K = { ten: `Quý ${['I', 'II', 'III', 'IV'][Math.floor((m - 1) / 3)]}.${y}`, dau: HP.toS(d), cuoi: HP.toS(HP.eom(d, 2)), id: 'SIM' + i };
    const C = HP.ctx(S.cfg, S.coSo, K); C.le = [];
    const q = { K, rows: [] };
    for (const h of act) { const b = HP.billing(C, h, { lichsu: [{ ma: h.ma, den: HP.toS(paid[h.ma]) }], sothu: [], tienan: {}, phatsinh: [], dongphuc: [] }); if (b.O) paid[h.ma] = Math.max(paid[h.ma], b.N);
      q.rows.push({ h, hp: b.hp, bt: b.banTru, ptt: b.ptt + b.hl, bus: b.bus, tong: b.hp + b.banTru + b.ptt + b.hl + b.bus, O: b.O }); }
    Q.push(q);
  }
  const S_ = (q, k) => q.rows.reduce((s, r) => s + r[k], 0);
  const lops = lopList();
  const grand = k => Q.reduce((s, q) => s + S_(q, k), 0);
  app.innerHTML = `${ph('Dự toán khoản thu', 'Ước tính tiền thu theo kỳ đóng của từng bé (bé đóng 12 tháng sẽ nộp dồn vào 1 quý), làm căn cứ lên dự toán.')}
  <div class="bar"><span>Bắt đầu từ</span><input type="date" id="dF" value="${esc(start)}" style="width:auto"><span>Số quý</span><select id="dN" style="width:auto">${optList([1, 2, 3, 4, 6, 8].map(x => [x, x + ' quý' + (x === 4 ? ' (1 năm)' : '')]), n, false)}</select><span class="sp"></span><button id="dX">Xuất Excel chi tiết</button></div>
  <div class="kpis"><div class="kpi blue"><b>${money(grand('tong'))}</b><span>Tổng dự kiến ${n} quý</span></div><div class="kpi"><b>${money(grand('hp'))}</b><span>Học phí</span></div><div class="kpi"><b>${money(grand('bt'))}</b><span>Bán trú</span></div><div class="kpi"><b>${money(grand('ptt'))}</b><span>PTT + học liệu</span></div></div>
  <div class="card"><h2>Theo quý</h2><div class="tbl"><table><thead><tr><th>Quý</th><th class="r">Số bé đóng HP</th><th class="r">Học phí</th><th class="r">Bán trú</th><th class="r">PTT + học liệu</th><th class="r">Xe bus</th><th class="r">Tổng</th></tr></thead><tbody>
  ${Q.map(q => `<tr><td><b>${esc(q.K.ten)}</b><br><small class="muted">${fd(q.K.dau)} – ${fd(q.K.cuoi)}</small></td><td class="r">${q.rows.filter(r => r.O).length}</td><td class="r">${money(S_(q, 'hp'))}</td><td class="r">${money(S_(q, 'bt'))}</td><td class="r">${money(S_(q, 'ptt'))}</td><td class="r">${money(S_(q, 'bus'))}</td><td class="r"><b>${money(S_(q, 'tong'))}</b></td></tr>`).join('')}
  </tbody><tfoot><tr><td>Tổng</td><td></td><td class="r">${money(grand('hp'))}</td><td class="r">${money(grand('bt'))}</td><td class="r">${money(grand('ptt'))}</td><td class="r">${money(grand('bus'))}</td><td class="r">${money(grand('tong'))}</td></tr></tfoot></table></div></div>
  <div class="card"><h2>Theo lớp</h2><div class="tbl"><table><thead><tr><th>Lớp</th><th class="r">Số bé</th>${Q.map(q => `<th class="r">${esc(q.K.ten)}</th>`).join('')}<th class="r">Tổng</th></tr></thead><tbody>
  ${lops.map(lp => { const t = Q.map(q => q.rows.filter(r => r.h.lop === lp).reduce((s, r) => s + r.tong, 0)); return `<tr><td>${esc(lp)}</td><td class="r">${act.filter(h => h.lop === lp).length}</td>${t.map(x => `<td class="r">${money(x)}</td>`).join('')}<td class="r"><b>${money(t.reduce((a, b) => a + b, 0))}</b></td></tr>`; }).join('')}
  </tbody></table></div></div>
  <div class="card"><b>Giả định</b><ul style="margin:6px 0 0;padding-left:20px" class="muted"><li>Chỉ tính ${act.length} bé đang học, giữ nguyên kỳ đóng và ưu đãi đã cài; chưa có bé mới nhập học.</li><li>Bán trú tính đủ ngày T2–T6, chưa trừ ngày lễ và nghỉ có phép; chưa có phát sinh, đồng phục.</li><li>${hs.some(h => h.trangThai === 'Đang học' && !h.ngaySinh) ? '<span class="warn">Nhiều bé chưa có ngày sinh nên chưa tính được bé ra trường; bổ sung ngày sinh ở Hồ sơ học sinh để dự toán sát hơn.</span>' : 'Bé ra trường theo ngày sinh (30/6 năm 6 tuổi).'}</li></ul></div>`;
  $('#dF').onchange = e => { S.f.dtFrom = e.target.value; render(true); };
  $('#dN').onchange = e => { S.f.dtN = +e.target.value; render(true); };
  $('#dX').onclick = () => saveFile(`Du_toan_${S.coSo}_${start}.xlsx`, xlsxBlob([['Theo quy', [['Quý', 'Từ', 'Đến', 'Số bé đóng HP', 'Học phí', 'Bán trú', 'PTT + học liệu', 'Xe bus', 'Tổng'], ...Q.map(q => [q.K.ten, fd(q.K.dau), fd(q.K.cuoi), q.rows.filter(r => r.O).length, S_(q, 'hp'), S_(q, 'bt'), S_(q, 'ptt'), S_(q, 'bus'), S_(q, 'tong')])]],
    ['Chi tiet tung be', [['Mã HS', 'Họ tên', 'Lớp', 'Kỳ đóng', ...Q.flatMap(q => [q.K.ten + ' HP', q.K.ten + ' bán trú', q.K.ten + ' PTT+HL', q.K.ten + ' tổng'])], ...act.map((h, i) => [h.ma, h.ten, h.lop, h.ky, ...Q.flatMap(q => [q.rows[i].hp, q.rows[i].bt, q.rows[i].ptt, q.rows[i].tong])])]]]));
};

/* ============================================================ TƯ VẤN PH */
VIEWS['tu-van'] = app => {
  const hs = allHS(); const cf = S.cfg; const T = S.tv; const C = HP.ctx(cf, S.coSo);
  const h = hs.find(x => x.ma === T.ma);
  const d0 = (curKy() || {}).dau || todayS();
  const E = HP.toN(T.ngay || d0);
  const bse = h ? num(h.hpGoc) : num(T.base);
  const csMa = h ? (h.csMa || 'HIENHANH') : (T.csMa || 'HIENHANH');
  const ctMa = h ? h.ctMa : T.ctMa;
  const nh = h ? HP.toN(h.nhapHoc) : E;
  const namThu = h && nh ? Math.max(1, (HP.ymd(E)[0] - HP.ymd(nh)[0]) - (HP.ymd(E)[1] < HP.ymd(nh)[1] ? 1 : 0) + 1) : (num(T.nam) || 1);
  const pseudo = Object.assign({}, h || { nhapHoc: HP.toS(E), uuDai: [] }, { ctMa });
  let rows = (h ? HP.udRows(C, pseudo) : []).concat(HP.ctRows(C, pseudo)).filter(r => r.tu <= E && r.den >= E);
  T.off = T.off || {};
  rows = rows.map((r, i) => Object.assign(r, { _i: i }));
  const extra = (T.extra || ['', '', '']).map(ma => { const d = (cf.dmUuDai || []).find(x => x.ma === ma); return d ? { ma, ten: d.ten, gd: d.gd, ky: num(d.ky), pct: num(d.pct), nguon: 'Thử thêm' } : null; });
  const used = rows.filter(r => !T.off[r._i]).concat(extra.filter(Boolean));
  const special = used.some(r => r.gd === 'Đặc biệt');
  const res = KY.map(k => HP.advise(C, bse, csMa, namThu, E, used, special, h ? num(h.capDB) : 0, h ? num(h.nDB) : 0, k));
  app.innerHTML = `${ph('Tư vấn phụ huynh', 'So sánh số tiền nếu đóng 1, 3, 6 hay 12 tháng với các ưu đãi đang có hoặc thử thêm.')}
  <div class="card"><div class="grid">
    <label class="f"><span>Học sinh (để trống nếu HS mới)</span><select id="tvM">${hsOptions(T.ma)}</select></label>
    <label class="f"><span>HP gốc/tháng</span><input class="n" id="tvB" value="${bse ? money(bse) : ''}" ${h ? 'disabled' : ''}></label>
    <label class="f"><span>Ngày bắt đầu đóng</span><input type="date" id="tvN" value="${esc(T.ngay || d0)}"></label>
    <label class="f"><span>Chính sách chung</span><select id="tvC" ${h ? 'disabled' : ''}>${optList([...new Set((cf.chinhSach || []).map(c => c.ma))], csMa, false)}</select></label>
    <label class="f"><span>Năm học thứ</span><input class="n" id="tvY" value="${namThu}" ${h ? 'disabled' : ''}></label>
    <label class="f"><span>Chương trình ưu đãi</span><select id="tvP" ${h ? 'disabled' : ''}>${optList((cf.chuongTrinh || []).map(c => [c.ma, c.ten]), ctMa)}</select></label>
  </div></div>
  <div class="card"><h2>Ưu đãi đang xét ${special ? '<span class="badge y">giai đoạn đặc biệt: chưa áp chính sách chung</span>' : ''}</h2>
  <div class="tbl"><table><thead><tr><th>Dùng</th><th>Ưu đãi</th><th>Nguồn</th><th>Loại</th><th>Áp dụng khi đóng</th><th class="r">% giảm</th></tr></thead><tbody>
  ${rows.map(r => `<tr><td><input type="checkbox" data-off="${r._i}" ${T.off[r._i] ? '' : 'checked'}></td><td>${esc(r.ten)}</td><td>${esc(r.nguon)}</td><td>${esc(r.gd)}</td><td>${r.ky ? r.ky + 'T' : 'mọi kỳ'}</td><td class="r">${pct(r.pct)}</td></tr>`).join('')}
  ${[0, 1, 2].map(i => `<tr><td></td><td colspan="4"><select data-ex="${i}">${optList((cf.dmUuDai || []).map(u => [u.ma, `Thử thêm: ${u.ten} (${pct(u.pct)})`]), (T.extra || [])[i])}</select></td><td class="r">${extra[i] ? pct(extra[i].pct) : ''}</td></tr>`).join('')}
  </tbody></table></div></div>
  <div class="card"><h2>So sánh</h2><div class="tbl"><table><thead><tr><th></th>${res.map(r => `<th class="r">Đóng ${r.k} tháng</th>`).join('')}</tr></thead><tbody>
  <tr><td>% chính sách chung theo kỳ</td>${res.map(r => `<td class="r">${pct(r.p)}</td>`).join('')}</tr>
  <tr><td>Trần tổng giảm · số ưu đãi tối đa</td>${res.map(r => `<td class="r">${pct(r.cap)} · ${r.N}</td>`).join('')}</tr>
  <tr><td><b>% giảm áp dụng</b></td>${res.map(r => `<td class="r"><b>${pct(r.disc)}</b></td>`).join('')}</tr>
  <tr><td>Học phí/tháng</td>${res.map(r => `<td class="r">${money(r.fee)}</td>`).join('')}</tr>
  <tr><td><b>Số tiền mỗi kỳ đóng</b></td>${res.map(r => `<td class="r"><b>${money(r.per)}</b></td>`).join('')}</tr>
  <tr><td>Học phí 12 tháng</td>${res.map(r => `<td class="r">${money(r.year)}</td>`).join('')}</tr>
  <tr><td>Tiết kiệm/năm so với đóng 3 tháng</td>${res.map(r => `<td class="r ok">${money(res[1].year - r.year)}</td>`).join('')}</tr>
  </tbody></table></div>
  <p class="note">Đóng lệch quý thì quy tròn theo quý (6T → 5/7 tháng, 12T → 11/13 tháng, 3T → hết quý).</p></div>`;
  const up = (k, v) => { T[k] = v; render(true); };
  $('#tvM').onchange = e => { S.tv = { ma: e.target.value, ngay: T.ngay }; render(true); };
  $('#tvB').onchange = e => up('base', num(e.target.value));
  $('#tvN').onchange = e => up('ngay', e.target.value);
  $('#tvC').onchange = e => up('csMa', e.target.value);
  $('#tvY').onchange = e => up('nam', num(e.target.value));
  $('#tvP').onchange = e => up('ctMa', e.target.value);
  $$('[data-off]').forEach(c => c.onchange = () => { T.off[c.dataset.off] = !c.checked; render(true); });
  $$('[data-ex]').forEach(s => s.onchange = () => { T.extra = T.extra || ['', '', '']; T.extra[+s.dataset.ex] = s.value; render(true); });
};

/* ============================================================ khởi động */
render();
(async () => {
  try { db = await window.claude?.use?.('db'); } catch (e) { db = null; }
  try { dl = await window.claude?.use?.('downloads'); } catch (e) { dl = null; }
  if (!db) { S.noDb = true; render(); return; }
  subscribe();
})();


/* ============================================================ SỔ QUYẾT ĐỊNH RIÊNG */
function qdEntries() {
  const cf = S.cfg; const C = HP.ctx(cf, S.coSo); const out = [];
  const dm = ma => (cf.dmUuDai || []).find(x => x.ma === ma) || {};
  for (const h of allHS()) {
    for (const u of (h.uuDai || []).filter(u => u.ma)) {
      const d = dm(u.ma); const p = u.pct !== '' && u.pct != null ? num(u.pct) : num(d.pct);
      const rieng = !!u.qd || (u.pct !== '' && u.pct != null && num(u.pct) !== num(d.pct)) || !d.qd || (u.gd || d.gd) === 'Đặc biệt';
      out.push({ h, loai: rieng ? 'Ưu đãi riêng' : 'Ưu đãi theo chính sách', rieng, nd: d.ten || u.ma, muc: pct(p), tu: u.tu || h.nhapHoc || '', den: u.den || '', lyDo: u.note || '', qd: u.qd || (rieng ? '' : d.qd || ''), ngayKy: u.ngayKy || '', duyet: u.duyet || '' });
    }
    if (h.ctMa) { const p = (cf.chuongTrinh || []).find(c => c.ma === h.ctMa) || {}; HP.ctRows(C, h).forEach(r => out.push({ h, loai: 'Chương trình ưu đãi', rieng: false, nd: r.ten + ' (' + (p.ten || h.ctMa) + ')', muc: pct(r.pct), tu: HP.toS(r.tu), den: r.den < HP.FAR ? HP.toS(r.den) : '', lyDo: '', qd: p.qd || '', ngayKy: p.ngayQD || '', duyet: '' })); }
    for (const q of (h.qdKhac || []).filter(q => q.noiDung)) out.push({ h, loai: 'Quyết định khác', rieng: true, nd: q.noiDung, muc: q.muc || '', tu: q.tu || '', den: q.den || '', lyDo: q.lyDo || '', qd: q.qd || '', ngayKy: q.ngayKy || '', duyet: q.duyet || '' });
    const ov = [['capChung', 'Trần giảm riêng', 'pct'], ['nChung', 'Số ưu đãi tối đa riêng'], ['hpCoDinh', 'HP cố định (bỏ qua ưu đãi)', 'money'], ['capDB', 'Trần riêng khi còn UĐ đặc biệt', 'pct'], ['nDB', 'Số UĐ riêng khi còn UĐ đặc biệt']];
    for (const [k, t, ty] of ov) if (num(h[k])) {
      const has = (h.qdKhac || []).some(q => q.noiDung && q.qd);
      out.push({ h, loai: 'Cài đặt riêng của bé', rieng: true, nd: t, muc: ty === 'pct' ? pct(h[k]) : ty === 'money' ? money(h[k]) : String(h[k]), tu: h.nhapHoc || '', den: '', lyDo: has ? 'xem Quyết định khác' : '', qd: has ? '(xem QĐ khác)' : '', ngayKy: '', duyet: has ? '(xem QĐ khác)' : '' });
    }
  }
  const today = HP.toN(todayS());
  out.forEach(e => { const a = e.tu ? HP.toN(e.tu) : 0, z = e.den ? HP.toN(e.den) : HP.FAR;
    e.tt = z < today ? 'Hết hạn' : a > today ? 'Sắp hiệu lực' : z - today <= 60 ? 'Sắp hết hạn' : 'Đang hiệu lực';
    e.thieu = e.rieng && !(e.qd && e.duyet); });
  return out;
}
VIEWS['so-qd'] = app => {
  const all = qdEntries(); const f = S.f; const mode = f.qd ?? 'rieng';
  let list = all.filter(e => filterHS([e.h], S.q, { lop: f.lop }).length);
  if (mode === 'rieng') list = list.filter(e => e.rieng);
  if (mode === 'thieu') list = list.filter(e => e.thieu);
  if (mode === 'het') list = list.filter(e => e.tt === 'Sắp hết hạn');
  if (mode === 'hl') list = list.filter(e => e.tt === 'Đang hiệu lực' || e.tt === 'Sắp hết hạn');
  list.sort((a, b) => String(a.h.ma).localeCompare(String(b.h.ma)) || String(a.tu).localeCompare(String(b.tu)));
  const R = all.filter(e => e.rieng);
  const ttCls = t => t === 'Hết hạn' ? '' : t === 'Sắp hết hạn' ? 'y' : t === 'Sắp hiệu lực' ? '' : 'g';
  app.innerHTML = `${ph('Sổ quyết định riêng', 'Tất cả ưu đãi và quyết định khác chính sách của từng bé, lấy thẳng từ trang "Học phí & ưu đãi từng bé". Muốn sửa: bấm tên bé.', '<button id="qdX">Xuất Excel</button>')}
  <div class="kpis"><div class="kpi"><b>${R.filter(e => e.tt === 'Đang hiệu lực' || e.tt === 'Sắp hết hạn').length}</b><span>QĐ riêng đang hiệu lực</span></div><div class="kpi red"><b>${R.filter(e => e.thieu).length}</b><span>Thiếu số QĐ hoặc người duyệt</span></div><div class="kpi"><b>${R.filter(e => e.tt === 'Sắp hết hạn').length}</b><span>Hết hạn trong 60 ngày</span></div></div>
  <div class="bar"><input id="qq" placeholder="Tìm bé…" value="${esc(S.q)}" style="max-width:240px"><select id="ql" style="width:auto">${optList([['', 'Tất cả lớp'], ...lopList()], f.lop, false)}</select>
  <select id="qm" style="width:auto">${optList([['rieng', 'Quyết định riêng (khác chính sách)'], ['thieu', 'Thiếu số QĐ / người duyệt'], ['het', 'Sắp hết hạn'], ['hl', 'Đang hiệu lực'], ['all', 'Tất cả kể cả theo chính sách']], mode, false)}</select></div>
  <div class="tbl"><table><thead><tr><th>Mã</th><th>Bé</th><th>Lớp</th><th>Loại</th><th>Nội dung</th><th>Mức</th><th>Từ</th><th>Đến</th><th>Trạng thái</th><th>Lý do</th><th>Số QĐ</th><th>Ngày ký</th><th>Người duyệt</th></tr></thead><tbody>
  ${list.map(e => `<tr class="click" data-ma="${esc(e.h.ma)}"><td class="nw">${esc(e.h.ma)}</td><td><b>${esc(e.h.ten)}</b></td><td>${esc(e.h.lop || '')}</td><td>${esc(e.loai)}</td><td>${esc(e.nd)}</td><td class="r">${esc(e.muc)}</td><td class="nw">${fd(e.tu)}</td><td class="nw">${e.den ? fd(e.den) : '—'}</td><td><span class="badge ${ttCls(e.tt)}">${e.tt}</span></td><td>${esc(e.lyDo)}</td><td>${e.qd ? esc(e.qd) : (e.rieng ? '<span class="warn">thiếu</span>' : '')}</td><td class="nw">${fd(e.ngayKy)}</td><td>${e.duyet ? esc(e.duyet) : (e.rieng ? '<span class="warn">thiếu</span>' : '')}</td></tr>`).join('') || '<tr><td colspan="13" class="muted">Không có</td></tr>'}
  </tbody></table></div>`;
  $('#qq').oninput = e => { S.q = e.target.value; }; $('#qq').onchange = () => render(true);
  $('#ql').onchange = e => { f.lop = e.target.value; render(true); };
  $('#qm').onchange = e => { f.qd = e.target.value; render(true); };
  $$('#app tr.click').forEach(tr => tr.onclick = () => { S.sel = tr.dataset.ma; S.draft = null; location.hash = 'uu-dai'; });
  $('#qdX').onclick = () => saveFile(`So_quyet_dinh_${S.coSo}.xlsx`, xlsxBlob([['So QD', [['Mã', 'Bé', 'Lớp', 'Loại', 'Nội dung', 'Mức', 'Từ', 'Đến', 'Trạng thái', 'Lý do', 'Số QĐ', 'Ngày ký', 'Người duyệt'], ...list.map(e => [e.h.ma, e.h.ten, e.h.lop || '', e.loai, e.nd, e.muc, fd(e.tu), fd(e.den), e.tt, e.lyDo, e.qd, fd(e.ngayKy), e.duyet])]]]));
};

}
