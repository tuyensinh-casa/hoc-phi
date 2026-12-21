# Phần mềm tính và theo dõi học phí – Casa dei Bambini

Phần mềm quản lý học phí cho 3 cơ sở (mã trong phần mềm: **FLC**, **HK**, **KM**): cài đặt biểu phí và ưu đãi, hồ sơ học sinh, sổ tiền ăn, kỳ thu, in biểu phí PDF gửi phụ huynh, xuất bảng kê hóa đơn MISA, thu tiền, công nợ, dự toán, tư vấn phụ huynh, sổ quyết định riêng.

Bản này được viết và chạy thử trên nền tảng Claude (claude.ai). Tài liệu này dành cho **bộ phận IT** của trường, để đưa phần mềm lên máy chủ (VPS) riêng của trường, có đăng nhập.

> **Kho này không chứa dữ liệu học sinh hay số tiền thật.** Mọi số liệu trong `tests/` là giả lập. Dữ liệu thật được chuyển riêng (xem mục 8), không đưa lên GitHub.

---

## 1. Cấu trúc thư mục

```
web/
  index.html                 Giao diện (HTML + CSS), nạp engine.js rồi app.js
  engine.js                  BỘ MÁY TÍNH PHÍ – thuần JavaScript, không phụ thuộc gì, mang đi nguyên vẹn
  app.js                     Toàn bộ màn hình, nhập/xuất Excel, PDF, đọc/ghi dữ liệu
  claude-shim.example.js     MẪU thay thế kho dữ liệu của Claude bằng API máy chủ (mục 4)
docs/
  Quy_tac_tinh_va_theo_doi_hoc_phi_2026-2027.md   QUY TẮC NGHIỆP VỤ ĐÃ CHỐT (21/12/2026) – nguồn đúng duy nhất
  Bao_cao_kiem_nghiem_phan_mem_v2.md              Báo cáo kiểm nghiệm 21/12 (lỗi L1–L5 đã sửa; T1–T7 chưa làm)
tests/
  kiem-thu-engine.js         Chạy engine.js với ~25 tình huống tính phí, in kết quả kèm "KỲ VỌNG"
  kiem-thu-giao-dien.js      Mở app.js trong trình duyệt giả (jsdom) với kho dữ liệu giả
```

Không có bước build. Ba file trong `web/` là trang tĩnh, đặt sau bất kỳ máy chủ web nào là chạy.

Chạy kiểm thử (cần Node.js 18+):

```bash
npm install            # chỉ để có jsdom cho kiểm thử giao diện
npm run test:engine    # so cột kết quả với dòng "KỲ VỌNG" của từng tình huống
npm run test:giao-dien
```

## 2. Phần tính phí – `web/engine.js` (giữ nguyên)

- Một hàm lớn `HP.billing(ctx, hocSinh, duLieu)` trả về toàn bộ biểu phí của 1 bé trong 1 kỳ: học phí từng tháng (tròn tháng / theo ngày tháng đầu), ưu đãi (lũy tiến, tối đa 2 ưu đãi, chặn trần theo kỳ đóng), phí PTT & học liệu, bán trú và hoàn ngày nghỉ quý trước, xe buýt, phát sinh, đồng phục, nợ/thừa kỳ trước, số phải nộp, cảnh báo.
- `HP.ctx(cfg, coSo, ky)` dựng bối cảnh tính từ cài đặt của cơ sở.
- Chạy được cả ở trình duyệt (`window.HP`) và Node (`module.exports`). Nghĩa là **máy chủ cũng có thể gọi chính file này** để tính lại / kiểm tra số trước khi lưu, nếu IT muốn.
- Mọi quy ước tính phí có giải thích và ví dụ bằng số trong `docs/Quy_tac_...md`. **Không sửa engine.js nếu chưa có quyết định của nhà trường**, vì đây là phần quyết định số tiền thu phụ huynh.

## 3. Phần phụ thuộc vào nền tảng Claude (IT phải thay)

Toàn bộ chỉ nằm ở **2 chỗ** trong `web/app.js`:

| Chỗ | Dòng (xấp xỉ) | Đang dùng | Thay bằng |
|---|---|---|---|
| Kết nối kho dữ liệu | cuối file, khối "khởi động" | `db = await window.claude.use('db')` | API máy chủ trường + cơ sở dữ liệu |
| Tải file về máy (Excel, PDF) | khối "khởi động" và hàm `saveFile` | `dl = await window.claude.use('downloads')` → `dl.save({filename, data})` | Tải file thường của trình duyệt (thẻ `<a download>`) |
| Đăng nhập | — | Không có trong code; claude.ai tự lo | Đăng nhập của máy chủ trường (mục 6) |

App chỉ dùng các thao tác sau trên `db` (giống Firestore):

```js
db.doc('cfg/FLC').onSnapshot(cb, onErr)          // theo dõi 1 tài liệu
db.collection('cs/FLC/hs').onSnapshot(cb, onErr) // theo dõi cả 1 bảng
db.doc(path).get()                               // đọc 1 lần (chỉ dùng khi "sao chép cài đặt từ cơ sở khác")
db.doc(path).set(obj)                            // GHI ĐÈ toàn bộ tài liệu
db.doc(path).delete()
```

Hai hàm bọc trong app.js là `put(path, data)` và `del(path)` (đầu file); hàm `subscribe()` mở các theo dõi khi đổi cơ sở.

Ngoài ra trang còn tải thư viện từ Internet: phông Be Vietnam Pro (fonts.googleapis.com), SheetJS `xlsx 0.18.5` và `html2pdf.js 0.10.1` (cdnjs.cloudflare.com). Nên tải về đặt trên VPS để không phụ thuộc mạng ngoài.

## 4. Cách thay nhanh nhất: `claude-shim.example.js`

File mẫu này tạo ra một `window.claude` giả, gọi về API của máy chủ trường, nên **không phải sửa app.js**. Thêm 1 dòng vào `web/index.html`, trước `app.js`:

```html
<script src="engine.js"></script>
<script src="claude-shim.example.js"></script>
<script src="app.js"></script>
```

Máy chủ chỉ cần 4 đầu API (đã đăng nhập):

```
GET    /api/doc?path=<p>          -> {"data": {...}}   hoặc 404 nếu chưa có
PUT    /api/doc?path=<p>          body = JSON, ghi đè toàn bộ tài liệu
DELETE /api/doc?path=<p>
GET    /api/collection?path=<p>   -> [{"id": "...", "data": {...}}, ...]
```

Shim hỏi lại máy chủ mỗi 15 giây và ngay sau mỗi lần ghi (thay cho cập nhật tức thời của Claude). Đã chạy thử shim với một máy chủ giả; **chưa chạy với máy chủ thật**, IT cần kiểm lại. IT hoàn toàn có thể viết lại theo cách riêng (REST đầy đủ, WebSocket…), miễn giữ đúng hành vi trên.

## 5. Mô hình dữ liệu

Dữ liệu là các **tài liệu JSON** đặt theo đường dẫn. Mỗi cơ sở tách riêng hoàn toàn.

| Đường dẫn | Nội dung | Khóa (id) |
|---|---|---|
| `cfg/{coSo}` | Cài đặt của cơ sở: năm học, đơn giá (`coSo.{cs}.tienAn, dgNgay, pttMoi, hlMoi`), `PTT_Cu/HL_Cu/PTT_Thang/HL_Thang`, `chinhSach[]` (gói 3/6/12 tháng: % giảm, trần, số ưu đãi tối đa), `dmUuDai[]` (danh mục ưu đãi + số QĐ), `chuongTrinh[]`, `ngayLe[]`, `hangHoa[]` (đồng phục), phí trông muộn `TM*`, mã MISA `M_*`, làm tròn `LamTron` | 1 tài liệu / cơ sở |
| `cs/{coSo}/hs/{maHS}` | Hồ sơ + học phí từng bé: `ma, ten, lop, ngaySinh, nhapHoc, raTruong, trangThai` (Đang học / Bảo lưu / Nghỉ học), `blTu/blDen`, `hpGoc, ky` (kỳ đóng 1/3/6/12), `uuDai[]` (mã, %, từ–đến, số QĐ, ngày ký, người duyệt, ghi chú), `qdKhac[]`, trần riêng `capChung/nChung/capDB/nDB`, `hpCoDinh`, `xeBus`, số dư đầu kỳ `hpDenDau, soDuDau, soDuNote`, thông tin hóa đơn `maKH, tenKH, diaChi, sdt` | mã học sinh |
| `cs/{coSo}/kythu/{id}` | Kỳ thu: `ten, dau, cuoi, hanNop, truocTu/truocDen` (quý trước để hoàn bán trú), `trangThai` (nhap/chot), `daXuat{maHS:{tien,ngay,lan}}` (đã gửi biểu phí lần mấy, số bao nhiêu) | `K202701`… |
| `cs/{coSo}/kyhs/{kyId}__{maHS}` | **Biểu phí đã chốt** của 1 bé trong 1 kỳ (ảnh chụp cố định kết quả `billing`, kèm `noTruoc, ngayChot`). Sau khi chốt, sửa hồ sơ không làm đổi số kỳ này | |
| `cs/{coSo}/sothu/{id}` | Khoản đã thu: `ngay, ma, tien, hinhThuc, kyId` (`'DAU'` = trả nợ đầu kỳ), `note, nguon` | |
| `cs/{coSo}/tienan/{maHS}` | Sổ ăn: `months{'YYYY-MM': {cp, kp, note}}` (ngày nghỉ có phép / không phép) | mã học sinh |
| `cs/{coSo}/phatsinh/{kyId}__{maHS}` | Phát sinh trong kỳ: trông muộn, nộp muộn, điều chỉnh PTT/HL, hoàn khác… | |
| `cs/{coSo}/dongphuc/{id}` | Đồng phục đã giao: `ngay, ma, hh, ten, dvt, sl, gia, kyId` | |
| `cs/{coSo}/lichsu/{id}` | Ngày "đã đóng HP đến" chuyển từ file Excel cũ (`ma, den`) | |

Ngày lưu dạng chuỗi `YYYY-MM-DD`, tiền là số nguyên đồng.

**Gợi ý lưu trữ đơn giản nhất:** một bảng `tai_lieu(path PRIMARY KEY, co_so, bang, data JSON, cap_nhat_luc, cap_nhat_boi)` trên PostgreSQL/MySQL/SQLite. Không cần thiết kế lại thành nhiều bảng ngay; báo cáo vẫn truy vấn được trên cột JSON. Nên có thêm bảng **nhật ký** `nhat_ky(thoi_gian, nguoi, path, du_lieu_cu, du_lieu_moi)` ghi mỗi lần PUT/DELETE (xem mục 6).

## 6. Đăng nhập và phân quyền (gợi ý – nhà trường quyết định)

Mỗi người **một tài khoản riêng**, không dùng tài khoản chung (để biết ai sửa số tiền). Bắt buộc HTTPS.

| Vai trò | Cơ sở | Được làm |
|---|---|---|
| Chủ trường | Cả 3 | Mọi việc; riêng quyền sửa **Cài đặt** (`cfg/*`: biểu phí, danh mục ưu đãi, chính sách) và **xóa** |
| Kế toán | Cơ sở được giao | Ghi `cs/{coSo}/*` (hồ sơ, ưu đãi, kỳ thu, chốt kỳ, thu tiền, phát sinh); chỉ **xem** cài đặt |
| Quản lý cơ sở | Cơ sở của mình | **Xem** tất cả của cơ sở mình; chỉ ghi **sổ ăn** `cs/{coSo}/tienan/*` |

Kiểm tra quyền **phải làm ở máy chủ**, dựa vào `coSo` và `bang` trong `path`. Giao diện hiện chưa ẩn nút theo vai trò: khi máy chủ từ chối (403), app báo "Không lưu được: Không có quyền". Đủ dùng cho bản đầu.

Lưu ý quan trọng cho IT:

- **Cùng một tài liệu hồ sơ `hs` chứa cả thông tin bé lẫn học phí/ưu đãi**, nên phân quyền theo đường dẫn không chặn được "sửa tên thì được, sửa ưu đãi thì không". Cách gọn nhất là **bảng nhật ký** (ai, lúc nào, trước–sau) để chủ trường soát; nếu cần chặt hơn thì máy chủ so sánh các trường `hpGoc, uuDai, capChung, hpCoDinh…` trước khi cho kế toán ghi.
- **Ghi đè toàn bộ, người ghi sau thắng.** Hai người sửa cùng 1 bé trong vòng 15 giây thì bản lưu sau đè bản trước. Nếu cần, máy chủ có thể kiểm tra `cap_nhat_luc` (từ chối nếu tài liệu đã đổi kể từ lúc tải).
- Kỳ đã chốt (`kythu.trangThai = 'chot'`): nên cho máy chủ từ chối ghi/xóa `kyhs` của kỳ đó, trừ chủ trường.

## 7. Sao lưu

- Sao lưu **hằng ngày** toàn bộ cơ sở dữ liệu (ví dụ `pg_dump` / `mysqldump` lúc 23h), giữ ít nhất 30 bản gần nhất.
- Có **1 bản ngoài VPS** (ổ đám mây của trường hoặc máy khác), vì hỏng VPS là mất cả dữ liệu lẫn bản sao lưu.
- Mỗi quý thử **khôi phục** 1 lần vào máy thử để chắc bản sao lưu dùng được (trước kỳ khai thuế theo quý).
- Tệp sao lưu chứa thông tin học sinh: không đưa lên GitHub (đã chặn sẵn trong `.gitignore`).

## 8. Chuyển dữ liệu đang có sang hệ mới

Dữ liệu hiện nằm trong kho của nền tảng Claude, gắn với tài khoản nhà trường. Cách chuyển:

1. Nhà trường chọn **ngày chuyển**; từ ngày đó ngừng nhập liệu trên bản cũ (nếu không, hai nơi lệch nhau).
2. Nhờ Claude trong dự án xuất toàn bộ dữ liệu ra file JSON riêng cho từng cơ sở, dạng `{ "đường dẫn": {tài liệu}, ... }`, ví dụ:
   ```json
   { "cfg/FLC": { "NamHoc": "2026-2027", "...": "..." },
     "cs/FLC/hs/A01": { "ma": "A01", "ten": "...", "...": "..." } }
   ```
   File được giao **riêng cho IT** (không qua GitHub).
3. Nạp vào hệ mới, chọn một trong hai cách:
   - **Không cần viết code:** đặt file với tên `seed-FLC.json` (`seed-HK.json`, `seed-KM.json`) cạnh `index.html`, mở phần mềm khi cơ sở đó **chưa có cài đặt** → màn hình hiện nút **"Nạp dữ liệu ban đầu"** (hàm `seedOffer` trong app.js) → bấm, chờ xong. **Xóa file seed ngay sau đó.**
   - Hoặc IT viết script đọc từng cặp đường dẫn–tài liệu và chèn thẳng vào bảng `tai_lieu`.
4. Đối chiếu: số học sinh từng cơ sở, tổng phải nộp của kỳ đang mở và tổng công nợ trên hệ mới phải bằng bản cũ.

## 9. Việc còn mở về nghiệp vụ (không phải việc của IT)

- `docs/Bao_cao_kiem_nghiem_phan_mem_v2.md`, mục 3: các nghiệp vụ T1–T7 (quyết toán bảo lưu, nghỉ học, đặt cọc, danh sách đóng muộn tự động…) chưa có trong phần mềm.
- `docs/Quy_tac_...md`, Phần 3: các điểm nhà trường chưa chốt.
- Mọi thay đổi cách tính phí phải được nhà trường chốt và ghi vào file quy tắc trước, rồi mới sửa `engine.js` và chạy lại `tests/kiem-thu-engine.js`.
