# Hai hướng chống bị dắt mũi — kết quả 03/12/2026

Đã triển khai trên nhánh `linh`, repo chính. Chưa push, merge hay deploy.
Không thay prompt, model, ngưỡng, schema hợp đồng hay seed. Landing page giữ nguyên.

## Thay đổi

- Câu hỏi `RULE_MATCH` phản chiếu đúng nội dung giao dịch hiện tại, không lấy chat/báo cáo của người khác.
- Thêm lựa chọn “Có người đang hướng dẫn tôi chuyển khoản này” lúc phát challenge. Outcome chỉ ở server;
  kết quả vẫn qua StagePolicy, mức sàn và sổ cái. Luật đã duyệt giữ nguyên.
- Bằng chứng người nhận gồm cả câu hỏi phát vì nội dung khớp luật, bất kể câu trả lời; và giao dịch trước khi
  chủ ví báo cáo, được khoanh vùng `MANIPULATION`. Nếu có luật đã duyệt từ chính báo cáo đó thì dùng câu hỏi luật ấy.
- Giữ nguồn phát câu hỏi khi trả lời; dữ liệu cũ khôi phục từ audit có đủ tx/challenge/rule/workspace và `via=RULE_MATCH`.
- Câu hỏi hội tụ không tự tạo bằng chứng khớp nội dung. Người dùng thật sự chọn `TACTIC_MATCH` vẫn là bằng chứng cũ.
- Chỉ tự nhận `TACTIC_MATCH` mới được dùng ngoại lệ gửi lại một mình; E3/E4 không được hưởng ngoại lệ này.
- Hộp thoại dùng palette/component hiện tại; tiêu đề mobile gọn hơn để 5 lựa chọn và nút xác nhận không che nhau.

## Kiểm thử

Backend: `python -m pytest -q -p no:cacheprovider --basetemp <thư mục tạm riêng trên C>` trong `backend`:

```text
375 passed, 149 warnings in 33.35s
```

Warnings hiện có: JWT key ngắn trong fixture test và SQLModel query deprecation.
LLM được mock, embedding local; không mở hay chạy held-out. Race local chạy SQLite; Postgres dành cho CI,
không có kết quả Postgres mới trong lượt này.

Một test event loop cũ lệ thuộc thời gian quét đã fail (`ticks=2`, yêu cầu `>10`). Đã thay phép đo thời gian bằng
tín hiệu đồng bộ worker/event loop, giữ nguyên kết quả quét và assertion `ticks > 10`. Đối chứng ép quét đồng bộ
bị từ chối đúng như mong đợi; sau đó toàn bộ pytest xanh. Lượt đầu còn gặp hết dung lượng ổ D ở DB tạm;
đã xóa đúng các thư mục tạm của lượt này và chuyển pytest basetemp sang C.

Frontend: `npm run build` qua, gồm `tsc --noEmit` và Vite. `git diff --check` qua.
Server QA riêng `127.0.0.1:8014`, phiên `scamrelay-r4`, không cấu hình Gemini key.

| Thứ tự | Script | Kết quả |
|---|---|---|
| 1 | design-flow | PASS |
| 2 | guided-demo | PASS |
| 3 | demo-edge-cases | PASS |
| 4 | full-feature-check | PASS |
| 5 | approved-plan-check | PASS; chạy lại sau chỉnh mobile cũng PASS |
| 6 | auth-and-layout | PASS |
| 7 | accordion-check | PASS |
| 8 | ui-refactor | FAIL ở assertion tương phản landing đã biết trong kế hoạch; không sửa bộ đo |
| Bổ sung | coached-check | PASS; phản chiếu nguyên văn note, không lộ outcome, không chọn sẵn, 5 lựa chọn cùng kiểu, xác nhận desktop/mobile hiện rõ, A trả lời lành → B để trống vẫn bị hỏi, lựa chọn mới dừng và giữ số dư |

`ui-refactor` chạy tới assertion cuối cùng, mọi kiểm tra trước đó không ném lỗi. Lần chạy lại trên build cuối
vẫn chỉ có 8 phép đo tương phản landing (xem `ui-refactor.json`); bộ đo chỉ tổng hợp `backgroundColor`, không tính
`backgroundImage` gradient. Không coi toàn bộ suite là PASS. Các JSON PASS được lưu cạnh tài liệu này.

Ảnh đã mở và xem trực tiếp:

- [Câu hỏi desktop 1440×1000](question-desktop.png).
- [Câu hỏi mobile 390×844](question-mobile.png).
- [Kết quả dừng giao dịch mobile](coached-stopped-mobile.png).

## Đo cơ chế trên tập dev tổng hợp

Không phải held-out, không phải hiệu quả trên người thật. Chạy lại:
`backend/.venv/Scripts/python.exe bench/coached_dev.py`. Chi tiết ở `bench/results/coached_dev.json`.

| Chỉ số cơ chế | Hai công tắc tắt | Hai công tắc bật |
|---|---|---|
| Người sau để trống nội dung được hỏi/giữ, không trừ tiền (sau đáp án lành; sau báo cáo muộn) | 0/2 | 2/2 |
| Có lựa chọn đang được hướng dẫn và lựa chọn đó dừng, không trừ tiền | 0/1 (chưa có lựa chọn) | 1/1 |
| Đối chứng không có bằng chứng không bị hội tụ can thiệp | 1/1 | 1/1 |

Lượt đo đầu đếm thiếu trường hợp giữ không có luật vì chỉ tìm reason `INFLOW_CONVERGENCE`; đã sửa bộ đếm để
tính cả `INFLOW_CONVERGENCE_NO_RULE`, ghi reason thực tế trong JSON và chạy lại cùng các ca, không đổi kịch bản.

## Công tắc và giới hạn

- `COACHED_CHALLENGE=0`: trở về 4 lựa chọn, bỏ phản chiếu RULE_MATCH.
- `INFLOW_RECIPIENT_EVIDENCE=0`: bỏ E3/E4, giữ E1/E2 cũ.
- `INFLOW_SIGNAL=0`: tắt toàn bộ hội tụ như trước.
- Biến môi trường có hiệu lực khi service khởi động lại; không cần build.
- Kẻ gian vẫn có thể dặn tránh lựa chọn mới. Hội tụ vẫn cần ít nhất 2 người gửi lần đầu khác nhau;
  không bảo vệ được nạn nhân đầu tiên chỉ nhờ hội tụ. Sandbox chỉ thấy dữ liệu cùng workspace.
- Không thêm cảnh thứ 6 vào demo có hướng dẫn để giữ luồng 5 bước ổn định; cảnh mới có thể quay tay.
- Cần quynh/bao cập nhật lời slide/video: phản chiếu chính nội dung người gửi; câu hỏi đã phát vì khớp luật là
  bằng chứng cho người sau; báo cáo muộn có thể liên kết giao dịch trong cửa sổ. Không tuyên bố tỉ lệ trên người thật,
  nguyên văn lời kẻ gian, hay số held-out mới.

## Commit

- `7697dfb` — Thêm câu hỏi phản chiếu và lựa chọn đang được hướng dẫn.
- `fa7ddba` — Mở rộng bằng chứng tài khoản nhận từ câu hỏi và báo cáo; cập nhật SPEC.
- `2c47b69` — Ổn định kiểm tra event loop bằng tín hiệu đồng bộ.
- `e62ad1c` — Giữ hộp thoại năm lựa chọn gọn trên điện thoại; QA.
- `45ac840` — Đo cơ chế chống dắt mũi trên tập dev tổng hợp.

Đã review độc lập phần backend, không phát hiện vấn đề critical/important. Các file ngoài phạm vi, ảnh review cũ
đang bị xóa, tài liệu/script chưa theo dõi của người khác và worktree deploy không được đưa vào commit.
