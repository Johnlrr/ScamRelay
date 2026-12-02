# UX: chức năng chính và tab Demo

Trang đầu giới thiệu sản phẩm và có form đăng nhập ở bên phải trên desktop. Người dùng vẫn được kiểm tra nội dung ngay không cần đăng nhập. Câu chuyện cô Lan → Mai → chú Hùng nằm trong Demo. Đây vẫn là bản thử nghiệm dùng dữ liệu tổng hợp, không tích hợp tiền thật.

## Điều hướng

- `/`: giới thiệu → Kiểm tra ngay hoặc đăng nhập để vào ứng dụng. Người đã đăng nhập vẫn xem được giới thiệu, với nút Vào ứng dụng thay cho form.
- `/app`: nhập nội dung → nhận hướng dẫn → bổ sung, tải hồ sơ hoặc chủ động đồng ý chia sẻ.
- Khi chưa đăng nhập, `/app` chỉ có logo và Đăng nhập trên thanh ngang; không có điều hướng Ví/FraudOps/Demo, menu mobile hoặc liên kết API. Vẫn kiểm tra nội dung và nhận hướng dẫn được. Đăng nhập trên thanh ngang trở về màn đang dùng, giữ bản nháp/kết quả; sau đó mới hiện điều hướng đầy đủ. Đăng xuất hoặc hết phiên thu gọn lại điều hướng. Các trang chức năng nội bộ khác cũng dùng thanh ngang rút gọn khi chưa đăng nhập.
- `/wallet`: form giao dịch tự do trong danh sách ví/người nhận sandbox hiện có. Công cụ so sánh thu gọn mặc định.
- `/ops`: hàng đợi → hồ sơ → soạn luật → kiểm thử → duyệt → theo dõi hoặc thu hồi.
- `/login?next=...`: đăng nhập và trở lại `/app`, `/wallet`, `/ops` hoặc `/demo`; đích ngoài danh sách và `next=/` cũ đưa về `/app`. Đăng nhập ở trang giới thiệu thành công cũng vào `/app`. Đăng nhập giữ bản nháp, không tự gửi hoặc chia sẻ.
- `/demo`: giới thiệu câu chuyện, đăng nhập nếu cần, bắt đầu lượt mới sau xác nhận.
- Trang Demo dùng cùng bố cục hai cột 60/40 như trang giới thiệu từ 960px: câu chuyện ở trái, đăng nhập hoặc bảng bắt đầu demo ở phải. Đăng nhập trên thanh ngang focus form tại chỗ, không mở màn khác. Trên màn hẹp, thứ tự là giới thiệu → đăng nhập/bắt đầu → ba nhân vật → dữ liệu mẫu. Đăng nhập thành công chỉ mở nút bắt đầu, không tự reset.
- `/demo/help`, `/demo/ops`, `/demo/wallet`: tái sử dụng màn nghiệp vụ với hướng dẫn và giới hạn kịch bản. Truy cập trực tiếp khi chưa bắt đầu đưa về `/demo`; sai màn hiện tại đưa về bước đang thực hiện.
- `/help` và các query Tin nhắn/Trợ lí cũ chuyển về `/app`. `/?demo=start` chuyển về `/demo`, không gọi reset. Thoát Demo về `/app`; logo đưa về trang giới thiệu.

## Dữ liệu và trạng thái

Demo và phần thông thường dùng chung workspace theo tài khoản hiện có. Mở tab hoặc đăng nhập không reset. Xác nhận bắt đầu demo sẽ xóa báo cáo, luật và giao dịch của toàn workspace, kể cả dữ liệu tạo từ phần thông thường. Giao diện nêu rõ phạm vi này trước khi gọi API.

Chỉ reset thành công mới xóa trạng thái frontend, điền mẫu và mở bước đầu. Reset thất bại giữ dữ liệu và màn xác nhận để thử lại. Không đổi API/schema hoặc quy tắc ra quyết định.

Rời khu vực Demo kết thúc hướng dẫn, bỏ hồ sơ mẫu và giao dịch mẫu khỏi trạng thái frontend; giữ mọi bản ghi backend. Tải lại kết thúc hướng dẫn nhưng không reset workspace. Chặn rời trang khi đang gửi yêu cầu, bản nháp luật chưa lưu hoặc câu hỏi giao dịch chưa hết hạn.

## Nội dung và trình bày

Trang đầu không có nhân vật, tiến trình demo hoặc nội dung điền sẵn. Bên trái là tiêu đề, mô tả ngắn, nút Kiểm tra ngay, liên kết Demo phụ và minh họa Báo cáo → Chuyên viên duyệt → Bảo vệ giao dịch. Form bên phải dùng lại đăng nhập hiện có; không thêm đăng ký hoặc quên mật khẩu.

Từ 960px, trang đầu chia hai cột 60/40, rộng tối đa 1200px. Bên dưới breakpoint này, form thu gọn dưới phần giới thiệu; liên kết Đăng nhập trên header mở form và focus tên đăng nhập. Chỉ có một form, giữ nội dung khi đổi kích thước màn hình và giữ mở nếu đã nhập. Không tự chuyển người đã đăng nhập khỏi trang giới thiệu.

Trong ứng dụng, kết quả ưu tiên việc nên làm ngay. Chia sẻ ở sau kết quả trong luồng thông thường; Demo vẫn cho chọn chia sẻ ngay bước đầu để chạy câu chuyện. Đồng ý chia sẻ luôn do người dùng chọn, kèm ba nội dung về dữ liệu, mục đích và lưu trữ.

Giữ nhận diện đỏ hồng, góc bo nhỏ và cảnh báo tại ngữ cảnh cần thiết. Desktop dùng cột nội dung tối đa 760px, không đóng khung điện thoại; FraudOps tối đa 1280px. Mobile dùng menu để truy cập Demo, FraudOps và tài khoản, không dùng thanh điều hướng ví giả lập.

Tài liệu này thay thế mô tả điều hướng cũ trong SPEC §12. Chủ tài liệu cần đồng bộ mục đó; thay đổi này chỉ chỉnh frontend và tài liệu thuộc phạm vi quynh.

## Nghiệm thu

Build gồm typecheck phải qua. Kiểm tra luồng ẩn danh và đăng nhập, giữ bản nháp, chia sẻ tự nguyện, xử lý luật độc lập, đủ năm bước demo và reset thất bại. Kiểm tra link cũ, Back/Forward, hết phiên, phản hồi về muộn, gửi trùng, lỗi mạng; responsive 320–1440px, chữ 200%, bàn phím, modal và tương phản.
