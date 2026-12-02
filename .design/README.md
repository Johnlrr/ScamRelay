# Bàn giao thiết kế giao diện v2 cho quynh (bao, 02/12)

**Thứ tự đọc:** mockup → `DESIGN_v2.md` (tokens, 4 khoảnh khắc, kế hoạch P0 ~7 giờ) → `DESIGN_v1.md` khi cần chi tiết
trạng thái từng màn (rỗng/đang tải/lỗi/dự phòng, a11y, QA). `BRIEF.md` là đề bài và các ràng buộc cứng.
Thư mục này không chứa code: mọi thay đổi trong `frontend/**` do quynh quyết và làm.

## Xem mockup

Mở `.design/mockup/index.html` trong trình duyệt. Font đã nằm sẵn trong `mockup/fonts/`. Có 5 khung: `#landing`,
`#ops-flagged`, `#ops-live`, `#wallet-desktop`, `#landing-mobile`. Nút "Phát lại" xem chuyển động. Ảnh giao diện
hiện tại để so: `.design/shots_before/`. Số liệu trong mockup là dữ liệu tổng hợp, chỉ để xem bố cục.

## Bắt đầu nhanh

1. Font: `npm i @fontsource/be-vietnam-pro@5.3.0` (OFL-1.1, đóng gói cục bộ, không gọi CDN). Import các file
   `@fontsource/be-vietnam-pro/{400,600,700,800}.css` trong `main.tsx`. Thêm một dòng vào bảng thư viện ở `README.md`.
2. Làm theo bảng P0 trong `DESIGN_v2.md`. Nếu trễ, cắt theo thứ tự sau:
   - bỏ chuyển động landing, giữ ảnh tĩnh;
   - bỏ khung điện thoại, giữ thẻ "0 đ rời ví" kèm hai số dư;
   - landing tối giữ nguyên nội dung cũ.

   Luôn giữ đủ hai khung bằng chứng: **khớp nhầm + khóa Duyệt** và **0 đ + số dư**.
3. Sửa lỗi kẹt bước Duyệt khi lần kiểm thử đầu đã 0 khớp nhầm (`ops.tsx` `savedVersion`) trong **commit riêng**,
   tách khỏi phần giao diện.

## bao góp ý thêm trên mockup (chưa sửa trong mockup)

- **Ma trận 1.265 chấm:** 2 chấm hổ phách quá nhỏ khi xem video. Thêm vòng sáng và một đường chỉ từ cụm chấm
  hổ phách tới ví dụ khớp nhầm. Làm nhạt mảng chấm xám để chấm hổ phách nổi lên.
- **Ví:** UI thật chỉ có **một** khung điện thoại và đổi trạng thái theo response. Mockup vẽ hai khung chỉ để xem
  một lần.
- **Số liệu:** đồng hồ "AI · Con người" lấy từ `clock` trong response duyệt. Landing giữ nhãn "Minh họa luồng demo".
  Không gọi `0/1.265` là "an toàn tuyệt đối".
- **QA:** giữ nhãn và role mà `frontend/qa/*.js` dùng ("Tên đăng nhập", "Mật khẩu", "Đăng nhập",
  "Xác nhận mục đích", `#rule-test`, `.balance-card strong`). Landing đổi form sang dạng thu gọn thì cập nhật
  `auth-and-layout.js`.
