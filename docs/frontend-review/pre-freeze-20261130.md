# Rà soát phần Quỳnh trước freeze

Ngày kiểm tra 30/11/2026, trên nhánh `quynh`. Chạy local với dữ liệu tổng hợp, SQLite và chế độ dự phòng, khóa gọi dịch vụ AI được gỡ khỏi môi trường của server kiểm tra.

## Thay đổi giao diện

- FraudOps hiện lý do nút duyệt bị khóa khi chưa chọn giai đoạn, chưa kiểm thử phiên bản hiện tại hoặc còn khớp nhầm cần sửa hay ghi lý do ghi đè. Nút duyệt liên kết với phần giải thích bằng `aria-describedby`.
- Người duyệt chọn giai đoạn trước khi áp dụng luật. Chọn giai đoạn vẫn cần đáp ứng kiểm thử và điều kiện báo cáo độc lập của server.
- Tăng khoảng cách giữa nhãn ở đầu trang và tiêu đề để viền focus bàn phím có chỗ hiển thị. Ảnh trước sửa cho thấy viền focus chạm sát nhãn “Khoanh vùng”.

## Kiểm tra đã chạy

| Kiểm tra | Kết quả |
|---|---|
| `npm run build` | Typecheck và build qua |
| `pytest -q -p no:cacheprovider tests/test_api_flow.py tests/test_regression.py` | 19/19 test qua, gồm khóa duyệt khi khớp nhầm và yêu cầu kiểm thử đúng phiên bản. Có 20 cảnh báo độ dài khóa JWT trong fixture. |
| Chromium, gửi báo cáo có đồng ý chia sẻ qua `/help` | Hồ sơ xuất hiện trong hàng đợi `/ops` |
| Biên dịch bằng output dự phòng đã lưu | Khớp nhầm 1/265, biến thể 6/6, duyệt bị khóa và có lý do |
| Thêm cụm loại trừ từ ví dụ khớp nhầm, lưu bản nháp | Duyệt khóa tới khi kiểm thử phiên bản mới |
| Kiểm thử lại | Khớp nhầm 0/265, biến thể 6/6, có hướng dẫn chọn giai đoạn |
| Chọn Hỏi mục đích và duyệt | Nút mở, API duyệt thành công |
| Nâng giai đoạn khi mới có một báo cáo độc lập | Nút khóa, có giải thích cần ít nhất hai báo cáo |
| Thu hồi luật | API thu hồi thành công |
| `/`, `/help`, `/wallet`, `/ops` ở 320, 390, 768 và 1365 px | Không tràn ngang ở trang và vùng `main` trong 16 lượt kiểm tra |
| `/help` ở 390 × 568 và 390 × 844 | Nhãn hiện đủ, cách tiêu đề 8 px, cuộn tới được nút gửi, nhãn vẫn hiện đủ khi quay lại từ Tin nhắn |

Các kết quả trên là kiểm tra local. Cần thử lại trên bản public sau khi nhóm đưa thay đổi vào bản deploy.

## Kênh hỗ trợ — cập nhật 01/12/2026

AGENTS.md §5.2 và SPEC §6.2 yêu cầu nguồn chính thức và ngày kiểm chứng do người xác nhận trước khi điền số hoặc URL vào registry. Ngày 01/12/2026, Quỳnh chốt danh mục liên hệ chỉ gồm tổng đài MoMo và trang báo cáo lừa đảo cho MoMo. Hai mục này đã được cập nhật trong `backend/data/action_registry.json`. Hai mục liên hệ ngân hàng và thuế đã được bỏ khỏi registry; không còn việc chờ xác nhận hai mục này. Hướng dẫn an toàn trong các thẻ hành động vẫn do backend chọn theo tình huống.

| ID | Trạng thái |
|---|---|
| `CALL_WALLET_HOTLINE_LOCK` | Đã chốt: MoMo, 1900 54 54 41; bấm phím 1 để báo khóa khẩn cấp, cước 1.000đ/phút. [Nguồn chính thức](https://www.momo.vn/hoi-dap/cac-buoc-tam-khoa-tai-khoan-tu-dong-qua-tong-dai). |
| `REPORT_SCAM_PORTAL` | Đã chốt: [Báo cáo lừa đảo cho MoMo](https://www.momo.vn/an-toan-bao-mat/bao-cao-lua-dao), để MoMo kiểm tra và cảnh báo cộng đồng. Giữ nguyên ID để tương thích với API. |

Cổng `canhbao.khonggianmang.vn` không truy cập được khi Quỳnh kiểm tra, nên kênh báo cáo đã chuyển sang MoMo. Linh cần nạp bản registry mới khi deploy hoặc khởi động lại backend vì registry được cache trong tiến trình.

Kiểm tra local sau cập nhật 01/12: `npm run build` qua; hai test `test_golden_demo_flow` và `test_no_external_locked_status` qua (có bốn cảnh báo độ dài khóa JWT trong fixture). Kiểm tra dữ liệu xác nhận registry chỉ có hai mục MoMo đã kiểm chứng; kiểm tra render `ContactLinks` xác nhận có đúng hai link MoMo và không hiện mục thuế chưa có liên hệ. Hướng dẫn thử bản public nằm trong [README frontend](README.md#thử-bản-public).

## Held-out và lịch tiếp theo

Theo AGENTS.md §6, Quỳnh tự viết 10–12 ca trên máy riêng, tự chạy bước `--check` trong PLAN §9 và giữ file tới lượt chạy chính thức sau freeze. Tiến độ hoàn tất phần này cần Quỳnh xác nhận.

Ngày 01/12, Quỳnh thử `/docs` và các ca biên trên bản public trong buổi bug bash. Freeze lúc 18:00, chạy held-out cùng nhóm lúc 18:30 theo PLAN §9.
