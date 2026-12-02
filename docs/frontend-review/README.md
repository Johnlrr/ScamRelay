# ScamRelay · Bản review frontend

ScamRelay mô phỏng một tính năng nằm trong VietWallet Sandbox. Trên mobile, thanh điều hướng của ví chạy xuyên suốt giữa Trang chủ, Tin nhắn và Chuyển tiền. Từ trang chủ, bấm **Kiểm tra tin nhắn** để mở trực tiếp trợ lí; hoặc vào **Tin nhắn** rồi mở cuộc trò chuyện hiện có/bắt đầu kiểm tra. Các deep link `/help?view=messages`, `/help?view=assistant` và `/help` vẫn hoạt động.

Theme dùng nền neutral `#F7F7F9`, bề mặt trắng và nút chính hồng `#C62173`. Cảnh báo amber, lỗi/chặn đỏ, thành công xanh lá, “Chưa rõ” neutral. Giữ system font và tiếng Việt. Palette là đề xuất cho prototype, không phải design system chính thức của MoMo.

Chi tiết bản hiện tại: [chỉnh UX ưu tiên trước freeze](ux-priority-20261201.md). Bộ token và biên bản refactor nền: [refactor UI ngày 01/12](ui-refactor-20261201.md).

## Ảnh giao diện mới

Ảnh chụp từ bản chạy local với dữ liệu tổng hợp.

| Mobile 390 px | Desktop 1365 px |
|---|---|
| [Trang chủ](ui-refactor-20261201/landing-mobile.png) | [Trang chủ](ui-refactor-20261201/landing-desktop.png) |
| [Tin nhắn trống](ui-refactor-20261201/messages-mobile.png) | [FraudOps · kiểm thử luật](ux-priority-20261201/ops-desktop.png) |
| [Tin nhắn có hồ sơ](ux-priority-20261201/messages-with-report.png) | |
| [Hội thoại · kết quả phân tích](ux-priority-20261201/help-mobile.png) | |
| [Ví · câu hỏi mở từ cạnh dưới](ui-refactor-20261201/wallet-mobile.png) | |

Ảnh và biên bản trước đợt refactor được giữ để đối chiếu: [demo và thống kê ngày 01/12](guided-demo-20261201.md), [review trước freeze](pre-freeze-20261130.md).

| Luồng | Phần đã triển khai |
|---|---|
| Khoanh vùng | Hội thoại báo cáo và bổ sung thông tin, kích hoạt hộ, đồng ý chia sẻ, danh sách ba việc nên làm, tải tóm tắt Markdown và banner dự phòng. |
| Tiếp sức | Hàng đợi và hồ sơ hai cột trên desktop, xem trước câu hỏi, sửa cụm từ và cụm loại trừ, kiểm thử lại đúng phiên bản, chọn giai đoạn duyệt và thu hồi. |
| Chặn đứng | Chọn ví và người nhận, xem số dư và thông báo bảo vệ, chuyển tiền, câu hỏi bốn phương án, biên lai, so sánh hai quyết định và chạy lại giao dịch. |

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
npm.cmd run build
npm.cmd run dev
```

Mở [bản dev](http://127.0.0.1:5173/) hoặc [bản build do FastAPI phục vụ](http://127.0.0.1:8000/). Chỉ chạy `npm.cmd run gen:types` khi schema backend đổi; lệnh này cần backend ở cổng 8000. Khởi động lại backend sau khi chỉnh registry để nạp dữ liệu mới.

## Demo để review

Trang chủ có sẵn nguyên văn báo cáo cô Lan và giao dịch chú Hùng từ kịch bản công khai. Khi chưa đăng nhập ở `/help`, chọn **Đăng nhập để chia sẻ báo cáo với FraudOps** để mở form ngay trong cuộc trò chuyện. Nội dung đang nhập và các tình tiết đã gửi được giữ trong bộ nhớ khi đăng nhập hoặc đổi trang; không lưu nội dung vào trình duyệt. Báo cáo ẩn danh cần bật đồng ý rồi bấm **Gửi báo cáo vào workspace** để tạo hồ sơ mới trong workspace đăng nhập. Không tự chia sẻ khi đăng nhập; vẫn có thể nhận hướng dẫn ẩn danh.

Mở **Kịch bản demo** ở trang chủ hoặc **Công cụ demo** ở trang khác. Sau đăng nhập, chọn **Bắt đầu demo có hướng dẫn**, đọc thông báo xóa dữ liệu rồi **Xác nhận đặt lại**. Mẫu báo cáo/giao dịch và hướng dẫn năm bước ở khu vực demo của trang chủ. Thanh bước giữ đúng ID báo cáo và luật vừa tạo khi đổi trang:

1. Mẫu cô Lan, kích hoạt hộ và ví cô Lan được điền sẵn; tự bật đồng ý rồi gửi.
2. Bấm chuyển giao dịch chú Hùng đã điền sẵn; xem kết quả thực tế trước khi có luật.
3. Biên dịch hồ sơ vừa tạo. Dựa vào ví dụ khớp nhầm cạnh ô loại trừ để sửa, bấm **Thêm**, **Lưu bản nháp** rồi **Chạy kiểm thử**. Chỉ mở bước tiếp khi bản sửa đã lưu được kiểm thử đúng phiên bản và không còn khớp nhầm.
4. Kiểm tra giai đoạn **Hỏi mục đích**, thời hạn 24 giờ rồi tự bấm **Duyệt luật**. Chế độ này không dùng ghi đè.
5. Chuyển lại cùng giao dịch bước 2, tự chọn mục đích rồi xem câu hỏi, quyết định và số dư.

Mỗi bước chỉ hoàn thành từ phản hồi API thành công. Gửi lỗi giữ nguyên bước để thử lại. Khi đang gửi, có cụm từ đang gõ hoặc bản nháp chưa lưu, điều hướng bị khóa; cần bấm Thêm, lưu hoặc bỏ thay đổi trước. Trên điện thoại có số bước hiện tại và ô chọn bước đã mở. Tải lại trang kết thúc hướng dẫn, giữ nguyên dữ liệu workspace; đặt lại thành công, đăng xuất hoặc hết phiên xóa tiến trình.

Ở FraudOps, mở luật đang hiệu lực để xem **Sau khi bật**: số lần hỏi, lựa chọn khớp thủ đoạn, mục đích lành, mục đích khác, báo nhầm và lần khớp gần nhất. Thẻ tự tải lại khi mở luật, sau duyệt và khi quay lại tab; có **Làm mới** và **Thử lại thống kê**. Số lựa chọn khớp thủ đoạn không phải số giao dịch đã chặn. Gợi ý nâng giai đoạn chỉ để chuyên viên xem xét.

1. Đăng nhập ở **Ví sandbox** và đặt lại workspace nếu muốn bắt đầu từ dữ liệu mẫu.
2. Về trang chủ, bấm **Kiểm tra tin nhắn**. Gửi báo cáo demo, chọn bảo vệ ví cô Lan và bật đồng ý chia sẻ. Xem danh sách việc nên làm và tải bản tóm tắt.
3. Trong ví chú Hùng, chuyển 1.200.000 đ tới tài khoản cá nhân …7731 với nội dung mẫu `xac thuc ho so cap nhat thue HKD`. Bật so sánh hai quyết định.
4. Vào **FraudOps**, mở hồ sơ, biên dịch và xem mẫu sạch khớp nhầm. Thêm cụm loại trừ phù hợp, lưu, chạy lại kiểm thử, chọn **Hỏi mục đích** rồi duyệt luật. Nếu còn khớp nhầm, lần duyệt cần lý do ghi đè theo SPEC.
5. Về ví, **Chạy lại giao dịch vừa rồi**. Xem bốn phương án và chọn mục đích khớp thủ đoạn để kiểm tra trạng thái dừng, biên lai và số dư.

## Kết quả kiểm thử

| Kiểm tra | Kết quả |
|---|---|
| Bổ sung demo và thống kê ngày 01/12 | Build qua; backend 298/298 test qua trên Windows; ba script kiểm tra trình duyệt qua. Luồng dự phòng: `ALLOW` trước luật, `STOP_AND_EXPLAIN` sau luật; số dư trước/sau giao dịch dừng cùng 6.800.000đ. Chi tiết và giới hạn trong [biên bản kiểm tra](guided-demo-20261201.md). |
| Typecheck và build trên Node 22 | `npm run build` qua. Chạy thử giao diện với bản build do FastAPI phục vụ. |
| Backend lần review trước trên Ubuntu WSL | 294/294 test qua với LLM và embedding được mock. |
| Baseline lần review trước trên Windows | 292/294 test qua. Hai test INV-01 gặp khác biệt dấu phân cách đường dẫn và socket loopback của event loop Windows. |
| Luồng demo trên Chromium | Tin nhắn → Trợ lí, điều hướng bằng bàn phím và lịch sử trình duyệt, báo cáo ẩn danh, chỉ đưa hồ sơ đã đồng ý chia sẻ vào hàng đợi, kích hoạt hộ, xuất Markdown, so sánh giao dịch, biên dịch, sửa cụm loại trừ, kiểm thử đúng phiên bản, duyệt, dừng giao dịch, báo nhầm và thu hồi đều đã chạy qua. Câu hỏi trong ví khớp bản xem trước ở FraudOps. |
| Hai giai đoạn duyệt | Với hai báo cáo độc lập có trước lúc biên dịch, giao diện duyệt lần lượt `ASK_ONLY` và `ENFORCE_HOLD`. |
| Ca biên | Kiểm tra giao diện ở 320, 390, 768 và 1365 px. Xác minh nút gửi tiếp cận được khi thu hẹp chiều cao viewport, chuyển focus trong modal, nâng mức bảo vệ khi bổ sung tình tiết, lỗi 429, mất mạng, gửi lặp, hết hạn câu hỏi và hết phiên. |
| Theme và khung mobile | Kiểm tra màu nền, nút hồng, gạch chân tab Trợ lí, màu thẻ số dư và viền lựa chọn trong câu hỏi. Thanh điều hướng nằm riêng dưới vùng cuộn, và câu hỏi trong Ví mở từ cạnh dưới. Độ tương phản giữa chữ trắng và nền nút chính là 5,43:1. |

Khi báo cáo độc lập thứ hai đến sau lần duyệt đầu, API đọc chi tiết luật vẫn trả bộ đếm cũ. Giao diện tiếp tục khóa `ENFORCE_HOLD` dù API duyệt đã đếm đủ báo cáo. Bao cần cập nhật `corroboration_count` khi trả chi tiết luật trong `backend/app/routers/fraudops.py` để UI nhận điều kiện hiện tại từ server.

## Quỳnh xem lại

- **Giao diện và câu chữ.** Xem cảnh báo trước khi gửi báo cáo, ba thẻ hướng dẫn và cách ví nói rõ chuyển, giữ hay dừng tiền.
- **Nhịp demo FraudOps.** Xem vị trí mẫu khớp nhầm, ô thêm cụm loại trừ, lý do khóa duyệt và đồng hồ sau khi duyệt.
- **Kênh hỗ trợ.** Ngày 01/12/2026, Quỳnh chốt danh mục liên hệ chỉ gồm tổng đài MoMo và trang báo cáo lừa đảo cho MoMo. Registry đã có số gọi, link, nguồn chính thức và ngày kiểm chứng. Không còn mục ngân hàng hoặc thuế chờ xác nhận. Xem [bản cập nhật kênh hỗ trợ](pre-freeze-20261130.md).

## Thử bản public

URL: [ScamRelay public](https://scamrelay-1.onrender.com). Dùng tài khoản workspace thử nghiệm mà Linh cấp; mọi dữ liệu nhập và giao dịch trong hướng dẫn này là dữ liệu tổng hợp. Các bước dưới dùng tình huống demo đã công khai, tách khỏi lượt chạy held-out chính thức.

Linh cần deploy thay đổi trên nhánh `quynh` trước khi kiểm tra hai kênh MoMo mới. Chưa deploy thì bản public có thể vẫn hiện giao diện và registry cũ.

| Bước | Thao tác | Kết quả cần thấy |
|---|---|---|
| 1 | Mở URL trên máy tính và điện thoại; vào `/wallet`, đăng nhập, chọn **Đặt lại demo** và xác nhận trong workspace thử nghiệm. | Trang mở được; ví có dữ liệu mẫu; không tràn ngang. |
| 2 | Ở ví chú Hùng, chọn người nhận cá nhân có đuôi **7731**, số tiền **1.200.000**, nội dung `xac thuc ho so cap nhat thue HKD`; bật so sánh rồi **Kiểm tra và chuyển**. | Trước khi có luật, giao dịch demo được cho qua. |
| 3 | Vào `/help`, chọn kích hoạt hộ, bảo vệ ví cô Lan, bật đồng ý chia sẻ. Nhập mô tả demo ngắn: “Có người tự xưng cán bộ thuế yêu cầu đóng 1,8 triệu phí xác minh hộ kinh doanh.” | Có 3 việc cần làm, thông báo bảo vệ ví, nút gọi MoMo. Tải hồ sơ `.md` mở và đọc được. |
| 4 | Vào `/ops`, mở báo cáo vừa gửi, biên dịch và chạy kiểm thử. | Có bản nháp, xem trước câu hỏi, kết quả khớp nhầm và biến thể. Nếu còn khớp nhầm mà chưa ghi lý do ghi đè, nút duyệt bị khóa và giải thích rõ. |
| 5 | Dùng ví dụ khớp nhầm để thêm cụm loại trừ, lưu và kiểm thử lại; khi không còn khớp nhầm, chọn **Hỏi mục đích** rồi duyệt. | Sau khi sửa phải kiểm thử lại đúng phiên bản; duyệt thành công có hai mốc thời gian. Không ghi đè chỉ để ép ca thử đạt. |
| 6 | Quay lại `/wallet`, **Chạy lại giao dịch vừa rồi**, chọn mục đích phù hợp yêu cầu của người tự xưng cán bộ thuế. | Hiện câu hỏi và dòng cảnh báo chống dặn trước; sau xác nhận, giao dịch dừng, có biên lai và số dư không giảm so với trước lượt chạy lại. |
| 7 | Tại kết quả dừng, kiểm tra danh sách liên hệ; mở link báo cáo và bấm nút gọi trên điện thoại. | Chỉ có tổng đài MoMo và **Báo cáo lừa đảo cho MoMo**; link mở đúng trang, nút gọi điền `1900545441`. Chỉ kiểm tra màn hình, không gọi hoặc gửi báo cáo thử ra hệ thống thật. |
| 8 | Vào `/help`, tạo báo cáo demo mới và chọn bảo vệ ví cô Lan; ngay màn kết quả, bổ sung “Tôi đã lỡ tiết lộ OTP”, không nhập mã thật. Sau đó thử thanh toán điện từ ví cô Lan tới biller điện có sẵn. | Mức bảo vệ nâng lên nghi xâm phạm; hóa đơn điện cũng bị chặn. |
| 9 | Ở `/ops`, thu hồi luật; vào `/docs` xem tài liệu; kiểm tra thêm khi thu hẹp màn hình hoặc mất mạng rồi kết nối lại. | Luật hiện đã thu hồi; `/docs` mở được; nút và thông báo lỗi đọc được, dữ liệu đã nhập không mất khi gửi lỗi. |

Với ca chọn mục đích lành, dùng giao dịch mới hoặc đặt lại workspace và dựng lại luật: một giao dịch đã dừng có thể đang trong thời gian chờ, nên chạy lại ngay không phải lượt thử độc lập. Ở giai đoạn Hỏi mục đích và khi lớp đối tác không yêu cầu giữ, lựa chọn lành được đi tiếp kèm cảnh báo.

Khi thấy lỗi, ghi: URL, máy tính/điện thoại và trình duyệt, thao tác tái hiện, kết quả mong đợi, kết quả thực tế và ảnh màn hình. Che thông tin đăng nhập. Ghi riêng trường hợp có banner dự phòng để đánh giá đúng chế độ đang chạy.
