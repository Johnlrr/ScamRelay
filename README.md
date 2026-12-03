# ScamRelay

**Một báo cáo từ người bị lừa hôm nay trở thành lời cảnh báo cho người tiếp theo.**

🔗 **Dùng thử:** https://scamrelay-1.onrender.com
🎬 **Xem kịch bản demo từng bước (có ảnh):** https://scamrelay-1.onrender.com/demo/kich-ban

Dự án tham gia **MoMo Tech Contest 2026**, chủ đề *Imagine the Future Workspace (Human Centered. AI Powered.)*.

---

## Vấn đề

Kẻ lừa đảo thay thủ đoạn liên tục. Hệ thống chống gian lận thường chỉ chặn được thủ đoạn đã biết, nên người bị lừa đầu tiên gần như không được bảo vệ. Báo cáo của họ cũng mất nhiều thời gian mới tới được đội chống gian lận.

## ScamRelay làm gì

ScamRelay biến báo cáo của người bị lừa thành lớp bảo vệ cho người sau, theo 4 bước:

1. **Người dùng bị lừa** chuyển tiền theo một thủ đoạn mới.
2. **Báo cáo sau khi bị lừa:** người dùng bấm nút đỏ "Báo cáo bị lừa" trong lịch sử giao dịch, kể lại sự việc và đính kèm ảnh đoạn chat.
3. **AI điều tra, con người quyết định:** các tác tử AI phân tích hồ sơ, tìm vụ tương tự và đề xuất một luật phòng vệ đã được kiểm thử. Chuyên viên xem lại rồi duyệt.
4. **Người sau được bảo vệ:** khi có người chuyển tiền theo đúng thủ đoạn đó, ví dừng lại hỏi mục đích và cảnh báo *"Đã có người bị lừa với thủ đoạn này"*.

Mọi thứ chạy trong **VietWallet**, một ví thử nghiệm với dữ liệu tổng hợp, không có tiền thật.

---

## Tính năng chính

### 👤 Người dùng

**Thư viện tình huống (Judge mode):** chọn một tình huống mô phỏng có kèm ảnh chat, bấm "Chèn vào ví" để thử ngay.

![Thư viện tình huống](frontend/public/demo-steps/01-thu-vien.jpg)

**Kiểm tra trước khi chuyển:** ví có ô đính kèm ảnh đoạn chat, để kiểm tra nghi vấn trước khi chuyển tiền.

![Ví kèm ảnh đoạn chat](frontend/public/demo-steps/02-lan-dien-vi.jpg)

**Báo cáo bị lừa:** đã chuyển rồi mới phát hiện vẫn báo cáo được. Người dùng nhận ngay hướng dẫn xử lý và một mã hồ sơ.

![Báo cáo kèm ảnh chat](frontend/public/demo-steps/05-bao-cao-anh-chat.jpg)

**Kiểm tra tin nhắn:** dán đoạn chat hoặc tải ảnh lên để nhận đánh giá rủi ro và các bước nên làm.

### 🛡️ Quản trị viên

**Tác tử AI điều tra:** mỗi hồ sơ được tác tử Điều tra phân loại, sau đó tác tử Phòng vệ đề xuất luật và kiểm thử luật đó trên giao dịch sạch. Từng bước hiện trên dòng thời gian.

![Tác tử AI đang điều tra](frontend/public/demo-steps/07-tac-tu-dang-chay.jpg)

**Chờ duyệt:** AI chỉ đề xuất. Không luật nào được bật khi chưa có chuyên viên duyệt.

![Tab Chờ duyệt](frontend/public/demo-steps/09-cho-duyet.jpg)

![Quản trị viên duyệt luật](frontend/public/demo-steps/10-quan-tri-vien-duyet.jpg)

**Tổng quan:** số hồ sơ, các luật đang chạy và xu hướng thủ đoạn.

### 🔁 Người tiếp theo được bảo vệ

Chuyển tiền theo đúng thủ đoạn đã được duyệt thì ví sẽ hỏi lại mục đích. Nếu mục đích khớp với thủ đoạn, giao dịch dừng lại và 0 ₫ rời khỏi ví. Ví kèm 3 bước an toàn: tạm ngưng liên lạc, không đưa OTP hay mật khẩu, xác minh qua kênh chính thức.

![Người sau được hỏi mục đích](frontend/public/demo-steps/12-hung-duoc-hoi.jpg)

![Cảnh báo đã có người bị lừa](frontend/public/demo-steps/13-hung-canh-bao.jpg)

---

## Cách trải nghiệm nhanh

Mở web là vào thẳng, không cần đăng nhập. Thanh trên cùng có 3 lối vào:

| Lối vào | Nên làm gì |
|---|---|
| **Kịch bản demo** | Xem trước toàn bộ câu chuyện qua 13 ảnh chụp từ một lượt chạy thật. |
| **Người dùng** | Chọn tình huống → Chèn vào ví → Kiểm tra và chuyển. Muốn báo cáo thì vào Lịch sử giao dịch, bấm "Báo cáo bị lừa". |
| **Quản trị viên** | Mở tab Chờ duyệt, xem hồ sơ do AI điều tra, rồi duyệt luật. |

## Ghi chú trung thực

- Toàn bộ dữ liệu là tổng hợp. Ảnh chat trong thư viện là ảnh mô phỏng.
- Một số số liệu trên giao diện chỉ để màn hình không trống: giao dịch mẫu trong lịch sử và biểu đồ xu hướng. Chúng được gắn nhãn **"Mô phỏng"** và không phải số đo.
- Trong một lượt chạy thật, luật sinh ra từ báo cáo không chặn nhầm giao dịch sạch nào (0/1.265) và bắt được 5/6 biến thể của thủ đoạn.
- Hệ thống dùng Gemini để phân tích. Quyết định chặn hay cho qua luôn do quy tắc và con người kiểm soát, không do AI tự quyết.

---

Tài liệu sản phẩm chi tiết: [`SCAMRELAY_ABOUT.md`](SCAMRELAY_ABOUT.md) · Tài liệu kỹ thuật: [`SPEC.md`](SPEC.md)
