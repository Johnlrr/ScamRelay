# Tiến độ linh — 03/12/2026

## Đã hoàn thành

- Hai hướng trong `09-ke-hoach-hai-huong.md`: phản chiếu đúng nội dung chuyển khoản, thêm lựa chọn đang được hướng
  dẫn; mở rộng bằng chứng người nhận từ câu hỏi khớp luật và báo cáo sau giao dịch. Bao đã đồng ý phần backend.
- Giữ StagePolicy, mức sàn, cửa sổ và ngưỡng hiện có. Không sửa prompt/model, hợp đồng API hay seed.
- Giữ landing và nhận diện UI hiện tại. Hộp thoại có 5 lựa chọn, không chọn sẵn, không tô gợi ý đáp án.
- Sửa ví co rồi giãn lúc fetch: vùng ví gửi/số dư có sẵn trước khi dữ liệu về; chỉ thay nội dung, không thêm/xóa vùng.
  Chưa có số dư thì hiển thị “—”, không giả định 0đ. Không cho chuyển khi ví chưa tải xong.
- So sánh hai lớp bảo vệ nằm ngoài mục xổ xuống và được bật sẵn, kể cả demo bước 2. Có mô tả ngắn và nút ⓘ
  giải thích kiểm tra hành vi, ScamRelay và ý nghĩa cùng một giao dịch mô phỏng. Hỗ trợ hover, chạm, bàn phím,
  Escape; popup không bị hộp thoại mobile cắt mất.
- Đã rà checkbox: so sánh mặc định bật; đồng ý chia sẻ và tự nhận là người thân vẫn do người dùng chọn.
  Không chọn hộ câu trả lời mục đích, hành động duyệt hay nâng mức cưỡng chế.
- Bổ sung ⓘ đúng ngữ cảnh ở kết quả kiểm thử luật (khớp nhầm/biến thể/số liệu mô phỏng), duyệt luật
  (hai giai đoạn và thời hạn), bảo vệ ví (biện pháp đang áp dụng và khác biệt với chia sẻ báo cáo).
  Các phần giải thích dùng cùng component hover/chạm/Escape như so sánh ví, không thay logic nghiệp vụ.

## Kiểm chứng

- Backend: **375 passed**, lần chạy lại trước tích hợp: **54,03 giây**, LLM/embedding local/mock.
- Frontend: `npm run build` qua, gồm typecheck.
- Kiểm tra chặn phản hồi `/v1/wallets`: chiều cao điện thoại trước/sau tải bằng nhau, form dịch **0px**
  ở desktop và mobile. `frontend/qa/wallet-loading-check.js` chạy lại được, kiểm tra thêm tooltip và mặc định so sánh.
- Vòng demo 5 bước và các ca biên đã chạy lại. Toàn bộ kết quả hai hướng trước đó ở
  [judge-evidence/r4/verification.md](judge-evidence/r4/verification.md).
- `design-flow`, `context-info-check`, `approved-plan-check` chạy lại sau khi bổ sung ⓘ đều PASS;
  cả 3 vị trí kiểm tra ở 1440px và 390px, có kiểm tra popup không bị che/cắt bởi khung cha.
- CI GitHub với Postgres đã thành công cho merge `ff40b65` (hai hướng bảo vệ và hotfix ví).
- Lỗi phép đo tương phản gradient landing của `ui-refactor` vẫn là lỗi đã ghi trong kế hoạch; không sửa landing
  hoặc sửa kỳ vọng để che lỗi. Race Postgres chưa chạy local, dành cho CI.
- Đo dev tổng hợp: người tiếp theo để trống nội dung được hỏi/giữ không trừ tiền **2/2**, lựa chọn đang được hướng
  dẫn dừng không trừ tiền **1/1**, đối chứng không bằng chứng không bị can thiệp **1/1**.
  Không phải held-out, không phải hiệu quả trên người thật; xem `bench/results/coached_dev.json`.

## Nhóm cần biết

- Quynh/bao cập nhật lời slide/video: câu hỏi phản chiếu chính nội dung người gửi; câu hỏi khớp luật tạo bằng chứng
  cho người sau; báo cáo muộn liên kết giao dịch trong cửa sổ. Không nói “nguyên văn lời kẻ gian”, tỉ lệ trên người thật
  hay số held-out mới.
- Demo có hướng dẫn vẫn **5 bước**. Có thể quay tay cảnh chị Thu chuyển cùng người nhận, để trống nội dung.
- Giới hạn: vẫn có thể bị dặn tránh lựa chọn mới; hội tụ cần ít nhất 2 người gửi lần đầu khác nhau, không cứu được
  nạn nhân đầu tiên chỉ bằng tín hiệu hội tụ. Sandbox chỉ thấy dữ liệu cùng workspace.
- Công tắc vận hành: `COACHED_CHALLENGE=0` tắt hướng câu hỏi mới; `INFLOW_RECIPIENT_EVIDENCE=0` tắt E3/E4 và giữ
  bằng chứng cũ; `INFLOW_SIGNAL=0` tắt toàn bộ hội tụ. Đổi env cần service khởi động lại, không cần build.
- Linh đã yêu cầu **push, merge vào main và deploy**. Phát hành từ main bằng `scripts/deploy.sh`, sau đó smoke
  trên workspace `smoke`; không dùng workspace đang tập dượt của giám khảo.
