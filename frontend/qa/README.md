# Kiểm tra giao diện v2

Chạy từ gốc repo trên Windows. Backend dùng database riêng `frontend/qa/local-ui.db`; launcher bỏ toàn bộ key API trước khi import ứng dụng. Phân tích và biên dịch đi qua đường dự phòng hiện có. Không dùng workspace public hoặc dữ liệu held-out.

```powershell
npm.cmd run build --prefix frontend
backend\.venv\Scripts\python.exe frontend\qa\serve-local.py
```

Ứng dụng: <http://127.0.0.1:8000>. Tài khoản **chỉ dành cho server local này**: `judge_01` / `local-demo-only`. Đóng server bằng Ctrl+C. Launcher không đổi cấu hình của phiên terminal khác.

Trong terminal thứ hai:

```powershell
node frontend/qa/browser-cli.mjs open http://127.0.0.1:8000
foreach ($qaName in @('guided-demo','demo-edge-cases','auth-and-layout','full-feature-check','ui-refactor','approved-plan-check')) {
  node frontend/qa/browser-cli.mjs run-file "frontend/qa/$qaName.js" --report "frontend/qa/artifacts/$qaName.json"
  if ($LASTEXITCODE -ne 0) { break }
}
```

Các script chạy tuần tự trong cùng một browser session. `guided-demo` chuẩn bị luật mà `demo-edge-cases` dùng để đối chiếu thống kê. Nếu một lượt dừng giữa challenge, đóng và mở lại browser session trước khi chạy từ đầu. Wrapper trả lỗi nếu script dừng ở native dialog hoặc không trả báo cáo hoàn tất.

| Script | Phạm vi |
|---|---|
| `guided-demo.js` | Luồng 5 bước, consent, sửa/kiểm thử/duyệt, giao dịch giữ nguyên, số dư, khóa điều hướng |
| `demo-edge-cases.js` | Lỗi reset/mạng, gửi trùng, thống kê đến muộn, bản nháp, phiên hết hạn |
| `auth-and-layout.js` | Đăng nhập sai/đúng, trang quay về, giữ dữ liệu khi resize, guest và legacy routes |
| `full-feature-check.js` | Giới hạn tiền/TTL, cụm nhận diện, các quyết định ví, kích hoạt hộ, nâng bảo vệ, báo nhầm |
| `ui-refactor.js` | 320–1440 px, breakpoint 959/960 px, chữ 200%, tương phản, target 44 px, focus trap, Escape, reduced motion |
| `approved-plan-check.js` | Lưu rồi kiểm thử đúng version, retry không lưu thêm, ma trận theo response, ví dùng chung, snapshot số dư, chị Thu, thao tác trong màn đầu, lần kiểm thử đầu đã sạch |

`approved-plan-check` mock response để kiểm tra riêng cổng hướng dẫn khi lần kiểm thử đầu đã sạch; không coi số liệu mock đó là kết quả đo của backend. Lỗi mạng, refresh số dư và challenge đã dùng/hết hạn cũng được tạo bằng response fixture tại browser. Các lượt còn lại dùng API local và dữ liệu tổng hợp, với AI dự phòng.

Ảnh và báo cáo JSON nằm trong `artifacts/` (gitignore). Preview thiết kế trong `frontend/design-preview/` được giữ để đối chiếu. Không dùng số minh họa trong preview làm số đo của ứng dụng.

Kiểm tra backend:

```powershell
Push-Location backend
.venv\Scripts\python.exe -m pytest -q
Pop-Location
```

Pytest chặn mạng tới API và mock LLM/embedding. Race trên Postgres cần môi trường CI hoặc `TEST_DATABASE_URL`; lượt local mặc định dùng SQLite.

## Kết quả bàn giao — 02/12/2026

| Kiểm tra đã chạy | Kết quả |
|---|---|
| `npm run build` (typecheck + Vite) | PASS |
| Năm script QA hiện có | 5/5 PASS |
| `approved-plan-check.js` | PASS |
| Rà giao diện | 79 lượt kiểm tra bố cục; không có lỗi tương phản trong các trạng thái đã kiểm tra |
| Đăng nhập và điều hướng | 28 tổ hợp trang/kích thước PASS |
| Backend pytest với mock | 318 passed; 97 warnings có sẵn từ fixture/SQLModel |
| `git diff --check` | PASS |

Đã quan sát đủ sáu quyết định ví qua API local. Các khoản bị dừng/giữ/chặn giữ nguyên số dư; khoản được phép trừ đúng tiền. Lượt kiểm tra snapshot riêng dùng ví chú Hùng: trước/sau khi dừng đều 8.000.000 ₫; khi cố tình làm lỗi refresh, số dư sau hiển thị “Chưa cập nhật”.

Ở 1440×900, ví dụ khớp nhầm bắt đầu tại 723 px và đáy ô loại trừ ở 973 px trong ca tổng hợp đã chạy. Đã kiểm tra thao tác chính của challenge, kết quả ví, thẻ kích hoạt trong màn đầu; breakpoint 959/960 px; chữ 200%; focus, Escape và reduced motion. Ma trận vẽ đúng số giao dịch và số khớp nhầm của response.

Không chạy race trên Postgres trong lượt local này; phần đó dành cho CI. Không chạy phân tích API thật, benchmark hay mở held-out. Các lệnh QA không push, merge hoặc deploy.

Ảnh mới:

- Landing: [desktop](artifacts/v2-landing-desktop.png), [mobile](artifacts/v2-landing-mobile.png).
- FraudOps: [kiểm thử desktop](artifacts/v2-ops-desktop-flagged.png), [kiểm thử mobile](artifacts/v2-ops-mobile-flagged.png), [editor và retry](artifacts/v2-editor-mobile-retry.png), [kích hoạt](artifacts/v2-activation-mobile.png).
- Ví: [câu hỏi desktop](artifacts/v2-wallet-question-desktop.png), [câu hỏi mobile](artifacts/v2-wallet-question-mobile.png), [kết quả desktop](artifacts/v2-wallet-result-desktop.png), [kết quả mobile](artifacts/v2-wallet-result-mobile.png), [ngữ cảnh chị Thu](artifacts/v2-wallet-thu-mobile.png).

Báo cáo chi tiết từng script được lưu cùng thư mục dưới dạng JSON.
