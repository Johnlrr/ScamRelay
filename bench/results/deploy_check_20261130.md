# Kiểm tra bản deploy (bao, 30/11)

URL: `https://scamrelay.onrender.com`. Bản deploy khớp `main` `56c8c9c`: `/openapi.json` giống hệt bản build từ `main`;
tên file JS/CSS (`index-DzvcVw5n.js`, `index-Ccjndf3x.css`) trùng bản build cục bộ. Tài khoản dùng: `bench_runner`
(workspace riêng, đã reset sau mỗi lượt).

## Kết quả

| Việc | Kết quả | File |
|---|---|---|
| Tập dượt kịch bản demo (LLM thật của server) | 17/17 bước PASS. Sau khi thêm 3 cụm loại trừ: khớp nhầm 0/265, biến thể 6/6, chú Hùng bị hỏi rồi dừng, 0đ rời ví | `demo_rehearsal_20261130T042550Z.md` |
| Bench dev 12 ca | 7 chỉ số chất lượng trùng lượt local `1019Z`; `ai_seconds` P50 4,49 / P95 5,76 giây | `dev_20261130T0428Z.md` |
| Bản sửa `corroboration_count` | Có trên deploy: sau báo cáo thứ hai có đồng ý từ ví khác, chi tiết luật trả 1 → 2 | (kiểm qua API, không lưu file) |
| Luồng `/ops` trên trình duyệt (Chromium headless, 1280px) | Đăng nhập → biên dịch → kiểm thử (1/265) → thêm cụm loại trừ trong ô "Cụm loại trừ" → lưu → kiểm thử lại (0/265, 6/6) → duyệt Hỏi mục đích → thu hồi: chạy hết, không có lỗi console, không có HTTP ≥ 400 | — |
| Mobile 390px: `/`, `/help`, `/wallet`, `/ops` | Không tràn ngang (0px) | — |
| Endpoint công khai | `/`, `/help`, `/ops`, `/wallet`, `/docs`, `/openapi.json` → 200; `/v1/khong-co` → 404; `/../backend/.env` → 400 | — |

## Vấn đề tìm thấy

| # | Vấn đề | Mức | Chủ |
|---|---|---|---|
| 1 | **Khởi động nguội:** sau một lúc không ai dùng, request đầu tiên mất 22–27 giây (29/11 22:39: 27,4s; 30/11 sáng: 22,7s). PLAN P10 đã có ping cron-job.org mỗi 10 phút, nhưng lượt 30/11 vẫn nguội: cần kiểm cron đã bật và đang gọi đúng `/healthz` | Cao (ấn tượng đầu) | linh |
| 2 | ~~DB của bản deploy có bền không~~: PLAN P10 (linh) xác nhận dùng Neon | Đã rõ | — |
| 3 | README vẫn ghi Cloud Run / Secret Manager; bản deploy chạy trên Render (PLAN P10: bao sửa mục deploy và bảng công nghệ) | Trung bình (README nộp kèm) | bao |
| 4 | `/ops`: sau khi kiểm thử đạt 0 khớp nhầm, không ô giai đoạn duyệt nào được chọn sẵn nên nút "Duyệt luật" mờ, không có chữ giải thích. Người demo phải tự bấm "Hỏi mục đích" | Trung bình (dễ khựng khi quay video) | quynh |
| 5 | `/help` trên mobile: dòng nhãn "Khoanh vùng" phía trên tiêu đề bị cắt mép trên | Thấp | quynh |
| 6 | `/healthz`: registry còn 4/4 mục chưa kiểm chứng | Đã biết | quynh |
