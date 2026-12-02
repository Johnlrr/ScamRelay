# Tập dượt kịch bản demo (20261202T170257Z)

Server: https://scamrelay-1.onrender.com. Kết quả: **10/12 bước PASS**. LLM thật của server.

| Bước | Kết quả | Chi tiết |
|---|---|---|
| Lan · analyze | **FAIL** | mode=MANIPULATION, 3 việc, FAKE_HKD_TAX_VERIFICATION, đòi None, degraded=True, 3.7s |
| Lan · thông báo trên ví | PASS | Người thân đã yêu cầu tạm giữ bảo vệ các khoản chuyển tới người lạ trên ví của bạn lúc 00: |
| Lan · khoản 1,8tr bị giữ | PASS | FINAL HOLD_UNTIL_VERIFIED ['PARTNER_ALLOW', 'CONTAINMENT_MANIPULATION'] |
| Lan · hóa đơn điện 400k vẫn qua | PASS | FINAL ALLOW |
| Lan · 'Mẹ lỡ đọc OTP' → khóa cứng | PASS | mode=COMPROMISE, OTP=YES, 16.8s |
| Lan · hóa đơn điện giờ bị chặn | PASS | BLOCK |
| Hùng trước luật · baseline lọt | PASS | ScamRelay=ALLOW, baseline=ALLOW (risk 30) |
| FraudOps · compile | PASS | stage=SHADOW_LOG, source=LLM, degraded=False, 9.4s, validator errors=[] |
| FraudOps · regression lần 1 | PASS | khớp nhầm 2/1265, biến thể 5/6, anchor gây nhầm {'phi xac minh ma so thue ho kinh doanh': 1, 'phi xu ly ho so dang ky thue': 1}, mẫu sạch ['phí dịch vụ kế toán hộ kinh doanh', 'phí đăng ký lớp lái xe']; Approve → APPROVE_LOCKED |
| FraudOps · Approve bị khóa | PASS | APPROVE_LOCKED |
| FraudOps · đề xuất cách sửa (vòng 1) | PASS | 3 phương án trong 19.6s; chọn 'Thêm cụm loại trừ' ['dich vu ke toan', 'dang ky lop lai xe']: xem trước khớp nhầm 0/1265, biến thể 5/6 |
| lỗi API | **FAIL** | PUT /v1/fraudops/rules/RL-C479EC0E618D/draft → 502: {"raw": "<!DOCTYPE html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"utf-8\">\n    <meta name=\"viewport\" content=\"width=device-width, init |
