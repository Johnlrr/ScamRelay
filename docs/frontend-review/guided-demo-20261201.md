# Hướng dẫn demo và thống kê luật — kiểm tra ngày 01/12/2026

Thực hiện trên nhánh `quynh`, chỉ thay đổi frontend và tài liệu. Không đổi API, schema, dependency, migration, prompt, ngưỡng hay danh mục liên hệ đã chốt. Các kiểm tra dùng tình huống demo công khai và dữ liệu tổng hợp; không mở hoặc sử dụng held-out.

## Hành vi đã bàn giao

- Trang chủ có nguyên văn báo cáo cô Lan và giao dịch chú Hùng: 1.200.000đ, `ACC-OLD-7731`, `xac thuc ho so cap nhat thue HKD`.
- `/help` mở đăng nhập ngay trong trang, giữ nội dung trong bộ nhớ khi đăng nhập hoặc đổi trang. Không tự gửi, không tự bật đồng ý. Báo cáo ẩn danh được gửi bằng yêu cầu mới vào workspace đăng nhập, không mang ID ẩn danh sang.
- Demo hướng dẫn bắt đầu sau đăng nhập và xác nhận reset. Thanh năm bước giữ ID báo cáo, ID luật, phiên bản đã lưu và giao dịch trước/sau trong bộ nhớ. Lỗi không đánh dấu bước thành công. Reload kết thúc hướng dẫn nhưng không reset dữ liệu; reset thành công, đăng xuất và hết phiên xóa tiến trình.
- Bước sửa cần chuyên viên tự sửa, lưu rồi kiểm thử đúng phiên bản, không còn khớp nhầm. Cụm đang gõ, bản nháp chưa lưu và yêu cầu đang gửi đều khóa điều hướng. Chế độ hướng dẫn chọn Hỏi mục đích/24 giờ, không dùng ghi đè và không tự duyệt.
- Thẻ **Sau khi bật** dùng type `RuleStats` sinh sẵn. Tải khi mở hoặc mở lại luật, sau duyệt, khi tab nhận focus/hiện lại và khi bấm Làm mới. Phản hồi cũ không cập nhật thẻ của luật khác. Có trạng thái tải, chưa có sự kiện, lỗi/thử lại. Gợi ý nâng giai đoạn không gọi duyệt.
- Phản hồi đến sau khi phiên hoặc workspace đã đổi không phục hồi báo cáo cũ vào bộ nhớ.

Ảnh kiểm tra: [thanh demo ở 390 px](guided-demo-mobile.png), [thẻ thống kê desktop](rule-stats-desktop.png).

## Kết quả thực tế

| Kiểm tra | Kết quả |
|---|---|
| `npm.cmd run build` | Qua typecheck và Vite build. |
| Toàn bộ backend `python -m pytest -q` | **298/298 qua**, 75 warning từ dependency/test hiện có. LLM và embedding được mock; không gọi API thật. |
| Năm bước trên Chromium + backend local | Qua với Gemini key trống, phân tích/biên dịch/so khớp dự phòng. Báo cáo bảo vệ ví cô Lan và có đồng ý. Giao dịch chú Hùng trước luật là `ALLOW`. |
| Sửa, kiểm thử và duyệt | Nút duyệt khóa khi còn khớp nhầm, có cụm chưa thêm, có thay đổi chưa lưu hoặc chưa kiểm thử phiên bản mới. Sau thêm cụm loại trừ phù hợp, kết quả thực tế **0/265** mẫu sạch khớp nhầm, **6/6** biến thể khớp luật. Duyệt bằng thao tác người dùng: `ASK_ONLY`, 24 giờ, không ghi đè. Đây là số của tình huống demo, không phải kết quả held-out. |
| Giao dịch sau luật | Request giống giao dịch trước luật; hiện bốn lựa chọn mục đích. Chọn mục đích khớp thủ đoạn nhận `STOP_AND_EXPLAIN`. Số dư trước/sau giao dịch bị dừng cùng **6.800.000đ**. |
| Thống kê sau demo | API và UI cùng: hỏi **1**, chọn khớp thủ đoạn **1**, lành **0**, khác **0**, báo nhầm **0**; thời điểm khớp lấy từ API. Không diễn giải số lựa chọn thành số chặn. |
| Đăng nhập và chia sẻ | Sai mật khẩu giữ nội dung; đăng nhập thành công giữ bản đang gõ và lựa chọn kích hoạt hộ; không gửi ngầm. Báo cáo ẩn danh chỉ được chuyển sau đồng ý và bấm gửi, request không có ID ẩn danh. Đổi trang giữ bản đang nhập. |
| Lỗi và vòng đời | Qua: mất mạng/giữ nội dung/thử lại; bấm gửi lặp chỉ tạo một request đang xử lý; từ chối chia sẻ không mở bước kế; reset lỗi không bắt đầu demo; reset thành công, đăng xuất, token bị từ chối và hết hạn theo đồng hồ đều xóa tiến trình. Phản hồi trả sau hết hạn không phục hồi báo cáo. |
| Thống kê và phản hồi đến trễ | Qua: đang tải, chưa có sự kiện, lỗi 503/thử lại, refresh thủ công, mở lại cùng luật, focus/visibility, hai luật khác nhau với phản hồi luật cũ bị giữ lại. Số giả lập trong ca kiểm tra trễ không xuất hiện ở luật mới; gợi ý nâng giai đoạn không phát sinh request duyệt. |
| Responsive và bàn phím | Kiểm tra `/`, `/help`, `/wallet`, `/ops` ở **320, 390, 768, 1365 px**; không tràn ngang. Thanh bước hiện rõ bước hiện tại, có ô chọn bước đã mở ở mobile. Kiểm tra Tab/focus và thao tác bằng bàn phím; thanh hướng dẫn nằm trong luồng cuộn, không phủ nút trang. |

Chưa chạy Postgres CI hoặc thử trên thiết bị iOS/Android thật trong phiên này. Kiểm tra trình duyệt dùng đường dự phòng local, không gọi LLM thật và không truy cập kênh liên hệ để gọi điện/gửi báo cáo thật. Chưa push, merge hoặc deploy.

## Chạy lại trên Windows

Dùng backend local ở `127.0.0.1:8000`, phục vụ bản build `frontend/dist`, cơ sở dữ liệu SQLite dành riêng cho kiểm tra và tài khoản tổng hợp khớp fixture trong `frontend/qa/*.js`. Bỏ cả hai biến khóa Gemini trước khi khởi động backend để kiểm tra dự phòng; tắt rate limit riêng cho server kiểm tra local. Không dùng tài khoản hoặc cơ sở dữ liệu public cho các script này: chúng chủ động reset workspace.

```powershell
# Từ thư mục gốc; LLM/embedding được mock bởi conftest.
Push-Location backend
python -m pytest -q
Pop-Location

Set-Location frontend
npm.cmd run build
npx.cmd --yes --package @playwright/cli playwright-cli -s=scamrelay-guide open http://127.0.0.1:8000/help --headed
npx.cmd --yes --package @playwright/cli playwright-cli -s=scamrelay-guide snapshot
npx.cmd --yes --package @playwright/cli playwright-cli -s=scamrelay-guide run-code --filename qa/guided-demo.js
npx.cmd --yes --package @playwright/cli playwright-cli -s=scamrelay-guide run-code --filename qa/demo-edge-cases.js
npx.cmd --yes --package @playwright/cli playwright-cli -s=scamrelay-guide run-code --filename qa/auth-and-layout.js
```

Mỗi script trả `result: PASS` nếu các assertion qua. Script `demo-edge-cases.js` cần chạy sau `guided-demo.js` để có luật đang hiệu lực. Các ảnh thô nằm ở `frontend/output/playwright/`, được bỏ qua khi commit. Tài khoản fixture chỉ dành cho backend local; không thay giá trị trong script bằng thông tin đăng nhập thật.

## Bàn giao Linh

Ba commit tương ứng: giữ báo cáo/đăng nhập và mẫu demo; luồng hướng dẫn năm bước; thống kê cùng kiểm tra và tài liệu. Linh cần tích hợp nhánh `quynh`, chạy các kiểm tra theo quy trình nhóm và deploy từ `main` bằng `scripts/deploy.sh`. Phiên làm việc này không thực hiện push, merge hay deploy.

Sau deploy, dùng workspace thử nghiệm riêng để chạy năm bước trên public, kiểm tra số dư và đối chiếu thẻ Sau khi bật. Tiếp tục chỉ kiểm tra màn hình nút gọi và trang liên hệ; không gọi hoặc gửi dữ liệu thử sang dịch vụ thật.
