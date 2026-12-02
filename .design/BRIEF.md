# Brief thiết kế lại giao diện ScamRelay (02/12/2026)

## Bối cảnh
- Hackathon MoMo Tech Contest 2026, chủ đề "Imagine the Future Workspace (Human Centered. AI Powered.)", chống lừa đảo.
  Nộp 03/12 18:00: video ≤ 3 phút quay trên web thật, slide, URL cho giám khảo tự thử. Giao diện là điểm neo mắt quan
  trọng nhất: phải bắt mắt, "wow", dễ hiểu ngay lần đầu, nhưng vẫn đáng tin (sản phẩm an ninh tài chính).
- Câu chuyện (đọc `SCAMRELAY_ABOUT.md` §1, §3, §7): **Khoanh vùng → Tiếp sức → Chặn đúng**. Cô Lan bị giả danh cán bộ
  thuế; con trai Tuấn dán đoạn chat → app ra 3 việc cần làm + tạm giữ bảo vệ ví. Báo cáo (có đồng ý) sang chị Mai
  (FraudOps): AI biên dịch thành luật → kiểm thử hồi quy trên 1.265 giao dịch sạch BẮT ĐƯỢC chỗ AI sai (khớp nhầm
  "phí dịch vụ kế toán") → nút Duyệt bị khóa → Mai sửa (hoặc chọn 1 trong ≤ 3 "đề xuất cách sửa" đã kiểm thử sẵn) →
  duyệt → đồng hồ "AI x giây · con người y giây". Chú Hùng (người tiếp theo) chuyển đúng giao dịch trước đó lọt, giờ
  được hỏi một câu trung lập về mục đích; chọn mục đích khớp thủ đoạn → lệnh dừng, 0đ rời ví. Chị Thu chuyển cùng tài
  khoản với nội dung trống vẫn được hỏi (dòng tiền hội tụ). Mua hàng thật vẫn qua.
- Điều làm sản phẩm khác biệt và phải NHÌN THẤY được trên UI: (1) một báo cáo của nạn nhân thành lá chắn cho người
  tiếp theo trong vài chục giây; (2) AI chỉ viết nháp — máy kiểm thử bắt lỗi AI — con người duyệt; (3) không bắt nạn
  nhân tự nhận bị lừa, không làm phiền người mua thật.

## Giao diện hiện tại
- Ảnh chụp: `.design/shots_before/*.png` (1440×900 desktop, 390×844 mobile; server local, dữ liệu tổng hợp).
- Code: `frontend/src/*` (React 19 + Vite 7 + TypeScript + Tailwind 4 qua `@tailwindcss/vite`, CSS chính ở
  `style.css`, `landing.css`). Điều hướng và quyết định UX hiện hành: `docs/UX_FUNCTION_FIRST.md` (quynh).
- Type API sinh từ OpenAPI: `frontend/src/api-schema.d.ts` (không viết tay type trùng backend).
- Backend đã có nhưng UI CHƯA hiển thị: `POST /v1/fraudops/rules/{id}/fix-suggestions` (≤ 3 phương án đã kiểm thử
  sẵn: `title_vi`, `detail_vi`, `kind`, `recommended`, `draft`, `added_exclusions`, `regression` xem trước),
  `ChallengeOut.context_notice_vi` (dòng giải thích cảnh chị Thu), `Condition.known_recipient_only` (cụm loại trừ chỉ
  áp với người quen), ví `W-THU`. Thống kê luật: `GET /v1/fraudops/rules/{id}/stats`; đồng hồ kích hoạt trong response
  approve (`clock.ai_seconds`, `clock.human_seconds`).
- Lỗi đã biết: demo có hướng dẫn kẹt ở bước Duyệt khi kiểm thử đạt 0 khớp nhầm ngay lần đầu (`ops.tsx`
  `savedVersion`, dòng ~165 và ~235).

## Tham khảo phong cách: Oil UI (https://ui.oiloil.org/vi/)
Đây là thư viện màn mẫu do AI sinh (không phải bộ component React). Những mẫu hợp với sản phẩm:
- **Pact** (ứng dụng ngân hàng số, 390×844): Home số dư + giao dịch gần đây, Transfer chọn người nhận → bàn phím số →
  xác nhận → thành công. Hợp nhất cho luồng ví và màn xác nhận chuyển tiền.
- **Monolith** (landing khóa bảo mật + thẻ doanh nghiệp): nền khoáng nhạt `#EAECEB`, khối espresso-burgundy
  `#2A0F14`, nhấn `#5E1B28`/`#4A121F`, trắng; Inter chữ đậm hai tông; thẻ donut SVG tương tác, tab dạng pill, thẻ nổi
  có chuyển động. Cảm giác tin cậy + an ninh. (Màu nhấn burgundy là thương hiệu; cảnh báo lừa đảo cần đỏ/hổ phách riêng.)
- **Vesper · Sổ quyết toán** (console back-office 1440×900): drill-down ngoại lệ, dòng thời gian trạng thái, payload,
  thao tác retry, bảng lệnh nhanh; nền giấy lạnh, số tiền monospace. Hợp với console FraudOps (dày thông tin, rõ trạng thái).
- **Global Settlement** (dashboard thanh toán): nav trái, 4 KPI, biểu đồ, thẻ ảo tối màu, giao dịch gần đây, thao tác
  nhanh mở dialog. **Cloud Cluster Monitor**: icon rail, gauge, cảnh báo — tham khảo layout console.
- **Cairn** (landing treasury): wow nhất (Playfair Display cho H1/H2, Inter, `#0088CC`), nhưng cấm đỏ/xanh lá cho trạng
  thái — xung đột với cảnh báo lừa đảo.
- Nguyên tắc "chống UI AI chung chung" của Oil UI: tránh nhãn pill phát sáng, thanh nhấn trái, thẻ lồng 3 tầng, số liệu
  bịa; số tiền và trạng thái phải truy được về bằng chứng; hành động có hệ quả phải nói rõ hệ quả.

## Ràng buộc cứng
1. Không đổi API, schema, logic quyết định hay route hiện có; chỉ đổi lớp trình bày + nối UI cho các endpoint đã có ở
   trên. Không viết tay type trùng `api-schema.d.ts`.
2. Tiếng Việt có dấu cho mọi chữ hiển thị; font phải hỗ trợ đầy đủ tiếng Việt. Không tải font/CSS/JS từ CDN ngoài
   (ứng dụng chỉ gọi ra ngoài tới Gemini): font phải đóng gói cục bộ (gói npm @fontsource… hoặc file woff2 trong repo).
3. Ví tham chiếu là **VietWallet Sandbox** (thương hiệu trung tính): không dùng logo MoMo; tên MoMo chỉ ở kênh hỗ trợ
   chính thức lấy từ registry. Nhóm đã chốt giữ tông đỏ hồng hiện tại, nhưng có thể đề xuất bảng màu khác nếu có lý do
   mạnh (nói rõ đánh đổi).
4. Trung thực: không bịa số liệu, không KPI giả; mọi số hiển thị lấy từ API. Giữ các dòng "dữ liệu tổng hợp, không
   chuyển tiền thật". Không ngụ ý ScamRelay là sản phẩm của MoMo.
5. Giữ khả năng truy cập (nhãn form, role, focus, tương phản, chữ 200%, bàn phím) và giữ nguyên nhãn/role mà script
   `frontend/qa/*.js` đang dùng (ví dụ textbox "Tên đăng nhập", nhãn "Mật khẩu", nút "Đăng nhập", "Xác nhận mục đích")
   hoặc cập nhật script cho khớp.
6. Không thêm dependency nặng (thư viện animation/chart lớn). Ưu tiên CSS + SVG thuần; nếu cần gói nhỏ thì nêu rõ.
7. `npm run build` (gồm typecheck) phải qua.
