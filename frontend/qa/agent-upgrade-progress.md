# Frontend upgrade — linh

- L1: type tạm theo hợp đồng 02, mock có nhãn và client; build qua.
- L2: feature flags và công tắc vai; không đổi auth/demo; build qua.
- Tiếp theo: L3 → L6 trên mock; 22:15 tích hợp origin/bao ở nhánh thử; 22:55 dừng.
- Chỉ sửa frontend. Không push, merge main hay deploy trong lượt này.
- Linh chốt tài khoản gợi ý `admin` và `user`, cùng mật khẩu `123456`.
  Bao cần đặt đúng tài khoản trong `JUDGE_ACCOUNTS`/cấu hình backend; frontend không đổi cơ chế xác thực.
- Linh xác nhận bước mô phỏng có căn cứ được dùng trong phân loại; tooltip ghi nguồn mô phỏng,
  không dùng câu “không ảnh hưởng kết luận” bị lệch với 00 §7 và 01 §4.
- Landing: giữ bố cục/nền/đường nối; thay ba thẻ bằng nội dung cộng đồng được linh cung cấp.
