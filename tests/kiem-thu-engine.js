const HP = require(require('path').join(__dirname, '..', 'web', 'engine.js'));
const pol = (gói6, gói12, tran6, tran12, tran3) => [
  {ma:'HIENHANH',tu:'2026-07-01',ky:3,nam:1,pct:0,tran:tran3,soUD:2},
  {ma:'HIENHANH',tu:'2026-07-01',ky:6,nam:1,pct:gói6,tran:tran6,soUD:2},
  {ma:'HIENHANH',tu:'2026-07-01',ky:12,nam:1,pct:gói12,tran:tran12,soUD:2}];
const base = {LamTron:-3, MocHSCu:'2026-07-01', PhiNopMuon:50000, TM1:50000,TM2:75000,TM3:100000,TM4:100000,
  dmUuDai:[{ma:'CUDAN',ten:'Cư dân',pct:.05,gd:'Riêng',ky:0},{ma:'ACE',ten:'Bé thứ 2',pct:.10,gd:'Riêng',ky:0},
   {ma:'ACE5',ten:'Bé thứ 2',pct:.05,gd:'Riêng',ky:0},
   {ma:'ACEG6',ten:'ACE cùng gói 6T',pct:.10,gd:'Riêng',ky:6},{ma:'ACEG12',ten:'ACE cùng gói 12T',pct:.15,gd:'Riêng',ky:12}],
  ngayLe:['2027-01-01','2027-02-04','2027-02-05','2027-02-08','2027-02-09','2027-02-10']};
const HK = Object.assign({}, base, {PTT_Cu:4500000,HL_Cu:4500000,PTT_Thang:420000,HL_Thang:420000,chinhSach:pol(.04,.10,.10,.15,0),
  coSo:{HK:{tienAn:85000,pttMoi:5000000,hlMoi:5000000,dgNgay:480000}}});
const KM = Object.assign({}, base, {PTT_Cu:3000000,HL_Cu:4500000,PTT_Thang:340000,HL_Thang:420000,chinhSach:pol(.04,.07,.15,.15,.15),
  coSo:{KM:{tienAn:75000,pttMoi:4000000,hlMoi:5000000,dgNgay:250000}}});
const Q = (ten,dau,cuoi,id)=>({ten,dau,cuoi,id});
const Q1 = Q('Q1.2027','2027-01-01','2027-03-31','Q1'), Q2=Q('Q2.2027','2027-04-01','2027-06-30','Q2'), Q3=Q('Q3.2026','2026-07-01','2026-09-30','Q3');
const D = {lichsu:[],sothu:[],tienan:{},phatsinh:[],dongphuc:[]};
function run(name, cfg, cs, ky, h, extra, expect) {
  const C = HP.ctx(cfg, cs, ky);
  h = Object.assign({ma:'X',trangThai:'Đang học',ngaySinh:'2023-03-01',hpGoc:10500000,ky:3,nhapHoc:'2025-09-01'}, h);
  const data = Object.assign({}, D, extra||{});
  if (h.paid) data.lichsu=[{ma:'X',den:h.paid}];
  const b = HP.billing(C, h, data);
  const got = {hp:b.hp, lines:b.hpLines.map(l=>`${HP.fmtD(l.tu)} ${l.day?'ngày':'th'} ${l.qty}×${l.price}`).join(' | '), ptt:b.ptt, hl:b.hl, bt:b.banTru, btDays:b.btDays, hoanBT:b.hoanBT, bus:b.bus, phaiNop:b.phaiNop, disc:b.months[0]&&b.months[0].disc, O:b.O, warn:b.warn.join(';')};
  console.log('\n## '+name+'\n  '+JSON.stringify(got)+ (expect?'\n  KỲ VỌNG: '+expect:''));
  return b;
}
// 1 Ưu đãi
run('HK quý, cư dân+ACE', HK,'HK',Q1,{uuDai:[{ma:'CUDAN'},{ma:'ACE'}]},null,'8.978.000/tháng, 26.934.000');
run('HK 6T, cư dân+ACE (Casa: chọn 2 UĐ cao nhất)', HK,'HK',Q1,{ky:6,uuDai:[{ma:'CUDAN'},{ma:'ACE'}]},null,'theo trần 10%: 9.450.000; nếu bỏ trần: 8.978.000 – CÒN MỞ');
run('HK 12T, bé lớn ACE cùng gói 12T', HK,'HK',Q3,{ky:12,uuDai:[{ma:'ACEG12'}]},null,'15% → 8.925.000');
run('HK 12T, bé 2: ACE + ACE cùng gói 12T + cư dân', HK,'HK',Q3,{ky:12,uuDai:[{ma:'ACE'},{ma:'ACEG12'},{ma:'CUDAN'}]},null,'trần 15% → 8.925.000');
run('KM 12T + ACE 5%', KM,'KM',Q3,{hpGoc:5500000,ky:12,uuDai:[{ma:'ACE5'}]},null,'4.859.000');
// 2 Nhập học giữa tháng
run('HK quý, nhập học 15/01/2027, 12T giảm 10%', HK,'HK',Q1,{ky:12,nhapHoc:'2027-01-15',ngaySinh:'2023-01-01'},null,'T1: 11×432.000=4.752.000; PTT, HL HS mới 6×420.000=2.520.000 mỗi khoản');
run('HK quý, nhập học 02/03/2027', HK,'HK',Q1,{nhapHoc:'2027-03-02'},null,'22×480.000=10.560.000 → chặn 10.500.000 (A3)');
run('HK quý, nhập học Thứ Hai 03/05/2027 (ngày học đầu tiên)', HK,'HK',Q2,{nhapHoc:'2027-05-03'},null,'T5 tròn tháng 10.500.000 (A4) + T6');
run('KM quý, nhập học 15/01/2027', KM,'KM',Q1,{hpGoc:5500000,nhapHoc:'2027-01-15'},null,'T1 11×250.000=2.750.000; PTT 6×340.000=2.040.000; HL 6×420.000=2.520.000');
run('HK nhập học 15/07/2026 (tháng 7)', HK,'HK',Q3,{nhapHoc:'2026-07-15'},null,'PTT, HL nguyên năm HS mới 5tr+5tr (A7)');
run('HK HS cũ quý III/2026', HK,'HK',Q3,{nhapHoc:'2024-09-01'},null,'PTT 4,5tr + HL 4,5tr (A8)');
run('KM HS cũ quý III/2026', KM,'KM',Q3,{hpGoc:5500000,nhapHoc:'2024-09-01'},null,'PTT 3tr + HL 4,5tr (A8)');
// 3 Bán trú
run('HK bán trú Q1/2027 + hoàn 3 ngày CP quý trước', HK,'HK',Q1,{},{tienan:{X:{'2026-11':{cp:3}}}},'Thu 64×85.000=5.440.000; hoàn (3 CP + lễ Q4) ×85.000');
// 4 Năm cuối
run('HK 12T, bé ra trường 30/6/2027 (sinh 2021), kỳ Q1', HK,'HK',Q1,{ky:12,ngaySinh:'2021-03-01'},null,'rút kỳ: T1–T6 = 6 tháng');
// 5 Xe buýt
run('HK xe buýt 3tr/tháng, quý', HK,'HK',Q1,{xeBus:3000000},null,'9.000.000');
// 6 Bảo lưu
run('HK bé đang Bảo lưu, đã đóng đến 30/6/2027', HK,'HK',Q1,{trangThai:'Bảo lưu',ky:12,paid:'2027-06-30'},null,'không thu HP; phí bảo lưu 3tr/tháng hoặc miễn (A11)');
run('HK bé quay lại Q2 sau bảo lưu T2–T3, đã đóng đến 30/6/2027', HK,'HK',Q2,{ky:12,paid:'2027-06-30'},null,'HP dời 2 tháng → còn đã đóng đến 31/8/2027; phần mềm phải hiểu');
// 7 nghỉ học
run('HK bé Nghỉ học (đã đóng 12T đến 30/6/2027), kỳ Q1', HK,'HK',Q1,{trangThai:'Nghỉ học',ky:12,paid:'2027-06-30'},{tienan:{X:{'2026-12':{cp:2}}}},'Hoàn HP các tháng tròn còn lại (A9) – phần mềm có tự tính không?');
run('HK quay lại Q2, có nhập bảo lưu 01/02–31/03/2027', HK,'HK',Q2,{ky:12,paid:'2027-06-30',blTu:'2027-02-01',blDen:'2027-03-31'},null,'hoàn lễ chỉ 1/1 = 85.000');
run('HK Nghỉ học từ 15/03/2027, kỳ Q2 (quý sau)', HK,'HK',Q2,{trangThai:'Nghỉ học',raTruong:'2027-03-14'},null,'hoàn lễ Q1 = 6 ngày 510.000');
run('HK Nghỉ học chưa nhập ngày nghỉ', HK,'HK',Q2,{trangThai:'Nghỉ học'},null,'không hoàn + cảnh báo');
run('HK Nghỉ học từ 2026, kỳ Q2 2027 (không hoàn mãi)', HK,'HK',Q2,{trangThai:'Nghỉ học',raTruong:'2026-10-31'},null,'0');
run('HK nhập học 04/01/2027 (1/1 lễ, 2-3 T7CN → ngày học đầu tiên)', HK,'HK',Q1,{nhapHoc:'2027-01-04'},null,'tròn tháng');
run('HK nhập học 05/01/2027', HK,'HK',Q1,{nhapHoc:'2027-01-05'},null,'19 ngày×480k=9.120.000');
