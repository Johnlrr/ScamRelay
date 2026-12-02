# Tập dượt kịch bản demo (20261202T040455Z)

Server: https://scamrelay.onrender.com. Kết quả: **16/17 bước PASS**. LLM thật của server.

| Bước | Kết quả | Chi tiết |
|---|---|---|
| Lan · analyze | PASS | mode=MANIPULATION, 3 việc, FAKE_HKD_TAX_VERIFICATION, đòi 1800000, degraded=False, 1.8s |
| Lan · thông báo trên ví | PASS | Người thân đã yêu cầu tạm giữ bảo vệ các khoản chuyển tới người lạ trên ví của bạn lúc 11: |
| Lan · khoản 1,8tr bị giữ | PASS | FINAL HOLD_UNTIL_VERIFIED ['PARTNER_ALLOW', 'CONTAINMENT_MANIPULATION'] |
| Lan · hóa đơn điện 400k vẫn qua | PASS | FINAL ALLOW |
| Lan · 'Mẹ lỡ đọc OTP' → khóa cứng | PASS | mode=COMPROMISE, OTP=YES, 2.0s |
| Lan · hóa đơn điện giờ bị chặn | PASS | BLOCK |
| Hùng trước luật · baseline lọt | PASS | ScamRelay=ALLOW, baseline=ALLOW (risk 30) |
| FraudOps · compile | PASS | stage=SHADOW_LOG, source=LLM, degraded=False, 3.3s, validator errors=[] |
| FraudOps · regression lần 1 | PASS | khớp nhầm 1/1265, biến thể 4/6, anchor gây nhầm {'chuyen tien nop phi thue': 1}, mẫu sạch ['đóng học phí lớp kế toán thuế']; Approve → APPROVE_LOCKED |
| FraudOps · Approve bị khóa | PASS | APPROVE_LOCKED |
| FraudOps · đề xuất cách sửa (vòng 1) | PASS | 2 phương án trong 4.1s; chọn 'Thêm cụm loại trừ' ['hoc phi lop ke toan']: xem trước khớp nhầm 0/1265, biến thể 4/6 |
| FraudOps · chuyên viên sửa luật, chạy lại | PASS | 1 vòng: +loại trừ 'hoc phi lop ke toan'; v2: khớp nhầm 0/1265, biến thể 4/6 |
| FraudOps · Approve ASK_ONLY | PASS | AI 11.3s · con người 2.5s · báo cáo→hiệu lực 19.2s |
| Hùng sau luật · bị hỏi mục đích | **FAIL** | FINAL, câu hỏi: - |
| Hùng · mua hàng thật vẫn qua | PASS | FINAL ALLOW |
| Hùng · nộp thuế thật qua biller không bị hỏi | PASS | FINAL HOLD_15M |
| Biến thể · chọn mục đích lành → qua kèm cảnh báo (hoặc mức sàn đối tác) | PASS | HOLD_15M ['PARTNER_WARN', 'ANSWER_BENIGN', 'STAGE_ASK_ONLY'] |
