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
