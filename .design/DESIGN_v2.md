# ScamRelay · Thiết kế v2

V2 giữ câu chuyện **Báo cáo → Kiểm thử và duyệt → Bảo vệ giao dịch** của [v1](DESIGN_v1.md), đồng thời dành nhiều không gian hơn cho bốn khoảnh khắc xuất hiện trong video. Chốt hero tối tràn màn, ma trận giao dịch sạch, thẻ kích hoạt tối và khung ví desktop rộng 390 px. **Be Vietnam Pro** dùng xuyên suốt giao diện.

## Xem mockup

Mở [index.html](mockup/index.html) trong trình duyệt. Dùng các liên kết để nhảy đến từng khung. Chụp phần tử theo ID. Viewport 1500 px trở lên cho phép chụp đủ bề ngang desktop khi trình duyệt dành chỗ cho thanh cuộn.

| Khung | Kích thước gốc | Nội dung |
|---|---|---|
| [`#landing`](mockup/index.html#landing) | 1440 × 900 | Hero full-bleed, ba thẻ xếp chéo, CTA demo và đăng nhập thu gọn |
| [`#ops-flagged`](mockup/index.html#ops-flagged) | 1440 × 900 | 2/1.265, giao dịch kế toán bị khớp nhầm, khóa Duyệt và đề xuất sửa |
| [`#ops-live`](mockup/index.html#ops-live) | 1440 × 900 | 0/1.265, hai chấm hổ phách tắt, ổ khóa mở và thẻ Lá chắn đã bật |
| [`#wallet-desktop`](mockup/index.html#wallet-desktop) | 1440 × 900 | Sheet và biên lai trên hai bản xem của cùng khung điện thoại, cạnh panel so sánh |
| [`#landing-mobile`](mockup/index.html#landing-mobile) | 390 × 844 | Hero mobile, ba mốc theo chiều dọc và đăng nhập mở khi cần |

Nút **Phát lại** có ở landing desktop, FraudOps sau sửa và ví. Trong khung ví, bấm **Xem câu hỏi của chị Thu** để thấy dòng giải thích ngay trên sheet. Mockup trình bày dữ liệu tổng hợp. Đồng hồ `8,4` và `27,6` giây mang nhãn minh họa. Số dư `8.000.000 đ` là số dư ban đầu. Lượt trước luật chuyển `1.200.000 đ`, nên số dư trước và sau lượt bị dừng đều là `6.800.000 đ`. Mockup dùng các số và biên lai mẫu để minh họa bố cục. Bản chạy thật dùng response hiện hành cho từng kết quả.

## Tokens đã chốt

Dùng **Be Vietnam Pro** cho cả tiêu đề và thân bài. Một họ chữ giữ cùng phong cách tiếng Việt ở ba giao diện và giảm số font cần tải. Gói `@fontsource/be-vietnam-pro` 5.3.0 đã có trong worktree. Mockup import bốn tệp CSS tương đối từ `../../frontend/node_modules/@fontsource/be-vietnam-pro/`. Khi triển khai, import `400.css`, `600.css`, `700.css`, `800.css` từ gói qua Vite để giữ `unicode-range` và tải WOFF2 cùng origin. Mã hồ sơ/biên lai dùng monospace hệ thống. Bật `tabular-nums` cho tiền, tỉ số, đồng hồ và TTL.

| Token | Hex | Cách dùng |
|---|---|---|
| `canvas` · `surface` | `#F5F4F2` · `#FFFFFF` | Nền khoáng và bề mặt đọc |
| `ink` · `muted` · `line` · `control-border` | `#251B23` · `#5D5058` · `#DED7DC` · `#81737C` | Chữ, phân cách và viền trường. Chữ trên canvas đạt 15,17:1 và 6,94:1. Viền control trên canvas đạt 4,09:1. |
| `brand` · `brand-pressed` | `#C62173` · `#A81860` | CTA trên nền sáng, điều hướng và focus. Chữ trắng đạt 5,43:1 và 7,08:1. |
| `brand-soft` · `brand-ink` | `#FBE8F0` · `#8D174C` | Mục được chọn, đạt 7,59:1. Nút trên nền tối dùng `brand-soft` với chữ `hero`. |
| `hero` · `hero-raised` · `hero-muted` · `relay` | `#2A0F1C` · `#441B30` · `#F6DCE8` · `#FFAECC` | Nền tối, nền nâng, chữ phụ và đường tiếp sức. Trên `hero`, chữ trắng đạt 17,74:1, chữ phụ 13,79:1 và focus hồng 10,29:1. |
| `success` · `success-bg` | `#17603E` · `#EAF6EF` | Kết quả có xác nhận, gồm “0 khớp nhầm trong tập đã thử”. Đạt 6,81:1. |
| `warning` · `warning-bg` | `#7A450A` · `#FFF3DA` | Khớp nhầm, cảnh báo, giao dịch dừng hoặc tạm giữ. Đạt 7,11:1. |
| `danger` · `danger-bg` | `#A52324` · `#FDEDEE` | Lỗi, nghi xâm phạm hoặc giao dịch bị chặn. Đạt 6,46:1. |
| `neutral` · `neutral-bg` · `disabled-bg` | `#4B4E59` · `#EEF0F2` · `#EEE9EC` | Trạng thái trung tính đạt 7,26:1. Chữ `muted` trên nền khóa đạt 6,36:1. |
| `dot` · `dot-flag` | `#BBB5BB` · `#AB5B0E` | Ký hiệu đếm trong ma trận. Chấm khớp nhầm có thêm viền và chú giải riêng. Tỉ số bằng chữ là nội dung chính. |

| Hạng mục | Chốt |
|---|---|
| Thang chữ | Màn nghiệp vụ 28/36 px, tiêu đề khối 20/28, thân bài 16/24, nhãn 14/20, metadata 13/18. H1 landing 68/74 ở desktop 1440 và 32/36 ở mobile. Số kiểm thử 52/56, “0 đ rời ví” 44/48 desktop và 36/40 mobile. Quy đổi sang `rem`. |
| Spacing và grid | 4, 8, 12, 16, 20, 24, 32, 48, 64 px. Landing full-bleed với nội dung tối đa 1296 px. `/demo` giữ 60/40 từ 960 px, `/app` tối đa 760 px, FraudOps tối đa 1280 px. Ví desktop một khung 390 px cạnh panel từ 960 px. |
| Viền và chiều sâu | Control 8 px, panel 12 px, hero/thẻ kích hoạt 16 px, khung thiết bị 36 px. Panel thường dùng viền. Hero kiểm thử có bóng `0 8px 24px rgb(42 15 28 / 10%)`. Ba thẻ minh họa landing có bóng `0 16px 48px rgb(22 4 13 / 32%)` và nghiêng từ 3° đến 4°. |
| Motion | Easing `cubic-bezier(.2,.75,.25,1)`. Hover 120 ms, nét landing 640 ms, chấm hổ phách tắt trong 480 ms, khóa chuyển trong 220 ms, đường kích hoạt 480 ms, sheet vào 220 ms và ra 160 ms, lá chắn hiện 240 ms. Chip lệch nhau 55 ms, giới hạn hiệu ứng toàn hàng dưới 650 ms. `prefers-reduced-motion: reduce` hiển thị ngay trạng thái cuối. |
| Tương tác | Target tối thiểu 44 px, CTA chính 48 px. Focus 3 px và offset 3 px, dùng `brand-pressed` trên nền sáng và `relay` trên nền tối. Dùng chữ và icon cạnh trạng thái. Icon SVG hiện có dùng lưới 24 px, stroke 1,75–2, lá chắn kết quả lớn khoảng 50 px. |

## Bốn khoảnh khắc

### 1. Landing tối · vết tiếp sức chạy qua ba màn thu nhỏ

- Trên desktop, hero nền `#2A0F1C` chiếm màn đầu. Cột trái giữ H1 hiện có, **Xem demo có hướng dẫn** là CTA chính, **Kiểm tra ngay** dẫn đến `/app` và vẫn dùng được khi là khách. Đặt `LoginForm` trong phần thu gọn dưới CTA, mở và focus tên đăng nhập từ header. Form có trường đang điền tiếp tục mở khi đổi kích thước.
- Cột phải ghi **Minh họa luồng demo**, rồi đến báo cáo hộ cô Lan, luật kèm dải kiểm thử và biên lai của chú Hùng. Một nét chạy qua ba thẻ một lần, mỗi thẻ nhấn nhẹ khi đường tới điểm chuyển giao. Mobile xếp các mốc dọc và hiện CTA trước hình.
- Landing công khai có thể hiện nhãn định tính **Kiểm thử giao dịch sạch** khi chưa có response của lượt demo. Chữ “0 đ rời ví” thuộc biên lai minh họa đã ghi nhãn. Các tỉ số và số đo của một lượt thật lấy từ response của lượt đó.

### 2. Proof trong FraudOps · 1.265 giao dịch sạch và ổ khóa

- Đặt `RegressionHero` cạnh vùng Duyệt. Tỉ số `benign_flagged/benign_checked`, ví dụ sạch, câu mẫu và lý do khóa nằm cùng khung 1440 × 900. Ma trận vẽ đúng `benign_checked` chấm, tối đa 55 cột, tô `benign_flagged` chấm đầu hổ phách. Dùng chú thích “Mỗi chấm là một giao dịch. Chấm khớp nhầm xếp đầu lưới.” Dãy chấm và chip có `aria-hidden`, còn tỉ số và chú giải đọc được bằng chữ. `flagged_examples` nằm cạnh biểu đồ, với `top_anchor` ghi đúng là câu mẫu khớp nhất.
- Sau khi Mai lưu và kiểm thử lại **đúng phiên bản**, cập nhật tỉ số ngay. Nếu tỉ số sạch về 0, chấm hổ phách tắt. Viền/biểu tượng khóa chuyển trạng thái theo `canApprove` và lý do hiện hành, bao gồm điều kiện của bước demo. Giữ một nút **Duyệt luật** thực, cùng editor và quy trình lưu hiện tại. Kết quả lần đầu đã sạch cũng vào được bước kế thông qua hotfix độc lập.
- Chip biến thể dùng `variants_triggered/variants_checked` và sáng lần lượt. Đây là cách đếm trực quan, giống ma trận. Thẻ **Đề xuất cách sửa** đã thiết kế trong mockup. P0 quay đường sửa thủ công. P1 nối API đề xuất, giữ giới hạn ba phương án và kiểm thử lại sau khi chọn, lưu.

### 3. Lá chắn đã bật · đường tiếp sức hoàn tất

- Khi `approve` trả thành công, thẻ tối hiện **Lá chắn đã bật**, giai đoạn và thời hạn từ luật. Đường nối đi hết ba mốc sau khi server xác nhận. Hai số lớn đọc trực tiếp `clock.ai_seconds` và `clock.human_seconds`, định dạng `vi-VN`. Số trên màn xuất hiện liền để giám khảo đọc được ngay.
- Đặt **Thử lại giao dịch** sát thẻ để cắt thẳng sang ví. Nếu người dùng mở lại luật mà response đồng hồ đã rời state, hiện trạng thái và mốc `activated_at`/`expires_at` đang có. Giữ thống kê và thu hồi ở luồng hiện tại.

### 4. Ví 390 px · hỏi mục đích và giữ nguyên số dư

- Chốt khung 390 px trên desktop. Đây là màn phía người dùng trong video, đứng cạnh panel **Cùng một giao dịch**. Mockup đặt hai bản xem của khung cạnh nhau để chụp một ảnh. UI thật chỉ dùng một khung và thay trạng thái theo response. Mobile thật mở cùng bố cục toàn bề ngang, bỏ viền thiết bị.
- Sheet hiện câu hỏi trung lập, `context_notice_vi` nếu có, rồi cảnh báo chống bị dặn, các lựa chọn và nút **Xác nhận mục đích**. Cảnh chú Hùng dùng câu hỏi thường. Cảnh chị Thu đặt dòng server trả về ngay dưới câu hỏi, kể cả khi nội dung chuyển khoản trống. Lựa chọn đầu tiên luôn do người dùng chọn. Giữ Radix Portal ngoài `#root` để giữ focus trap và assertion nền bị ẩn. Desktop canh sheet theo khung bằng CSS và vị trí khung đang hiển thị. Viewport thấp dùng sheet bám đáy với nội dung và nút xác nhận cuộn tới được.
- Sau quyết định `STOP_AND_EXPLAIN`, focus heading **Đã dừng giao dịch**. Lá chắn vào nhẹ, **0 đ rời ví** và hai snapshot số dư xuất hiện cùng lúc bằng số thật. Lấy số dư của ví đang thực hiện ngay trước request từ giá trị đang có và lấy số sau từ lần làm mới đúng ví. Nếu refresh lỗi, hiện trạng thái chưa cập nhật và cho làm mới số dư. Panel cạnh điện thoại giữ số tiền/người nhận và quyết định trước/sau trong demo. Tại clip, giữ biên lai trên màn đủ để đọc cả hai số dư.

## P0 · Tối đa 7 giờ cho một engineer

Thời lượng dưới đây gồm build và QA. Nếu bắt đầu lúc 12:30, 7 giờ công kết thúc khoảng 19:30 và còn 2,5 giờ đệm trước 22:00. Tách hotfix gate 0 khớp nhầm khỏi nhánh giao diện để ghép bản của quynh nếu đã có. Việc sửa code thuộc chủ frontend, theo mốc freeze và điều kiện hotfix trong PLAN.

| Thứ tự | Hạn mức | Việc và file dự kiến trong `frontend/` |
|---|---:|---|
| 1 | 20 phút | Chốt token và import Be Vietnam Pro. `src/main.tsx`, `src/style.css`. Dùng dependencies đã cài. |
| 2 | 70 phút | Landing full-bleed, ba thẻ, SVG một nét, CTA và khối login. `src/landing.tsx`, `src/landing.css`, `src/icon.tsx`. |
| 3 | 30 phút | Hiện thanh 5 bước desktop và thanh gọn mobile. Giữ state/navigation cũ. `src/demo-guide.tsx`, `src/demo-landing.tsx`, `src/landing.css`, `src/style.css`. |
| 4 | 85 phút | Tạo `src/regression-hero.tsx` cho ma trận và tỉ số. `src/ops.tsx` truyền `RegressionResult`, điều kiện khóa và `clock` đã có. Đưa ví dụ và lý do khóa lên cạnh hero, tạo thẻ activation bằng JSX/CSS, giữ các handler. `src/ops.tsx`, `src/regression-hero.tsx`, `src/style.css`, `src/icon.tsx`. |
| 5 | 90 phút | CSS khung 390 px, sheet và receipt. Thêm `context_notice_vi`, đọc snapshot trước và sau từ dữ liệu đang có, dùng lại so sánh. `src/wallet.tsx`, `src/purpose-question.tsx`, `src/transfer-comparison.tsx`, `src/style.css`, `src/icon.tsx`. |
| 6 | 15 phút | `/app` nhận token mới, đưa trạng thái và ba việc lên trước disclosure của nội dung đã gửi. `src/help.tsx`, `src/style.css`. |
| 7 | 110 phút | `npm run build`, kiểm tra trực quan 1440 × 900/390 × 844, chạy QA và quay thử trọn lượt. Chỉ cập nhật selector và assertion bị ảnh hưởng trong `qa/guided-demo.js`, `qa/auth-and-layout.js`, `qa/ui-refactor.js`, `qa/demo-edge-cases.js`, `qa/full-feature-check.js`. |
| **Tổng** | **420 phút** | **7 giờ**, dành riêng cho các khung cần quay và nghiệm thu. |

Giữ nhãn và role của form, `#rule-test`, `.regression-results`, `.metric--success`, `.balance-card strong`, `.dialog-content` nơi QA đang dùng. Thay đổi có chủ đích là form landing desktop thu gọn. Đổi bài test từ chờ form tự hiện sang mở bằng link **Đăng nhập**, xác nhận focus vào **Tên đăng nhập**, giữ dữ liệu khi resize và xác nhận hành vi sau đăng nhập. Chạy demo thường có khớp nhầm và lượt đã sạch ngay khi bản gate được ghép. Với ví, test số dư thật, cảnh chị Thu, pending/expired, trả focus, chữ 200% và ít chuyển động. Chạy các script reset trên workspace tổng hợp local.

Nếu thiếu giờ, giảm bóng/hiệu ứng tới đích về transition đơn và dùng bố cục CSS sẵn có cho panel so sánh. Giữ đủ hai khung bằng chứng **khớp nhầm + khóa** và **0 đ + số dư**. Đề xuất sửa, `known_recipient_only` và sắp lại bảng thống kê là P1. Giữ chức năng đang có để quay sáng 03/12 và nộp trước 18:00.

## Giữ từ v1

- Chẩn đoán về thứ bậc thông tin, lỗi gate 0 khớp nhầm, các trạng thái rỗng/đang tải/lỗi và nguồn Gemini dự phòng. Luồng sửa tay, kiểm thử đúng phiên bản, khóa duyệt có lý do, ghi đè theo luật và thu hồi có xác nhận.
- Điều hướng và năm bước demo như hiện hành. Consent chủ động, reset có xác nhận, giữ bản nháp, khóa điều hướng khi đang gửi, còn thay đổi hoặc challenge đang chờ. Đăng nhập đưa về đúng màn.
- `/app` giữ ba việc cần làm, phân biệt mức thao túng/nghi xâm phạm/chưa rõ, biện pháp bảo vệ đã xác nhận, Markdown, thông báo dữ liệu và kênh chính thức từ registry.
- Tương phản AA, chữ 200%, bàn phím, reduced motion, thông báo theo vai trò truy cập và tiếng Việt có dấu. VietWallet Sandbox trung tính, dữ liệu tổng hợp và tiền mô phỏng.
- Hợp đồng OpenAPI, route, StagePolicy, quyền quyết định phía server và cách điền dữ liệu demo tiếp tục theo SPEC. Mockup và tài liệu nằm trong `.design/`.
