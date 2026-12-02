# Thiết kế lại ScamRelay

**Chốt hướng “Đường tiếp sức”.** Một đường nối ba điểm **Báo cáo → Luật đã được duyệt → Lá chắn trên ví**. Trang giới thiệu cho thấy cả đường đi trong một cái nhìn. Trong demo, từng điểm chỉ hoàn tất khi hệ thống ghi nhận sự kiện tương ứng. Hai khung hình cần đầu tư nhất là **giao dịch sạch khiến nút Duyệt bị khóa** và **“0 đ rời ví” đứng cạnh số dư trước/sau**.

Thiết kế này dựa trên brief, tài liệu UX, mã hiện tại và ảnh chụp. Tôi giữ các quyết định về điều hướng trong tài liệu UX mới hơn, đối chiếu hành vi nghiệp vụ với SPEC và hợp đồng OpenAPI. Giai đoạn này chỉ đọc và thiết kế, chưa sửa file hay chạy build hoặc QA. [Brief](../.design/BRIEF.md) · [UX hiện hành](../docs/UX_FUNCTION_FIRST.md)

## 1. Chẩn đoán giao diện hiện tại

| Vấn đề | Tác động | Căn cứ |
|---|---|---|
| 1. Landing dành nhiều diện tích cho form đăng nhập. Ba biểu tượng nhỏ ở cuối phần giới thiệu phải gánh toàn bộ câu chuyện sản phẩm. | Người xem hiểu đây là công cụ kiểm tra tin nhắn, nhưng dễ bỏ lỡ chuyện một báo cáo có thể bảo vệ người khác. | [Landing desktop](../.design/shots_before/01-landing-desktop.png) |
| 2. Landing mobile dùng gần hết màn đầu cho chữ và hai CTA xếp dọc. | Chuỗi chuyển giao xuất hiện muộn, ba nhãn nhỏ phải chia chiều ngang dù độ dài khác nhau. | [Landing mobile](../.design/shots_before/01-landing-mobile.png) |
| 3. Demo kể được về các nhân vật, nhưng lộ trình nằm sau mục thu gọn cả lúc giới thiệu lẫn trong lượt chơi. | Giám khảo khó biết mình sắp làm gì và bằng chứng nào mở được bước kế tiếp. | [Demo desktop](../.design/shots_before/02-demo-landing-desktop.png) · [DemoGuide](../frontend/src/demo-guide.tsx:42) |
| 4. Kết quả kiểm tra, chia sẻ và bổ sung đều là những khối trắng nặng như nhau. | Trên mobile, người đang lo đọc một trang dài trước khi phân biệt việc cần làm ngay với việc có thể làm sau. | [Kết quả `/app` trên mobile](../.design/shots_before/04-app-result-mobile.png) |
| 5. Hàng đợi FraudOps dùng cả đoạn tóm tắt làm tên hàng. | Một hồ sơ chiếm nhiều dòng mà trạng thái, thời điểm và luật liên quan vẫn khó quét. | [Hàng đợi FraudOps](../.design/shots_before/05-ops-queue-desktop.png) |
| 6. Số đo hồi quy, giao dịch sạch bị khớp nhầm, câu mẫu gây nhầm và nút Duyệt nằm xa nhau. | Khoảnh khắc đáng giá nhất của FraudOps bị biến thành một bài cuộn trang. | [Màn soạn luật và kiểm thử](../.design/shots_before/06-ops-rule-desktop.png) |
| 7. Nhánh demo đạt 0 khớp nhầm ngay lần đầu có thể kẹt. | `compile()` đặt `savedVersion` về `null`, còn điều kiện qua bước 3 và Duyệt đòi trường đó bằng phiên bản luật. Giám khảo bị buộc phải sửa một bản đã đạt. | [Điều kiện chuyển bước](../frontend/src/ops.tsx:160) · [Điều kiện duyệt](../frontend/src/ops.tsx:227) |
| 8. Sau duyệt, bằng chứng chuyển giao thiếu điểm neo khi mở lại màn. | Đồng hồ chỉ hiện sau response duyệt trong lượt đang mở. Ảnh sau duyệt chụp cảnh luật đã bật ở sidebar nhưng vùng chính quay về “Chọn một hồ sơ”. | [FraudOps sau duyệt](../.design/shots_before/07-ops-approved-desktop.png) |
| 9. Ví đặt form dài trước kết quả. | Trên mobile, người xem phải đi qua form để thấy giao dịch đã dừng. “0 đ rời ví” nằm trong lời giải thích hoặc so sánh demo, chưa được đặt cạnh số dư. | [Kết quả ví trên mobile](../.design/shots_before/10-wallet-outcome-mobile.png) |
| 10. Câu hỏi mục đích đã có bottom sheet trên mobile, nhưng cảnh chị Thu thiếu lời giải thích riêng. | Khi ghi chú chuyển khoản trống, câu hỏi xuất hiện mà người dùng chưa biết vì sao. Mã hiện chỉ render cảnh báo chống bị dặn trước. | [Bottom sheet hiện tại](../.design/shots_before/09-wallet-challenge-mobile.png) · [PurposeChoices](../frontend/src/purpose-question.tsx:5) |

## 2. Ý tưởng chủ đạo — Đường tiếp sức

Dùng ba dấu hiệu có thể nhận ra ở kích thước nhỏ: **bong bóng tin nhắn**, **tờ luật có dấu kiểm**, **lá chắn cạnh ví**. Trên landing, ba dấu hiệu nằm trên một đường có hướng và có nhãn “Báo cáo”, “Kiểm thử và duyệt”, “Bảo vệ giao dịch”. Trong demo, đường này mở thành năm bước. Mốc luật chỉ sáng khi API xác nhận có hiệu lực. Mốc lá chắn ở kết quả đi cùng quyết định thật của ví.

**Trong 10 giây đầu**, giám khảo thấy thông điệp “Một báo cáo có thể bảo vệ người chuyển tiền tiếp theo” bên dưới CTA **Kiểm tra ngay**. Một nét chạy một lần từ báo cáo qua dấu kiểm đến lá chắn, khoảng 640 ms. Toàn bộ nhãn có mặt ngay từ khung hình đầu. Giám khảo có thể bấm **Xem demo có hướng dẫn** ngay.

| Thời gian video | Khung hình cần đọc được khi dừng video |
|---|---|
| 0:00–0:15 | Mở trên landing, nối thẳng sang Demo. Nêu ngắn vấn đề ở khoảnh khắc trước khi chuyển tiền. |
| 0:15–0:45 | Tuấn kiểm tra hộ. Camera giữ trên ba việc cần làm, biện pháp bảo vệ ví được API xác nhận và thao tác chủ động đồng ý chia sẻ. |
| 0:45–1:00 | Ghi kết quả trước luật của chú Hùng. Giữ người nhận, số tiền và nội dung để đối chiếu cùng một giao dịch ở bước 5. |
| 1:00–1:55 | Giữ **x/n sạch khớp nhầm**, một ví dụ hợp lệ và **Duyệt đang khóa** trong cùng khung hình. Mai sửa, lưu, kiểm thử lại, rồi tự duyệt. Cắt vào đồng hồ hai mốc do API trả về. |
| 1:55–2:35 | Chạy lại giao dịch của chú Hùng. Câu hỏi hỏi về mục đích. Sau phản hồi của ví, giữ khung hình **“0 đ rời ví”** và hai số dư. Nếu lượt thử có đủ tín hiệu, thêm cảnh chị Thu để trống nội dung và đọc dòng giải thích trên sheet. |
| 2:35–3:00 | Hiện một giao dịch mua hàng hợp lệ thực sự đi qua. Dùng thời gian còn lại cho `/docs` hoặc số liệu đã được đội kiểm chứng. |

Ưu tiên quay một lượt thật có khớp nhầm để Mai có việc cần sửa. Nếu lần chạy đầu sạch, hiện kết quả đó và cho Mai đi tiếp. Nếu thiếu thời lượng, cắt cảnh mở rộng của chị Thu trước khi cắt bằng chứng kiểm thử hoặc số dư của chú Hùng. [Kịch bản sản phẩm](../SCAMRELAY_ABOUT.md:424)

## 3. Hướng thị giác

| Phương án | Lấy từ mẫu trong brief | Bỏ |
|---|---|---|
| **A · Đường tiếp sức** | **Monolith** cho nền khoáng sáng, mảng burgundy và chữ sans đậm. **Vesper** cho bảng bằng chứng, phiên bản và thời điểm. **Pact** cho thứ tự số dư → thông tin chuyển → xác nhận → biên lai. | Donut tương tác, thẻ nổi, cụm pill, bàn phím số dựng riêng. |
| **B · Hồ sơ phòng vệ** | **Cairn** cho tiêu đề serif và nhịp trang biên tập. **Global Settlement** cho bố cục dashboard. **Cloud Cluster Monitor** cho hàng trạng thái dễ quét. | Quy tắc cấm đỏ/xanh của Cairn, gauge trang trí, icon rail và bốn KPI cố định. |

**Chốt A.** Giữ được đỏ hồng đội đã chọn và đặt cá tính vào đúng ba điểm của câu chuyện. Mảng burgundy tập trung ở minh họa landing và lúc luật có hiệu lực. Các màn người dùng giữ nền sáng, còn FraudOps dùng mật độ cao hơn cho bằng chứng. B phù hợp với một trang thuyết trình riêng, nhưng đòi thêm một hệ chữ và dùng nhiều diện tích hơn cho dashboard. [Mẫu tham khảo trong brief](../.design/BRIEF.md)

## 4. Design tokens

### Màu

Các tỷ lệ dưới đây được tính trên cặp màu đặc. Kiểm tra lại màu sau khi áp CSS thực tế, gồm hover, focus và các vùng có nền pha màu.

| Token | Hex | Vai trò và tương phản |
|---|---|---|
| `canvas` / `surface` | `#F5F4F2` / `#FFFFFF` | Nền khoáng và bề mặt đọc. |
| `ink` / `muted` | `#251B23` / `#5D5058` | Chữ chính **15,17:1** và chữ phụ **6,94:1** trên canvas. |
| `line` / `control-border` | `#DED7DC` / `#81737C` | Đường phân cách và viền tương tác. Viền control đạt **4,49:1** trên trắng, **4,09:1** trên canvas. |
| `brand` / `brand-pressed` | `#C62173` / `#A81860` | CTA, link và dấu tuyến. Chữ trắng trên CTA **5,43:1**, khi hover/pressed **7,08:1**. |
| `brand-soft` / `brand-ink` | `#FBE8F0` / `#8D174C` | Mục đang chọn và bước hiện tại, **7,59:1**. |
| `hero` / `hero-muted` | `#2A0F1C` / `#F6DCE8` | Minh họa và thẻ kích hoạt. Chữ trắng **17,74:1**, chữ phụ **13,79:1** trên `hero`. |
| `success-ink` / `success-bg` | `#17603E` / `#EAF6EF` | Giao dịch đã thực hiện hoặc kiểm thử đạt tiêu chí ghi trên nhãn, **6,81:1**. |
| `warning-ink` / `warning-bg` | `#7A450A` / `#FFF3DA` | Dấu hiệu thao túng, khớp nhầm, câu hỏi mục đích, giao dịch tạm giữ hoặc đã dừng vì khớp thủ đoạn, **7,11:1**. |
| `danger-ink` / `danger-bg` | `#A52324` / `#FDEDEE` | Nghi lộ thông tin đăng nhập, giao dịch bị chặn, lỗi và xác nhận thao tác phá hủy, **6,46:1**. |
| `neutral-ink` / `neutral-bg` | `#4B4E59` / `#EEF0F2` | Chưa đủ thông tin, bản nháp, đang tải, **7,26:1**. |
| `disabled-bg` | `#EEE9EC` | Chữ `muted` **6,36:1**. Lý do vô hiệu hóa hiện bằng chữ ngay cạnh control. |
| `focus` / `focus-on-dark` | `#A81860` / `#FFAECC` | Viền focus 3 px, offset 3 px. **6,44:1** trên canvas, **10,29:1** trên hero. |

Ngưỡng nghiệm thu là **4,5:1 cho chữ**, **3:1 cho viền control và dấu hiệu focus**. Mỗi trạng thái có nhãn chữ, dùng icon khi cần nhận biết nhanh. Đỏ hồng chỉ biểu thị nhận diện hoặc điều hướng. Ví dùng bề mặt trung tính, màu an toàn theo quyết định và màu thương hiệu ở CTA của ứng dụng.

### Chữ, bố cục và chuyển động

| Hạng mục | Thông số |
|---|---|
| Font | `@fontsource-variable/inter`, CSS được import từ gói và WOFF2 do Vite phục vụ cùng ứng dụng. Stack `"Inter Variable", system-ui, sans-serif`. Kiểm tra subset tiếng Việt trong build bằng các chữ “giữ”, “chuyển”, “kiểm thử”, “đ”. Mã hồ sơ và mã biên lai dùng `ui-monospace, monospace`. Tiền, tỉ số và thời gian dùng `tabular-nums`. |
| Thang chữ | Metadata **13/18**, nhãn **14/20** 600, thân bài **16/24** 400, mô tả lớn **18/28**, tiêu đề khối **20/28** 650, H1 màn nghiệp vụ **28/36** 720, H1 landing **48/56** desktop và **32/40** mobile. Số hero **44/52**, mobile **36/44**. Quy đổi sang `rem`, tránh cắt dòng bằng chiều cao cứng. |
| Spacing | Bậc **4, 8, 12, 16, 20, 24, 32, 48, 64 px**. Gutter mobile 16 px, desktop 32 px. Panel 16/24 px, hero 24/32 px. Khoảng giữa nhãn và trường 8 px. Control cao tối thiểu 44 px, CTA chính 48 px, hàng chọn mục đích tối thiểu 52 px và cao theo chữ. |
| Grid | Landing và Demo tối đa 1200 px, **60/40 từ 960 px**. `/app` tối đa 760 px. Ví tối đa 960 px, hai cột từ 960 px. FraudOps tối đa 1280 px, hàng đợi **240–264 px** từ 1024 px. Dùng `minmax(0, 1fr)` để chuỗi dài xuống dòng. |
| Radius / elevation | Input, button **8 px**, panel **12 px**, hero và sheet **16 px**. Panel thường dùng viền phẳng. Hero `0 8px 24px rgb(42 15 28 / 10%)`, dialog `0 16px 56px rgb(37 27 35 / 24%)`, overlay `rgb(37 27 35 / 55%)`. |
| Motion | Hover/focus **120 ms**. Mở sheet **220 ms**, đóng **160 ms**. Phản hồi chuyển giao **240 ms**. Easing `cubic-bezier(.2,.75,.25,1)`. Minh họa landing chạy một lần, **640 ms**. Với `prefers-reduced-motion: reduce`, đặt transition về `0s`, bỏ dịch chuyển, shimmer và smooth scroll. Số dư, đồng hồ và số đo xuất hiện trực tiếp. |
| Icon | Mở rộng `Icon` SVG hiện có, lưới 24 px, stroke 1,75–2 px. Dùng 20 px trong control, 24 px ở trạng thái, 32 px tại ba điểm landing. Icon cạnh nhãn có `aria-hidden`. Nút đóng có tên truy cập “Đóng”. |

## 5. Thiết kế từng màn

Dữ liệu trong wireframe là tên trường, dấu ngoặc vuông biểu thị thao tác. Bản triển khai lấy số tiền, tỉ số, thời điểm và trạng thái từ response tương ứng.

### `/` — Giới thiệu

```text
ScamRelay                                    Demo   Đăng nhập
┌────────────────────────────────────┬────────────────────────┐
│ Kiểm tra dấu hiệu lừa đảo          │ Đăng nhập ScamRelay    │
│ trước khi chuyển tiền.             │ Tên đăng nhập [      ] │
│ Dán nội dung đáng ngờ để nhận      │ Mật khẩu      [      ] │
│ hướng dẫn.                         │ [Đăng nhập]            │
│ [Kiểm tra ngay]  Xem demo…         │                        │
│ ┌───────────────────────────────┐  │                        │
│ │ Báo cáo → Kiểm thử → Lá chắn  │  │                        │
│ │           và duyệt            │  │                        │
│ └───────────────────────────────┘  │                        │
└────────────────────────────────────┴────────────────────────┘
Bản thử nghiệm với dữ liệu tổng hợp, không chuyển tiền thật.
```

- Giữ H1 đang được QA dùng. Đặt CTA **Kiểm tra ngay** sát đoạn mô tả, truy cập `/app` ngay cả khi là khách. Mảng burgundy ở cột trái, với đường nối và nhãn bằng HTML. Ý nghĩa của mảng minh họa là báo cáo **có thể** chuyển thành bảo vệ sau khi được kiểm thử và duyệt.
- Cột phải tái sử dụng `LoginForm`, ưu tiên nút phụ viền trên landing để CTA trái nổi hơn. Đăng nhập thành công từ form đưa vào `/app`. Người đã có phiên mở `/` thấy “Bạn đã đăng nhập” và **Vào ứng dụng**.
- Mobile xếp **tiêu đề → CTA → minh họa → Đăng nhập workspace**. Ở 390 px, ba biểu tượng nằm trên một hàng với nhãn xuống dòng. Ở 320 px, minh họa có thể xếp dọc. Duy trì một form, thu gọn ban đầu, mở và focus `Tên đăng nhập` từ header, giữ nội dung khi đổi kích thước.
- **Trạng thái.** Form trống hiện nhãn và chỉ dẫn tài khoản giám khảo. Khi gửi, khóa gửi lặp. Lỗi đặt trong form, giữ tên đăng nhập đã nhập. Gemini bắt đầu ở `/app`, nên CTA kiểm tra luôn sẵn trên `/`. [Landing và form hiện có](../frontend/src/landing.tsx:37)

### `/demo` — Câu chuyện và tiến trình 5 bước

```text
Một báo cáo giúp bảo vệ người tiếp theo như thế nào?
┌───────────────────────────────────┬─────────────────────────┐
│ Lan và Tuấn     Gửi báo cáo       │ Đăng nhập / Bắt đầu demo│
│ Mai             Kiểm thử và duyệt │ Dùng workspace hiện tại │
│ Hùng            Thử lại giao dịch │                         │
└───────────────────────────────────┴─────────────────────────┘
1 Giúp cô Lan — 2 Trước luật — 3 Mai kiểm thử — 4 Mai duyệt — 5 Hùng thử lại
[Dữ liệu mẫu ▸]
```

- Sau khi bắt đầu, dùng **cùng thứ tự 5 bước** trong `DemoGuide`. Desktop hiện đủ nhãn, bước hiện tại có `aria-current="step"`, bước đã qua có dấu kiểm và chữ “Đã xong”. Mobile hiện một hàng tiến trình, “Bước 3/5 · Mai kiểm thử” và mục “Xem 5 bước và hướng dẫn”. Giữ guide thu gọn dưới 250 px ở 390 px.
- Mỗi bước cho thấy một thao tác và một bằng chứng hoàn tất. **1** chia sẻ có đồng ý và bảo vệ ví cô Lan được xác nhận. **2** lưu quyết định thật trước luật. **3** kiểm thử đúng phiên bản cho 0 khớp nhầm. **4** response duyệt xác nhận `ASK_ONLY`, 24 giờ. **5** lưu quyết định thực tế sau khi trả lời câu hỏi của luật demo. Giữ `DemoNext` ngay dưới bằng chứng, với nguyên nhãn nút đang được QA dùng.
- Giữ luồng xác nhận reset. Hiện rõ báo cáo, luật và giao dịch của toàn workspace sẽ bị xóa, kể cả phần sử dụng thông thường. Đăng nhập xong chỉ mở **Bắt đầu demo**. Reset thành công mới điền mẫu và bắt đầu bước 1. Reset lỗi giữ màn xác nhận và dữ liệu để thử lại.
- **Trạng thái.** Chưa có lượt chạy thì hiện lộ trình tĩnh và login hoặc CTA bắt đầu. Khi reset, hiện “Đang đặt lại…” và giữ khóa điều hướng. Khi lỗi, đặt thông báo cạnh nút thử lại. Khi Gemini dự phòng ở màn nghiệp vụ, để nguồn dự phòng hiện ngay tại kết quả của bước đó. Thoát hoặc tải lại kết thúc hướng dẫn theo hành vi hiện tại. Giữ chặn rời bước khi đang gửi, còn nháp hoặc câu hỏi giao dịch đang chờ. [Luồng demo hiện hành](../docs/UX_FUNCTION_FIRST.md)

### `/app` — Kiểm tra nội dung, nhận hướng dẫn, chia sẻ

```text
TRƯỚC KHI GỬI                   SAU KHI CÓ KẾT QUẢ
Kiểm tra dấu hiệu lừa đảo       [!] Có dấu hiệu bị thao túng
Đoạn chat hoặc mô tả            Việc nên làm ngay
┌───────────────────────────┐   1  {Việc đầu tiên} · {chi tiết}
│                           │   2  {Việc tiếp theo} · {chi tiết}
└───────────────────────────┘   3  {Việc tiếp theo} · [Kênh chính thức]
Che thông tin cá nhân…           {Biện pháp bảo vệ ví nếu được xác nhận}
☐ Tôi là người thân…             [Tải bản tóm tắt]  Chi tiết nhận định ▸
{Chọn bảo vệ ví nếu có phiên}    Chia sẻ báo cáo
[Kiểm tra nội dung]              ☐ Tôi đồng ý…  [Gửi báo cáo vào workspace]
                                 Thêm thông tin ▸  Nội dung vừa gửi ▸
```

- Trên màn nhập, textarea là điểm neo. Dùng nhãn thật **Đoạn chat hoặc mô tả**, giữ giới hạn hiện hành. Câu “Che thông tin cá nhân trước khi gửi. Nội dung được xử lý bởi Google Gemini.” nằm ngay dưới trường, liên kết qua `aria-describedby`. Giữ trợ giúp về quyền kích hoạt hộ khi được chọn.
- Khi có kết quả, focus heading. Sau tiêu đề trang, đưa thẳng vào trạng thái và **Việc nên làm ngay**. Một danh sách đánh số tối đa ba việc theo thứ tự API, với tiêu đề đậm 16 px. Mỗi link chính thức lấy từ registry qua dữ liệu đã xác minh. Dùng metadata hoặc disclosure cho nhận định và nội dung vừa gửi. Export `.md` dùng nút **Tải bản tóm tắt** hiện có.
- `MANIPULATION` dùng hổ phách, `COMPROMISE` dùng đỏ, `UNCLEAR` dùng trung tính. Chỉ hiện biện pháp bảo vệ khi có `protective_hold`. Biện pháp áp dụng được gắn với ví sandbox trong response. Khi đang làm theo demo, đưa nút chuyển bước sát xác nhận chia sẻ.
- **Chia sẻ** là một khối riêng sau kết quả ở luồng thường. Giữ checkbox mặc định bỏ chọn, ba dòng **chia sẻ gì, dùng làm gì, lưu đến khi nào**, và quyền tiếp tục nhận hướng dẫn khi không chia sẻ. Trong demo, giữ checkbox ngay bước đầu. Đăng nhập trở về bản nháp hoặc kết quả đang xem, việc chia sẻ vẫn đợi người dùng xác nhận.
- **Trạng thái.** Trống thì có placeholder ngắn. Khi chờ, vùng kết quả dùng skeleton tĩnh và `role="status"` với “Đang đọc đoạn chat… (tối đa 30 giây)”. Lỗi giữ nguyên nội dung hoặc kết quả cũ. `429` dùng thời gian thử lại từ API nếu có. `degraded` hiện “Phân tích gián đoạn, đang dùng hướng dẫn dự phòng.” phía trên ba việc. Giữ dòng dành cho người từ 18 tuổi. [Luồng kiểm tra và chia sẻ](../frontend/src/help.tsx:115)

### `/ops` — Kiểm thử hồi quy là trung tâm

```text
FraudOps
┌──────────────────────┬────────────────────────────────────────────────┐
│ Hàng đợi sự cố       │ {Tóm tắt sự cố}                    {mã · thời gian}│
│ {tóm tắt, 2 dòng}    │ Bị yêu cầu {…}   Đã mất {…}   Lộ OTP {…}       │
│ {thời gian}          │ Tình tiết và nguồn ▸                           │
│                      ├────────────────────────────────────────────────┤
│ Luật phòng vệ        │ Kiểm thử hồi quy                         {vN}  │
│ {mã · vN · stage}    │ {x/n} Sạch khớp nhầm   {a/b} Biến thể khớp    │
│ {còn hiệu lực}       │ {Ví dụ sạch · số tiền · câu mẫu khớp nhất}     │
│                      │ [Khóa] Còn {x} khớp nhầm   [Đề xuất cách sửa] │
│                      ├───────────────────────────┬────────────────────┤
│                      │ Soạn luật                 │ Duyệt luật         │
│                      │ Câu mẫu · Cụm loại trừ    │ Giai đoạn · TTL    │
│                      │ [Lưu] [Chạy kiểm thử]     │ [Duyệt luật]       │
│                      │ Xem trước câu hỏi ▸      │ {lý do khóa}       │
└──────────────────────┴───────────────────────────┴────────────────────┘
```

**Hàng đợi và sự cố.** Cột trái dùng button hàng hiện có. Tóm tắt hàng tối đa hai dòng về mặt thị giác, nội dung đầy đủ trong chi tiết. Dùng nền chọn và `aria-pressed`. Chi tiết hiện tiền được yêu cầu, tiền đã mất và trạng thái lộ thông tin đăng nhập. Giá trị thiếu ghi “Chưa rõ”. Bằng chứng mở rộng có nhãn nguồn. Trước khi có luật, đặt **Biên dịch luật** ngay dưới chi tiết.

**Kiểm thử.** Đưa khối `#rule-test` lên ngay dưới phần tóm tắt gọn. Số **`benign_flagged / benign_checked`** lớn nhất, cạnh **`variants_triggered / variants_checked`**. Ngay dưới là ví dụ sạch đầu tiên, số tiền và `top_anchor`, rồi link xem thêm. Editor đánh dấu mọi câu có `flags_by_anchor`; số khớp của từng câu có thể chồng lặp, nên tổng giao dịch luôn lấy từ `benign_flagged`. Mục xem trước câu hỏi dùng lại `PurposeChoices`. Ở 1440×900, mục tiêu là thấy cả hai số đo, một ví dụ và lý do Duyệt khóa trước khi cuộn.

**Đề xuất cách sửa.** Chỉ hiện nút khi luật còn sửa được, bản nháp đã lưu và hồi quy đúng phiên bản còn khớp nhầm. Sau khi bấm, gọi `POST …/fix-suggestions`, hiển thị tối đa ba hàng theo thứ tự server. Mỗi hàng gồm `title_vi`, `detail_vi`, phần thêm hoặc bỏ, tỉ số sạch và biến thể dự kiến. Chỉ gắn “Đề xuất ưu tiên” theo `recommended`. Hiện “Chỉ áp dụng với người nhận quen” bên cạnh cụm đã được server xác nhận trong `Condition.known_recipient_only`; trường đó chỉ đọc trên UI.

```text
Đề xuất cách sửa                         Xem trước trên bản sao
{title_vi} · {Đề xuất ưu tiên nếu có}
{detail_vi}                               Sạch {x/n} · Biến thể {a/b}
+ {cụm loại trừ}  hoặc  − {câu mẫu}        [Dùng phương án này]
```

- **Dùng phương án này** nạp `suggestion.draft` vào editor dưới dạng thay đổi chưa lưu để Mai xem. Sau đó dùng flow **Lưu bản nháp → Chạy kiểm thử → Duyệt**. Bản xem trước không mở được nút Duyệt. Hủy kết quả đề xuất khi đổi luật, phiên, phiên bản hoặc chỉnh nháp. So `rule_id` và `rule_version` trước khi nhận response. Nếu danh sách rỗng hoặc endpoint lỗi, tiếp tục dùng editor thủ công.
- **Duyệt** có một form và một nút submit. Lý do khóa hiện cả trong hero lẫn sát nút, theo thứ tự **còn thay đổi chưa lưu → thiếu kiểm thử phiên bản hiện tại → còn khớp nhầm → chưa đủ điều kiện giai đoạn**. Luồng thường giữ ghi đè từ 15 ký tự và TTL 1–72 giờ. `ENFORCE_HOLD` giữ cổng `ASK_ONLY` và ít nhất hai báo cáo độc lập. Demo giữ `ASK_ONLY`, 24 giờ và 0 khớp nhầm. Server quyết định kết quả cuối cùng.
- **Sửa nhánh 0 ngay lần đầu.** Gate hướng dẫn dựa trên **phiên bản đã kiểm thử đạt**, thay cho yêu cầu phân biệt bản có từng được lưu sau một lần sửa hay chưa. Khi compile và test nối tiếp, cập nhật bằng state hiện hành, so hồ sơ, `rule_id` và `regression.rule_version`. Bản hợp lệ có 0 khớp nhầm được mở bước 4 ngay. Khi sửa hoặc lưu bản mới, xóa dấu đạt của phiên bản cũ. Khi kiểm thử lại, nhận đúng phiên bản vừa lưu.
- **Sau khi bật**, giữ luật đang chọn và thay vùng Duyệt bằng kết quả ở cùng vị trí. Hiện giai đoạn, `activated_at`, `expires_at` và hai số lớn **“AI và kiểm thử”** / **“Con người xem xét”** từ `clock.ai_seconds` và `clock.human_seconds`. Nếu có `report_to_live_seconds`, ghi thêm thành dòng riêng. Khi mở lại luật mà thiếu response đồng hồ, dùng mốc kích hoạt và hết hạn đã lưu. Thu hồi có xác nhận và nêu hệ quả trước khi gọi API.
- Đặt **Sau khi bật** ngay dưới thẻ kích hoạt. Dùng `RuleStatsCard` hiện có với số lần hỏi, lựa chọn khớp thủ đoạn, lành và khác, số báo nhầm, lần khớp gần nhất. Giữ thao tác làm mới và cập nhật khi quay lại tab. Gợi ý nâng giai đoạn là thông tin để Mai xem xét. “Chọn khớp thủ đoạn” và “giao dịch đã dừng” là hai sự kiện khác nhau.
- **Trạng thái.** Phân biệt đang tải hàng đợi, hàng đợi trống và tải lỗi. Nếu chưa chọn hồ sơ, vùng chính hướng về hàng đợi. Hiện rõ “Đang biên dịch…”, “Đang kiểm thử…” và “Đang kiểm thử các phương án…” ở đúng vùng. `DRAFT_INVALID` hiện lỗi validator và nút sửa hoặc biên dịch lại. Dự phòng hiện ở đúng nguồn: phân tích sự cố, nguồn luật **Kết quả đã lưu**, hoặc hồi quy dùng so khớp dự phòng. Lỗi tải thống kê giữ ngay trong thẻ thống kê. Mobile xếp hàng đợi → chi tiết → hồi quy → sửa/duyệt, với mục xem trước có thể mở rộng.

[Luồng soạn và duyệt hiện có](../frontend/src/ops.tsx:288) · [Hợp đồng đề xuất sửa](../SPEC.md:570) · [Thống kê hiện có](../frontend/src/rule-stats.tsx:40)

### `/wallet` — VietWallet Sandbox

**Desktop dùng bố cục web native, không đóng khung điện thoại.** Hai cột giúp đặt số dư, thông tin giao dịch và biên lai trong cùng khung quay. Mobile dùng cùng thứ tự nội dung, xếp thành một cột. Chọn ví và người nhận từ API, bao gồm ví chị Thu nếu được trả về.

```text
Ví thử nghiệm · VietWallet Sandbox
Số dư và giao dịch mô phỏng
┌────────────────────┬─────────────────────────────────────────────┐
│ Ví gửi [        ▾] │ Thông tin giao dịch                          │
│ Số dư mô phỏng     │ Người nhận [                           ▾]   │
│ {balance_vnd}      │ Số tiền (đ) [                             ] │
│ {thông báo bảo vệ} │ Nội dung chuyển khoản [                    ] │
│                    │ [Kiểm tra và chuyển]                         │
└────────────────────┴─────────────────────────────────────────────┘
Công cụ kiểm thử ▸

SAU GIAO DỊCH
┌──────────────────────────────────────────────────────────────────┐
│ [!] Đã dừng giao dịch                                {biên lai} │
│ 0 đ rời ví                                                       │
│ Số dư trước yêu cầu {…}          Số dư sau khi làm mới {…}        │
│ {Lý do · thời điểm thử lại · hỗ trợ chính thức}                    │
│ [Báo nhầm]                        Thông tin giao dịch ▸         │
└──────────────────────────────────────────────────────────────────┘
{Demo bước 5: Cùng người nhận, số tiền, nội dung · Trước | Sau}
```

- **Câu hỏi mục đích.** Dùng Radix Dialog hiện có. Mobile là sheet bám đáy với safe area. Desktop là sheet căn giữa ngang, sát đáy viewport, rộng tối đa 560 px. Thứ tự **Đóng → câu hỏi từ API → `context_notice_vi` nếu có → cảnh báo chống bị dặn → các radio → hệ quả/timestamp → Xác nhận mục đích**. Cảnh chị Thu dùng nguyên dòng giải thích server trả về, với nền trung tính dễ đọc. Cảnh báo chống bị dặn đi sau đó, nền hổ phách. Các lựa chọn cùng kiểu, cùng màu, không chọn sẵn.
- Vùng thân cuộn, footer xác nhận luôn với tới. Khi viewport thấp hoặc chữ 200%, cho cả sheet cuộn nếu footer chiếm quá nhiều chỗ. Khi mở, focus tiêu đề để người dùng nghe được câu hỏi trước. Giữ focus trong dialog; khi đóng, trả về **Mở lại câu hỏi** hoặc heading kết quả. Đóng, Escape và click overlay giữ hành vi chờ/hết hạn hiện có. Submit chỉ gửi `challenge_id` và `option_id`.
- **Kết quả đứng trước form và công cụ kiểm thử** sau khi có quyết định. `STOP_AND_EXPLAIN` cho heading **Đã dừng giao dịch** và số lớn **0 đ rời ví**. Gắn snapshot số dư trước khi gửi với ví và request đang xử lý, sau đó lấy lại `balance_vnd` của đúng ví qua luồng refresh hiện có. Dùng hai số quan sát được. Nếu refresh lỗi, hiện “Chưa cập nhật được số dư” với thao tác làm mới số dư, không gửi lại giao dịch. Nếu có thay đổi từ thao tác khác, hai snapshot có thể khác nhau; biên lai và quyết định xác nhận điều đã xảy ra với riêng giao dịch này.
- Phân biệt **Đã chuyển tiền**, **Đã chuyển tiền kèm cảnh báo**, **Tạm giữ 15 phút**, **Tạm giữ đến khi xác minh**, **Đã dừng giao dịch** và **Giao dịch bị chặn**. Hiện `message_vi`, `tactic_alert_vi` và `retry_after` khi có. Giữ công cụ so sánh và chạy lại ở disclosure. Demo đặt hai quyết định trước/sau ngay dưới thẻ kết quả, dùng cùng payload đã lưu. Dòng “Luật mới có hiệu lực…” chỉ xuất hiện khi có `rule_active_for_seconds`.
- **Trạng thái.** Chưa tải được ví thì giữ khung số dư và báo đang tải. Danh sách rỗng có thông báo riêng. Lỗi gửi giữ trường nhập, lỗi xác nhận có thể thử lại nằm trong sheet. Challenge hết hạn hay đã dùng hiển thị trạng thái từ server và hướng về form theo luồng hiện tại. Khi kết quả POST chưa rõ do mất mạng, tránh tự gửi lại. Ví không có cờ `degraded` trong response quyết định hiện tại; nguồn dự phòng của luật được trình bày ở FraudOps.

[Luồng ví và refresh số dư](../frontend/src/wallet.tsx:74) · [Hợp đồng câu hỏi mục đích](../frontend/src/api-schema.d.ts:567)

### Header, điều hướng và mobile

- Desktop giữ wordmark về `/`, mục đang xem có gạch dưới và `aria-current`. Tách hai chức năng người dùng khỏi **FraudOps**, **Demo** và tài khoản bằng khoảng cách. Phiên khách ở `/app`, `/ops` và `/wallet` chỉ có wordmark và **Đăng nhập**. Footer hiện `/docs` theo quyền hiện hành. Giữ đích `next` và các link cũ.
- Mobile có hai hàng sau đăng nhập. Hàng trên dành cho wordmark và **Menu**, hàng dưới dành cho **Kiểm tra tin nhắn** và **Ví thử nghiệm**. FraudOps, Demo và tài khoản nằm trong menu. Ở 320 px hoặc chữ 200%, cho nhãn xuống dòng và header tăng chiều cao.
- Dùng skip link, nhãn form, `fieldset`/`legend`, thứ tự Tab theo bố cục và lỗi tiếng Việt. Giữ offset để điều hướng cố định trong FraudOps không che tiêu đề đích. Thông báo thay đổi dùng `role="status"` hoặc `role="alert"` đúng chỗ. Đồng hồ đếm ngược hiện số mà không đọc lại qua screen reader mỗi giây. [Header và routing](../frontend/src/main.tsx:101)

## 6. Thứ tự triển khai và nghiệm thu

Ước lượng cho **một frontend engineer** trên code hiện có. Nhánh đang đọc là `bao-ui`; `PLAN.md` giao `frontend/**` cho quynh. Tại ngày 02/12, dự án đã qua freeze 01/12 lúc 18:00. Lỗi kẹt demo là ứng viên hotfix cần đồng thuận của đội. Phần thiết kế còn lại là kế hoạch để chủ frontend lên lịch. [Phân công](../PLAN.md:61) · [Mốc freeze](../PLAN.md:164)

| Ưu tiên | Việc theo thứ tự | File dự kiến | Công |
|---|---|---|---|
| **P0.1** | Sửa gate 0 ngay lần đầu. Kiểm tra hai nhánh có và không có khớp nhầm. | `ops.tsx`, `workspace.tsx`, `demo-guide.tsx`, `qa/guided-demo.js` | 1,5–2 giờ |
| **P0.2** | Tokens, landing, thanh 5 bước, header và thứ bậc ba việc trong `/app`. | Tạo `src/tokens.css`; sửa `style.css`, `landing.css`, `landing.tsx`, `demo-landing.tsx`, `demo-guide.tsx`, `main.tsx`, `help.tsx`, `icon.tsx`, `package.json`, `package-lock.json` | 3–4 giờ |
| **P0.3** | Hero hồi quy, ví dụ khớp nhầm và lý do khóa. Đưa đồng hồ hiện có vào vùng xác nhận. | `ops.tsx`, `style.css` | 2–3 giờ |
| **P0.4** | Sheet, kết quả 0 đ, snapshot số dư, so sánh trước/sau và `context_notice_vi`. | `wallet.tsx`, `purpose-question.tsx`, `transfer-comparison.tsx`, `style.css` | 2,5–3,5 giờ |
| **P0.5** | Build, QA và quay thử trọn lượt trong workspace tổng hợp. | Năm script `frontend/qa/*.js` khi selector hoặc ca hồi quy cần cập nhật | 2–3 giờ |
| **P1** | Nối đề xuất sửa, hiển thị phạm vi người nhận quen, đưa thống kê sau kích hoạt lên sát đồng hồ. Duyệt cảnh chị Thu và ca mua hàng thật. | `ops.tsx`, có thể tạo `src/rule-fix-suggestions.tsx`, `rule-stats.tsx`, `qa/demo-edge-cases.js` | 3–5 giờ |
| **P2** | Tinh chỉnh nét chuyển giao và bố cục hẹp/viewport thấp. Quay lại riêng những cảnh bằng chứng còn khó đọc. | `landing.css`, `style.css`, `icon.tsx` | 1–2 giờ |

P0 khoảng **11–15,5 giờ**. Gói mới duy nhất dự kiến là `@fontsource-variable/inter`. Font đóng gói cục bộ, motion dùng CSS, icon dùng SVG hiện có. Các type cho đề xuất sửa, đồng hồ, thống kê và challenge đã có trong `api-schema.d.ts`; dùng `Schema<'…'>` để nối. Có thể trình diễn đường sửa thủ công đầy đủ trước khi P1 hoàn tất.

**Kiểm tra trước khi quay hoặc bàn giao**

1. `cd frontend && npm run build`. Kiểm tra WOFF2 tải từ ứng dụng, dấu tiếng Việt và lỗi console. Nếu đề nghị merge, chạy thêm `pytest` backend theo quy định repo.
2. Dùng runner Playwright hiện có trên backend local với workspace tổng hợp, vì script có reset. Chạy `guided-demo.js` trước `demo-edge-cases.js`, rồi `auth-and-layout.js`, `full-feature-check.js`, `ui-refactor.js`. Giữ các accessible name, role và selector đang dùng như `Tên đăng nhập`, `Mật khẩu`, `Đăng nhập`, `Xác nhận mục đích`, `#rule-test`, `.balance-card strong`. Nếu đổi DOM, cập nhật locator cùng thay đổi và giữ assertion hành vi. [Hướng dẫn chạy QA](../docs/frontend-review/guided-demo-20261201.md:44)
3. Kiểm tra riêng đường hồi quy **còn nhầm → sửa → lưu → chạy lại**, và **0 ngay lần đầu → qua bước 4**. Thêm trường hợp response cũ đến sau khi đổi luật, phương án xem trước trả lỗi, mất mạng, reset thất bại, consent bỏ chọn, phiên hết hạn và gửi trùng. Với kịch bản cần kết quả xác định, dùng response kiểm thử trong QA; video dùng kết quả API thật.
4. Chạy cả năm bước từ phiên sạch. Đối chiếu hai payload của chú Hùng, quyết định trước/sau, số dư của cùng ví và thời điểm hiệu lực. So cảnh chị Thu với `context_notice_vi` thực tế. Thử cả giao dịch hợp lệ, câu hỏi đóng/mở lại, hết hạn và refresh số dư lỗi.
5. So ảnh ở **1440×900 và 390×844**, rồi kiểm tra 320 px, chữ 200%, viewport cao 420 px, Tab/Shift+Tab/Escape và reduced motion. Kết quả đạt khi khung FraudOps đọc được **x/n + ví dụ + lý do khóa** trong một màn desktop, và kết quả ví đưa **0 đ + hai số dư** lên trước form trên mobile.

## 7. Những gì nên tránh

- Tránh mặc định dùng glow, gradient, gradient chữ, pill phát sáng, nhiều thanh nhấn trái hoặc thẻ lồng nhau. Dành burgundy cho chỗ cần nhận diện và đường chuyển giao.
- Tránh đồng hồ tự đếm để tạo kịch tính, KPI giữ chỗ, tỷ lệ hiệu quả suy từ một demo, hoặc gọi `0/n` là “an toàn tuyệt đối”. Đặt mẫu số và phạm vi kiểm thử sát con số.
- Tránh biến `/app` thành chatbot có avatar hay dựng một cuộc hội thoại lừa đảo dài để minh họa. Người dùng cần ba việc có thể làm ngay.
- Tránh đánh dấu đáp án “đúng” bằng màu, tự chọn radio, tự chia sẻ hồ sơ, tự áp dụng phương án sửa hoặc tự duyệt luật để rút ngắn video.
- Tránh đưa nhận diện MoMo vào VietWallet, tự điền hotline hay dùng link từ nội dung người dùng dán. Giữ tên tổ chức trong kênh hỗ trợ chính thức lấy từ registry và giữ nhãn sandbox ở nơi người dùng ra quyết định.