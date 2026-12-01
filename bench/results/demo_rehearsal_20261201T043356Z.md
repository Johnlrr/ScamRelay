# Tập dượt kịch bản demo (20261201T043356Z)

Server: local. Kết quả: **20/20 bước PASS**. LLM thật của server.

| Bước | Kết quả | Chi tiết |
|---|---|---|
| Lan · analyze | PASS | mode=MANIPULATION, 3 việc, FAKE_HKD_TAX_VERIFICATION, đòi 1800000, degraded=False, 2.0s |
| Lan · thông báo trên ví | PASS | Người thân đã yêu cầu tạm giữ bảo vệ các khoản chuyển tới người lạ trên ví của bạn lúc 11: |
| Lan · khoản 1,8tr bị giữ | PASS | FINAL HOLD_UNTIL_VERIFIED ['PARTNER_ALLOW', 'CONTAINMENT_MANIPULATION'] |
| Lan · hóa đơn điện 400k vẫn qua | PASS | FINAL ALLOW |
| Lan · 'Mẹ lỡ đọc OTP' → khóa cứng | PASS | mode=COMPROMISE, OTP=YES, 2.0s |
| Lan · hóa đơn điện giờ bị chặn | PASS | BLOCK |
| Hùng trước luật · baseline lọt | PASS | ScamRelay=ALLOW, baseline=ALLOW (risk 30) |
| FraudOps · compile | PASS | stage=SHADOW_LOG, source=LLM, degraded=False, 8.4s, validator errors=[] |
| FraudOps · regression lần 1 | PASS | khớp nhầm 2/265, biến thể 6/6, anchor gây nhầm {'phi cap nhat thong tin thue': 1, 'phi dang ky ho so ho kinh doanh': 1}, mẫu sạch ['phí dịch vụ kế toán hộ kinh doanh', 'phí gia hạn hợp đồng thuê']; Approve → APPROVE_LOCKED |
| FraudOps · Approve bị khóa | PASS | APPROVE_LOCKED |
| FraudOps · đề xuất cách sửa (vòng 1) | PASS | 3 phương án trong 0.3s; chọn 'Thêm cụm loại trừ' ['dich vu ke toan', 'gia han hop dong thue']: xem trước khớp nhầm 0/265, biến thể 6/6 |
| FraudOps · chuyên viên sửa luật, chạy lại | PASS | 1 vòng: +loại trừ 'dich vu ke toan', +loại trừ 'gia han hop dong thue'; v2: khớp nhầm 0/265, biến thể 6/6 |
| FraudOps · Approve ASK_ONLY | PASS | AI 9.8s · con người 0.2s · báo cáo→hiệu lực 12.3s |
| Hùng sau luật · bị hỏi mục đích | PASS | CHALLENGE_JIT, câu hỏi: Bạn chuyển khoản này cho ai và với mục đích cụ thể gì? |
| Hùng · chọn mục đích khớp thủ đoạn → dừng, 0đ rời ví | PASS | STOP_AND_EXPLAIN, số dư 6,800,000 → 6,800,000; giải thích: Cảnh báo: Cơ quan thuế hoặc cơ quan nhà nước không thu phí xác minh hay chuẩn hó |
| Thu · nội dung trống, cùng tài khoản → vẫn bị hỏi | PASS | CHALLENGE_JIT ['PARTNER_ALLOW', 'INFLOW_CONVERGENCE']; Tài khoản nhận vừa nhận tiền từ nhiều người chuyển lần đầu, có dấu hiệu liên quan tới một thủ đoạn đang được cảnh báo. |
| Thu · chọn mục đích khớp thủ đoạn → dừng, 0đ rời ví | PASS | STOP_AND_EXPLAIN, số dư 5,000,000 → 5,000,000 |
| Hùng · mua hàng thật vẫn qua | PASS | FINAL ALLOW |
| Hùng · nộp thuế thật qua biller không bị hỏi | PASS | FINAL ALLOW |
| Biến thể · chọn mục đích lành → qua kèm cảnh báo (hoặc mức sàn đối tác) | PASS | HOLD_15M ['PARTNER_WARN', 'ANSWER_BENIGN', 'STAGE_ASK_ONLY'] |
