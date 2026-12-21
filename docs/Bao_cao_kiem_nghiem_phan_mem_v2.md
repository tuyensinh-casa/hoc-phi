# BÁO CÁO KIỂM NGHIỆM PHẦN MỀM HỌC PHÍ v2 – đối chiếu quy định 2026-2027

*21/12/2026. Đối chiếu với "Tong_hop_quy_dinh_hoc_phi_2026-2027.md" (đã duyệt 21/12).*
*Cách làm: chạy bộ máy tính của phần mềm (engine.js) với 18 tình huống giả lập cho HK, KM (FLC giống HK) và đọc mã các màn hình Kỳ thu, Biểu phí, MISA, Công nợ. **Chưa** bấm thử trên giao diện bằng dữ liệu thật. Kịch bản chạy lại được: kiem-thu-engine.js.*

## 1. TÓM TẮT
- **Đúng (11/18 tình huống):** ưu đãi lũy tiến + chọn 2 cao nhất + trần; ACE cùng gói 12T cho cả 2 bé; KM 12T + ACE; tháng đầu theo ngày có ưu đãi; PTT/HL nhập học tháng 7 thu cả năm; PTT/HL HS cũ (4,5tr / 3tr / 4,5tr); bán trú thu đủ quý, hoàn ngày có phép quý trước; năm cuối rút kỳ; xe buýt 3tr × tháng; voucher trừ thẳng không tính vào 2 UĐ.
- **Sai tiền: 5 lỗi.** **Thiếu nghiệp vụ: 7 mục.** **Hóa đơn/MISA: 2 điểm cần kế toán xác nhận.**

## 2. LỖI TÍNH SAI TIỀN (ưu tiên sửa)

| # | Lỗi | Tình huống thử | Phần mềm ra | Đúng phải là | Mức độ |
|---|---|---|---|---|---|
| L1 | **Học liệu giữa năm ở KM tính theo đơn giá PTT** (dùng chung một ô "PTT và học liệu đ/tháng"). | KM nhập học 15/01/2027 | HL 6 × 340.000 = 2.040.000 | 6 × 420.000 = **2.520.000** (thu thiếu 480.000đ/bé) | Cao – KM |
| L2 | **Tiền tháng đầu theo ngày vượt HP 1 tháng** (A3). | HK nhập học 02/03/2027 | 22 × 480.000 = 10.560.000 | **10.500.000** (thu thừa 60.000đ) | Trung bình |
| L3 | **Nhập học ngày học đầu tiên của tháng vẫn tính theo ngày** khi ngày 1 là T7/CN (A4). | HK nhập học T2 03/05/2027 | 21 × 480.000 = 10.080.000 | Tròn tháng **10.500.000** (thu thiếu 420.000đ) | Trung bình |
| L4 | **Hoàn ngày lễ bán trú cả trong thời gian bé bảo lưu.** Phần mềm hoàn mọi ngày lễ của quý trước nếu bé *hiện* đang học. | Bé bảo lưu T2–T3/2027, quay lại Q2 | Hoàn 6 ngày lễ = 510.000 (gồm 5 ngày Tết lúc đang bảo lưu) | Chỉ hoàn 1/1 = **85.000** (hoàn thừa 425.000đ) | Trung bình |
| L5 | **Ngược lại: bé đã nghỉ học / ra trường thì không được hoàn ngày lễ quý cuối** (chỉ hoàn ngày có phép). | Bé nghỉ học sau quý có ngày lễ | Hoàn lễ = 0 | Hoàn số ngày lễ của quý cuối | Trung bình |

## 3. THIẾU NGHIỆP VỤ (phần mềm chưa có, kế toán đang phải làm tay)

| # | Nghiệp vụ theo quy định | Hiện trạng | Đề xuất |
|---|---|---|---|
| T1 | **Bảo lưu (A11):** dời HP đã đóng sang sau; phí bảo lưu 3tr/tháng, hoàn khi quay lại; miễn nếu HP đã đóng dư nhiều hơn số tháng bảo lưu. | Chỉ có trạng thái "Bảo lưu" để ngừng tính. Ngày "đã đóng HP đến" **không tự dời**: bé đóng đến 30/6, bảo lưu T2–T3, quay lại thì phần mềm vẫn coi là đóng đến 30/6 (mất 2 tháng của PH). Không có phí bảo lưu. | Thêm "Đợt bảo lưu (từ–đến)": tự dời ngày đóng đến, tự tính/miễn phí bảo lưu, tự hoàn khi quay lại. |
| T2 | **Nghỉ học & hoàn HP (A9, A10):** báo trước 1 tháng → hoàn 100% các tháng tròn còn lại theo giá sau ưu đãi. | Không tính. Phải tự nhập ô "Hoàn khác". | Thêm nút "Quyết toán nghỉ học": nhập ngày nhận đơn → tự tính tháng được hoàn, bán trú còn lại, đặt cọc; cho sửa tay có lý do. |
| T3 | **Nghỉ ốm dài ngày:** miễn 70% HP thời gian nghỉ. | Không có. | Đưa vào cùng màn hình T2 (loại "Ốm dài ngày"), hoặc nhập tay qua "Hoàn khác" (đủ dùng nếu ít ca). |
| T4 | **Đặt cọc & ghi danh:** thu, giữ, hoàn tháng cuối (≥1 năm, báo trước 30 ngày), mất cọc, trừ phạt vào cọc. | Không theo dõi. | Thêm cột "Đã đặt cọc / ngày / trạng thái" ở hồ sơ HS, gắn vào quyết toán nghỉ học. |
| T5 | **Danh sách đóng muộn (A16):** tự liệt kê bé nộp sau hạn + số ngày thực tế; kế toán sửa được kèm lý do. | Phải tự đếm và nhập số ngày nộp muộn. | Tự tính từ ngày nộp ở Sổ thu và hạn nộp của kỳ; thêm cột "Số ngày áp dụng" + "Lý do điều chỉnh". |
| T6 | **Quyết định riêng đè quy định** (giữ chân PH, hoàn 1 phần cọc/PTT…). | Có ô điều chỉnh PTT/HL/hoàn/phí khác, nhưng ô PTT/HL **không có lý do**, và **không ghi người duyệt / số QĐ**. | Mọi khoản điều chỉnh tay bắt buộc ghi: lý do + số QĐ/người duyệt; có báo cáo "Các điều chỉnh trong kỳ" để chị/anh soát. |
| T7 | **Xe buýt giảm 30% cho bé thứ 2, 3.** | Phải tự nhập mức đã giảm ở từng bé. | Chấp nhận nhập tay (ít ca) – không cần sửa ngay. |

## 4. HÓA ĐƠN / MISA – cần kế toán xác nhận (tôi không khẳng định)
- **H1. Voucher và hoàn HP không xuất hiện trên file MISA.** Biểu phí: PH nộp số đã trừ voucher; file MISA vẫn xuất hóa đơn đủ giá. Cần chốt: voucher/hoàn ghi giảm doanh thu trên hóa đơn, hay chỉ trừ ở khâu thu tiền.
- **H2. Bán trú trên MISA = ngày thu quý này − ngày hoàn quý trước.** Với bé nghỉ học (không thu quý mới, chỉ hoàn), số lượng sẽ **âm** → MISA không nhận. Cần cách xử lý riêng (hóa đơn điều chỉnh giảm).

## 5. CÒN MỞ ẢNH HƯỞNG KẾT QUẢ KIỂM THỬ
- **Gói 6T có còn trần 10% không?** Phần mềm hiện chặn 10%: bé 6T cư dân + bé thứ 2 = **9.450.000đ/tháng**. Nếu bỏ trần (theo ví dụ chị/anh nêu) = **8.978.000đ**. Chỉ cần sửa 1 ô trong Cài đặt → Chính sách, không cần sửa phần mềm.
- **Điều kiện "ACE cùng đóng gói"**: phần mềm không kiểm tra 2 bé có thật sự cùng đóng gói 6T/12T không. Kế toán phải tự gắn đúng. Nếu một bé đổi về đóng quý mà quên gỡ, phần mềm **tự bỏ** ưu đãi đó (vì gắn theo kỳ đóng), nên không sai tiền. Rủi ro thấp.

## 6. ĐỀ XUẤT THỨ TỰ SỬA
1. **L1–L5** (sai tiền, sửa nhỏ, khoảng nửa ngày).
2. **T1 Bảo lưu + T2 Quyết toán nghỉ học + T4 Đặt cọc** (gộp một màn hình "Biến động học sinh").
3. **T5, T6** (danh sách nộp muộn, nhật ký điều chỉnh).
4. H1, H2 sau khi kế toán trả lời.

---
## 7. ĐÃ SỬA 21/12/2026 (phiên bản "Sửa 5 lỗi tính tiền")
| # | Sửa | Kiểm lại |
|---|---|---|
| L1 | Thêm ô **Cài đặt → Loại phí → "Nhập học từ tháng 8: học liệu (đ/tháng)"** riêng với PTT. **KM cần nhập 420.000** (để trống = bằng PTT như cũ). Áp dụng cả file MISA. | KM nhập 15/01/2027: HL = 2.520.000 ✓ |
| L2 | Tiền tháng đầu theo ngày ≥ HP 1 tháng → tính tròn tháng. | HK nhập 02/03/2027: 10.500.000 ✓ |
| L3 | Nhập học vào ngày học đầu tiên của tháng (bỏ qua T7, CN, ngày lễ) → tròn tháng. | 03/05/2027 → tròn tháng ✓; 04/01/2027 (1/1 lễ) → tròn tháng ✓; 05/01 → 19 ngày ✓ |
| L4 | Hồ sơ HS thêm **"Bảo lưu từ / đến"**: không hoàn ngày lễ và không thu bán trú trong thời gian bảo lưu. Cảnh báo nếu trạng thái Bảo lưu mà chưa nhập ngày. | Bảo lưu T2–T3: hoàn lễ 85.000 ✓ |
| L5 | Bé Nghỉ học có nhập ngày nghỉ (ô "Ngày ra trường / ngày nghỉ học") → hoàn ngày lễ quý cuối, chỉ một lần. Chưa nhập ngày → cảnh báo. | Nghỉ 15/3/2027: hoàn 510.000 ở Q2 ✓; nghỉ từ 2026: không hoàn lại ✓ |

Lưu ý: kỳ thu **đã chốt** giữ nguyên số cũ; sửa chỉ áp dụng cho kỳ nháp. HP đã đóng của bé bảo lưu vẫn **chưa tự dời** (thuộc mục T1, làm sau).
