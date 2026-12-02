# Tập dượt kịch bản demo (20261202T170601Z)

Server: https://scamrelay-1.onrender.com. Kết quả: **11/12 bước PASS**. LLM thật của server.

| Bước | Kết quả | Chi tiết |
|---|---|---|
| Lan · analyze | PASS | mode=MANIPULATION, 3 việc, FAKE_HKD_TAX_VERIFICATION, đòi 1800000, degraded=False, 6.5s |
| Lan · thông báo trên ví | PASS | Người thân đã yêu cầu tạm giữ bảo vệ các khoản chuyển tới người lạ trên ví của bạn lúc 00: |
| Lan · khoản 1,8tr bị giữ | PASS | FINAL HOLD_UNTIL_VERIFIED ['PARTNER_ALLOW', 'CONTAINMENT_MANIPULATION'] |
| Lan · hóa đơn điện 400k vẫn qua | PASS | FINAL ALLOW |
| Lan · 'Mẹ lỡ đọc OTP' → khóa cứng | PASS | mode=COMPROMISE, OTP=YES, 9.0s |
| Lan · hóa đơn điện giờ bị chặn | PASS | BLOCK |
| Hùng trước luật · baseline lọt | PASS | ScamRelay=ALLOW, baseline=ALLOW (risk 30) |
| FraudOps · compile | PASS | stage=SHADOW_LOG, source=LLM, degraded=False, 11.9s, validator errors=[] |
| FraudOps · regression lần 1 | PASS | khớp nhầm 2/1265, biến thể 5/6, anchor gây nhầm {'phi cap nhat thue': 1, 'phi xac minh ho kinh doanh': 1}, mẫu sạch ['phí dịch vụ kế toán hộ kinh doanh', 'phí gia hạn hợp đồng thuê']; Approve → APPROVE_LOCKED |
| FraudOps · Approve bị khóa | PASS | APPROVE_LOCKED |
| FraudOps · đề xuất cách sửa (vòng 1) | PASS | 3 phương án trong 20.1s; chọn 'Thêm cụm loại trừ' ['dich vu ke toan', 'gia han hop dong thue']: xem trước khớp nhầm 0/1265, biến thể 5/6 |
| lỗi API | **FAIL** | PUT /v1/fraudops/rules/RL-19B8B3B82986/draft → 502: {"raw": "<!DOCTYPE html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"utf-8\">\n    <meta name=\"viewport\" content=\"width=device-width, init |
