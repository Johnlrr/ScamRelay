# Tập dượt kịch bản demo (20261202T093558Z)

Server: https://scamrelay.onrender.com. Kết quả: **18/20 bước PASS**. LLM thật của server.

| Bước | Kết quả | Chi tiết |
|---|---|---|
| Lan · analyze | **FAIL** | mode=MANIPULATION, 3 việc, FAKE_HKD_TAX_VERIFICATION, đòi None, degraded=True, 0.9s |
| Lan · thông báo trên ví | PASS | Người thân đã yêu cầu tạm giữ bảo vệ các khoản chuyển tới người lạ trên ví của bạn lúc 16: |
| Lan · khoản 1,8tr bị giữ | PASS | FINAL HOLD_UNTIL_VERIFIED ['PARTNER_ALLOW', 'CONTAINMENT_MANIPULATION'] |
| Lan · hóa đơn điện 400k vẫn qua | PASS | FINAL ALLOW |
| Lan · 'Mẹ lỡ đọc OTP' → khóa cứng | PASS | mode=COMPROMISE, OTP=YES, 1.2s |
| Lan · hóa đơn điện giờ bị chặn | PASS | BLOCK |
| Hùng trước luật · baseline lọt | PASS | ScamRelay=ALLOW, baseline=ALLOW (risk 30) |
| FraudOps · compile | **FAIL** | stage=SHADOW_LOG, source=CACHED_FALLBACK, degraded=True, 1.3s, validator errors=[] |
| FraudOps · regression lần 1 | PASS | khớp nhầm 1/1265, biến thể 6/6, anchor gây nhầm {'phi xac minh ho kinh doanh': 1, 'phi cap nhat ho so ho kinh doanh': 1, 'chi phi xac minh thue ho kinh doanh': 1}, mẫu sạch ['phí dịch vụ kế toán hộ kinh doanh']; Approve → APPROVE_LOCKED |
| FraudOps · Approve bị khóa | PASS | APPROVE_LOCKED |
| FraudOps · đề xuất cách sửa (vòng 1) | PASS | 3 phương án trong 10.6s; chọn 'Thêm cụm loại trừ' ['dich vu ke toan']: xem trước khớp nhầm 0/1265, biến thể 6/6 |
| FraudOps · chuyên viên sửa luật, chạy lại | PASS | 1 vòng: +loại trừ 'dich vu ke toan'; v2: khớp nhầm 0/1265, biến thể 6/6 |
| FraudOps · Approve ASK_ONLY | PASS | AI 15.6s · con người 5.2s · báo cáo→hiệu lực 25.4s |
| Hùng sau luật · bị hỏi mục đích | PASS | CHALLENGE_JIT, câu hỏi: Khoản chuyển tiền này nhằm phục vụ cho mục đích nào sau đây của bạn? |
| Hùng · chọn mục đích khớp thủ đoạn → dừng, 0đ rời ví | PASS | STOP_AND_EXPLAIN, số dư 6,800,000 → 6,800,000; giải thích: Cảnh báo: Cơ quan thuế hoặc cơ quan nhà nước không yêu cầu người dân chuyển khoả |
| Thu · nội dung trống, cùng tài khoản → vẫn bị hỏi | PASS | CHALLENGE_JIT ['PARTNER_ALLOW', 'INFLOW_CONVERGENCE']; Tài khoản nhận vừa nhận tiền từ nhiều người chuyển lần đầu, có dấu hiệu liên quan tới một thủ đoạn đang được cảnh báo. |
| Thu · chọn mục đích khớp thủ đoạn → dừng, 0đ rời ví | PASS | STOP_AND_EXPLAIN, số dư 5,000,000 → 5,000,000 |
| Hùng · mua hàng thật vẫn qua | PASS | FINAL ALLOW |
| Hùng · nộp thuế thật qua biller không bị hỏi | PASS | FINAL ALLOW |
| Biến thể · chọn mục đích lành → qua kèm cảnh báo (hoặc mức sàn đối tác) | PASS | HOLD_15M ['PARTNER_WARN', 'ANSWER_BENIGN', 'STAGE_ASK_ONLY'] |
