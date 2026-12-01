# Refactor giao diện ngày 01/12/2026

Triển khai theo `scamrelay_momo_ui_refactor_prompt.txt`, trên nhánh `quynh`. Người dùng đã xác nhận dùng hướng nhận diện hồng trong prompt thay cho quy tắc màu trung tính ở AGENTS.md cho lần này. Giữ tên VietWallet, nhãn mô phỏng và không tuyên bố đã được MoMo tích hợp/chứng nhận. Không thêm dependency, không sửa backend, schema, registry, prompt, ngưỡng hoặc held-out.

## Thay đổi theo màn

| Màn | Kết quả |
|---|---|
| Landing desktop | Hai vùng ví/demo; một CTA kiểm tra tin nhắn; các vai trò là danh sách phẳng. Công cụ demo, hướng dẫn thu gọn và API nằm trong khu vực demo. |
| Landing mobile | Ví và chuyển tiền hiện trước; Kịch bản demo mặc định đóng. Bỏ lối Tin nhắn trùng trên header; giữ bottom navigation ba mục. |
| Tin nhắn | Empty state và CTA ngắn. Nếu có báo cáo/bản đang nhập, hiển thị một dòng từ dữ liệu hiện có trong phiên; không tạo lịch sử hoặc timestamp giả. |
| Trợ lí | Tin đã gửi, nhận định, biện pháp ghi nhận, khuyến nghị và bổ sung thông tin có thứ tự rõ. Ba hướng dẫn dùng chung một numbered list. Export là thao tác phụ “Tải bản tóm tắt”, giữ file Markdown. |
| Ví | Sheet trắng, cảnh báo amber, đáp án đồng đều, lựa chọn chủ động. Câu hỏi/cảnh báo/đáp án cuộn; footer nằm ngoài vùng cuộn khi đủ chiều cao. Viewport thấp cho cuộn cả sheet. Mô tả rõ xác nhận có thể chuyển tiền ngay. |
| FraudOps | Header gọn; từ 1024px dùng hàng đợi 280px và chi tiết co giãn, gap 24px, khung tối đa 1280px; dưới ngưỡng này một cột. Điều hướng neo Soạn luật/Kiểm thử/Duyệt; không ẩn cảnh báo hoặc làm mất bản nháp. Câu mẫu/loại trừ dùng divider, có đường tới ví dụ khớp nhầm. Hai chỉ số kiểm thử có ý nghĩa và cách trình bày riêng. Thu hồi dùng destructive style, giữ bước xác nhận. |

## Token và quy tắc

Token tập trung trong `frontend/src/style.css`; các tên cũ được ánh xạ để component hiện có tiếp tục dùng được.

| Vai trò | Giá trị |
|---|---|
| Brand / pressed / soft | `#C62173` / `#A81860` / `#FCEAF3` |
| Canvas / bề mặt | `#F7F7F9` / `#FFFFFF` |
| Chữ chính / phụ | `#242329` / `#66636B` |
| Divider / biên control | `#E5E5EA` / `#8A8590` |
| Warning | `#8A4B0F` trên `#FFF7E8` |
| Danger | `#B42318` trên `#FEF3F2` |
| Success | `#166534` trên `#F0FDF4` |
| Info | `#175CD3` trên `#EFF6FF` |

Đây là palette prototype từ prompt, không phải bộ màu chính thức của MoMo. Giữ system font; body mobile 16/24px, tiêu đề mobile 24/32px, section 18/26px, FraudOps body 14/20px và tiêu đề 28/36px ở cỡ chữ chuẩn. Dùng đơn vị rem cho chữ để hỗ trợ tăng cỡ chữ. Control bo 12px, card 16px, sheet 24px; panel padding 16px mobile/24px desktop. Bỏ gradient; hồng dành cho nhận diện, hành động và lựa chọn. Icon SVG dùng chung, không thêm thư viện. Tôn trọng reduced motion.

## Ảnh sau chỉnh

Ảnh từ Chromium chạy local, dữ liệu tổng hợp, backend dự phòng. Ảnh desktop chụp toàn trang nên chiều cao ảnh có thể lớn hơn viewport. Màn mobile dùng vùng cuộn `main`; ảnh chụp không trải toàn bộ nội dung trong vùng cuộn đó.

| Ảnh | Kích thước ảnh |
|---|---|
| [Landing desktop](ui-refactor-20261201/landing-desktop.png) | 1365 × 1030; viewport 1365 × 936 |
| [Landing mobile](ui-refactor-20261201/landing-mobile.png) | 390 × 844 |
| [Tin nhắn trống](ui-refactor-20261201/messages-mobile.png) | 390 × 844 |
| [Trợ lí](ui-refactor-20261201/help-mobile.png) | 390 × 985 |
| [FraudOps](ui-refactor-20261201/ops-desktop.png) | 1365 × 3373; viewport 1365 × 936 |
| [Câu hỏi chuyển tiền](ui-refactor-20261201/wallet-mobile.png) | 390 × 844 |
| [Hội thoại đã có](ui-refactor-20261201/messages-with-report.png) | 390 × 844 |
| [Cuối luồng trợ lí ở viewport thấp](ui-refactor-20261201/help-short-viewport.png) | 390 × 420 |
| [Sheet ở viewport thấp](ui-refactor-20261201/wallet-short-viewport.png) | 390 × 420 |

Lựa chọn xuất hiện trong ảnh sheet là lựa chọn do script chủ động chọn. Kiểm tra trước thao tác chọn xác nhận không có radio được chọn và nút xác nhận bị khóa.

## Kết quả kiểm tra

Kết quả máy đọc được: [checks.json](ui-refactor-20261201/checks.json).

| Kiểm tra | Kết quả |
|---|---|
| Frontend build/typecheck | `npm.cmd run build`: PASS. |
| Backend | `backend/.venv/Scripts/python.exe -m pytest -q`: 298/298 PASS, 75 warning từ JWT fixture ngắn và API SQLModel cũ. LLM/embedding không gọi API thật. |
| `guided-demo.js` | PASS: chia sẻ chủ động, demo đủ năm bước, khóa bản nháp/chưa kiểm thử, duyệt ASK_ONLY đúng TTL, dừng giao dịch không trừ tiền. |
| `demo-edge-cases.js` | PASS: reset lỗi, mất mạng, gửi lặp, từ chối chia sẻ, chặn điều hướng khi đang gửi, hết phiên, cách ly phản hồi đến trễ và thống kê. |
| `auth-and-layout.js` | PASS: giữ nội dung khi đăng nhập/đổi trang, không chia sẻ ngầm, hết phiên và phản hồi cũ; kiểm tra bố cục cũ tại 320/390/768/1365px. |
| `ui-refactor.js` | PASS: 56 trường hợp bố cục, gồm 320/360/390/430/1024/1280/1440px, FraudOps có dữ liệu, sheet, cỡ chữ 200%; không tràn ngang toàn trang hoặc main. |
| Duyệt/thu hồi | Lý do ghi đè ngắn không mở duyệt; lý do hợp lệ mở theo điều kiện hiện có; bản nháp chưa lưu/kết quả cũ vẫn khóa. Kiểm tra hủy và xác nhận thu hồi. |
| Modal | Không chọn sẵn; focus trong sheet, Tab/Shift+Tab, nền có aria-hidden, trả focus khi đóng. Escape/Đóng/backdrop/Back không gửi xác nhận. Lỗi 503 giữ sheet và thông báo lỗi. Đồng hồ Date.now giả lập vượt hạn xác nhận làm khóa control; sau kiểm tra khôi phục đồng hồ. |
| Contrast | Đo màu computed sau khi transition hoàn tất, kết hợp nền cha: chữ thường tối thiểu 4,71:1; biên control/focus được lấy mẫu tối thiểu 3,60:1. Không có mẫu dưới ngưỡng. Không tính control disabled. |
| Vùng bấm | Các control độc lập được lấy mẫu trên năm route và trạng thái FraudOps/sheet đạt ít nhất 44 × 44 CSS px; nút chính mobile cao ít nhất 48px. |
| Cuộn/chữ lớn | Ô bổ sung, nút gửi, lựa chọn cuối và nút sheet cuộn tới được ở viewport thấp 390 × 420; sheet và các route kiểm tra bằng root font 200%. |

Các lỗi phát hiện trong quá trình làm đã được sửa trước lượt kiểm tra cuối:

- Build đầu báo `TS17008: JSX element 'div' has no corresponding closing tag` tại sheet; đã đóng đúng phần footer/form.
- Kiểm tra chữ 200% báo `large-text-/help: main overflow / 320`; đã sửa header cho xuống dòng cả từ dài.
- Bộ đo ban đầu bắt màu giữa transition disabled/enabled (`1.58` và `2.24`); đã chờ animation hoàn tất trước khi đo trạng thái ổn định.
- Chạy lại script cũ sau ma trận mobile bị timeout ở link FraudOps do header desktop đang ẩn; đã đặt viewport đầu vào rõ ràng trong từng script. Các script được chạy lại tuần tự và PASS.
- Thử đồng hồ Playwright làm bài kiểm tra dừng ở beforeunload; đã thay bằng giả lập riêng Date.now và khôi phục trong finally. Lượt cuối PASS.

Chưa xác minh: bàn phím phần mềm/safe area khác 0 trên iOS/Android thật, zoom trình duyệt native 200%, screen reader, Postgres CI và Gemini live. Viewport thấp chỉ là mô phỏng chiều cao khả dụng, không thay thế thử thiết bị thật. Đây là kiểm tra có mục tiêu, không phải chứng nhận accessibility toàn ứng dụng.

## Phát hiện về dữ liệu/nghiệp vụ

- `policy_summary_vi` có thể mô tả tạm giữ dù response không có `protective_hold`. Frontend dùng `analysis.tactic_summary_vi` cho nhận định; chỉ hiển thị biện pháp khi có xác nhận `protective_hold`. Không sửa chuỗi/policy backend.
- `protective_hold` hiện chỉ có ví và mode, không có thời hạn/trạng thái trực tiếp. UI diễn đạt là thông tin tại lần phản hồi, không khẳng định bảo vệ còn hiệu lực. Nếu cần trạng thái hiện thời ở màn trợ lí, linh cần thiết kế bổ sung dữ liệu và báo nhóm trước khi đổi hợp đồng; việc đó nằm ngoài lần refactor này.
- `submit-challenge` có thể thực hiện giao dịch ngay; giữ nguyên endpoint và quy trình, bổ sung mô tả trước nút. Không thêm bước chuyển tiền giả.
- Source chỉ giữ một báo cáo trong bộ nhớ phiên, không cung cấp lịch sử nhiều hội thoại/timestamp. Giữ giới hạn đó, không thêm lưu trữ.

## File thay đổi và chạy lại

Source: `frontend/src/{main,help,ops,wallet,purpose-question,icon}.tsx`, `frontend/src/style.css`.

QA: `frontend/qa/{guided-demo,demo-edge-cases,auth-and-layout,ui-refactor}.js`.

Tài liệu/ảnh: `docs/frontend-review/README.md`, file này và thư mục `ui-refactor-20261201/`.

Dùng backend local riêng như hướng dẫn ở README, không có khóa Gemini, tài khoản tổng hợp khớp fixture và `RATE_LIMIT_ENABLED=0`. Các script có reset workspace; không chạy trên bản public. Sau build, mở Chromium bằng Playwright CLI, chạy lần lượt:

```powershell
npx.cmd --yes --package @playwright/cli playwright-cli -s=ui-refactor open http://127.0.0.1:8000 --browser chromium
npx.cmd --yes --package @playwright/cli playwright-cli -s=ui-refactor run-code --filename qa/guided-demo.js
npx.cmd --yes --package @playwright/cli playwright-cli -s=ui-refactor run-code --filename qa/demo-edge-cases.js
npx.cmd --yes --package @playwright/cli playwright-cli -s=ui-refactor run-code --filename qa/auth-and-layout.js
npx.cmd --yes --package @playwright/cli playwright-cli -s=ui-refactor run-code --filename qa/ui-refactor.js
```

Chạy từ thư mục frontend; chờ mỗi script xong trước khi gọi script tiếp theo trên cùng phiên trình duyệt. Không push, merge hoặc deploy trong lần bàn giao này.
