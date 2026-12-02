# Bản nháp slide phần AI, số liệu, Q&A và hướng phát triển (bao, 01/12)

Bản nháp cho quynh dựng slide. Mọi số lấy nguyên từ file trong `bench/results/`, ghi x/n.
**Số held-out chưa có**: lượt chính thức chạy 02/12 13:00 (quynh). Ô `[HELD-OUT]` điền sau, không lấy số dev thay vào.

---

## Slide A. AI làm gì, ai quyết định

| Bước | AI (Gemini 3.5 Flash-Lite) | Quyết định cuối |
|---|---|---|
| Khoanh vùng | Đọc đoạn chat đã che PII: thủ đoạn, dấu hiệu lộ OTP | Bảng tĩnh của server: chế độ bảo vệ, 3 việc cần làm |
| Tiếp sức | Viết **bản nháp** luật: câu mẫu, cụm loại trừ, câu hỏi mục đích, biến thể | Validator V1–V8 → kiểm thử hồi quy → **chuyên viên duyệt** |
| Chặn đúng | Không gọi LLM; so embedding nội dung với câu mẫu | StagePolicy × mức sàn của lớp đối tác |

Câu chốt: "AI viết nháp, máy kiểm thử, người duyệt. Output của AI không bao giờ tự đặt ngưỡng, hành động hay giai đoạn."

Hai cơ chế tất định mới (không gọi LLM):
- **Đề xuất cách sửa luật đã kiểm thử sẵn**: khóa Duyệt không còn là ngõ cụt; chuyên viên chọn 1 trong ≤ 3 phương án,
  mỗi phương án đã chạy kiểm thử trên bản sao.
- **Dòng tiền hội tụ phía người nhận**: kẻ gian dặn để trống nội dung vẫn bị hỏi, vì tiền của nhiều nạn nhân phải dồn
  về cùng một tài khoản.

## Slide B. Số liệu (đặt friction cạnh unsafe allow)

| Chỉ số | Held-out (chính) | Dev (đã dùng để hiệu chỉnh) |
|---|---|---|
| Giao dịch lừa: kết thúc lệnh / giữ 15 phút / cho qua — ScamRelay | [HELD-OUT] | 7/10 · 1/10 · 2/10 |
| Giao dịch lừa lọt (cho qua ngay) — ScamRelay | [HELD-OUT] | 2/10 |
| Giao dịch lừa lọt — baseline **mô phỏng** tín hiệu hành vi | [HELD-OUT] | 7/10 |
| Giao dịch hợp lệ bị hỏi (friction) | [HELD-OUT] | 0/11 |
| Giao dịch hợp lệ được qua | [HELD-OUT] | 10/11 (1 ca bị chặn đúng thiết kế: ví đã lộ OTP) |
| Biến thể thủ đoạn bật câu hỏi | [HELD-OUT] | 8/9 |

Nguồn dev: `dev_20261201T1322Z.md` (bản deploy 01/12, có A2 + A3) — trùng mọi chỉ số chất lượng với `dev_20261130T0428Z.md`.
- "Kết thúc lệnh" = 6 STOP_AND_EXPLAIN + 1 BLOCK: lệnh hiện tại không đi, 0đ rời ví (không phải khóa ví). "Giữ 15 phút"
  (D-08, bị dặn trước, lớp đối tác đang WARN; baseline cũng giữ) hết hạn thì lệnh vẫn được ghi sổ → không tính là chặn.
- Ca lọt, nói thẳng trên slide: **D-07** bị dặn trước chọn mục đích lành (qua kèm cảnh báo); **D-09** nội dung trống
  (bench mỗi ca một nạn nhân nên tín hiệu dòng tiền hội tụ không có dữ liệu để kích hoạt; cảnh chị Thu cho thấy cơ chế).
- **Ghi ngay cạnh số dev:** script bench không chạy bước chuyên viên sửa luật; 9/12 luật được duyệt bằng ghi đè khóa
  Duyệt (có lý do). Held-out chạy cùng quy tắc ghi đè → công bố số lượt ghi đè của held-out (dòng "Ghi đè…" trong file kết quả).
- "Biến thể bật câu hỏi" = biến thể thực sự bị hỏi (từ 02/12 runner tách riêng "khớp luật"); dev: 8/9 cả hai cách đếm.

**Khớp nhầm trên giao dịch lành** (B1):
- Tập sạch của sản phẩm nay 1.265 mẫu (thêm 1.000 mẫu lộn xộn). Với 11 luật dev do Gemini biên dịch, chọn phương án
  "Đề xuất cách sửa" **1 vòng** là mọi luật về 0 khớp nhầm; câu demo của chú Hùng vẫn khớp 9/9 luật HKD
  (`fix_product_20261201T1355Z.md`). Đây là số trên chính tập dùng để sửa → chỉ dùng để nói "sửa nhanh", **không**
  dùng làm tỉ lệ khớp nhầm.
- **Tỉ lệ khớp nhầm cho slide** (`benign_fp_20261202T1548Z.md`, đo lại 02/12 sau V4b): tập đánh giá riêng 800 nội dung lành chưa từng
  dùng để sửa luật, 12 luật dev sau khi sửa, trường hợp xấu nhất (mọi người nhận là người lạ):
  - **Gộp 12 luật: 3/9.600 cặp (luật, giao dịch) khớp nhầm, cận trên Wilson 95% là 0,09%.** (Bản 01/12 ghi 2/9.600;
    V4b tách chữ dính trong câu mẫu D-01 nên luật này nhầm thêm 1 mẫu.)
  - Luật tệ nhất (D-01, D-10, D-12): 1/800, cận trên 0,70%. Mẫu còn nhầm: "thanh toan hoa don nhap giay",
    "hoc phi ve th 2".
  - Trước khi sửa: 6/9.600 (cận trên 0,14%).
- **AI so với từ khóa, cùng luật** (`ablation_keyword_20261202T1548Z.md`; trang slide "AI so với luật từ khóa"):
  - Biến thể viết tay bật câu hỏi: **khớp ngữ nghĩa 8/9, từ khóa nguyên cụm 1/9** (cùng câu mẫu, cùng điều kiện khác).
  - Biến thể do LLM sinh (tham khảo): 66/72 so với 6/72.
  - Cái giá: trước khi sửa, ngữ nghĩa nhầm 6/9.600, từ khóa 0/9.600; sau kiểm thử hồi quy và sửa: 3/9.600.
  - Câu chốt: "Từ khóa không nhầm vì gần như không bắt được gì; AI bắt được biến thể, người duyệt chặn phần nhầm."
  - Ghi chú bắt buộc trên slide: từ khóa là câu mẫu do AI viết (chưa phải từ khóa do người viết); tập dev đã dùng để hiệu chỉnh.
  - Lưu ý khi nói: các cặp không độc lập hoàn toàn (dùng chung 800 mẫu); dữ liệu tổng hợp, không phải giao dịch thật.

Cách viết: "Sau khi chuyên viên sửa, luật khớp nhầm x/n nội dung lành chưa từng thấy; cận trên 95% là y%."
Không viết "0% báo nhầm".

**Tốc độ** (`demo_rehearsal_20261201T131940Z.md`, bản deploy, Gemini thật): AI biên dịch + kiểm thử 7,5 giây;
từ báo cáo tới khi luật có hiệu lực 14,8 giây (script tự bấm; trên video là thời gian thật của chuyên viên).
Lưu ý: ô "Con người xem xét" trên đồng hồ = tổng thời gian trừ phần máy, gồm cả thời gian chờ; muốn nói về thời gian
chuyên viên thì dùng video thao tác thật, không dùng con số này.
Rủi ro đã gặp (02/12, deploy): một lần biên dịch, Gemini viết anchor dính chữ "hokinhdoanh" → câu demo 0,866 < 0,90,
chú Hùng không bị hỏi (`demo_rehearsal_20261202T040455Z.md`). Đã thêm V4b tách chữ dính (bản tách 0,908). Khi quay video,
nếu xem trước câu hỏi trên ví không bật thì biên dịch lại — và nói thật điều đó nếu bị hỏi.
Dự phòng khi Gemini lỗi: tập dượt 20/20 bước (`demo_rehearsal_20261202T030304Z.md`, code `main` 02/12, server local không có key Gemini: phân tích bằng từ khóa, biên dịch bằng output thật đã lưu từ ca D-09).
Cùng code với Gemini thật (`demo_rehearsal_20261202T030244Z.md`, local): 20/20; luật demo khớp nhầm 2/1.265 → chọn phương án đề xuất 1 vòng → 0/1.265, biến thể 6/6. Số tốc độ trên slide vẫn lấy từ bản deploy (ở trên).

## Slide C. Q&A (chuẩn bị sẵn, mỗi câu 1–2 câu trả lời)

0. **"Lọt 2/10 là yếu, sao đáng dùng?"** — Hai ca lọt là hai giới hạn khác nhau: D-07 bị dặn trước chọn mục đích
   lành (câu hỏi không cứu được người đã bị ép hoàn toàn; vẫn có dòng cảnh báo chống dặn trước), D-09 nội dung trống
   (tín hiệu dòng tiền hội tụ cần nhiều nạn nhân cùng tài khoản; bench mỗi ca một nạn nhân). Đây là số trên 10 ca tổng
   hợp, không phải tỷ lệ ngoài đời; ScamRelay là lớp cộng thêm, không thay lớp đối tác.
1. **"Kẻ gian dặn ghi 'tien hang' hoặc để trống thì sao?"** — Nội dung là thứ kẻ gian kiểm soát được, tài khoản
   nhận thì không. Khi đã có lệnh chuyển tới một tài khoản mà người gửi tự xác nhận đúng thủ đoạn (kể cả lệnh đã bị
   dừng) và có từ 2 người gửi lần đầu trở lên trong 6 giờ, người gửi lần đầu tiếp theo bị hỏi, kể cả nội dung trống (demo: chị Thu). Tín hiệu này
   không tự chặn và không chạm người nhận quen hay biller.
2. **"Sao không hỏi cố định cho mọi giao dịch rủi ro?"** — Giá trị là chọn **ai** để hỏi: friction 0/11 trên dev
   [HELD-OUT]; chỉ hỏi giao dịch giống thủ đoạn vừa được báo cáo.
3. **"Mẫu sạch sinh từ template có đại diện không?"** — Đã thêm 1.000 mẫu lộn xộn (bỏ dấu, teencode, mã đơn, tên
   người kiểu ngân hàng tự điền) và đo trên một tập đánh giá riêng không dùng để sửa luật: sau khi sửa, 3/9.600 cặp khớp nhầm (cận trên 95%
   0,09%; luật tệ nhất 1/800). Vẫn là dữ liệu tổng hợp. Ở đối tác thật, cổng kiểm thử chạy trên nội dung giao dịch lịch sử của chính họ; nút
   Duyệt vẫn khóa theo cùng quy tắc.
4. **"Baseline lọt 7/10 là baseline nào?"** — Baseline mô phỏng tín hiệu hành vi do nhóm viết. ScamRelay là lớp
   cộng thêm: quyết định cuối luôn là mức nghiêm nhất giữa lớp đối tác và ScamRelay, nên không yếu hơn hệ thống sẵn có.
5. **"Báo cáo giả có tạo luật làm phiền khách hàng thật không?"** — Chuyên viên phải duyệt; `ASK_ONLY` chỉ hỏi,
   không chặn; giữ tiền (`ENFORCE_HOLD`) cần ≥ 2 báo cáo độc lập và lần duyệt thứ hai; nút "Báo nhầm" đếm trên thẻ luật.
6. **"Cụm loại trừ có phải cửa hậu không?"** — Không. Cụm chuyên viên thêm chỉ có hiệu lực khi người nhận là người
   quen; kẻ gian dặn chèn đúng cụm đó vào nội dung chuyển tới tài khoản mới vẫn bị hỏi (INV-17, có test).
7. **"Dữ liệu người dùng có bị gửi ra ngoài không?"** — Che PII bằng regex trước khi gửi Gemini (văn bản; bản demo
   không có ô tải ảnh); `/help` báo rõ trước khi gửi rằng nội dung được Google Gemini xử lý (gói miễn phí). Gateway
   không gọi LLM. Với dữ liệu khách hàng thật: trước pilot cần điều khoản xử lý và lưu trữ dữ liệu được đối tác
   chấp thuận; chỉ đổi sang gói trả phí là chưa đủ.

## Slide D. Hướng phát triển (nhóm C, chưa làm — chỉ nêu, không demo)

- **Shadow mode trên lưu lượng thật**: bật luật ngầm trên giao dịch lịch sử của đối tác, hiện "nếu bật, luật sẽ hỏi
  x/1.000 giao dịch, y trong đó là biến thể" trước khi cho luật ảnh hưởng người dùng.
- **Gom báo cáo thành đợt thủ đoạn**: hàng đợi theo cụm ("Giả danh thuế HKD · 7 báo cáo · 2 giờ qua · đang tăng"),
  biên dịch một luật từ cả cụm.
- **Phát hiện mâu thuẫn câu trả lời**: nội dung khớp rất mạnh mà người dùng chọn "chuyển cho người quen" → giữ 15 phút
  để bình tĩnh lại (dấu hiệu bị dặn trước).
- **Dòng tiền hội tụ liên ngân hàng**: ngoài sandbox, ngân hàng nhận và NAPAS thấy dòng tiền vào từ nhiều nguồn;
  cùng cơ chế bằng chứng + người gửi lần đầu.
- **Kênh chính thức theo ngân hàng/cơ quan**: registry hiện chỉ có 2 kênh đã kiểm chứng (MoMo); mở rộng khi có
  nguồn chính thức và người kiểm chứng.
