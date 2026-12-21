/* Bộ máy tính học phí – dùng chung cho trang web và kiểm thử.
   Ngày lưu dạng chuỗi 'YYYY-MM-DD'. Bên trong đổi ra số ngày (UTC). */
(function (root) {
  const DAY = 86400000;
  const toN = s => { if (!s) return 0; if (typeof s === 'number') return s; const [y, m, d] = s.slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY; };
  const toS = n => { if (!n) return ''; const d = new Date(n * DAY); return d.toISOString().slice(0, 10); };
  const ymd = n => { const d = new Date(n * DAY); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; };
  const mk = (y, m, d) => Date.UTC(y, m - 1, d) / DAY;           // tháng tràn được xử lý như DATE() của Excel
  const eom = (n, k = 0) => { const [y, m] = ymd(n); return mk(y, m + k + 1, 0); };
  const som = (n, k = 0) => { const [y, m] = ymd(n); return mk(y, m + k, 1); };
  const wd = n => { const w = new Date(n * DAY).getUTCDay(); return w === 0 ? 7 : w; };   // 1=T2 … 7=CN
  const netdays = (a, b) => { if (b < a) return 0; let c = 0; for (let x = a; x <= b; x++) if (wd(x) < 6) c++; return c; };
  const monthsBetween = (a, b) => { const [y1, m1] = ymd(a), [y2, m2] = ymd(b); return (y2 - y1) * 12 + m2 - m1; };
  const yearsDiff = (a, b) => { const [y1, m1, d1] = ymd(a), [y2, m2, d2] = ymd(b); let y = y2 - y1; if (m2 < m1 || (m2 === m1 && d2 < d1)) y--; return y; };
  const round = (x, p) => { const f = Math.pow(10, -p); return Math.sign(x) * Math.round(Math.abs(x) / f) * f; };
  const num = v => (v === '' || v == null || isNaN(+v)) ? 0 : +v;
  const FAR = mk(2099, 12, 31), PAST = mk(2000, 1, 1);

  function ctx(cfg, coSo, kyObj) {
    const cs = (cfg.coSo || {})[coSo] || {};
    const ky = kyObj || cfg.ky || { dau: '2000-01-01', cuoi: '2000-01-01', ten: '' };
    return {
      cfg, cs, coSo,
      dau: toN(ky.dau), cuoi: toN(ky.cuoi), tenKy: ky.ten, kyId: ky.id || '',
      truocTu: toN(ky.truocTu || cfg.kyTruocTu), truocDen: toN(ky.truocDen || cfg.kyTruocDen),
      tienAn: num(cs.tienAn), pttMoi: num(cs.pttMoi), hlMoi: num(cs.hlMoi), dgNgay: num(cs.dgNgay),
      lamTron: cfg.LamTron == null ? -3 : num(cfg.LamTron),
      ud: Object.fromEntries((cfg.dmUuDai || []).map(u => [u.ma, u])),
      ct: Object.fromEntries((cfg.chuongTrinh || []).map(c => [c.ma, c])),
      le: (cfg.ngayLe || []).map(toN).filter(Boolean),
    };
  }

  function raTruong(h) {
    if (h.raTruong) return toN(h.raTruong);
    if (h.ngaySinh) { const [y] = ymd(toN(h.ngaySinh)); return mk(y + 6, 6, 30); }
    return 0;
  }

  // ưu đãi riêng của HS, đã điền mặc định từ danh mục
  function udRows(C, h) {
    return (h.uuDai || []).filter(u => u.ma).map(u => {
      const d = C.ud[u.ma] || {};
      return {
        ma: u.ma, ten: d.ten || u.ma,
        gd: u.gd || d.gd || 'Riêng',
        ky: u.ky !== '' && u.ky != null ? num(u.ky) : num(d.ky),
        pct: u.pct !== '' && u.pct != null ? num(u.pct) : num(d.pct),
        tu: u.tu ? toN(u.tu) : PAST, den: u.den ? toN(u.den) : FAR, denRaw: u.den ? toN(u.den) : 0,
        note: u.note || '', nguon: 'Riêng', qd: u.qd || d.qd || '', ngayKy: u.ngayKy || '', duyet: u.duyet || '',
      };
    });
  }
  // ưu đãi theo chương trình (hạn tính từ ngày nhập học)
  function ctRows(C, h) {
    const p = C.ct[h.ctMa]; const nh = toN(h.nhapHoc);
    if (!p || !nh) return [];
    const [y, m, d] = ymd(nh);
    return (p.items || []).filter(i => i.ud).map(i => {
      const dd = C.ud[i.ud] || {};
      const th = num(i.thang);
      const den = th > 0 ? mk(y, m + th + (d > 1 ? 1 : 0), 1) - 1 : (i.den ? toN(i.den) : FAR);
      return {
        ma: i.ud, ten: dd.ten || i.ud, gd: i.gd || dd.gd || 'Riêng',
        ky: i.ky !== '' && i.ky != null ? num(i.ky) : num(dd.ky),
        pct: i.pct !== '' && i.pct != null ? num(i.pct) : num(dd.pct),
        tu: nh, den, denRaw: den, note: p.ten + (p.qd ? ' (QĐ ' + p.qd + ')' : ''), nguon: 'Chương trình',
      };
    });
  }

  // Tính 1 tháng: E = ngày bắt đầu tháng (hoặc ngày bắt đầu thu), k = kỳ đóng, slot1 = tháng đầu của kỳ thu
  function month(C, h, E, k, slot1, cache) {
    const rows = cache || udRows(C, h).concat(ctRows(C, h));
    const nh = toN(h.nhapHoc);
    const namThu = nh ? Math.max(1, yearsDiff(som(nh), som(E)) + 1) : 1;
    const H = rows.some(r => r.gd === 'Đặc biệt' && r.tu <= E && r.den >= E);
    const csMa = h.csMa || 'HIENHANH';
    const pol = (C.cfg.chinhSach || []).filter(r => r.ma === csMa && num(r.ky) === k);
    const J = Math.max(0, ...pol.filter(r => toN(r.tu) <= E).map(r => toN(r.tu)));
    const polJ = pol.filter(r => toN(r.tu) === J);
    const Kn = Math.max(0, ...polJ.filter(r => num(r.nam) <= namThu).map(r => num(r.nam)));
    const p = H ? 0 : polJ.filter(r => num(r.nam) === Kn).reduce((s, r) => s + num(r.pct), 0);
    const maxTran = Math.max(0, ...polJ.map(r => num(r.tran)));
    const maxSo = Math.max(0, ...polJ.map(r => num(r.soUD)));
    const prog = C.ct[h.ctMa] || {};
    const cap = H ? (num(h.capDB) > 0 ? num(h.capDB) : num(prog.tran) > 0 ? num(prog.tran) : 0.25)
                  : (num(h.capChung) > 0 ? num(h.capChung) : (maxTran === 0 ? 1 : maxTran));
    let N = H ? (num(h.nDB) > 0 ? num(h.nDB) : num(prog.soUD) > 0 ? num(prog.soUD) : 2)
              : (num(h.nChung) > 0 ? num(h.nChung) : (maxSo === 0 ? 2 : maxSo));
    N = Math.max(1, Math.min(3, N));
    const act = rows.filter(r => r.tu <= E && r.den >= E && (r.ky === 0 || r.ky === k));
    const top = act.map(r => r.pct).sort((a, b) => b - a).concat([0, 0, 0]).slice(0, 3);
    const prodN = n => top.slice(0, n).reduce((f, a) => f * (1 - a), 1);
    const factor = p > top[N - 1] ? (1 - p) * prodN(N - 1) : prodN(N);
    const disc = Math.min(1 - factor, cap);
    const fixed = num(h.hpCoDinh);
    const fee = fixed > 0 ? fixed : round(num(h.hpGoc) * (1 - disc), C.lamTron);
    let days = 0, dg = 0, amount = fee;
    const [, , dE] = ymd(E);
    if (slot1 && dE > 1 && E > firstSchoolDay(C, E)) {
      // nhập học giữa tháng: đơn giá ngày × số ngày T2–T6; không vượt HP 1 tháng (quyết định 21/12/2026)
      const d0 = netdays(E, eom(E));
      const dg0 = fixed > 0 ? 0 : Math.round((num(h.dgNgay) > 0 ? num(h.dgNgay) : C.dgNgay) * (1 - disc));
      if (d0 * dg0 < fee) { days = d0; dg = dg0; amount = days * dg; }
    }
    const text = act.map(r => `${r.ten} ${Math.round(r.pct * 100)}%` + (r.ky ? ` (đóng ${r.ky}T)` : '') + (r.denRaw && r.denRaw < FAR ? ` đến ${fmtD(r.denRaw)}` : ''))
      .concat(p > 0 ? [`Chính sách chung ${Math.round(p * 1000) / 10}%`] : []);
    return { E, k, namThu, H, p, cap, N, top, disc, fee, days, dg, amount, text, act };
  }
  // ngày học đầu tiên của tháng chứa E: ngày T2–T6 đầu tiên không phải ngày lễ
  function firstSchoolDay(C, E) {
    const end = eom(E);
    for (let x = som(E); x <= end; x++) if (wd(x) < 6 && !C.le.includes(x)) return x;
    return som(E);
  }
  // khoảng bảo lưu của bé (nếu có)
  const blRange = h => (h.blTu ? [toN(h.blTu), h.blDen ? toN(h.blDen) : FAR] : null);
  const fmtD = n => { const [y, m, d] = ymd(n); return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`; };

  function sum(arr, f) { return arr.reduce((s, x) => s + num(f(x)), 0); }

  // Tính cả kỳ cho 1 HS. data: {lichsu, sothu, tienan, phatsinh, dongphuc}
  function billing(C, h, data) {
    const out = { ma: h.ma, warn: [] };
    const act = h.trangThai === 'Đang học';
    const nh = toN(h.nhapHoc);
    const G = raTruong(h);
    const k = num(h.ky);
    const ls = (data.lichsu || []).filter(x => x.ma === h.ma);
    const paidTo = Math.max(0, ...ls.map(x => toN(x.den)));
    out.paidTo = paidTo;
    const J = Math.max(C.dau, paidTo + 1, nh);
    const off = (ymd(J)[1] - 1) % 3;
    const L = k <= 1 ? 1 : k === 3 ? 3 - off : off === 0 ? k : off === 1 ? k - 1 : k + 1;
    const M = eom(J, L - 1);
    const Nn = G ? Math.min(M, G) : M;
    const O = (!act || k === 0 || J > C.cuoi || Nn < J) ? 0 : monthsBetween(J, Nn) + 1;
    Object.assign(out, { J, L, M, N: Nn, O, G, k });
    const cache = udRows(C, h).concat(ctRows(C, h));
    out.months = [];
    for (let b = 1; b <= O; b++) {
      const E = b === 1 ? J : som(J, b - 1);
      out.months.push(month(C, h, E, k, b === 1, cache));
    }
    out.hp = sum(out.months, m => m.amount);
    // nhóm dòng học phí theo mức
    out.hpLines = [];
    for (const m of out.months) {
      const isDay = m.days > 0;
      const last = out.hpLines[out.hpLines.length - 1];
      if (!isDay && last && !last.day && last.price === m.fee) { last.qty++; last.den = eom(m.E); last.amount += m.amount; }
      else out.hpLines.push({ day: isDay, tu: m.E, den: eom(m.E), qty: isDay ? m.days : 1, price: isDay ? m.dg : m.fee, amount: m.amount, disc: m.disc, text: m.text });
    }
    out.ud = out.months.length ? out.months[0].text.join('; ') + ` ⇒ giảm ${(out.months[0].disc * 100).toFixed(1)}%` : '';
    // bán trú
    const btTo = G ? Math.min(C.cuoi, G) : C.cuoi;
    out.btDays = act ? Math.max(0, netdays(Math.max(C.dau, nh), btTo) - blDays(h, Math.max(C.dau, nh), btTo)) : 0;
    out.banTru = out.btDays * C.tienAn;
    const soThangKy = monthsBetween(C.dau, C.cuoi) + 1;
    out.bus = act ? num(h.xeBus) * soThangKy : 0;
    out.soThangKy = soThangKy;
    // phát sinh kỳ
    const ps = (data.phatsinh || []).filter(x => x.ma === h.ma && (C.kyId ? x.kyId === C.kyId : (!x.kyTen || x.kyTen === C.tenKy)));
    const P = f => sum(ps, x => x[f]);
    // PTT / học liệu
    const [yD] = ymd(C.dau);
    const jul = mk(yD, 7, 1), aug = mk(yD, 8, 1);
    const inq = jul >= C.dau && jul <= C.cuoi;
    const full = (cu, moi) => (inq && nh < aug && (!G || G > jul)) ? (nh < toN(C.cfg.MocHSCu) ? cu : moi) : 0;
    let soThangMoi = 0;
    if (nh >= C.dau && nh <= C.cuoi && !(inq && nh < aug)) {
      const [y, m] = ymd(nh); const yEnd = m >= 7 ? y + 1 : y;
      soThangMoi = (yEnd - y) * 12 + 6 - m + 1;
    }
    out.soThangMoi = soThangMoi;
    const pttThang = num(C.cfg.PTT_Thang), hlThang = num(C.cfg.HL_Thang) || pttThang;
    out.ptt = act ? full(num(C.cfg.PTT_Cu), C.pttMoi) + soThangMoi * pttThang + P('ptt') : 0;
    out.hl = act ? full(num(C.cfg.HL_Cu), C.hlMoi) + soThangMoi * hlThang + P('hl') : 0;
    out.dpList = (data.dongphuc || []).filter(x => x.ma === h.ma && (C.kyId ? x.kyId === C.kyId : x.kyTen === C.tenKy));
    out.dongPhuc = sum(out.dpList, x => num(x.sl) * num(x.gia));
    const cf = C.cfg;
    out.tm = [P('tm1'), P('tm2'), P('tm3'), P('tm4'), P('tm5')];
    out.trongMuon = out.tm[0] * num(cf.TM1) + out.tm[1] * num(cf.TM2) + out.tm[2] * num(cf.TM3) + out.tm[3] * num(cf.TM4) + out.tm[4] * num(cf.TM5);
    out.nmDays = P('nm'); out.nopMuon = out.nmDays * num(cf.PhiNopMuon);
    out.khac = P('khac'); out.khacND = ps.map(x => x.khacND).filter(Boolean).join(', ');
    out.tongThu = out.hp + out.banTru + out.bus + out.ptt + out.hl + out.dongPhuc + out.trongMuon + out.nopMuon + out.khac;
    // hoàn bán trú: tháng của kỳ trước
    const kt1 = C.truocTu || som(C.dau, -3), kt2 = C.truocDen || C.dau - 1;
    out.kt1 = kt1; out.kt2 = kt2;
    const ta = (data.tienan || {})[h.ma] || {};
    let cp = P('adjCP'), le = 0;
    for (let m0 = som(kt1); m0 <= kt2; m0 = som(m0, 1)) {
      const key = toS(m0).slice(0, 7);
      cp += num((ta[key] || {}).cp);
      if (act || h.raTruong || (h.trangThai === 'Ra trường' && G)) le += holidaysIn(C, h, m0);
    }
    out.cpDays = cp; out.leDays = le;
    out.hoanBT = (cp + le) * C.tienAn;
    out.hoanKhac = P('hoan'); out.hoanND = ps.map(x => x.hoanND).filter(Boolean).join(', ');
    out.tongHoan = out.hoanBT + out.hoanKhac;
    out.phaiNop = out.tongThu - out.tongHoan;
    const st = (data.sothu || []).filter(x => x.ma === h.ma);
    out.daNop = sum(st.filter(x => C.kyId ? x.kyId === C.kyId : x.kyTen === C.tenKy), x => x.tien);
    out.conLai = out.phaiNop - out.daNop;
    out.noCu = sum(ls, x => x.phaiNop) - sum(st, x => x.tien) + out.daNop;
    // cảnh báo
    const w = out.warn;
    if (!num(h.hpGoc) && !num(h.hpCoDinh)) w.push('Thiếu HP gốc');
    if (act && !k) w.push('Thiếu kỳ đóng');
    const levels = new Set(out.months.filter(m => !m.days).map(m => m.fee));
    if (O > 0 && levels.size > 1) w.push('HP đổi mức trong kỳ (ưu đãi bắt đầu/hết hạn)');
    if (act && !G) w.push('Chưa có ngày sinh');
    if (h.trangThai === 'Bảo lưu' && !h.blTu) w.push('Bảo lưu: chưa nhập ngày bảo lưu từ/đến');
    if (h.trangThai === 'Nghỉ học' && !h.raTruong && C.le.some(x => x >= kt1 && x <= kt2 && x >= nh)) w.push('Nghỉ học: chưa nhập ngày nghỉ (ô Ngày ra trường) nên chưa hoàn ngày lễ quý cuối');
    if (O > 0 && Nn < M) w.push('Năm cuối: rút kỳ đến ngày ra trường');
    if (act && O === 0 && J > C.cuoi) w.push('Đã đóng HP hết kỳ này');
    if (out.phaiNop !== 0 && !h.maKH) w.push('Chưa có mã KH MISA');
    if (h.ctMa) {
      const p = C.ct[h.ctMa];
      if (!p) w.push('Mã chương trình UĐ sai');
      else if ((p.tu && nh < toN(p.tu)) || (p.den && nh > toN(p.den))) w.push('Ngày nhập học ngoài thời gian chương trình');
    }
        return out;
  }

  function holidaysIn(C, h, m0) {
    const nh = toN(h.nhapHoc), G = raTruong(h) || FAR;
    const a = Math.max(m0, nh), b = Math.min(eom(m0), G);
    const bl = blRange(h);
    return C.le.filter(x => x >= a && x <= b && wd(x) < 6 && !(bl && x >= bl[0] && x <= bl[1])).length;
  }
  function blDays(h, a, b) {
    const bl = blRange(h); if (!bl) return 0;
    return netdays(Math.max(a, bl[0]), Math.min(b, bl[1]));
  }
  function schoolDays(C, h, m0) {
    const nh = toN(h.nhapHoc), G = raTruong(h) || FAR;
    const a = Math.max(m0, nh), b = Math.min(eom(m0), G);
    return b < a ? 0 : netdays(a, b) - blDays(h, a, b);
  }

  // lộ trình học phí từng tháng đến khi ra trường (tối đa n tháng)
  function roadmap(C, h, fromN, n, k) {
    const nh = toN(h.nhapHoc); const G = raTruong(h);
    const cache = udRows(C, h).concat(ctRows(C, h));
    const res = []; let E = som(Math.max(fromN, nh || fromN));
    const kk = k || num(h.ky) || 3;
    for (let i = 0; i < n; i++) {
      if (G && E > G) break;
      res.push(month(C, h, E, kk, false, cache));
      E = som(E, 1);
    }
    return res;
  }

  // tư vấn: so sánh 3/6/12 với danh sách ưu đãi (đã chọn) – tính như sheet TuVanPH
  function advise(C, base, csMa, namThu, E, rows, special, capDB, nDB, k) {
    const pol = (C.cfg.chinhSach || []).filter(r => r.ma === (csMa || 'HIENHANH') && num(r.ky) === k);
    const J = Math.max(0, ...pol.filter(r => toN(r.tu) <= E).map(r => toN(r.tu)));
    const polJ = pol.filter(r => toN(r.tu) === J);
    const Kn = Math.max(0, ...polJ.filter(r => num(r.nam) <= namThu).map(r => num(r.nam)));
    const p = special ? 0 : polJ.filter(r => num(r.nam) === Kn).reduce((s, r) => s + num(r.pct), 0);
    const maxTran = Math.max(0, ...polJ.map(r => num(r.tran))); const maxSo = Math.max(0, ...polJ.map(r => num(r.soUD)));
    const cap = special ? (capDB || 0.25) : (maxTran || 1);
    const N = Math.max(1, Math.min(3, special ? (nDB || 2) : (maxSo || 2)));
    const top = rows.filter(r => !(r.gd === 'Đặc biệt' && !special) && (!r.ky || r.ky === k)).map(r => r.pct).sort((a, b) => b - a).concat([0, 0, 0]).slice(0, 3);
    const prodN = n => top.slice(0, n).reduce((f, a) => f * (1 - a), 1);
    const factor = p > top[N - 1] ? (1 - p) * prodN(N - 1) : prodN(N);
    const disc = Math.min(1 - factor, cap);
    const fee = round(base * (1 - disc), C.lamTron);
    return { k, p, cap, N, disc, fee, per: fee * k, year: fee * 12 };
  }

  const API = { toN, toS, ymd, mk, eom, som, wd, netdays, monthsBetween, round, num, fmtD, ctx, raTruong, udRows, ctRows, month, billing, holidaysIn, schoolDays, roadmap, advise, FAR, PAST };
  if (typeof module !== 'undefined') module.exports = API; else root.HP = API;
})(this);
