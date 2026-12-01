# Chỉnh UX ưu tiên trước freeze — 01/12/2026

Áp dụng các chỉnh sửa frontend đã được chốt sau khi review `scamrelay_de_xuat_luong_ux.md`. Không thay đổi gateway, API/schema, consent, kích hoạt hộ, điều kiện duyệt/ghi đè/thu hồi hoặc demo trước/sau. Không thêm lưu trữ lịch sử, bước xác nhận giao dịch hay trạng thái xử lý chuyên viên.

## Thay đổi

- Trợ lí: thu gọn nội dung vừa gửi vào disclosure; nhận định và cảnh báo chất lượng phân tích đứng cạnh nhau. Việc nên làm ngay được mở sẵn, đặt trước biện pháp đã ghi nhận. Giải thích nhận định chuyển vào disclosure; export và bổ sung vẫn hoạt động như trước.
- Tin nhắn và hàng đợi FraudOps: thông báo hệ thống dự phòng không còn được dùng làm tên sự việc. Dùng “Báo cáo chưa phân loại” khi thiếu tóm tắt hữu ích; trạng thái dự phòng là metadata riêng. Tóm tắt hữu ích từ output dự phòng vẫn được giữ nguyên.
- FraudOps: thanh Soạn luật/Kiểm thử/Duyệt bám khi cuộn, đánh dấu vị trí đang xem và tính khoảng cuộn theo chiều cao thật của thanh. Hàng đợi bám ở desktop; tình tiết/nguồn thông tin mở khi cần. Danh sách cụm từ gọn hơn nhưng vùng bấm vẫn giữ 44px.
- Giữ điều hướng theo section trên cùng trang để mọi cảnh báo và điều kiện duyệt luôn truy cập được, không thêm state chuyển tab hoặc unmount bản nháp.
- QA dùng cổng riêng **8011**, DB `ui-priority-qa.db` và tài khoản fixture; không thay cấu hình tài khoản hoặc reset workspace trên cổng preview 8000.

## Ảnh hiện tại

| Màn | Ảnh |
|---|---|
| Kết quả ở 390 × 844 | [Trợ lí](ux-priority-20261201/help-mobile.png) |
| Hội thoại có tiêu đề trung tính và metadata | [Tin nhắn](ux-priority-20261201/messages-with-report.png) |
| Hàng đợi, điều hướng và các bước xử lý | [FraudOps](ux-priority-20261201/ops-desktop.png) |

Ảnh local với dữ liệu tổng hợp và backend dự phòng. Ảnh FraudOps chụp toàn trang ở viewport rộng 1365px. Biện pháp xác nhận và nút cuối nội dung vẫn cuộn tới được; ảnh đầu màn không đại diện toàn bộ nội dung cuộn.

## Kiểm tra

Kết quả chi tiết: [checks.json](ux-priority-20261201/checks.json).

- `npm.cmd run build`: PASS, gồm typecheck.
- `ui-refactor.js`: PASS 56/56 trường hợp bố cục, gồm mobile 320/360/390/430px, desktop 1024/1280/1440px, viewport thấp và root font 200%.
- Ở 390 × 844, hành động đầu tiên hiện trước khi cuộn. Thứ tự DOM xác nhận hướng dẫn đứng trước biện pháp bảo vệ; nội dung gốc mặc định thu gọn.
- Kiểm tra tóm tắt dự phòng hữu ích vẫn là tiêu đề; thông báo dự phòng chung thành “Báo cáo chưa phân loại”, có metadata chất lượng riêng.
- Ở bảy chiều rộng, điều hướng bám không che phần kiểm thử. Cụm loại trừ đang nhập vẫn được giữ khi đi tới Duyệt và trở lại; điều kiện khóa duyệt không đổi.
- `guided-demo.js`, `demo-edge-cases.js`, `auth-and-layout.js`: PASS. Demo vẫn gồm trước/sau, ASK_ONLY, TTL và quyết định thực tế; consent, xác thực, bản nháp, lỗi mạng và hết phiên giữ hành vi hiện có.
- Các mẫu màu computed đạt chữ thường tối thiểu 4,71:1 và control/focus tối thiểu 3,60:1. Các control độc lập được đo giữ mục tiêu 44 × 44px.

Không chạy lại pytest backend trong lượt chỉnh UI này vì không đổi backend. Lượt refactor trước đã ghi 298/298 test qua; đó không được tính là một lượt chạy mới. Chưa chạy thiết bị iOS/Android thật, bàn phím phần mềm, safe area khác 0, zoom native, Postgres CI hoặc Gemini live trong lượt này.

## File và chạy lại

Source thay đổi: `frontend/src/incident-title.ts`, `help.tsx`, `ops.tsx`, `style.css`. QA cập nhật origin sang 8011 và bổ sung assertion trong `frontend/qa/ui-refactor.js`; ba script còn lại giữ luồng kiểm tra hiện có.

Chạy backend kiểm thử riêng trên 8011, dùng DB riêng, không có khóa Gemini và tài khoản fixture khớp `frontend/qa/*.js`. Build frontend rồi chạy tuần tự từ thư mục `frontend`:

```powershell
npx.cmd --yes --package @playwright/cli playwright-cli -s=ux-priority open http://127.0.0.1:8011 --browser chromium
npx.cmd --yes --package @playwright/cli playwright-cli -s=ux-priority run-code --filename qa/ui-refactor.js
npx.cmd --yes --package @playwright/cli playwright-cli -s=ux-priority run-code --filename qa/guided-demo.js
npx.cmd --yes --package @playwright/cli playwright-cli -s=ux-priority run-code --filename qa/demo-edge-cases.js
npx.cmd --yes --package @playwright/cli playwright-cli -s=ux-priority run-code --filename qa/auth-and-layout.js
```

Script có reset workspace, chỉ dùng backend QA local riêng. Chờ mỗi script hoàn tất trước khi gọi script tiếp theo. Không push, merge hoặc deploy trong lượt này.
