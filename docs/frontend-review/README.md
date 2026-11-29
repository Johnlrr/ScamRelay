# ScamRelay · Bản review frontend

ScamRelay mô phỏng một tính năng nằm trong VietWallet Sandbox. Trên mobile, thanh điều hướng của ví chạy xuyên suốt giữa Trang chủ, Tin nhắn và Chuyển tiền. Từ trang chủ của ví, mở **Tin nhắn → Trợ lí → Trò chuyện mới** để báo cáo. Thẻ **Kiểm tra tin nhắn đáng ngờ** cũng dẫn thẳng tới tab Trợ lí. Hai màn Tin nhắn và Trợ lí dùng tham số `view` của `/help`. Có thể mở thẳng `/help` để bắt đầu báo cáo.

Theme dùng thẻ trắng, nền hồng sữa và nút chính hồng `#C62173`. Giao diện dùng San Francisco qua font hệ thống trên thiết bị Apple, Segoe UI trên Windows và font hệ thống trên các thiết bị khác.

## Ảnh giao diện mới

Ảnh chụp từ bản chạy local với dữ liệu tổng hợp.

| Mobile 390 px | Desktop 1365 px |
|---|---|
| [Trang chủ](landing-mobile.png) | [Trang chủ](landing-desktop.png) |
| [Tin nhắn · tab Trợ lí](messages-mobile.png) | [FraudOps · kiểm thử luật](ops-desktop.png) |
| [Hội thoại · kết quả phân tích](help-mobile.png) | |
| [Ví · câu hỏi mở từ cạnh dưới](wallet-mobile.png) | |

| Luồng | Phần đã triển khai |
|---|---|
| Khoanh vùng | Hội thoại báo cáo và bổ sung tình tiết, kích hoạt hộ, đồng ý chia sẻ, ba thẻ hướng dẫn, tải hồ sơ Markdown và banner dự phòng. |
| Tiếp sức | Hàng đợi và hồ sơ hai cột trên desktop, xem trước câu hỏi, sửa cụm từ và cụm loại trừ, kiểm thử lại đúng phiên bản, chọn giai đoạn duyệt và thu hồi. |
| Chặn đúng | Chọn ví và người nhận, xem số dư và thông báo bảo vệ, chuyển tiền, câu hỏi bốn phương án, biên lai, so sánh hai quyết định và chạy lại giao dịch. |

## Chạy trên Windows

Từ thư mục gốc, mở backend bằng PowerShell. Dùng tài khoản giám khảo đã cấu hình cho workspace local. Để chạy dự phòng, bỏ cả hai biến khóa Gemini trong phiên PowerShell trước khi bật server.

```powershell
python -m venv backend/.venv
& backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt -r backend/requirements-dev.txt
Set-Location backend
$env:DATABASE_URL = 'sqlite:///./frontend-demo.db'
$env:JWT_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$env:STATIC_DIR = '../frontend/dist'
& .venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Mở PowerShell thứ hai từ thư mục gốc.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run gen:types
npm.cmd run build
npm.cmd run dev
```

Mở [bản dev](http://127.0.0.1:5173/) hoặc [bản build do FastAPI phục vụ](http://127.0.0.1:8000/). Mục `gen:types` cần backend chạy ở cổng 8000. Khởi động lại backend sau khi chỉnh registry để nạp dữ liệu mới.

## Demo để review

1. Đăng nhập ở **Ví sandbox** và đặt lại workspace nếu muốn bắt đầu từ dữ liệu mẫu.
2. Về trang chủ. Mở **Tin nhắn**, chọn **Trợ lí** rồi **Trò chuyện mới**. Gửi báo cáo demo, chọn bảo vệ ví cô Lan và bật đồng ý chia sẻ. Xem ba thẻ hướng dẫn và tải hồ sơ.
3. Trong ví chú Hùng, chuyển 1.200.000 đ tới tài khoản cá nhân …7731 với nội dung mẫu `xac thuc ho so cap nhat thue HKD`. Bật so sánh hai quyết định.
4. Vào **FraudOps**, mở hồ sơ, biên dịch và xem mẫu sạch khớp nhầm. Thêm cụm loại trừ phù hợp, lưu, chạy lại kiểm thử, chọn **Hỏi mục đích** rồi duyệt luật. Nếu còn khớp nhầm, lần duyệt cần lý do ghi đè theo SPEC.
5. Về ví, **Chạy lại giao dịch vừa rồi**. Xem bốn phương án và chọn mục đích khớp thủ đoạn để kiểm tra trạng thái dừng, biên lai và số dư.

## Kết quả kiểm thử

| Kiểm tra | Kết quả |
|---|---|
| Typecheck và build trên Node 22 | `npm run build` qua. Chạy thử giao diện với bản build do FastAPI phục vụ. |
| Backend trên Ubuntu WSL | 294/294 test qua với LLM và embedding được mock. |
| Baseline backend trên Windows | 292/294 test qua. Hai test INV-01 gặp khác biệt dấu phân cách đường dẫn và socket loopback của event loop Windows. |
| Luồng demo trên Chromium | Tin nhắn → Trợ lí, điều hướng bằng bàn phím và lịch sử trình duyệt, báo cáo ẩn danh, chỉ đưa hồ sơ đã đồng ý chia sẻ vào hàng đợi, kích hoạt hộ, xuất Markdown, so sánh giao dịch, biên dịch, sửa cụm loại trừ, kiểm thử đúng phiên bản, duyệt, dừng giao dịch, báo nhầm và thu hồi đều đã chạy qua. Câu hỏi trong ví khớp bản xem trước ở FraudOps. |
| Hai giai đoạn duyệt | Với hai báo cáo độc lập có trước lúc biên dịch, giao diện duyệt lần lượt `ASK_ONLY` và `ENFORCE_HOLD`. |
| Ca biên | Kiểm tra giao diện ở 320, 390, 768 và 1365 px. Xác minh nút gửi tiếp cận được khi thu hẹp chiều cao viewport, chuyển focus trong modal, nâng mức bảo vệ khi bổ sung tình tiết, lỗi 429, mất mạng, gửi lặp, hết hạn câu hỏi và hết phiên. |
| Theme và khung mobile | Kiểm tra màu nền, nút hồng, gạch chân tab Trợ lí, màu thẻ số dư và viền lựa chọn trong câu hỏi. Thanh điều hướng nằm riêng dưới vùng cuộn, và câu hỏi trong Ví mở từ cạnh dưới. Độ tương phản giữa chữ trắng và nền nút chính là 5,43:1. |

Khi báo cáo độc lập thứ hai đến sau lần duyệt đầu, API đọc chi tiết luật vẫn trả bộ đếm cũ. Giao diện tiếp tục khóa `ENFORCE_HOLD` dù API duyệt đã đếm đủ báo cáo. Bao cần cập nhật `corroboration_count` khi trả chi tiết luật trong `backend/app/routers/fraudops.py` để UI nhận điều kiện hiện tại từ server.

## Quỳnh xem lại

- **Giao diện và câu chữ.** Xem cảnh báo trước khi gửi báo cáo, ba thẻ hướng dẫn và cách ví nói rõ chuyển, giữ hay dừng tiền.
- **Nhịp demo FraudOps.** Xem vị trí mẫu khớp nhầm, ô thêm cụm loại trừ, lý do khóa duyệt và đồng hồ sau khi duyệt.
- **Kênh hỗ trợ.** Registry có bốn mục chờ nguồn chính thức và ngày kiểm chứng. Hiện các thẻ tương ứng hiển thị hướng dẫn chung. Quỳnh xác nhận thông tin trước khi bật nút gọi hoặc mở link.
