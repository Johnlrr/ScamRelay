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

## Kênh hỗ trợ chờ Quỳnh kiểm chứng

AGENTS.md §5.2 và SPEC §6.2 yêu cầu nguồn chính thức và ngày kiểm chứng do người xác nhận trước khi điền số hoặc URL vào registry. Bảng dưới ghi nguồn để Quỳnh đối chiếu, mỗi mục cần chốt riêng.

| ID | Việc cần chốt |
|---|---|
| `CALL_WALLET_HOTLINE_LOCK` | Xác định nhà cung cấp ví thật cần hướng dẫn liên hệ. VietWallet trong demo là ví giả lập. Lấy tổng đài từ ứng dụng hoặc trang hỗ trợ của nhà cung cấp đã chọn. |
| `CALL_BANK_HOTLINE` | Xác định ngân hàng được liên kết trong ngữ cảnh hỗ trợ rồi đối chiếu tổng đài trên kênh chính thức của ngân hàng đó. |
| `VERIFY_TAX_OFFICIAL` | Đối chiếu cổng dịch vụ công thuế được nêu trong khuyến cáo chính thức bên dưới rồi ghi ngày kiểm chứng thực tế. |
| `REPORT_SCAM_PORTAL` | Kiểm tra cổng cảnh báo có truy cập và tiếp nhận phản ánh được. Lần tra cứu này công cụ không mở được cổng `canhbao.khonggianmang.vn`. |

Báo điện tử Chính phủ đăng khuyến cáo của Thuế thành phố Hà Nội ngày 19/08/2026, liệt kê cổng dịch vụ công thuế và các kênh tra cứu thông báo chính thống. Đây là nguồn để đối chiếu mục xác minh thuế. [Khuyến cáo của cơ quan thuế](https://xaydungchinhsach.chinhphu.vn/khuyen-cao-nguoi-nop-thue-luu-y-cac-dau-hieu-nhan-biet-website-va-thong-tin-gia-mao-co-quan-thue-de-lua-dao-119260819153610739.htm)

Bảo hiểm tiền gửi Việt Nam hướng dẫn khách hàng liên hệ ngân hàng khi nghi bị lừa đảo. Số cụ thể cần được xác nhận theo ngân hàng mà người dùng sử dụng. [Hướng dẫn liên hệ ngân hàng](https://div.gov.vn/canh-giac-voi-cac-chieu-lua-dao-chiem-doat-tien-trong-tai-khoan-ngan-hang)

Tài liệu cẩm nang an toàn trực tuyến của Cục An toàn thông tin có nêu cổng cảnh báo. Cần kiểm tra khả năng tiếp nhận hiện tại trước khi bật nút trong sản phẩm. [Cẩm nang an toàn trực tuyến](https://mic.mediacdn.vn/639352410187198464/2024/2/22/cam-nang-an-toan-truc-tuyen-17085733585271416842326.pdf)

## Held-out và lịch tiếp theo

Theo AGENTS.md §6, Quỳnh tự viết 10–12 ca trên máy riêng, tự chạy bước `--check` trong PLAN §9 và giữ file tới lượt chạy chính thức sau freeze. Tiến độ hoàn tất phần này cần Quỳnh xác nhận.

Ngày 01/12, Quỳnh thử `/docs` và các ca biên trên bản public trong buổi bug bash. Freeze lúc 18:00, chạy held-out cùng nhóm lúc 18:30 theo PLAN §9.
