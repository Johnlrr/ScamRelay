# Frontend upgrade — linh

- L1: type tạm theo hợp đồng 02, mock có nhãn và client; build qua.
- L2: feature flags và công tắc vai; không đổi auth/demo; build qua.
- L3–L6: đã có UI, shell/luồng mock/guided-demo qua ở 1440/390px; consent/409/risk-cancel/trace có test.
- L7 dashboard và L8 kéo-thả đã bổ sung theo yêu cầu; điều hướng chỉ hiện chức năng của vai đang chọn.
- Judge mode: hai vùng tri thức, thẻ artifact, ảnh chat tổng hợp từ scenario; NOVEL không chứa đáp án.
- Lịch sử giao dịch là tab riêng, nút từ biên lai mở đúng giao dịch để báo cáo.
- Trước/sau chỉ nối transaction thật được báo cáo + luật NEW_RULE/UPDATE đã duyệt + giao dịch khớp đúng luật,
  cùng số tiền/người nhận/nội dung; test cơ chế qua. Không đổi tên baseline thành số liệu trước báo cáo.
- Đã nhận hợp đồng bổ sung của bao: details[0].case_id, CASE_NOT_READY/NO_FIX, degraded, trace seed ẩn.
- Tiếp theo: tích hợp origin/bao ở nhánh thử riêng theo cập nhật backend sẵn sàng; 22:55 dừng.
- Chỉ sửa frontend. Không push, merge main hay deploy trong lượt này.
- Linh chốt tài khoản gợi ý `admin` và `user`, cùng mật khẩu `123456`.
  Bao cần đặt đúng tài khoản trong `JUDGE_ACCOUNTS`/cấu hình backend; frontend không đổi cơ chế xác thực.
- Linh xác nhận bước mô phỏng có căn cứ được dùng trong phân loại; tooltip ghi nguồn mô phỏng,
  không dùng câu “không ảnh hưởng kết luận” bị lệch với 00 §7 và 01 §4.
- Landing: giữ bố cục/nền/đường nối; thay ba thẻ bằng nội dung cộng đồng được linh cung cấp.


## Chốt tích hợp local 22:18 — 03/12
- Frontend: a867502, de57f19; build production xanh, VITE_MOCK_AGENT=0; type sinh từ backend thật.
- Backend chỉ merge trên nhánh thử test/linh-bao-upgrade-2213 (ea32b56), không merge vào linh/main.
- API thật: bước 2 cho qua; bước 3 chuyển + tạo hồ sơ đạt; bước 4 có 6 bước nhưng thiếu regression; bước 5 HTTP 200 đóng hồ sơ không tạo luật (proposal NONE); bước 1 và 6 chưa đạt vì chưa có luật hoạt động.
- Bước 7 API trả NOVEL/UNCERTAIN, degraded=true; chưa hoàn tất kiểm tra Hủy bằng trình duyệt trên backend thật.
- Log local có Gemini ConnectError, đang dùng fallback; không kết luận lỗi do backend hay key. Cần kiểm tra kết nối Gemini trước khi kiểm thử lại.
- Dashboard mock có 3 hồ sơ tổng hợp được gắn nhãn Mô phỏng. Dashboard thật chỉ đếm dữ liệu API; workspace ban đầu chưa có hồ sơ mẫu.
- Chưa push, chưa merge main, chưa deploy; chưa đạt điều kiện chạy đủ 1–7.
