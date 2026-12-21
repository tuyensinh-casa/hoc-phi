const { JSDOM } = require('jsdom'); const fs = require('fs');
const W = require('path').join(__dirname, '..', 'web') + '/';
const html = fs.readFileSync(W+'index.html','utf8').replace(/<script[^>]*src=[^>]*><\/script>/g,'');
const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://x.test/#tong-quan', pretendToBeVisual: true });
const w = dom.window;
w.scrollTo = () => {};
w.HTMLDialogElement && (w.HTMLDialogElement.prototype.showModal = function(){ this.open = true; });
const store = {};
const cfg = { NamHoc:'2026-2027', LamTron:-3, PTT_Thang:420000, HL_Thang:420000, PTT_Cu:4500000, HL_Cu:4500000, MocHSCu:'2026-07-01',
  chinhSach:[{ma:'HIENHANH',tu:'2026-07-01',ky:3,nam:1,pct:0,tran:.15,soUD:2},{ma:'HIENHANH',tu:'2026-07-01',ky:12,nam:1,pct:.1,tran:.15,soUD:2}],
  dmUuDai:[{ma:'CUDAN',ten:'Cư dân',pct:.05,gd:'Riêng',ky:0,qd:'FP/CASA/2026-2027/001'},{ma:'GIUCHAN',ten:'Giữ chân',pct:.05,gd:'Riêng',ky:0}],
  coSo:{FLC:{tienAn:85000,dgNgay:480000,pttMoi:5000000,hlMoi:5000000}}, ngayLe:['2027-01-01'] };
store['cfg/FLC'] = cfg;
const col = { 'cs/FLC/hs': { A1:{ma:'A1',ten:'Bé An',lop:'L1',ngaySinh:'2022-05-01',nhapHoc:'2025-09-01',trangThai:'Đang học',hpGoc:10500000,ky:3,
   uuDai:[{ma:'CUDAN'},{ma:'GIUCHAN',pct:.08,note:'giữ chân PH',qd:'QĐ-12',ngayKy:'2026-12-01',duyet:'Hiệu trưởng',tu:'2027-01-01',den:'2027-01-31'}],
   qdKhac:[{noiDung:'Hoàn 50% cọc',muc:'2.500.000',lyDo:'hỗ trợ',qd:'',tu:'2026-12-01'}], capChung:.2 },
   B2:{ma:'B2',ten:'Bé Bình',lop:'L1',ngaySinh:'2022-05-01',nhapHoc:'2025-09-01',trangThai:'Đang học',hpGoc:10500000,ky:12} },
  'cs/FLC/kythu': { K202701:{ten:'Quý I.2027',dau:'2027-01-01',cuoi:'2027-03-31',hanNop:'2027-01-08',ngayLap:'2027-01-01',truocTu:'2026-10-01',truocDen:'2026-12-31',trangThai:'nhap', daXuat:{A1:{tien:1,ngay:'2026-12-22',lan:1}}, ngayXuat:'2026-12-22'} } };
const snap = (id,data)=>({id, exists:!!data, data:()=>JSON.parse(JSON.stringify(data)), metadata:{fromCache:false}});
w.claude = { use: async n => n==='db' ? {
  doc: p => ({ onSnapshot:(cb)=>{ setTimeout(()=>cb(snap(p,store[p])),0); return ()=>{}; }, set: async d => { store[p]=d; console.log('PUT', p, JSON.stringify(d).slice(0,200)); }, delete: async()=>{} }),
  collection: p => ({ onSnapshot:(cb)=>{ const o=col[p]||{}; setTimeout(()=>cb({docs:Object.entries(o).map(([id,d])=>({id,data:()=>JSON.parse(JSON.stringify(d))})),metadata:{fromCache:false}}),0); return ()=>{}; } })
} : null };
w.localStorage.setItem('hp_coso','FLC');
const errs=[]; w.console.error = (...a)=>errs.push(a.join(' '));
w.eval(fs.readFileSync(W+'engine.js','utf8').replace('(this)','(window)'));
w.eval(fs.readFileSync(W+'app.js','utf8'));
const go = async h => { w.location.hash = h; await new Promise(r=>setTimeout(r,300)); const t = w.document.querySelector('#app').textContent.replace(/\s+/g,' '); console.log('\n=== '+h+'\n'+t.slice(0,900)); };
(async()=>{ await new Promise(r=>setTimeout(r,500));
  w.scrollTo=()=>{}; await go('uu-dai'); const t=w.document.querySelector('#tl').textContent.replace(/\s+/g,' '); console.log('TL:',t);
  console.log('ERRORS', errs);
})();
