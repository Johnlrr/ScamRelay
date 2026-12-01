# Tập dượt kịch bản demo (20261201T131940Z)

Server: https://scamrelay.onrender.com. Kết quả: **21/21 bước PASS**. LLM thật của server.

| Bước | Kết quả | Chi tiết |
|---|---|---|
| Lan · analyze | PASS | mode=MANIPULATION, 3 việc, FAKE_HKD_TAX_VERIFICATION, đòi 1800000, degraded=False, 1.8s |
| Lan · thông báo trên ví | PASS | Người thân đã yêu cầu tạm giữ bảo vệ các khoản chuyển tới người lạ trên ví của bạn lúc 20: |
| Lan · khoản 1,8tr bị giữ | PASS | FINAL HOLD_UNTIL_VERIFIED ['PARTNER_ALLOW', 'CONTAINMENT_MANIPULATION'] |
| Lan · hóa đơn điện 400k vẫn qua | PASS | FINAL ALLOW |
| Lan · 'Mẹ lỡ đọc OTP' → khóa cứng | PASS | mode=COMPROMISE, OTP=YES, 2.1s |
| Lan · hóa đơn điện giờ bị chặn | PASS | BLOCK |
| Hùng trước luật · baseline lọt | PASS | ScamRelay=ALLOW, baseline=ALLOW (risk 30) |
| FraudOps · compile | PASS | stage=SHADOW_LOG, source=LLM, degraded=False, 3.8s, validator errors=[] |
| FraudOps · regression lần 1 | PASS | khớp nhầm 5/265, biến thể 6/6, anchor gây nhầm {'phi xu ly ho so thue': 2, 'phi ho so dang ky kinh doanh': 2, 'phi cap nhat thong tin thue': 1, 'phi xac minh ho kinh doanh': 1, 'nop phi chuan hoa ma so thue': 1, 'thanh toan phi xac thuc thue': 1}, mẫu sạch ['phí dịch vụ kế toán hộ kinh doanh', 'phí gia hạn hợp đồng thuê', 'phí đăng ký mã vạch sản phẩm', 'đóng học phí lớp kế toán thuế', 'thanh toan don trung']; Approve → APPROVE_LOCKED |
| FraudOps · Approve bị khóa | PASS | APPROVE_LOCKED |
| FraudOps · đề xuất cách sửa (vòng 1) | PASS | 2 phương án trong 1.8s; chọn 'Thêm cụm loại trừ' ['dich vu ke toan', 'gia han hop dong thue', 'ma vach san pham', 'hoc phi lop ke toan']: xem trước khớp nhầm 1/265, biến thể 6/6 |
| FraudOps · đề xuất cách sửa (vòng 2) | PASS | 1 phương án trong 0.8s; chọn 'Bỏ câu mẫu gây nhầm nhiều nhất' ['thanh toan phi xac thuc thue']: xem trước khớp nhầm 0/265, biến thể 5/6 |
| FraudOps · chuyên viên sửa luật, chạy lại | PASS | 2 vòng: +loại trừ 'dich vu ke toan', +loại trừ 'gia han hop dong thue', +loại trừ 'ma vach san pham', +loại trừ 'hoc phi lop ke toan', -câu mẫu 'thanh toan phi xac thuc thue'; v3: khớp nhầm 0/265, biến thể 5/6 |
| FraudOps · Approve ASK_ONLY | PASS | AI 7.5s · con người 2.9s · báo cáo→hiệu lực 14.8s |
| Hùng sau luật · bị hỏi mục đích | PASS | CHALLENGE_JIT, câu hỏi: Bạn chuyển khoản này cho mục đích cụ thể nào dưới đây? |
| Hùng · chọn mục đích khớp thủ đoạn → dừng, 0đ rời ví | PASS | STOP_AND_EXPLAIN, số dư 6,800,000 → 6,800,000; giải thích: Cảnh báo: Đây là dấu hiệu của thủ đoạn giả danh cán bộ thuế yêu cầu nộp phí. Cơ  |
| Thu · nội dung trống, cùng tài khoản → vẫn bị hỏi | PASS | CHALLENGE_JIT ['PARTNER_ALLOW', 'INFLOW_CONVERGENCE']; Tài khoản nhận vừa nhận tiền từ nhiều người chuyển lần đầu, có dấu hiệu liên quan tới một thủ đoạn đang được cảnh báo. |
| Thu · chọn mục đích khớp thủ đoạn → dừng, 0đ rời ví | PASS | STOP_AND_EXPLAIN, số dư 5,000,000 → 5,000,000 |
| Hùng · mua hàng thật vẫn qua | PASS | FINAL ALLOW |
| Hùng · nộp thuế thật qua biller không bị hỏi | PASS | FINAL ALLOW |
| Biến thể · chọn mục đích lành → qua kèm cảnh báo (hoặc mức sàn đối tác) | PASS | HOLD_15M ['PARTNER_WARN', 'ANSWER_BENIGN', 'STAGE_ASK_ONLY'] |
